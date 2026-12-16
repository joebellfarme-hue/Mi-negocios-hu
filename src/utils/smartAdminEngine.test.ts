// BLOCK: SMART_ADMIN_ENGINE
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DrawerSession,
  InventoryItem,
  MealCombo,
  SmartAdminHabitProfile,
  Transaction,
} from '../types';
import {
  analyzeComboPatternsAndBestSellers,
  analyzeDemandAndRestockWithCapital,
  analyzeSlowMovingInventory,
  analyzeUserHabits,
  appendSmartAdminHabitEvent,
  askTowerAiGuide,
  auditBusinessDataErrors,
  buildNaturalTowerAiComboName,
  buildTowerAiDailyPulse,
  computeAvailableCapitalUsd,
  detectTowerAiGuideIntent,
  dismissSmartAdminInsightInProfile,
  generateSmartAdminReport,
  pruneSmartAdminHabitProfile,
  resetSmartAdminHabitsInProfile,
  TOWER_AI_ADMIN_GUIDE_SECTIONS,
  TOWER_AI_APP_LESSONS,
} from './smartAdminEngine';

const DAY_MS = 86400000;

function makeItem(overrides: Partial<InventoryItem> & { id: string; name: string }): InventoryItem {
  return {
    ownerId: 'biz1',
    category: 'Víveres',
    quantity: 10,
    unit: 'Unid.',
    salePrice: 2,
    costPrice: 1.4,
    ...overrides,
  };
}

function makeIncomeTx(params: {
  id: string;
  ts: number;
  lines: Array<{ name: string; category?: string; qty: number; unit?: 'Unid.' | 'Kg' | 'Litro'; unitPrice: number }>;
}): Transaction {
  const total = params.lines.reduce((s, l) => s + l.qty * l.unitPrice, 0);
  return {
    id: params.id,
    ownerId: 'biz1',
    ts: params.ts,
    dateStr: '2026-12-15',
    timeStr: '08:30',
    description: params.lines.map((l) => `${l.name} (${l.qty})`).join(', '),
    amountUsd: +total.toFixed(2),
    amountBs: +(total * 50).toFixed(2),
    profitUsd: +(total * 0.25).toFixed(2),
    rate: 50,
    type: 'income',
    staffName: 'Admin',
    clientName: '',
    invoiceData: JSON.stringify({
      lines: params.lines.map((l) => ({
        name: l.name,
        category: l.category || 'Víveres',
        qty: l.qty,
        unit: l.unit || 'Unid.',
        unitPrice: l.unitPrice,
        subtotal: +(l.qty * l.unitPrice).toFixed(2),
      })),
    }),
  };
}

test('Module 1: detects recurring morning combinations not yet saved and ranks best-selling existing combos', () => {
  const now = new Date(2026, 11, 15, 8, 30, 0).getTime(); // 08:30 AM (Desayuno)
  const flour = makeItem({ id: 'p_harina', name: 'Harina PAN', salePrice: 1.5, costPrice: 1.1 });
  const cheese = makeItem({ id: 'p_queso', name: 'Queso Blanco', unit: 'Kg', salePrice: 7, costPrice: 5 });
  const butter = makeItem({ id: 'p_mant', name: 'Mantequilla', salePrice: 2.5, costPrice: 1.8 });

  const existingCombo: MealCombo = {
    id: 'cmb_1',
    ownerId: 'biz1',
    name: 'Combo Criollo',
    mealCategory: 'desayuno',
    active: true,
    pricingMode: 'fixed',
    fixedPriceUsd: 5.5,
    components: [
      { productId: flour.id, productName: flour.name, unit: 'Unid.', quantity: 1 },
      { productId: butter.id, productName: butter.name, unit: 'Unid.', quantity: 1 },
    ],
  };

  // Morning sales of Harina PAN + Queso Blanco (not saved as combo) and existing Combo Criollo
  const txs: Transaction[] = [
    makeIncomeTx({
      id: 'tx1',
      ts: now - 3600 * 1000,
      lines: [
        { name: 'Harina PAN', qty: 1, unitPrice: 1.5 },
        { name: 'Queso Blanco', qty: 0.5, unit: 'Kg', unitPrice: 7 },
      ],
    }),
    makeIncomeTx({
      id: 'tx2',
      ts: now - DAY_MS,
      lines: [
        { name: 'Harina PAN', qty: 2, unitPrice: 1.5 },
        { name: 'Queso Blanco', qty: 0.5, unit: 'Kg', unitPrice: 7 },
      ],
    }),
    makeIncomeTx({
      id: 'tx3',
      ts: now - 2 * DAY_MS,
      lines: [
        { name: 'Harina PAN', qty: 1, unitPrice: 1.5 },
        { name: 'Mantequilla', qty: 1, unitPrice: 2.5 },
      ],
    }),
    makeIncomeTx({
      id: 'tx4',
      ts: now - 3 * DAY_MS,
      lines: [
        { name: 'Harina PAN', qty: 1, unitPrice: 1.5 },
        { name: 'Mantequilla', qty: 1, unitPrice: 2.5 },
      ],
    }),
    makeIncomeTx({
      id: 'tx5',
      ts: now - 1800 * 1000,
      lines: [{ name: '🍱 Combo Criollo', category: 'Combo · Desayuno', qty: 2, unitPrice: 5.5 }],
    }),
  ];

  const { discoveries, comboPerformanceById } = analyzeComboPatternsAndBestSellers({
    transactions: txs,
    inventory: [flour, cheese, butter],
    combos: [existingCombo],
    nowMs: now,
  });

  // Harina PAN + Mantequilla is already saved in existingCombo, so only Harina PAN + Queso Blanco is suggested
  assert.equal(discoveries.length, 1);
  assert.equal(discoveries[0].mealCategory, 'desayuno');
  assert.equal(discoveries[0].count, 2);
  assert.deepEqual(
    discoveries[0].prefill.components.map((c) => c.productName).sort(),
    ['Harina PAN', 'Queso Blanco']
  );
  assert.equal(comboPerformanceById['cmb_1']?.isTopNow, true);
  assert.equal(comboPerformanceById['cmb_1']?.salesCount, 2);
});

test('Module 2: computes week-over-week growth restock in packs and checks against available capital', () => {
  const now = new Date(2026, 11, 15, 10, 0, 0).getTime();
  const harina = makeItem({
    id: 'p_harina',
    name: 'Harina PAN',
    quantity: 5,
    salePrice: 1.5,
    costPrice: 1.1,
    packName: 'Bulto',
    unitsPerPack: 20,
  });

  // Prev week: 10 units; This week: 16 units (+60% growth!) -> recommended >= 1 bulto (20 units, cost $22)
  const txs: Transaction[] = [
    makeIncomeTx({
      id: 'prev1',
      ts: now - 10 * DAY_MS,
      lines: [{ name: 'Harina PAN', qty: 10, unitPrice: 1.5 }],
    }),
    makeIncomeTx({
      id: 'this1',
      ts: now - 2 * DAY_MS,
      lines: [{ name: 'Harina PAN', qty: 16, unitPrice: 1.5 }],
    }),
  ];

  const ample = analyzeDemandAndRestockWithCapital({
    transactions: txs,
    inventory: [harina],
    combos: [],
    availableCapitalUsd: 100,
    nowMs: now,
  });
  assert.equal(ample.length, 1);
  assert.equal(ample[0].growthPct, 60);
  assert.equal(ample[0].capitalPermits, true);
  assert.ok(ample[0].recommendedPacks && ample[0].recommendedPacks >= 1);

  const tight = analyzeDemandAndRestockWithCapital({
    transactions: txs,
    inventory: [harina],
    combos: [],
    availableCapitalUsd: 8,
    nowMs: now,
  });
  assert.equal(tight[0].capitalPermits, false);
  assert.equal(tight[0].affordableUnits, 7); // floor(8 / 1.1) = 7
});

test('Module 3: detects slow-moving products over configurable window and unlocks capital estimates', () => {
  const now = new Date(2026, 11, 15, 11, 0, 0).getTime();
  const slowItem = makeItem({
    id: 'p_slow',
    name: 'Salsa Especial',
    quantity: 8,
    costPrice: 2.5,
    salePrice: 4,
    lastSoldTs: now - 25 * DAY_MS,
  });
  const activeItem = makeItem({
    id: 'p_fast',
    name: 'Refresco',
    quantity: 12,
    costPrice: 1,
    salePrice: 1.8,
    lastSoldTs: now - 2 * DAY_MS,
  });

  const slow21 = analyzeSlowMovingInventory({
    inventory: [slowItem, activeItem],
    transactions: [],
    slowWindowDays: 21,
    nowMs: now,
  });
  assert.equal(slow21.length, 1);
  assert.equal(slow21[0].productId, 'p_slow');
  assert.equal(slow21[0].daysWithoutSale, 25);
  assert.equal(slow21[0].lockedCapitalUsd, 20);

  // When window is widened to 30 days, 25d item is not yet flagged
  const slow30 = analyzeSlowMovingInventory({
    inventory: [slowItem, activeItem],
    transactions: [],
    slowWindowDays: 30,
    nowMs: now,
  });
  assert.equal(slow30.length, 0);
});

test('Module 4 & unified report: adapts to time-of-day operational mode habits and filters dismissed insights', () => {
  const now = new Date(2026, 11, 15, 9, 0, 0).getTime(); // 9 AM
  const profile: SmartAdminHabitProfile = {
    events: [
      { kind: 'mode', key: 'street', hour: 8, ts: now - 3 * DAY_MS },
      { kind: 'mode', key: 'street', hour: 9, ts: now - 2 * DAY_MS },
      { kind: 'mode', key: 'street', hour: 10, ts: now - 1 * DAY_MS },
    ],
    dismissedIds: {},
    slowWindowDays: 21,
    assistantCollapsed: false,
  };

  const habits = analyzeUserHabits({
    habitProfile: profile,
    currentOpMode: 'store',
    nowMs: now,
  });
  assert.equal(habits.preferredModeForHour, 'street');

  const drawer: DrawerSession = {
    id: 'drw1',
    ownerId: 'biz1',
    status: 'open',
    staffId: 'st1',
    staffName: 'Dueño',
    openedAtTs: now - 3600 * 1000,
    openedDateStr: '2026-12-15',
    openedTimeStr: '08:00',
    openingCashUsd: 80,
    openingCashBs: 500,
  };
  const cap = computeAvailableCapitalUsd({
    transactions: [],
    activeDrawerSession: drawer,
    rate: 50,
    nowMs: now,
  });
  assert.equal(cap.availableUsd, 90);

  const report1 = generateSmartAdminReport({
    transactions: [],
    inventory: [],
    combos: [],
    activeDrawerSession: drawer,
    rate: 50,
    currentOpMode: 'store',
    habitProfile: profile,
    nowMs: now,
  });
  assert.equal(report1.topInsights.length, 1);
  assert.equal(report1.topInsights[0].type, 'habit_adaptation');

  const dismissedProfile = dismissSmartAdminInsightInProfile(profile, report1.topInsights[0].id, now);
  const report2 = generateSmartAdminReport({
    transactions: [],
    inventory: [],
    combos: [],
    activeDrawerSession: drawer,
    rate: 50,
    currentOpMode: 'store',
    habitProfile: dismissedProfile,
    nowMs: now,
  });
  assert.equal(report2.topInsights.length, 0);
});

// BLOCK: SMART_ADMIN_DEMAND_AND_CAPITAL
test('Module 2 upgrade: uses bulkUnitName/unitsPerBulk/bulkCost and stockout-adjusted demand with exact Spanish insights', () => {
  const now = new Date(2026, 11, 15, 10, 0, 0).getTime();
  const arroz = makeItem({
    id: 'p_arroz',
    name: 'Arroz Blanco',
    quantity: 0, // stocked out 3 days ago after selling 12 units in 4 days
    salePrice: 1.6,
    costPrice: 1.1,
    bulkUnitName: 'Saco',
    unitsPerBulk: 24,
    bulkCost: 24, // $24 per saco (overrides costPrice * 24 = $26.40)
  });

  const txs: Transaction[] = [
    makeIncomeTx({
      id: 'prev_arroz',
      ts: now - 10 * DAY_MS,
      lines: [{ name: 'Arroz Blanco', qty: 12, unitPrice: 1.6 }],
    }),
    makeIncomeTx({
      id: 'this_arroz',
      ts: now - 3 * DAY_MS, // stocked out for 3 days -> active window 4d -> pace 21/wk (+75%)
      lines: [{ name: 'Arroz Blanco', qty: 12, unitPrice: 1.6 }],
    }),
  ];

  // Ample capital in USD + Bs drawer
  const drawerAmple: DrawerSession = {
    id: 'drw_ample',
    ownerId: 'biz1',
    status: 'open',
    staffId: 'st1',
    staffName: 'Dueño',
    openedAtTs: now - 3600 * 1000,
    openedDateStr: '2026-12-15',
    openedTimeStr: '09:00',
    openingCashUsd: 100,
    openingCashBs: 2500, // 2500 / 50 = $50 -> total $150
  };

  const reportAmple = generateSmartAdminReport({
    transactions: txs,
    inventory: [arroz],
    combos: [],
    activeDrawerSession: drawerAmple,
    rate: 50,
    currentOpMode: 'store',
    habitProfile: {
      events: [],
      dismissedIds: {},
      slowWindowDays: 21,
      assistantCollapsed: false,
    },
    nowMs: now,
  });

  assert.equal(reportAmple.availableCapitalUsd, 150);
  assert.equal(reportAmple.availableCapitalUsdPart, 100);
  assert.equal(reportAmple.availableCapitalBsPart, 2500);
  assert.equal(reportAmple.restockItems.length, 1);
  const rec = reportAmple.restockItems[0];
  assert.equal(rec.stockoutDays, 3);
  assert.equal(rec.daysRemaining, 0);
  assert.equal(rec.bulkCostUsd, 24);
  assert.ok(rec.recommendedPacks && rec.recommendedPacks >= 1);
  assert.equal(rec.packLabel, 'saco');
  assert.equal(rec.capitalPermits, true);
  assert.match(reportAmple.topInsights[0]?.message || '', /lo cubre sin problema/i);

  // Tight capital: only $30 -> if >1 saco needed, prioritizes 1 saco ($24.00)
  const reportTight = generateSmartAdminReport({
    transactions: txs,
    inventory: [arroz],
    combos: [],
    activeDrawerSession: { ...drawerAmple, openingCashUsd: 30, openingCashBs: 0 },
    rate: 50,
    currentOpMode: 'store',
    habitProfile: {
      events: [],
      dismissedIds: {},
      slowWindowDays: 21,
      assistantCollapsed: false,
    },
    nowMs: now,
  });
  const tightRec = reportTight.restockItems[0];
  assert.equal(tightRec.capitalPermits, false);
  assert.equal(tightRec.affordablePacks, 1);
  assert.match(reportTight.topInsights[0]?.message || '', /prioriza 1 saco \(\$24[.,]00\) primero/i);
});

// BLOCK: SMART_ADMIN_DEAD_STOCK_AND_PROMO
test('Module 3 upgrade: calculates trapped capital, excludes new items, pairs rescue combos, and honors restockPaused', () => {
  const now = new Date(2026, 11, 15, 11, 0, 0).getTime();

  // 14 units * $2.75 cost = $38.50 trapped capital, 22 days without sale
  const slowMustard = makeItem({
    id: 'p_mostaza',
    name: 'Mostaza Gourmet',
    category: 'Víveres',
    quantity: 14,
    costPrice: 2.75,
    salePrice: 4.0,
    createdAtTs: now - 45 * DAY_MS,
    lastSoldTs: now - 22 * DAY_MS,
  });

  // 35 days without sale -> critical severity
  const criticalVinegar = makeItem({
    id: 'p_vinagre',
    name: 'Vinagre Balsámico',
    category: 'Víveres',
    quantity: 4,
    costPrice: 3.0,
    salePrice: 4.5,
    createdAtTs: now - 60 * DAY_MS,
    lastSoldTs: now - 35 * DAY_MS,
  });

  // Brand-new product added 3 days ago with 0 sales -> MUST be excluded
  const brandNewCookie = makeItem({
    id: 'p_galleta_nueva',
    name: 'Galleta Nueva',
    category: 'Víveres',
    quantity: 20,
    costPrice: 1.0,
    salePrice: 1.5,
    createdAtTs: now - 3 * DAY_MS,
  });

  // High-velocity anchor product (also paused from restock in first pass vs active)
  const anchorHarina = makeItem({
    id: 'p_harina_fast',
    name: 'Harina PAN',
    category: 'Víveres',
    quantity: 12,
    costPrice: 1.1,
    salePrice: 1.6,
    pinnedBestSeller: true,
    createdAtTs: now - 60 * DAY_MS,
    lastSoldTs: now - 1 * DAY_MS,
  });

  // Paused item that shouldn't appear in restock suggestions
  const pausedSoda = makeItem({
    id: 'p_soda_paused',
    name: 'Refresco Lento',
    category: 'Bebidas',
    quantity: 2,
    costPrice: 0.9,
    salePrice: 1.5,
    restockPaused: true,
    restockPausedAtTs: now - 2 * DAY_MS,
  });

  const txs: Transaction[] = [
    makeIncomeTx({
      id: 'fast_1',
      ts: now - 1 * DAY_MS,
      lines: [{ name: 'Harina PAN', qty: 18, unitPrice: 1.6 }],
    }),
    makeIncomeTx({
      id: 'fast_2',
      ts: now - 9 * DAY_MS,
      lines: [{ name: 'Harina PAN', qty: 10, unitPrice: 1.6 }],
    }),
    makeIncomeTx({
      id: 'paused_old_sale',
      ts: now - 10 * DAY_MS,
      lines: [{ name: 'Refresco Lento', qty: 5, unitPrice: 1.5 }],
    }),
  ];

  const report = generateSmartAdminReport({
    transactions: txs,
    inventory: [slowMustard, criticalVinegar, brandNewCookie, anchorHarina, pausedSoda],
    combos: [],
    rate: 50,
    currentOpMode: 'store',
    habitProfile: {
      events: [],
      dismissedIds: {},
      slowWindowDays: 14,
      assistantCollapsed: false,
    },
    nowMs: now,
  });

  // Brand-new cookie excluded; slowMustard ($38.50) + criticalVinegar ($12.00) detected = $50.50
  assert.equal(report.slowProducts.length, 2);
  assert.equal(report.totalSlowLockedCapitalUsd, 50.5);

  const topSlow = report.slowProducts[0];
  assert.equal(topSlow.productId, 'p_mostaza');
  assert.equal(topSlow.lockedCapitalUsd, 38.5);
  assert.equal(topSlow.daysWithoutSale, 22);
  assert.equal(topSlow.severity, 'warning');
  assert.equal(topSlow.anchorProductId, 'p_harina_fast');
  assert.ok(topSlow.rescueComboPrefill);

  // Rescue combo protects cost (Harina cost $1.10 + Mostaza cost $2.75 = $3.85; safe >= $4.04)
  assert.ok((topSlow.rescueComboPrefill?.fixedPriceUsd || 0) >= 3.85 * 1.05 - 0.01);
  assert.equal(report.slowProducts[1].severity, 'critical');

  // Actionable Spanish advice matches expected phrasing
  const slowInsight = report.insights.find((i) => i.type === 'slow_stock');
  assert.ok(slowInsight);
  assert.match(
    slowInsight?.message || '',
    /Tienes \$38[.,]50 estancados en 14 unidades de Mostaza Gourmet \(22 días sin venderse\)\. Evita comprarlo de nuevo por ahora o ármalo en un combo gancho para recuperar capital\./i
  );

  // Paused item excluded from Shopping List restock suggestions
  assert.equal(
    report.restockItems.some((r) => r.productId === 'p_soda_paused'),
    false
  );
});

// BLOCK: TOWER_AI_HABIT_ADAPTATION
test('TOWER AI Module 4 prunes >45d events, deduplicates within 45s, and resets habits cleanly', () => {
  const now = new Date(2026, 11, 15, 9, 0, 0).getTime();
  const oldTs = now - 50 * DAY_MS;
  const freshTs = now - 2 * DAY_MS;

  const baseProfile: SmartAdminHabitProfile = {
    events: [
      { kind: 'tab', key: 'caja', hour: 9, ts: oldTs },
      { kind: 'tab', key: 'inv', hour: 9, ts: freshTs },
    ],
    dismissedIds: {
      expired_id: now - 3 * DAY_MS,
      active_id: now - 1000,
    },
    slowWindowDays: 21,
    assistantCollapsed: false,
  };

  const pruned = pruneSmartAdminHabitProfile(baseProfile, now);
  assert.equal(pruned.events.length, 1);
  assert.equal(pruned.events[0].key, 'inv');
  assert.equal(pruned.dismissedIds.expired_id, undefined);
  assert.ok(pruned.dismissedIds.active_id);

  // Deduplication within 45 seconds
  const afterFirst = appendSmartAdminHabitEvent(pruned, {
    kind: 'action',
    key: 'combos',
    ts: now,
    hour: 9,
  });
  const afterDup = appendSmartAdminHabitEvent(afterFirst, {
    kind: 'action',
    key: 'combos',
    ts: now + 20_000,
    hour: 9,
  });
  assert.equal(afterDup.events.length, 2);

  // Distinct action or >45s appends cleanly
  const afterNext = appendSmartAdminHabitEvent(afterDup, {
    kind: 'action',
    key: 'combos',
    ts: now + 60_000,
    hour: 9,
  });
  assert.equal(afterNext.events.length, 3);

  // Reset clears events & dismissed IDs while keeping preferences
  const reset = resetSmartAdminHabitsInProfile(afterNext);
  assert.equal(reset.events.length, 0);
  assert.deepEqual(reset.dismissedIds, {});
  assert.equal(reset.slowWindowDays, 21);
});

test('TOWER AI Module 4 detects peak hours, ranked quick shortcuts, and street mode suggestion', () => {
  const now = new Date(2026, 11, 15, 8, 30, 0).getTime();
  const profile: SmartAdminHabitProfile = {
    events: [
      { kind: 'mode', key: 'street', hour: 8, ts: now - 1 * DAY_MS },
      { kind: 'mode', key: 'street', hour: 9, ts: now - 2 * DAY_MS },
      { kind: 'mode', key: 'street', hour: 10, ts: now - 3 * DAY_MS },
      { kind: 'action', key: 'route_loadout', hour: 8, ts: now - 1 * DAY_MS },
      { kind: 'action', key: 'route_loadout', hour: 8, ts: now - 2 * DAY_MS },
      { kind: 'tab', key: 'fia', hour: 8, ts: now - 1 * DAY_MS },
      { kind: 'action', key: 'combos', hour: 9, ts: now - 1 * DAY_MS },
    ],
    dismissedIds: {},
    slowWindowDays: 21,
    assistantCollapsed: false,
  };

  const txs: Transaction[] = [
    makeIncomeTx({
      id: 'tx_peak_1',
      ts: new Date(2026, 11, 14, 9, 15, 0).getTime(),
      lines: [{ name: 'Harina PAN', qty: 2, unitPrice: 1.5 }],
    }),
    makeIncomeTx({
      id: 'tx_peak_2',
      ts: new Date(2026, 11, 13, 10, 10, 0).getTime(),
      lines: [{ name: 'Harina PAN', qty: 2, unitPrice: 1.5 }],
    }),
  ];

  const habits = analyzeUserHabits({
    habitProfile: profile,
    currentOpMode: 'store',
    transactions: txs,
    hasRestockItems: true,
    hasSlowProducts: false,
    nowMs: now,
  });

  assert.equal(habits.preferredModeForHour, 'street');
  assert.equal(habits.preferredModeLabelForSlot, 'Ambulante / Ruta / Puesto Comercial');
  assert.equal(habits.peakHoursLabel, '08:00–11:00');
  assert.equal(habits.quickShortcuts[0].id, 'route_loadout');
  assert.ok(habits.quickShortcuts.some((s) => s.id === 'fia'));

  const report = generateSmartAdminReport({
    transactions: txs,
    inventory: [],
    combos: [],
    rate: 50,
    currentOpMode: 'store',
    habitProfile: profile,
    nowMs: now,
  });

  const habitInsight = report.insights.find((i) => i.type === 'habit_adaptation');
  assert.ok(habitInsight);
  assert.equal(habitInsight?.badge, 'Rutina TORRE IA');
  assert.equal(habitInsight?.primaryActionKind, 'switch_mode');
  assert.equal(habitInsight?.secondaryActionKind, 'open_route_loadout');
  assert.match(habitInsight?.message || '', /Puesto Comercial/i);
});

test('TOWER AI Daily Executive Pulse compares today pace vs usual average and surfaces #1 priority', () => {
  const now = new Date(2026, 11, 15, 14, 0, 0).getTime();
  const txs: Transaction[] = [
    // Past 2 days averaged $40/day
    makeIncomeTx({
      id: 'd1',
      ts: new Date(2026, 11, 13, 11, 0, 0).getTime(),
      lines: [{ name: 'Queso', qty: 4, unitPrice: 10 }],
    }),
    makeIncomeTx({
      id: 'd2',
      ts: new Date(2026, 11, 14, 15, 0, 0).getTime(),
      lines: [{ name: 'Queso', qty: 4, unitPrice: 10 }],
    }),
    // Today already $60 (+50% above $40 avg)
    makeIncomeTx({
      id: 'today_1',
      ts: new Date(2026, 11, 15, 11, 30, 0).getTime(),
      lines: [{ name: 'Queso', qty: 6, unitPrice: 10 }],
    }),
  ];

  const pulse = buildTowerAiDailyPulse({
    transactions: txs,
    prioritizedInsights: [
      {
        id: 'restock_1',
        type: 'restock_capital',
        priority: 95,
        badge: 'Compra y Capital',
        title: 'Reposición sugerida: Queso',
        message: 'Reponer queso',
        accentTone: 'emerald',
        primaryActionKind: 'open_restock_list',
        restockItem: {
          productId: 'p_queso',
          productName: 'Queso',
          unit: 'Kg',
          currentStock: 1,
          thisWeekSold: 14,
          prevWeekSold: 10,
          growthPct: 40,
          dailyVelocity: 2,
          daysRemaining: 0.5,
          stockoutDays: 0,
          recommendedUnits: 12,
          unitCostUsd: 6,
          qtyLabel: '12 Kg',
          estimatedCostUsd: 72,
          costIsEstimated: false,
          affordableUnits: 12,
          capitalPermits: true,
          priorityScore: 95,
        },
      },
    ],
    peakHoursLabel: '11:00–14:00',
    timeSlotLabel: 'tarde',
    preferredModeForSlot: 'store',
    preferredModeLabelForSlot: 'Local / Negocio / Abasto',
    nowMs: now,
  });

  assert.equal(pulse.todaySalesUsd, 60);
  assert.equal(pulse.usualDailyAvgUsd, 40);
  assert.equal(pulse.paceDeltaPct, 50);
  assert.equal(pulse.paceStatus, 'above');
  assert.match(pulse.paceSummaryLine, /\+50%/);
  assert.match(pulse.topPriorityLabel, /Reponer Queso/i);
  assert.equal(pulse.topPriorityActionKind, 'open_restock_list');
  assert.equal(pulse.peakHoursLabel, '11:00–14:00');
});

// BLOCK: TOWER_AI_COMBO_NAMES & // BLOCK: TOWER_AI_ADMIN_GUIDE
test('TORRE IA generates natural moment-of-day combo names and editable discovery prefills', () => {
  assert.equal(
    buildNaturalTowerAiComboName({ mealCategory: 'desayuno', avgHour: 8 }),
    'Combo para el Desayuno'
  );
  assert.equal(
    buildNaturalTowerAiComboName({ mealCategory: 'almuerzo', avgHour: 13 }),
    'Combo para el Almuerzo'
  );
  assert.equal(
    buildNaturalTowerAiComboName({ mealCategory: 'almuerzo', avgHour: 16 }),
    'Combo merienda de la tarde'
  );
  assert.equal(
    buildNaturalTowerAiComboName({ mealCategory: 'cena', avgHour: 19 }),
    'Combo de la cena'
  );
  assert.equal(
    buildNaturalTowerAiComboName({ mealCategory: 'cena', avgHour: 22 }),
    'Gusto de la noche'
  );

  // Deduplication if base name already exists
  const used = new Set(['combo para el desayuno']);
  assert.equal(
    buildNaturalTowerAiComboName({
      mealCategory: 'desayuno',
      avgHour: 9,
      existingNames: used,
      productNames: ['Harina PAN', 'Queso'],
    }),
    'Combo para el Desayuno · Harina'
  );
});

test('TORRE IA surfaces practical store-manager advice (sencillo, restock scaling, capital recovery) and Guía Administrativa sections', () => {
  assert.equal(TOWER_AI_ADMIN_GUIDE_SECTIONS.length, 4);
  assert.deepEqual(
    TOWER_AI_ADMIN_GUIDE_SECTIONS.map((s) => s.id),
    ['cash', 'restock', 'capital', 'sales']
  );

  const now = new Date(2026, 11, 15, 10, 0, 0).getTime();
  const fastHarina = makeItem({
    id: 'p_harina_bulk',
    name: 'Harina PAN',
    quantity: 4,
    salePrice: 1.5,
    costPrice: 1.1,
    bulkUnitName: 'Bulto',
    unitsPerBulk: 20,
    bulkCost: 22,
  });
  const slowMustard = makeItem({
    id: 'p_mostaza_lenta',
    name: 'Mostaza Lenta',
    quantity: 10,
    salePrice: 4,
    costPrice: 2.5,
    createdAtTs: now - 40 * DAY_MS,
    lastSoldTs: now - 25 * DAY_MS,
  });

  const txs: Transaction[] = [
    makeIncomeTx({
      id: 'h_fast_1',
      ts: now - 2 * DAY_MS,
      lines: [{ name: 'Harina PAN', qty: 20, unitPrice: 1.5 }],
    }),
  ];

  // Low cash drawer triggers cash/sencillo advice + fast-seller bulk scaling + slow cutback
  const lowDrawer: DrawerSession = {
    id: 'drw_low',
    ownerId: 'biz1',
    status: 'open',
    staffId: 'st1',
    staffName: 'Dueño',
    openedAtTs: now - 3600 * 1000,
    openedDateStr: '2026-12-15',
    openedTimeStr: '08:00',
    openingCashUsd: 5,
    openingCashBs: 100,
  };

  const report = generateSmartAdminReport({
    transactions: txs,
    inventory: [fastHarina, slowMustard],
    combos: [],
    activeDrawerSession: lowDrawer,
    rate: 50,
    currentOpMode: 'store',
    habitProfile: {
      events: [],
      dismissedIds: {},
      slowWindowDays: 21,
      assistantCollapsed: false,
    },
    nowMs: now,
  });

  const cashAdvice = report.insights.find((i) => i.id === 'admin_cash_sencillo');
  assert.ok(cashAdvice);
  assert.equal(cashAdvice?.primaryActionKind, 'open_admin_guide');
  assert.equal(cashAdvice?.adminGuideSection, 'cash');
  assert.match(cashAdvice?.message || '', /cambio|sencillo/i);

  const scaleAdvice = report.insights.find((i) => i.id === 'admin_scale_p_harina_bulk');
  assert.ok(scaleAdvice);
  assert.equal(scaleAdvice?.primaryActionKind, 'open_admin_guide');
  assert.equal(scaleAdvice?.adminGuideSection, 'restock');
  assert.match(scaleAdvice?.message || '', /subir el próximo pedido/i);
  assert.match(scaleAdvice?.message || '', /recorta pedidos de Mostaza Lenta/i);
});

// BLOCK: TOWER_AI_INTERACTIVE_GUIDE
test('TORRE IA Interactive Guide classifies natural Spanish store-owner queries accurately', () => {
  assert.equal(detectTowerAiGuideIntent('Voy a la capital, ¿qué me recomiendas comprar?'), 'restock_trip');
  assert.equal(detectTowerAiGuideIntent('🛒 Voy a comprar / ir a la capital: ¿qué llevo?'), 'restock_trip');
  assert.equal(detectTowerAiGuideIntent('🛑 ¿Qué productos debo dejar de comprar?'), 'stop_buying');
  assert.equal(detectTowerAiGuideIntent('🎁 Ármame un combo con lo que poco se vende'), 'slow_combo');
  assert.equal(detectTowerAiGuideIntent('💵 Revisar caja, sencillo y prioridad de hoy'), 'cash_ops');
  assert.equal(detectTowerAiGuideIntent('Hola TORRE IA'), 'general');
});

test('TORRE IA Interactive Guide answers trip restock, rescue combo, stop buying, cash/sencillo, and fallback using live data', () => {
  const now = new Date(2026, 11, 15, 8, 45, 0).getTime(); // 08:45 AM -> Desayuno

  const harina = makeItem({
    id: 'p_harina',
    name: 'Harina PAN',
    quantity: 3, // ~1.5 days remaining at 2/day
    salePrice: 1.5,
    costPrice: 1.1,
    bulkUnitName: 'Bulto',
    unitsPerBulk: 20,
    bulkCost: 21,
    pinnedBestSeller: true,
    createdAtTs: now - 60 * DAY_MS,
    lastSoldTs: now - 1 * DAY_MS,
  });

  const cafe = makeItem({
    id: 'p_cafe',
    name: 'Café Molido',
    quantity: 0, // out of stock
    salePrice: 3.5,
    costPrice: 2.4,
    createdAtTs: now - 45 * DAY_MS,
    lastSoldTs: now - 1 * DAY_MS,
  });

  const mostaza = makeItem({
    id: 'p_mostaza',
    name: 'Mostaza Gourmet',
    quantity: 10,
    salePrice: 4.0,
    costPrice: 2.5,
    createdAtTs: now - 45 * DAY_MS,
    lastSoldTs: now - 25 * DAY_MS,
  });

  const txs: Transaction[] = [
    makeIncomeTx({
      id: 'tx_h_prev',
      ts: now - 10 * DAY_MS,
      lines: [{ name: 'Harina PAN', qty: 10, unitPrice: 1.5 }],
    }),
    makeIncomeTx({
      id: 'tx_h_this',
      ts: now - 1 * DAY_MS,
      lines: [{ name: 'Harina PAN', qty: 20, unitPrice: 1.5 }],
    }),
    makeIncomeTx({
      id: 'tx_c_this',
      ts: now - 1 * DAY_MS,
      lines: [{ name: 'Café Molido', qty: 8, unitPrice: 3.5 }],
    }),
    makeIncomeTx({
      id: 'tx_today',
      ts: new Date(2026, 11, 15, 8, 15, 0).getTime(),
      lines: [{ name: 'Harina PAN', qty: 4, unitPrice: 1.5 }],
    }),
  ];

  const drawer: DrawerSession = {
    id: 'drw_guide',
    ownerId: 'biz1',
    status: 'open',
    staffId: 'st1',
    staffName: 'Dueño',
    openedAtTs: now - 3600 * 1000,
    openedDateStr: '2026-12-15',
    openedTimeStr: '07:30',
    openingCashUsd: 12,
    openingCashBs: 200, // low sencillo in USD & Bs
  };

  const report = generateSmartAdminReport({
    transactions: txs,
    inventory: [harina, cafe, mostaza],
    combos: [],
    activeDrawerSession: drawer,
    rate: 50,
    currentOpMode: 'store',
    habitProfile: {
      events: [],
      dismissedIds: {},
      slowWindowDays: 21,
      assistantCollapsed: false,
    },
    nowMs: now,
  });

  const ctx = {
    report,
    inventory: [harina, cafe, mostaza],
    combos: [],
    businessName: 'Abasto El Sol',
    rate: 50,
    nowMs: now,
  };

  // 1. Trip / Restock intent
  const tripReply = askTowerAiGuide('Voy a la capital, ¿qué compro?', ctx);
  assert.equal(tripReply.intent, 'restock_trip');
  assert.ok(tripReply.bullets.some((b) => /Harina PAN/i.test(b)));
  assert.ok(tripReply.bullets.some((b) => /Café Molido/i.test(b)));
  assert.ok(tripReply.bullets.some((b) => /No reponer en este viaje.*Mostaza Gourmet/i.test(b)));
  assert.ok(tripReply.highlightBox && /capital en caja/i.test(tripReply.highlightBox));
  const copyAction = tripReply.actions.find((a) => a.kind === 'copy_shopping_list');
  assert.ok(copyAction);
  assert.match(copyAction?.copyText || '', /LISTA DE COMPRA PARA EL VIAJE — Abasto El Sol/);

  // 2. Slow-moving rescue combo intent (08:45 AM -> natural "Combo para el Desayuno")
  const comboReply = askTowerAiGuide('Ármame un combo con lo que poco se vende', ctx);
  assert.equal(comboReply.intent, 'slow_combo');
  const createComboAction = comboReply.actions.find((a) => a.kind === 'create_combo');
  assert.ok(createComboAction?.comboPrefill);
  assert.equal(createComboAction?.comboPrefill?.name, 'Combo para el Desayuno · Mostaza');
  assert.ok(
    createComboAction?.comboPrefill?.components.some((c) => c.productId === 'p_mostaza')
  );
  assert.ok(comboReply.actions.some((a) => a.kind === 'apply_discount'));

  // 3. Stop-buying intent
  const stopReply = askTowerAiGuide('¿Qué productos debo dejar de comprar?', ctx);
  assert.equal(stopReply.intent, 'stop_buying');
  assert.ok(stopReply.bullets.some((b) => /Mostaza Gourmet/i.test(b)));
  assert.ok(stopReply.actions.some((a) => a.kind === 'open_slow_stock_list'));

  // 4. Cash / sencillo & daily priority intent
  const cashReply = askTowerAiGuide('Revisar caja, sencillo y prioridad de hoy', ctx);
  assert.equal(cashReply.intent, 'cash_ops');
  assert.ok(cashReply.bullets.some((b) => /sencillo/i.test(b)));
  assert.ok(cashReply.actions.some((a) => a.kind === 'go_to_caja'));

  // 5. General fallback
  const generalReply = askTowerAiGuide('resumen', ctx);
  assert.equal(generalReply.intent, 'general');
  assert.ok(generalReply.followUpPrompts.length >= 3);
});

test('TOWER_AI_DATA_AUDITOR detects actionable catalog errors and clean baseline', () => {
  const dirtyInventory: InventoryItem[] = [
    makeItem({ id: 'p_neg', name: 'Refresco 2L', quantity: -3, salePrice: 2.5, costPrice: 1.5 }),
    makeItem({ id: 'p_zero', name: 'Sal 1Kg', quantity: 10, salePrice: 0, costPrice: 0.5 }),
    makeItem({ id: 'p_loss', name: 'Aceite 1L', quantity: 8, salePrice: 2.0, costPrice: 2.4 }),
    makeItem({
      id: 'p_cig',
      name: 'Cigarros Consul',
      quantity: 25,
      unit: 'Unid.',
      salePrice: 0.25,
      costPrice: 0.15,
      microRetailEnabled: true,
      unitsPerPack: 20,
      packPrice: 6.0, // > 20 * 0.25 ($5.00)
      openPackUnits: 22, // >= unitsPerPack (20)
    }),
    makeItem({
      id: 'p_bulk',
      name: 'Arroz Blanco',
      quantity: 24,
      salePrice: 1.5,
      costPrice: 1.0,
      unitsPerBulk: 12,
      bulkCost: 30, // expected 12, huge mismatch
    }),
    makeItem({ id: 'p_dup1', name: 'Pan Canilla', quantity: 5, salePrice: 0.8, costPrice: 0.4 }),
    makeItem({ id: 'p_dup2', name: 'pan canilla', quantity: 4, salePrice: 0.8, costPrice: 0.4 }),
  ];

  const issues = auditBusinessDataErrors({ inventory: dirtyInventory, rate: 55 });
  assert.ok(issues.some((i) => i.kind === 'negative_stock' && i.productId === 'p_neg'));
  assert.ok(issues.some((i) => i.kind === 'missing_sale_price' && i.productId === 'p_zero'));
  assert.ok(issues.some((i) => i.kind === 'selling_at_loss' && i.productId === 'p_loss'));
  assert.ok(
    issues.some(
      (i) =>
        i.kind === 'invalid_micro_retail_open' &&
        i.productId === 'p_cig' &&
        i.suggestedNumber === 2
    )
  );
  assert.ok(issues.some((i) => i.kind === 'overpriced_pack' && i.productId === 'p_cig'));
  assert.ok(
    issues.some(
      (i) =>
        i.kind === 'invalid_bulk_cost_ratio' &&
        i.productId === 'p_bulk' &&
        i.suggestedNumber === 12
    )
  );
  assert.ok(issues.some((i) => i.kind === 'duplicate_product_name'));

  // Invalid exchange rate detected too
  const badRateIssues = auditBusinessDataErrors({ inventory: [], rate: 0 });
  assert.equal(badRateIssues[0]?.kind, 'invalid_exchange_rate');

  // Healthy catalog produces 0 issues
  const cleanInventory: InventoryItem[] = [
    makeItem({ id: 'p_ok1', name: 'Harina PAN', quantity: 20, salePrice: 1.4, costPrice: 0.95 }),
    makeItem({
      id: 'p_ok2',
      name: 'Belmont 20',
      quantity: 35,
      salePrice: 0.25,
      costPrice: 0.14,
      microRetailEnabled: true,
      unitsPerPack: 20,
      packPrice: 4.5,
      openPackUnits: 15,
    }),
  ];
  assert.equal(auditBusinessDataErrors({ inventory: cleanInventory, rate: 55 }).length, 0);

  // generateSmartAdminReport emits data_audit insight when dirty
  const report = generateSmartAdminReport({
    transactions: [],
    inventory: dirtyInventory,
    combos: [],
    rate: 55,
    currentOpMode: 'store',
    habitProfile: DEFAULT_EMPTY_PROFILE,
  });
  assert.ok(report.dataIssues.length >= 6);
  const auditInsight = report.insights.find((ins) => ins.type === 'data_audit');
  assert.ok(auditInsight);
  assert.equal(auditInsight?.primaryActionKind, 'open_data_auditor');
});

const DEFAULT_EMPTY_PROFILE: SmartAdminHabitProfile = {
  events: [],
  dismissedIds: {},
  slowWindowDays: 21,
  assistantCollapsed: false,
};

test('TOWER_AI_APP_TUTOR and APP_UPDATE_GUIDE intents answer step-by-step in Spanish', () => {
  assert.ok(TOWER_AI_APP_LESSONS.length >= 5);
  assert.equal(detectTowerAiGuideIntent('¿Cómo vendo cigarros sueltos y cajetillas?'), 'app_tutorial');
  assert.equal(detectTowerAiGuideIntent('Revisar y corregir errores en mis datos'), 'data_audit');
  assert.equal(detectTowerAiGuideIntent('Cómo actualizar la app sin perder datos'), 'app_update');

  const baseInv: InventoryItem[] = [
    makeItem({ id: 'p_err', name: 'Café Molido', quantity: -2, salePrice: 4, costPrice: 2.5 }),
  ];
  const report = generateSmartAdminReport({
    transactions: [],
    inventory: baseInv,
    combos: [],
    rate: 55,
    currentOpMode: 'store',
    habitProfile: DEFAULT_EMPTY_PROFILE,
  });

  const tutorReply = askTowerAiGuide('¿Cómo vendo unidades sueltas y cajetillas?', {
    report,
    inventory: baseInv,
    businessName: 'Bodega Test',
    rate: 55,
  });
  assert.equal(tutorReply.intent, 'app_tutorial');
  assert.ok(tutorReply.bullets.length >= 3);
  assert.ok(tutorReply.actions.some((a) => a.kind === 'go_to_inventarios'));

  const auditReply = askTowerAiGuide('Revisar errores en mis datos', {
    report,
    inventory: baseInv,
    businessName: 'Bodega Test',
    rate: 55,
  });
  assert.equal(auditReply.intent, 'data_audit');
  assert.ok(auditReply.bullets.some((b) => /Café Molido/i.test(b)));
  assert.ok(auditReply.actions.some((a) => a.kind === 'open_data_auditor'));

  const updateReply = askTowerAiGuide('Cómo actualizar la app sin perder datos', {
    report,
    inventory: baseInv,
    businessName: 'Bodega Test',
    rate: 55,
  });
  assert.equal(updateReply.intent, 'app_update');
  assert.ok(updateReply.bullets.some((b) => /Paso 1/i.test(b)));
  assert.ok(updateReply.actions.some((a) => a.kind === 'open_update_guide'));
});




