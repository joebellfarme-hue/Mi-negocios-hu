// BLOCK: COMBO_LOGIC
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeComboFinancials,
  getSuggestedMealCategoryForHour,
  validateCartAndComboStock,
} from './comboLogic';
import { CartLine, InventoryItem, MealCombo } from '../types';

const sampleInventory: InventoryItem[] = [
  {
    id: 'p_harina',
    ownerId: 'u1',
    category: 'Víveres',
    name: 'Harina PAN',
    quantity: 3,
    unit: 'Unid.',
    salePrice: 1.5,
    costPrice: 1.0,
  },
  {
    id: 'p_queso',
    ownerId: 'u1',
    category: 'Charcutería',
    name: 'Queso Blanco',
    quantity: 1.2,
    unit: 'Kg',
    salePrice: 6.0,
    costPrice: 4.0,
  },
  {
    id: 'p_mantequilla',
    ownerId: 'u1',
    category: 'Lácteos',
    name: 'Mantequilla 250g',
    quantity: 2,
    unit: 'Unid.',
    salePrice: 2.0,
    costPrice: 1.4,
  },
];

const desayunoCombo: MealCombo = {
  id: 'c_arepa',
  ownerId: 'u1',
  name: 'Combo Arepa Resuelve',
  mealCategory: 'desayuno',
  active: true,
  pricingMode: 'fixed',
  fixedPriceUsd: 5.8,
  components: [
    { productId: 'p_harina', productName: 'Harina PAN', unit: 'Unid.', quantity: 1 },
    { productId: 'p_queso', productName: 'Queso Blanco', unit: 'Kg', quantity: 0.5 },
    { productId: 'p_mantequilla', productName: 'Mantequilla 250g', unit: 'Unid.', quantity: 1 },
  ],
};

test('getSuggestedMealCategoryForHour maps morning, midday, and evening windows cleanly', () => {
  assert.equal(getSuggestedMealCategoryForHour(7), 'desayuno');
  assert.equal(getSuggestedMealCategoryForHour(11), 'desayuno');
  assert.equal(getSuggestedMealCategoryForHour(12), 'almuerzo');
  assert.equal(getSuggestedMealCategoryForHour(16), 'almuerzo');
  assert.equal(getSuggestedMealCategoryForHour(19), 'cena');
  assert.equal(getSuggestedMealCategoryForHour(2), 'cena');
});

test('computeComboFinancials handles fixed pricing, calculated pricing, fractional Kg stock, and cost/profit', () => {
  const fixedRes = computeComboFinancials(desayunoCombo, sampleInventory);
  // Calculated price = 1*1.5 + 0.5*6.0 + 1*2.0 = 6.50
  assert.equal(fixedRes.calculatedPriceUsd, 6.5);
  assert.equal(fixedRes.unitPriceUsd, 5.8);
  // Cost = 1*1.0 + 0.5*4.0 + 1*1.4 = 4.40
  assert.equal(fixedRes.unitCostUsd, 4.4);
  assert.equal(fixedRes.profitUsd, 1.4);
  // Stock bottleneck: queso has 1.2 Kg -> floor(1.2 / 0.5) = 2, mantequilla has 2 -> min = 2
  assert.equal(fixedRes.availableUnits, 2);

  const calcCombo: MealCombo = { ...desayunoCombo, pricingMode: 'calculated' };
  const calcRes = computeComboFinancials(calcCombo, sampleInventory);
  assert.equal(calcRes.unitPriceUsd, 6.5);
  assert.equal(calcRes.profitUsd, 2.1);
});

test('validateCartAndComboStock blocks overlapping component + single item shortages across cart', () => {
  const existingLines: CartLine[] = [
    {
      productId: 'p_queso',
      customName: 'Queso Blanco',
      description: 'Queso Blanco (0.9 Kg x $6.00)',
      quantity: 0.9,
      unitPrice: 6.0,
      subtotal: 5.4,
      unit: 'Kg',
      category: 'Charcutería',
    },
  ];

  // Cart already needs 0.9 Kg queso; adding 1 combo needs +0.5 Kg = 1.4 Kg > 1.2 Kg available
  const check = validateCartAndComboStock({
    existingLines,
    incomingCombo: desayunoCombo,
    incomingComboQty: 1,
    inventory: sampleInventory,
  });

  assert.equal(check.ok, false);
  assert.equal(check.shortages.length, 1);
  assert.equal(check.shortages[0].productId, 'p_queso');
  assert.equal(check.shortages[0].needed, 1.4);
  assert.equal(check.shortages[0].available, 1.2);
});
