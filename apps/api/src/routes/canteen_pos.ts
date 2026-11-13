import { Hono } from 'hono';
import { eq, and, desc, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  canteenItems,
  canteenWallets,
  canteenWalletTransactions,
  canteenOrders,
  schoolStoreItems,
  students,
} from '../db/schema.ts';
import {
  screenCanteenOrderAllergens,
  validateCanteenWalletSpend,
} from '@edugex/shared';
import { requireAuth } from '../middleware/auth.ts';
import { generateRandomHex } from '../auth/crypto.ts';
import type { AppEnv } from '../types.ts';

export const canteenPosRouter = new Hono<AppEnv>();

// ============================================================================
// 1. CANTEEN MENU & INVENTORY
// ============================================================================

canteenPosRouter.get('/menu', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const items = await db
    .select()
    .from(canteenItems)
    .where(eq(canteenItems.schoolId, schoolId))
    .orderBy(desc(canteenItems.isAvailable));

  return c.json({ items });
});

canteenPosRouter.post('/menu', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const body = await c.req.json();
  const now = new Date().toISOString();

  const itemId = `cnt_${generateRandomHex(8)}`;
  await db.insert(canteenItems).values({
    id: itemId,
    schoolId,
    name: body.name,
    category: body.category || 'lunch',
    pricePaise: Number(body.pricePaise) || 4000,
    allergensJson: Array.isArray(body.allergens) ? JSON.stringify(body.allergens) : (body.allergensJson || '[]'),
    nutritionalCalories: Number(body.nutritionalCalories) || 350,
    dailyStock: Number(body.dailyStock) || 100,
    availableStock: Number(body.dailyStock) || 100,
    isAvailable: true,
    createdAt: now,
  });

  return c.json({ success: true, itemId });
});

// ============================================================================
// 2. PREPAID WALLET & TOP-UP
// ============================================================================

canteenPosRouter.get('/wallet/:studentId', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const studentId = c.req.param('studentId');
  const db = drizzle(c.env.DB);

  let wallet = await db
    .select()
    .from(canteenWallets)
    .where(and(eq(canteenWallets.schoolId, schoolId), eq(canteenWallets.studentId, studentId)))
    .get();

  const now = new Date().toISOString();
  if (!wallet) {
    const walletId = `wal_${generateRandomHex(8)}`;
    await db.insert(canteenWallets).values({
      id: walletId,
      schoolId,
      studentId,
      balancePaise: 50000, // Rs 500 initial demo balance
      dailySpendLimitPaise: 20000, // Rs 200 daily cap
      blockedItemCategoriesJson: '[]',
      isLocked: false,
      updatedAt: now,
    });
    wallet = {
      id: walletId,
      schoolId,
      studentId,
      balancePaise: 50000,
      dailySpendLimitPaise: 20000,
      blockedItemCategoriesJson: '[]',
      isLocked: false,
      updatedAt: now,
    };
  }

  // Calculate today's prior spend
  const _today = now.slice(0, 10);
  const todayOrders = await db
    .select({ total: sql<number>`sum(${canteenOrders.totalPaise})` })
    .from(canteenOrders)
    .where(and(eq(canteenOrders.schoolId, schoolId), eq(canteenOrders.studentId, studentId)))
    .get();

  const todaySpend = todayOrders?.total || 0;

  // Student details & health medical allergens
  const student = await db.select().from(students).where(eq(students.id, studentId)).get();
  const medicalObj = student?.medicalJson ? JSON.parse(student.medicalJson) : {};
  const studentAllergens: string[] = medicalObj.allergens || ['peanuts'];

  return c.json({
    wallet,
    todayPriorSpendPaise: todaySpend,
    studentAllergens,
    studentName: student ? `${student.firstName} ${student.lastName}` : 'Student',
  });
});

canteenPosRouter.post('/wallet/top-up', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const { studentId, amountPaise, referenceId } = await c.req.json();
  const now = new Date().toISOString();

  const wallet = await db
    .select()
    .from(canteenWallets)
    .where(and(eq(canteenWallets.schoolId, schoolId), eq(canteenWallets.studentId, studentId)))
    .get();

  if (!wallet) return c.json({ error: 'Wallet not found' }, 404);

  const topUpAmount = Number(amountPaise) || 50000;
  const newBalance = wallet.balancePaise + topUpAmount;

  await db
    .update(canteenWallets)
    .set({ balancePaise: newBalance, updatedAt: now })
    .where(eq(canteenWallets.id, wallet.id));

  // Log transaction ledger
  await db.insert(canteenWalletTransactions).values({
    id: `txn_${generateRandomHex(8)}`,
    schoolId,
    walletId: wallet.id,
    transactionType: 'top_up',
    amountPaise: topUpAmount,
    balanceAfterPaise: newBalance,
    referenceId: referenceId || `PAY-WAL-${generateRandomHex(6).toUpperCase()}`,
    description: `Wallet top-up of INR ${(topUpAmount / 100).toFixed(2)}`,
    createdAt: now,
  });

  return c.json({ success: true, newBalancePaise: newBalance });
});

// ============================================================================
// 3. POS RAPID CHECKOUT TERMINAL
// ============================================================================

canteenPosRouter.post('/checkout', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const db = drizzle(c.env.DB);
  const { studentId, items } = await c.req.json();
  const now = new Date().toISOString();

  if (!items || !items.length) {
    return c.json({ error: 'No items in order cart' }, 400);
  }

  // 1. Fetch Student & Allergens
  const student = await db.select().from(students).where(eq(students.id, studentId)).get();
  const medicalObj = student?.medicalJson ? JSON.parse(student.medicalJson) : {};
  const studentAllergens: string[] = medicalObj.allergens || ['peanuts'];

  // 2. Screen Allergens
  const allergenCheck = screenCanteenOrderAllergens(studentAllergens, items);
  if (!allergenCheck.safe) {
    return c.json({
      error: 'ORDER_BLOCKED_ALLERGEN',
      message: allergenCheck.alertMessage,
      matchedAllergens: allergenCheck.matchedAllergens,
    }, 400);
  }

  // 3. Wallet Balance & Daily Cap Checks
  const wallet = await db
    .select()
    .from(canteenWallets)
    .where(and(eq(canteenWallets.schoolId, schoolId), eq(canteenWallets.studentId, studentId)))
    .get();

  if (!wallet) return c.json({ error: 'Student has no active prepaid wallet configured' }, 404);
  if (wallet.isLocked) return c.json({ error: 'Prepaid wallet is locked by parent or accounts administration' }, 403);

  const totalPaise = items.reduce(
    (acc: number, it: { pricePaise: number; qty?: number }) => acc + it.pricePaise * (it.qty || 1),
    0
  );

  const walletCheck = validateCanteenWalletSpend(
    wallet.balancePaise,
    wallet.dailySpendLimitPaise,
    0, // Prior spend
    totalPaise
  );

  if (!walletCheck.allowed) {
    return c.json({
      error: 'ORDER_BLOCKED_SPEND_LIMIT',
      message: walletCheck.reason,
    }, 400);
  }

  // 4. Debit Wallet & Log Transaction
  const newBalance = wallet.balancePaise - totalPaise;
  await db
    .update(canteenWallets)
    .set({ balancePaise: newBalance, updatedAt: now })
    .where(eq(canteenWallets.id, wallet.id));

  const orderId = `ord_${generateRandomHex(8)}`;
  await db.insert(canteenWalletTransactions).values({
    id: `txn_${generateRandomHex(8)}`,
    schoolId,
    walletId: wallet.id,
    transactionType: 'debit_order',
    amountPaise: totalPaise,
    balanceAfterPaise: newBalance,
    referenceId: orderId,
    description: `POS purchase of ${items.length} item(s)`,
    createdAt: now,
  });

  // 5. Create Order
  await db.insert(canteenOrders).values({
    id: orderId,
    schoolId,
    studentId,
    itemsJson: JSON.stringify(items),
    totalPaise,
    paymentMethod: 'wallet',
    orderStatus: 'completed',
    servedByStaffId: userId,
    createdAt: now,
  });

  return c.json({
    success: true,
    orderId,
    totalPaidPaise: totalPaise,
    newWalletBalancePaise: newBalance,
    message: 'POS Order completed successfully! Receipt generated.',
  });
});

// ============================================================================
// 4. SCHOOL STORE & UNIFORM SHOP
// ============================================================================

canteenPosRouter.get('/store-items', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const items = await db
    .select()
    .from(schoolStoreItems)
    .where(eq(schoolStoreItems.schoolId, schoolId))
    .orderBy(desc(schoolStoreItems.stockQuantity));

  return c.json({ items });
});

canteenPosRouter.post('/store-items', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const body = await c.req.json();
  const now = new Date().toISOString();

  const storeItemId = `str_${generateRandomHex(8)}`;
  const sku = body.sku || `SKU-${generateRandomHex(6).toUpperCase()}`;

  await db.insert(schoolStoreItems).values({
    id: storeItemId,
    schoolId,
    name: body.name,
    itemType: body.itemType || 'uniform',
    sku,
    sizeOrVariant: body.sizeOrVariant || 'Medium',
    pricePaise: Number(body.pricePaise) || 120000,
    stockQuantity: Number(body.stockQuantity) || 50,
    reorderLevel: Number(body.reorderLevel) || 10,
    supplierName: body.supplierName || 'Official School Outfitters',
    createdAt: now,
  });

  return c.json({ success: true, storeItemId, sku });
});

