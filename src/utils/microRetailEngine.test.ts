// BLOCK: MICRO_RETAIL_PACK_ENGINE
import assert from 'node:assert/strict';
import test from 'node:test';
import { InventoryItem, SmartAdminHabitProfile } from '../types';
import {
  computeMicroRetailStockBreakdown,
  deductMicroRetailStock,
  getMicroRetailSellOptions,
  matchesProductSearchQuery,
  normalizeQuickCode,
} from './microRetailEngine';
import { askTowerAiGuide, generateSmartAdminReport } from './smartAdminEngine';

function makeMicroItem(overrides: Partial<InventoryItem> = {}): InventoryItem {
  return {
    id: 'cig_consul',
    ownerId: 'biz1',
    category: 'Confitería',
    name: 'Consul Clásico',
    quickCode: 'CIG-CON',
    quantity: 494, // 2 brazos (400) + 4 cajetillas (80) + 14 sueltas
    unit: 'Unid.',
    salePrice: 0.25,
    costPrice: 0.15,
    microRetailEnabled: true,
    packName: 'Cajetilla',
    unitsPerPack: 20,
    packPrice: 4.5,
    openPackUnits: 14,
    brazoName: 'Brazo',
    packsPerBrazo: 10,
    brazoPrice: 42.0,
    bulkUnitName: 'Bulto',
    brazosPerBulto: 10,
    unitsPerBulk: 2000,
    bulkSalePrice: 400,
    ...overrides,
  };
}

function emptyHabitProfile(): SmartAdminHabitProfile {
  return {
    events: [],
    dismissedIds: {},
    slowWindowDays: 30,
    assistantCollapsed: false,
  };
}

test('computeMicroRetailStockBreakdown formats multi-level hierarchy cleanly', () => {
  const item = makeMicroItem();
  const bd = computeMicroRetailStockBreakdown(item);
  assert.equal(bd.isFractionable, true);
  assert.equal(bd.bultos, 0);
  assert.equal(bd.brazos, 2);
  assert.equal(bd.packs, 4);
  assert.equal(bd.looseUnits, 14);
  assert.equal(bd.sealedPacksTotal, 24);
  assert.equal(bd.isLastPackOpen, false);
  assert.equal(bd.summaryBadgeEs, '2 brazos + 4 cajetillas + 14 unid. sueltas');

  const fourLevel = makeMicroItem({
    quantity: 2000 + 2 * 200 + 3 * 20 + 5,
    openPackUnits: 5,
  });
  const bd4 = computeMicroRetailStockBreakdown(fourLevel);
  assert.equal(bd4.bultos, 1);
  assert.equal(bd4.brazos, 2);
  assert.equal(bd4.packs, 3);
  assert.equal(bd4.looseUnits, 5);
  assert.equal(bd4.summaryBadgeEs, '1 bulto + 2 brazos + 3 cajetillas + 5 unid. sueltas');
});

test('deductMicroRetailStock automatically opens a sealed pack when open pack is insufficient', () => {
  // 1 cigarette left in open pack of 20, plus 1 sealed cajetilla (total 21), sell 3 loose -> opens 1 cajetilla -> 18 left
  const res = deductMicroRetailStock({
    totalUnits: 21,
    openPackUnits: 1,
    unitsPerPack: 20,
    deductUnits: 3,
    preferSealed: false,
  });
  assert.equal(res.nextTotalUnits, 18);
  assert.equal(res.packsOpened, 1);
  assert.equal(res.nextOpenPackUnits, 18);
  assert.equal(res.isLastPackOpen, true);
});

test('deductMicroRetailStock handles multi-pack auto-open across brazo/bulto boundary', () => {
  const res = deductMicroRetailStock({
    totalUnits: 402, // 2 brazos (20 cajetillas) + 2 loose
    openPackUnits: 2,
    unitsPerPack: 20,
    deductUnits: 25,
    preferSealed: false,
  });
  assert.equal(res.nextTotalUnits, 377);
  assert.equal(res.packsOpened, 2);
  assert.equal(res.nextOpenPackUnits, 17);
  assert.equal(res.isLastPackOpen, false);
});

test('deductMicroRetailStock keeps open pack intact when selling a sealed presentation', () => {
  const firstSealed = deductMicroRetailStock({
    totalUnits: 54, // 2 sealed cajetillas (40) + 14 open
    openPackUnits: 14,
    unitsPerPack: 20,
    deductUnits: 20, // 1 sealed Cajetilla
    preferSealed: true,
  });
  assert.equal(firstSealed.nextTotalUnits, 34);
  assert.equal(firstSealed.packsOpened, 0);
  assert.equal(firstSealed.nextOpenPackUnits, 14);
  assert.equal(firstSealed.isLastPackOpen, false); // 1 sealed cajetilla still left

  const secondSealed = deductMicroRetailStock({
    totalUnits: firstSealed.nextTotalUnits,
    openPackUnits: firstSealed.nextOpenPackUnits,
    unitsPerPack: 20,
    deductUnits: 20, // last sealed Cajetilla
    preferSealed: true,
  });
  assert.equal(secondSealed.nextTotalUnits, 14);
  assert.equal(secondSealed.packsOpened, 0);
  assert.equal(secondSealed.nextOpenPackUnits, 14);
  assert.equal(secondSealed.isLastPackOpen, true); // now only open pack remains
});

test('getMicroRetailSellOptions builds 4-level presentation prices and effective unit prices', () => {
  const item = makeMicroItem();
  const opts = getMicroRetailSellOptions(item, 'retail');
  assert.equal(opts.length, 4);
  assert.deepEqual(
    opts.map((o) => o.kind),
    ['unit', 'pack', 'brazo', 'bulto']
  );
  assert.equal(opts[0].presentationPriceUsd, 0.25);
  assert.equal(opts[0].preferSealed, false);
  assert.equal(opts[1].unitsPerPresentation, 20);
  assert.equal(opts[1].presentationPriceUsd, 4.5);
  assert.equal(opts[1].effectiveUnitPriceUsd, 0.225);
  assert.equal(opts[1].preferSealed, true);
  assert.equal(opts[2].unitsPerPresentation, 200);
  assert.equal(opts[2].presentationPriceUsd, 42);
  assert.equal(opts[3].unitsPerPresentation, 2000);
  assert.equal(opts[3].presentationPriceUsd, 400);
});

test('matchesProductSearchQuery supports barcode-less items by quickCode and multi-word query', () => {
  const item = makeMicroItem({ barcode: undefined, quickCode: 'CIG-CON', name: 'Consul Clásico' });
  assert.equal(normalizeQuickCode(' cig con '), 'CIG-CON');
  assert.equal(matchesProductSearchQuery(item, 'cig-con'), true);
  assert.equal(matchesProductSearchQuery(item, 'consul confitería'), true);
  assert.equal(matchesProductSearchQuery(item, 'belmont'), false);
});

test('TORRE IA emits last-open-pack alert in Spanish and includes item in trip advice', () => {
  const nowMs = new Date('2026-12-16T10:00:00Z').getTime();
  const lastPackItem = makeMicroItem({
    name: 'Belmont Rojo',
    quickCode: 'CIG-BEL',
    quantity: 12, // 0 sealed packs + 12 loose
    openPackUnits: 12,
  });
  const stockedItem = makeMicroItem({
    id: 'cig_pall',
    name: 'Pall Mall',
    quantity: 215, // 10 sealed + 15 loose
    openPackUnits: 15,
  });

  const report = generateSmartAdminReport({
    inventory: [lastPackItem, stockedItem],
    transactions: [],
    combos: [],
    capitalMovements: [],
    activeDrawerSession: null,
    rate: 50,
    currentOpMode: 'store',
    habitProfile: emptyHabitProfile(),
    nowMs,
  });

  const alert = report.insights.find((i) => i.type === 'micro_retail_alert');
  assert.ok(alert, 'Expected TORRE IA micro_retail_alert insight');
  assert.match(alert.title, /Belmont Rojo/i);
  assert.match(alert.message, /12 unidades sueltas/i);

  const guideReply = askTowerAiGuide('voy a la capital que compro', {
    report,
    inventory: [lastPackItem, stockedItem],
    nowMs,
  });
  assert.equal(guideReply.intent, 'restock_trip');
  assert.ok(
    guideReply.bullets.some((b) => /Belmont Rojo/i.test(b) && /abierta/i.test(b)),
    'Expected restock trip advice to highlight last open pack item'
  );

  const healthyOnlyReport = generateSmartAdminReport({
    inventory: [stockedItem],
    transactions: [],
    combos: [],
    capitalMovements: [],
    activeDrawerSession: null,
    rate: 50,
    currentOpMode: 'store',
    habitProfile: emptyHabitProfile(),
    nowMs,
  });
  assert.equal(
    healthyOnlyReport.insights.some((i) => i.type === 'micro_retail_alert'),
    false
  );
});
