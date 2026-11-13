import { z } from 'zod';

export const InventoryCategoryEnum = z.enum([
  'uniform',
  'book',
  'stationery',
  'lab_kit',
  'sports',
  'other',
]);
export type InventoryCategory = z.infer<typeof InventoryCategoryEnum>;

export const InventoryTransactionTypeEnum = z.enum([
  'purchase',
  'sale_to_student',
  'issue_to_staff',
  'adjustment',
  'return',
]);
export type InventoryTransactionType = z.infer<typeof InventoryTransactionTypeEnum>;

/**
 * Straight-line depreciation calculation helper
 */
export function calculateMonthlyDepreciationPaise(
  purchaseCostPaise: number,
  salvageValuePaise: number,
  usefulLifeMonths: number
): number {
  if (usefulLifeMonths <= 0 || purchaseCostPaise <= salvageValuePaise) return 0;
  const depreciableAmount = purchaseCostPaise - salvageValuePaise;
  return Math.round(depreciableAmount / usefulLifeMonths);
}

export const InventoryItemCreateSchema = z.object({
  name: z.string().min(2).max(100),
  code: z.string().min(2).max(30),
  category: InventoryCategoryEnum.default('stationery'),
  unit: z.string().max(20).default('pcs'),
  unitPricePaise: z.number().int().min(0).default(0),
  sellingPricePaise: z.number().int().min(0).default(0),
  reorderLevel: z.number().int().min(0).default(10),
  currentStock: z.number().int().min(0).default(0),
});
export type InventoryItemCreate = z.infer<typeof InventoryItemCreateSchema>;

export const InventoryTransactionCreateSchema = z.object({
  itemId: z.string().min(1),
  transactionType: InventoryTransactionTypeEnum,
  quantity: z.number().int().positive(),
  unitPricePaise: z.number().int().min(0).default(0),
  studentId: z.string().optional().nullable(),
  staffId: z.string().optional().nullable(),
  remarks: z.string().max(255).optional(),
});
export type InventoryTransactionCreate = z.infer<typeof InventoryTransactionCreateSchema>;

export const FixedAssetCreateSchema = z.object({
  assetCode: z.string().min(2).max(50),
  name: z.string().min(2).max(100),
  category: z.string().min(2).max(50),
  purchaseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  purchaseCostPaise: z.number().int().positive(),
  salvageValuePaise: z.number().int().min(0).default(0),
  usefulLifeMonths: z.number().int().positive().default(60),
  location: z.string().max(100).optional(),
  serialNumber: z.string().max(100).optional(),
  status: z.enum(['in_service', 'under_repair', 'disposed', 'written_off']).default('in_service'),
});
export type FixedAssetCreate = z.infer<typeof FixedAssetCreateSchema>;

