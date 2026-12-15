// BLOCK: COMBO_LOGIC
import {
  CartLine,
  InventoryItem,
  MealCombo,
  MealComboCategory,
  MealComboComponent,
  UnitType,
} from '../types';

export interface MealCategoryMeta {
  id: MealComboCategory;
  label: string;
  shortLabel: string;
  badgeClass: string;
}

export const MEAL_CATEGORY_LIST: MealCategoryMeta[] = [
  {
    id: 'desayuno',
    label: 'Desayuno',
    shortLabel: 'Desayuno',
    badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  },
  {
    id: 'almuerzo',
    label: 'Almuerzo',
    shortLabel: 'Almuerzo',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  },
  {
    id: 'cena',
    label: 'Cena',
    shortLabel: 'Cena',
    badgeClass: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
  },
  {
    id: 'personalizado',
    label: 'Personalizado',
    shortLabel: 'Custom',
    badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
  },
];

export function getMealCategoryMeta(category: MealComboCategory): MealCategoryMeta {
  return MEAL_CATEGORY_LIST.find((m) => m.id === category) || MEAL_CATEGORY_LIST[3];
}

export function getMealCategoryLabel(category: MealComboCategory): string {
  return getMealCategoryMeta(category).label;
}

/**
 * Suggests the primary meal category based on the current hour of day (0-23):
 * - 05:00 to 11:59 -> Desayuno
 * - 12:00 to 16:59 -> Almuerzo
 * - 17:00 to 04:59 -> Cena
 */
export function getSuggestedMealCategoryForHour(hour = new Date().getHours()): MealComboCategory {
  if (hour >= 5 && hour < 12) return 'desayuno';
  if (hour >= 12 && hour < 17) return 'almuerzo';
  return 'cena';
}

export interface ComboStockShortage {
  productId: string;
  name: string;
  unit: UnitType;
  needed: number;
  available: number;
  missingFromInventory?: boolean;
}

export interface ComboFinancials {
  unitPriceUsd: number;
  calculatedPriceUsd: number;
  unitCostUsd: number;
  profitUsd: number;
  availableUnits: number;
  hasMissingProduct: boolean;
  shortages: ComboStockShortage[];
}

export function roundQty(n: number): number {
  return Math.round((Number(n) || 0) * 1000) / 1000;
}

export function roundMoney(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export function formatComponentQty(qty: number, unit: UnitType): string {
  const clean = roundQty(qty);
  const str = Number.isInteger(clean) ? String(clean) : String(clean);
  return `${str} ${unit}`;
}

export function formatComboComponentsSummary(components: MealComboComponent[]): string {
  return components
    .map((c) => `${c.productName} (${formatComponentQty(c.quantity, c.unit)})`)
    .join(' + ');
}

/**
 * Finds an inventory item for a combo component by id first, then exact normalized name fallback.
 */
export function resolveComboInventoryItem(
  comp: MealComboComponent,
  inventory: InventoryItem[]
): InventoryItem | undefined {
  const byId = inventory.find((p) => p.id === comp.productId);
  if (byId) return byId;
  const targetName = comp.productName.trim().toLowerCase();
  if (!targetName) return undefined;
  return inventory.find((p) => p.name.trim().toLowerCase() === targetName);
}

/**
 * Calculates live USD price, component cost sum, profit per combo, and max buildable combos from Inventory.
 */
export function computeComboFinancials(
  combo: MealCombo,
  inventory: InventoryItem[]
): ComboFinancials {
  const byId = new Map<string, InventoryItem>();
  for (const item of inventory) {
    byId.set(item.id, item);
  }

  let calculatedPriceUsd = 0;
  let unitCostUsd = 0;
  let minPossible = Infinity;
  let hasMissingProduct = false;
  const shortages: ComboStockShortage[] = [];

  for (const comp of combo.components || []) {
    const qtyPerCombo = Number(comp.quantity) || 0;
    if (qtyPerCombo <= 0) continue;

    const inv = byId.get(comp.productId) || resolveComboInventoryItem(comp, inventory);
    if (!inv) {
      hasMissingProduct = true;
      minPossible = 0;
      shortages.push({
        productId: comp.productId,
        name: comp.productName,
        unit: comp.unit,
        needed: roundQty(qtyPerCombo),
        available: 0,
        missingFromInventory: true,
      });
      calculatedPriceUsd += (Number(comp.unitPriceSnapshot) || 0) * qtyPerCombo;
      continue;
    }

    calculatedPriceUsd += (Number(inv.salePrice) || 0) * qtyPerCombo;
    unitCostUsd += (Number(inv.costPrice) || 0) * qtyPerCombo;

    const available = Math.max(0, Number(inv.quantity) || 0);
    const maxForComp = Math.floor((available + 1e-9) / qtyPerCombo);
    if (maxForComp < minPossible) {
      minPossible = maxForComp;
    }
    if (available + 1e-9 < qtyPerCombo) {
      shortages.push({
        productId: inv.id,
        name: inv.name,
        unit: inv.unit,
        needed: roundQty(qtyPerCombo),
        available: roundQty(available),
      });
    }
  }

  const cleanCalcPrice = roundMoney(calculatedPriceUsd);
  const unitPriceUsd =
    combo.pricingMode === 'fixed' ? roundMoney(combo.fixedPriceUsd) : cleanCalcPrice;
  const cleanCost = roundMoney(unitCostUsd);
  const availableUnits = minPossible === Infinity ? 0 : Math.max(0, minPossible);

  return {
    unitPriceUsd,
    calculatedPriceUsd: cleanCalcPrice,
    unitCostUsd: cleanCost,
    profitUsd: roundMoney(unitPriceUsd - cleanCost),
    availableUnits,
    hasMissingProduct,
    shortages,
  };
}

/**
 * Validates combined demand for all inventory products across current cart lines
 * (both direct items and combo component breakdowns) plus an optional incoming addition.
 */
export function validateCartAndComboStock(params: {
  existingLines: CartLine[];
  incomingCombo?: MealCombo;
  incomingComboQty?: number;
  incomingSingleProductId?: string;
  incomingSingleQty?: number;
  inventory: InventoryItem[];
  replaceLines?: boolean;
}): { ok: boolean; shortages: ComboStockShortage[] } {
  const {
    existingLines,
    incomingCombo,
    incomingComboQty = 1,
    incomingSingleProductId,
    incomingSingleQty = 0,
    inventory,
    replaceLines = false,
  } = params;

  const invById = new Map<string, InventoryItem>();
  for (const item of inventory) {
    invById.set(item.id, item);
  }

  const demand = new Map<
    string,
    { needed: number; name: string; unit: UnitType; missingFromInventory?: boolean }
  >();

  const addDemand = (productId: string, fallbackName: string, unit: UnitType, qty: number) => {
    if (!productId || productId === 'unk' || productId === 'c' || qty <= 0) return;
    const inv = invById.get(productId);
    const resolvedId = inv ? inv.id : productId;
    const prev = demand.get(resolvedId);
    demand.set(resolvedId, {
      needed: roundQty((prev?.needed || 0) + qty),
      name: inv?.name || prev?.name || fallbackName,
      unit: inv?.unit || prev?.unit || unit,
      missingFromInventory: !inv,
    });
  };

  if (!replaceLines) {
    for (const line of existingLines) {
      if (line.comboComponents && line.comboComponents.length > 0) {
        for (const comp of line.comboComponents) {
          const inv = resolveComboInventoryItem(comp, inventory);
          addDemand(
            inv?.id || comp.productId,
            comp.productName,
            comp.unit,
            (Number(comp.quantity) || 0) * (Number(line.quantity) || 0)
          );
        }
      } else {
        addDemand(line.productId, line.customName, line.unit, Number(line.quantity) || 0);
      }
    }
  } else {
    for (const line of existingLines) {
      if (line.comboComponents && line.comboComponents.length > 0) {
        for (const comp of line.comboComponents) {
          const inv = resolveComboInventoryItem(comp, inventory);
          addDemand(
            inv?.id || comp.productId,
            comp.productName,
            comp.unit,
            (Number(comp.quantity) || 0) * (Number(line.quantity) || 0)
          );
        }
      } else {
        addDemand(line.productId, line.customName, line.unit, Number(line.quantity) || 0);
      }
    }
  }

  if (incomingCombo && incomingComboQty > 0) {
    for (const comp of incomingCombo.components) {
      const inv = resolveComboInventoryItem(comp, inventory);
      addDemand(
        inv?.id || comp.productId,
        comp.productName,
        comp.unit,
        (Number(comp.quantity) || 0) * incomingComboQty
      );
    }
  }

  if (incomingSingleProductId && incomingSingleQty > 0) {
    const inv = invById.get(incomingSingleProductId);
    addDemand(
      incomingSingleProductId,
      inv?.name || incomingSingleProductId,
      inv?.unit || 'Unid.',
      incomingSingleQty
    );
  }

  const shortages: ComboStockShortage[] = [];
  for (const [productId, req] of demand.entries()) {
    const inv = invById.get(productId);
    const available = inv ? Math.max(0, Number(inv.quantity) || 0) : 0;
    if (!inv || req.needed > available + 1e-6) {
      shortages.push({
        productId,
        name: req.name,
        unit: req.unit,
        needed: req.needed,
        available: roundQty(available),
        missingFromInventory: !inv,
      });
    }
  }

  return {
    ok: shortages.length === 0,
    shortages,
  };
}

export function formatShortageErrorMessage(shortages: ComboStockShortage[]): string {
  if (shortages.length === 0) return '';
  const top = shortages
    .slice(0, 2)
    .map((s) =>
      s.missingFromInventory
        ? `${s.name} (ya no existe en inventario)`
        : `${s.name}: necesita ${s.needed} ${s.unit} y quedan ${s.available} ${s.unit}`
    )
    .join('; ');
  return `Stock insuficiente — ${top}`;
}
