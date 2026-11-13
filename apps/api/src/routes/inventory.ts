import { Hono } from 'hono';
import { eq, and, desc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  InventoryItemCreateSchema,
  InventoryTransactionCreateSchema,
  FixedAssetCreateSchema,
  calculateMonthlyDepreciationPaise,
  formatPaiseToInr,
} from '@edugex/shared';
import {
  inventoryItems,
  inventoryTransactions,
  fixedAssets,
} from '../db/schema.ts';
import { requireAuth, requirePermission } from '../middleware/auth.ts';
import { generateRandomHex } from '../auth/crypto.ts';
import type { AppEnv } from '../types.ts';

export const inventoryRouter = new Hono<AppEnv>();

inventoryRouter.use('*', requireAuth());

/**
 * GET /api/inventory/items
 */
inventoryRouter.get('/items', requirePermission('inventory', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const items = await db
    .select()
    .from(inventoryItems)
    .where(eq(inventoryItems.schoolId, schoolId));

  const formatted = items.map((it) => ({
    ...it,
    unitPriceFormatted: formatPaiseToInr(it.unitPricePaise),
    salePriceFormatted: formatPaiseToInr(it.salePricePaise),
    isLowStock: it.quantityOnHand <= it.reorderLevel,
  }));

  return c.json(formatted);
});

/**
 * POST /api/inventory/items
 */
inventoryRouter.post('/items', requirePermission('inventory', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parsed = InventoryItemCreateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid item payload', details: parsed.error.issues }, 400);
  }

  const db = drizzle(c.env.DB);
  const id = `item_${generateRandomHex(8)}`;

  await db.insert(inventoryItems).values({
    id,
    schoolId,
    name: parsed.data.name,
    category: parsed.data.category,
    sku: parsed.data.code.toUpperCase(),
    quantityOnHand: parsed.data.currentStock,
    unitPricePaise: parsed.data.unitPricePaise,
    salePricePaise: parsed.data.sellingPricePaise,
    reorderLevel: parsed.data.reorderLevel,
  });

  return c.json({ id, message: 'Stock item registered successfully' }, 201);
});

/**
 * GET /api/inventory/transactions
 */
inventoryRouter.get('/transactions', requirePermission('inventory', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const txs = await db
    .select({
      id: inventoryTransactions.id,
      itemId: inventoryTransactions.itemId,
      type: inventoryTransactions.type,
      quantity: inventoryTransactions.quantity,
      unitPricePaise: inventoryTransactions.unitPricePaise,
      totalAmountPaise: inventoryTransactions.totalAmountPaise,
      createdAt: inventoryTransactions.createdAt,
      itemName: inventoryItems.name,
      itemSku: inventoryItems.sku,
      itemCategory: inventoryItems.category,
    })
    .from(inventoryTransactions)
    .innerJoin(inventoryItems, eq(inventoryTransactions.itemId, inventoryItems.id))
    .where(eq(inventoryTransactions.schoolId, schoolId))
    .orderBy(desc(inventoryTransactions.createdAt));

  const formatted = txs.map((t) => ({
    ...t,
    totalAmountFormatted: formatPaiseToInr(t.totalAmountPaise),
  }));

  return c.json(formatted);
});

/**
 * POST /api/inventory/transactions
 */
inventoryRouter.post(
  '/transactions',
  requirePermission('inventory', 'create'),
  async (c) => {
    const schoolId = c.get('schoolId');
    const body = await c.req.json();
    const parsed = InventoryTransactionCreateSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Invalid transaction payload', details: parsed.error.issues }, 400);
    }

    const db = drizzle(c.env.DB);
    const itemRows = await db
      .select()
      .from(inventoryItems)
      .where(and(eq(inventoryItems.schoolId, schoolId), eq(inventoryItems.id, parsed.data.itemId)));

    const item = itemRows[0];
    if (!item) return c.json({ error: 'Item not found' }, 404);

    const isOutflow =
      parsed.data.transactionType === 'sale_to_student' ||
      parsed.data.transactionType === 'issue_to_staff';

    if (isOutflow && item.quantityOnHand < parsed.data.quantity) {
      return c.json(
        {
          error: `Insufficient stock: only ${item.quantityOnHand} units available.`,
        },
        400
      );
    }

    const txId = `itx_${generateRandomHex(8)}`;
    const totalAmount = parsed.data.quantity * parsed.data.unitPricePaise;

    await db.insert(inventoryTransactions).values({
      id: txId,
      schoolId,
      itemId: parsed.data.itemId,
      type: parsed.data.transactionType,
      quantity: parsed.data.quantity,
      recipientStudentId: parsed.data.studentId ?? null,
      recipientStaffId: parsed.data.staffId ?? null,
      unitPricePaise: parsed.data.unitPricePaise,
      totalAmountPaise: totalAmount,
      createdAt: new Date().toISOString(),
    });

    const newStock = isOutflow
      ? item.quantityOnHand - parsed.data.quantity
      : item.quantityOnHand + parsed.data.quantity;

    await db
      .update(inventoryItems)
      .set({ quantityOnHand: newStock })
      .where(eq(inventoryItems.id, item.id));

    return c.json({
      id: txId,
      message: 'Transaction recorded and stock adjusted successfully.',
      currentStock: newStock,
      isLowStock: newStock <= item.reorderLevel,
    });
  }
);

/**
 * GET /api/inventory/fixed-assets
 */
inventoryRouter.get('/fixed-assets', requirePermission('inventory', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const assets = await db
    .select()
    .from(fixedAssets)
    .where(eq(fixedAssets.schoolId, schoolId));

  const now = new Date();

  const formatted = assets.map((a) => {
    const purchaseDate = new Date(a.purchaseDate);
    const monthsDiff = Math.max(
      0,
      (now.getFullYear() - purchaseDate.getFullYear()) * 12 +
        (now.getMonth() - purchaseDate.getMonth())
    );

    const monthlyDep = calculateMonthlyDepreciationPaise(
      a.purchaseCostPaise,
      0,
      60
    );

    const accruedDep = Math.min(a.purchaseCostPaise, monthsDiff * monthlyDep);
    const netBookValue = Math.max(0, a.purchaseCostPaise - accruedDep);

    return {
      ...a,
      purchaseCostFormatted: formatPaiseToInr(a.purchaseCostPaise),
      monthlyDepreciationPaise: monthlyDep,
      monthlyDepreciationFormatted: formatPaiseToInr(monthlyDep),
      accruedDepreciationPaise: accruedDep,
      accruedDepreciationFormatted: formatPaiseToInr(accruedDep),
      netBookValuePaise: netBookValue,
      netBookValueFormatted: formatPaiseToInr(netBookValue),
    };
  });

  return c.json(formatted);
});

/**
 * POST /api/inventory/fixed-assets
 */
inventoryRouter.post(
  '/fixed-assets',
  requirePermission('inventory', 'create'),
  async (c) => {
    const schoolId = c.get('schoolId');
    const body = await c.req.json();
    const parsed = FixedAssetCreateSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Invalid asset payload', details: parsed.error.issues }, 400);
    }

    const db = drizzle(c.env.DB);
    const id = `fa_${generateRandomHex(8)}`;

    await db.insert(fixedAssets).values({
      id,
      schoolId,
      assetName: parsed.data.name,
      assetCode: parsed.data.assetCode.toUpperCase(),
      location: parsed.data.location ?? 'Campus Main Building',
      purchaseDate: parsed.data.purchaseDate,
      purchaseCostPaise: parsed.data.purchaseCostPaise,
      depreciationRatePercent: 10.0,
      currentValuePaise: parsed.data.purchaseCostPaise,
      status: 'active',
    });

    return c.json({ id, message: 'Fixed asset registered successfully' }, 201);
  }
);
