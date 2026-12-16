// BLOCK: SMART_ADMIN_ENGINE
import {
  CapitalMovement,
  DrawerSession,
  InventoryItem,
  MealCombo,
  MealComboCategory,
  MealComboComponent,
  OperationalMode,
  SmartAdminComboPerformance,
  SmartAdminComboPrefill,
  SmartAdminHabitEvent,
  SmartAdminHabitProfile,
  SmartAdminInsight,
  SmartAdminRestockItem,
  SmartAdminSlowProduct,
  TowerAiDailyPulse,
  TowerAiQuickShortcut,
  Transaction,
  UnitType,
} from '../types';
import { computeCapitalSummary } from './block6Logic';
import {
  getMealCategoryLabel,
  getSuggestedMealCategoryForHour,
  roundMoney,
  roundQty,
} from './comboLogic';
import { formatNum, formatUsd } from './format';
import { computeDrawerExpectation, parseInvoiceMetadata } from './invoiceUtils';

const DAY_MS = 86400000;
const DISMISS_TTL_MS = 24 * 60 * 60 * 1000;
const HABIT_RETENTION_MS = 45 * DAY_MS;
const MAX_HABIT_EVENTS = 200;
const HABIT_STORAGE_PREFIX = 'mi_negocio_smart_admin_v1_';
const HABIT_IDB_NAME = 'mi_negocio_tower_ai_habits_db';
const HABIT_IDB_STORE = 'profiles';

const WEEKDAY_LABELS_ES = [
  'domingos',
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábados',
];

export interface SmartAdminReport {
  availableCapitalUsd: number;
  availableCapitalUsdPart: number;
  availableCapitalBsPart: number;
  capitalSourceLabel: string;
  insights: SmartAdminInsight[];
  topInsights: SmartAdminInsight[];
  totalActiveInsights: number;
  restockItems: SmartAdminRestockItem[];
  slowProducts: SmartAdminSlowProduct[];
  // BLOCK: SMART_ADMIN_DEAD_STOCK_AND_PROMO
  totalSlowLockedCapitalUsd: number;
  comboDiscoveries: Array<{
    key: string;
    mealCategory: MealComboCategory;
    count: number;
    prefill: SmartAdminComboPrefill;
  }>;
  comboPerformanceById: Record<string, SmartAdminComboPerformance>;
  preferredModeForHour: OperationalMode | null;
  preferredActionsForHour: string[];
  // BLOCK: TOWER_AI_HABIT_ADAPTATION
  quickShortcuts: TowerAiQuickShortcut[];
  dailyPulse: TowerAiDailyPulse;
  slowWindowDays: number;
}

export const EMPTY_DAILY_PULSE: TowerAiDailyPulse = {
  todaySalesUsd: 0,
  todayTxCount: 0,
  usualDailyAvgUsd: 0,
  paceDeltaPct: null,
  paceStatus: 'no_baseline',
  paceSummaryLine: 'Listo para monitorear tu jornada de hoy.',
  topPriorityLabel: 'Operación al día',
  peakHoursLabel: null,
  timeSlotLabel: 'mañana',
  preferredModeForSlot: null,
  preferredModeLabelForSlot: null,
};

export const EMPTY_SMART_ADMIN_REPORT: SmartAdminReport = {
  availableCapitalUsd: 0,
  availableCapitalUsdPart: 0,
  availableCapitalBsPart: 0,
  capitalSourceLabel: 'Sin datos',
  insights: [],
  topInsights: [],
  totalActiveInsights: 0,
  restockItems: [],
  slowProducts: [],
  totalSlowLockedCapitalUsd: 0,
  comboDiscoveries: [],
  comboPerformanceById: {},
  preferredModeForHour: null,
  preferredActionsForHour: [],
  quickShortcuts: [],
  dailyPulse: EMPTY_DAILY_PULSE,
  slowWindowDays: 21,
};

const DEFAULT_HABIT_PROFILE: SmartAdminHabitProfile = {
  events: [],
  dismissedIds: {},
  slowWindowDays: 21,
  assistantCollapsed: false,
};

// BLOCK: TOWER_AI_HABIT_ADAPTATION
function getHabitStorageKey(scopeKey: string): string {
  const clean = (scopeKey || 'default').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${HABIT_STORAGE_PREFIX}${clean}`;
}

export function pruneSmartAdminHabitProfile(
  profile: SmartAdminHabitProfile,
  nowMs = Date.now()
): SmartAdminHabitProfile {
  const minEventTs = nowMs - HABIT_RETENTION_MS;
  const prunedEvents = (profile.events || [])
    .filter(
      (e) =>
        e &&
        (e.kind === 'mode' || e.kind === 'tab' || e.kind === 'action') &&
        typeof e.key === 'string' &&
        typeof e.hour === 'number' &&
        typeof e.ts === 'number' &&
        e.ts >= minEventTs
    )
    .slice(-MAX_HABIT_EVENTS);

  const dismissedIds: Record<string, number> = {};
  for (const [k, v] of Object.entries(profile.dismissedIds || {})) {
    if (typeof v === 'number' && nowMs - v < DISMISS_TTL_MS) {
      dismissedIds[k] = v;
    }
  }

  const slowWindowDays =
    typeof profile.slowWindowDays === 'number' &&
    profile.slowWindowDays >= 7 &&
    profile.slowWindowDays <= 60
      ? Math.round(profile.slowWindowDays)
      : 21;

  return {
    events: prunedEvents,
    dismissedIds,
    slowWindowDays,
    assistantCollapsed: Boolean(profile.assistantCollapsed),
  };
}

function openHabitsIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(HABIT_IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(HABIT_IDB_STORE)) {
        db.createObjectStore(HABIT_IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IDB error'));
  });
}

async function writeHabitsToIdb(
  scopeKey: string,
  profile: SmartAdminHabitProfile
): Promise<void> {
  try {
    const db = await openHabitsIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(HABIT_IDB_STORE, 'readwrite');
      const store = tx.objectStore(HABIT_IDB_STORE);
      const req = store.put(profile, getHabitStorageKey(scopeKey));
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
  } catch {
    // ignore non-browser or quota issues
  }
}

export async function hydrateSmartAdminHabitsFromIdb(
  scopeKey: string
): Promise<SmartAdminHabitProfile | null> {
  try {
    const db = await openHabitsIdb();
    const data = await new Promise<Partial<SmartAdminHabitProfile> | undefined>((resolve, reject) => {
      const tx = db.transaction(HABIT_IDB_STORE, 'readonly');
      const store = tx.objectStore(HABIT_IDB_STORE);
      const req = store.get(getHabitStorageKey(scopeKey));
      req.onsuccess = () => resolve(req.result as Partial<SmartAdminHabitProfile> | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (!data || typeof data !== 'object') return null;
    const cleaned = pruneSmartAdminHabitProfile({
      events: Array.isArray(data.events) ? data.events : [],
      dismissedIds: data.dismissedIds || {},
      slowWindowDays: data.slowWindowDays ?? 21,
      assistantCollapsed: Boolean(data.assistantCollapsed),
    });
    saveSmartAdminHabits(scopeKey, cleaned);
    return cleaned;
  } catch {
    return null;
  }
}

export function loadSmartAdminHabits(scopeKey: string): SmartAdminHabitProfile {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_HABIT_PROFILE };
    const raw = localStorage.getItem(getHabitStorageKey(scopeKey));
    if (!raw) return { ...DEFAULT_HABIT_PROFILE };
    const parsed = JSON.parse(raw) as Partial<SmartAdminHabitProfile>;
    return pruneSmartAdminHabitProfile({
      events: Array.isArray(parsed.events) ? parsed.events : [],
      dismissedIds: parsed.dismissedIds || {},
      slowWindowDays: parsed.slowWindowDays ?? 21,
      assistantCollapsed: Boolean(parsed.assistantCollapsed),
    });
  } catch {
    return { ...DEFAULT_HABIT_PROFILE };
  }
}

export function saveSmartAdminHabits(scopeKey: string, profile: SmartAdminHabitProfile): void {
  const pruned = pruneSmartAdminHabitProfile(profile);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(getHabitStorageKey(scopeKey), JSON.stringify(pruned));
    }
  } catch {
    // ignore quota errors
  }
  void writeHabitsToIdb(scopeKey, pruned);
}

export function resetSmartAdminHabitsInProfile(
  profile: SmartAdminHabitProfile
): SmartAdminHabitProfile {
  return {
    ...profile,
    events: [],
    dismissedIds: {},
  };
}

export function appendSmartAdminHabitEvent(
  profile: SmartAdminHabitProfile,
  event: Omit<SmartAdminHabitEvent, 'hour' | 'ts'> & { hour?: number; ts?: number }
): SmartAdminHabitProfile {
  const ts = event.ts ?? Date.now();
  const hour = event.hour ?? new Date(ts).getHours();
  const last = profile.events[profile.events.length - 1];
  // Deduplicate rapid identical events within 45s so tiny storage stays clean
  if (
    last &&
    last.kind === event.kind &&
    last.key === event.key &&
    Math.abs(ts - last.ts) < 45000
  ) {
    return profile;
  }
  const nextEvent: SmartAdminHabitEvent = {
    kind: event.kind,
    key: event.key,
    hour,
    ts,
  };
  return pruneSmartAdminHabitProfile(
    {
      ...profile,
      events: [...profile.events, nextEvent],
    },
    ts
  );
}

export function dismissSmartAdminInsightInProfile(
  profile: SmartAdminHabitProfile,
  insightId: string,
  nowMs = Date.now()
): SmartAdminHabitProfile {
  return {
    ...profile,
    dismissedIds: {
      ...profile.dismissedIds,
      [insightId]: nowMs,
    },
  };
}

export function resetDismissedSmartAdminInsights(
  profile: SmartAdminHabitProfile
): SmartAdminHabitProfile {
  return {
    ...profile,
    dismissedIds: {},
  };
}

function normalizeProductName(raw: string): string {
  return raw
    .replace(/^🍱\s*/u, '')
    .replace(/^❓\s*/u, '')
    .replace(/\s*\[Mayor\]$/i, '')
    .replace(/\s*\[-[^\]]+desc\.\]$/i, '')
    .trim()
    .toLowerCase();
}

function getTimeWindowPhrase(category: MealComboCategory): string {
  if (category === 'desayuno') return 'en las mañanas';
  if (category === 'almuerzo') return 'al mediodía / tarde';
  if (category === 'cena') return 'en las noches';
  return 'con frecuencia';
}

function getWindowSlotFromHour(hour: number): 'morning' | 'midday' | 'evening' {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'midday';
  return 'evening';
}

function buildInventoryLookup(inventory: InventoryItem[]) {
  const byId = new Map<string, InventoryItem>();
  const byNormName = new Map<string, InventoryItem>();
  for (const item of inventory) {
    byId.set(item.id, item);
    const norm = item.name.trim().toLowerCase();
    if (norm && !byNormName.has(norm)) {
      byNormName.set(norm, item);
    }
  }
  return { byId, byNormName };
}

function extractParsedLinesFromTx(
  tx: Transaction,
  inventory: InventoryItem[],
  combos: MealCombo[]
): Array<{
  inventoryItem?: InventoryItem;
  combo?: MealCombo;
  name: string;
  qty: number;
  unit: UnitType;
}> {
  const { byId, byNormName } = buildInventoryLookup(inventory);
  const comboByNormName = new Map<string, MealCombo>();
  for (const c of combos) {
    comboByNormName.set(c.name.trim().toLowerCase(), c);
  }

  const meta = parseInvoiceMetadata(tx.invoiceData);
  const out: Array<{
    inventoryItem?: InventoryItem;
    combo?: MealCombo;
    name: string;
    qty: number;
    unit: UnitType;
  }> = [];

  if (meta && Array.isArray(meta.lines) && meta.lines.length > 0) {
    for (const line of meta.lines) {
      const cleanName = (line.name || '').trim();
      const norm = normalizeProductName(cleanName);
      const isComboLine =
        cleanName.startsWith('🍱') ||
        (line.category || '').toLowerCase().startsWith('combo') ||
        comboByNormName.has(norm);

      if (isComboLine) {
        const matchedCombo = comboByNormName.get(norm);
        out.push({
          combo: matchedCombo,
          name: cleanName.replace(/^🍱\s*/u, ''),
          qty: Math.max(0, Number(line.qty) || 1),
          unit: line.unit || 'Unid.',
        });
        continue;
      }

      const rawProdId = (line as { productId?: string }).productId;
      const inv = (rawProdId ? byId.get(rawProdId) : undefined) || byNormName.get(norm);
      if (inv) {
        out.push({
          inventoryItem: inv,
          name: inv.name,
          qty: Math.max(0, Number(line.qty) || 1),
          unit: line.unit || inv.unit,
        });
      }
    }
    return out;
  }

  // Fallback for legacy/simple transactions without structured lines: inspect description fragments
  const desc = (tx.description || '').replace(/^👤[^:]+:\s*/, '');
  const parts = desc.split(/,\s*(?=[A-Za-zÁÉÍÓÚÑñ🍱])/);
  for (const part of parts) {
    const parenIdx = part.indexOf('(');
    const rawTitle = (parenIdx >= 0 ? part.slice(0, parenIdx) : part).trim();
    const norm = normalizeProductName(rawTitle);
    if (!norm) continue;
    if (rawTitle.startsWith('🍱') || comboByNormName.has(norm)) {
      const matchedCombo = comboByNormName.get(norm);
      const qtyMatch = part.match(/\(([0-9]+(?:[.,][0-9]+)?)/);
      const qty = qtyMatch ? Number(qtyMatch[1].replace(',', '.')) || 1 : 1;
      out.push({
        combo: matchedCombo,
        name: rawTitle.replace(/^🍱\s*/u, ''),
        qty,
        unit: 'Unid.',
      });
      continue;
    }
    const inv = byNormName.get(norm);
    if (inv) {
      const qtyMatch = part.match(/\(([0-9]+(?:[.,][0-9]+)?)/);
      const qty = qtyMatch ? Number(qtyMatch[1].replace(',', '.')) || 1 : 1;
      out.push({
        inventoryItem: inv,
        name: inv.name,
        qty,
        unit: inv.unit,
      });
    }
  }
  return out;
}

// BLOCK: SMART_ADMIN_DEMAND_AND_CAPITAL
function pluralizeBulkEs(singular: string, count: number): string {
  const clean = (singular || 'bulto').trim().toLowerCase();
  if (count === 1) return clean;
  if (clean.endsWith('s')) return clean;
  if (/[aeiouáéíóú]$/i.test(clean)) return `${clean}s`;
  return `${clean}es`;
}

/**
 * Estimates available cash / liquid capital in USD (plus USD & Bs breakdown)
 * from active drawer session, closed drawer handoff, capital injections/withdrawals,
 * and recent cash transactions.
 */
export function computeAvailableCapitalUsd(params: {
  transactions: Transaction[];
  activeDrawerSession?: DrawerSession | null;
  latestDrawerSession?: DrawerSession | null;
  capitalMovements?: CapitalMovement[];
  rate: number;
  nowMs?: number;
}): { availableUsd: number; usdPart: number; bsPart: number; sourceLabel: string } {
  const {
    transactions,
    activeDrawerSession,
    latestDrawerSession,
    capitalMovements = [],
    rate,
    nowMs = Date.now(),
  } = params;
  const safeRate = rate > 0 ? rate : 1;
  const capSummary = computeCapitalSummary(capitalMovements);
  const netExtraCapitalUsd =
    capSummary.ownerInjectedUsd -
    capSummary.ownerWithdrawnUsd -
    capSummary.cashInventoryFundedUsd -
    capSummary.totalSpecialExpensesUsd;

  if (activeDrawerSession && activeDrawerSession.status === 'open') {
    const exp = computeDrawerExpectation({
      openingCashUsd: activeDrawerSession.openingCashUsd,
      openingCashBs: activeDrawerSession.openingCashBs,
      transactions: transactions.filter((t) => t.ts >= activeDrawerSession.openedAtTs),
      fallbackRate: safeRate,
    });
    const usdPart = Math.max(
      0,
      roundMoney(exp.expectedCashUsd + exp.expectedZelleUsd + Math.max(0, netExtraCapitalUsd))
    );
    const bsPart = Math.max(0, roundMoney(exp.expectedCashBs + exp.expectedDigitalBs));
    const adjusted = Math.max(0, roundMoney(usdPart + bsPart / safeRate));
    return {
      availableUsd: adjusted,
      usdPart,
      bsPart,
      sourceLabel: 'gaveta activa y bancos',
    };
  }

  let baseCashUsdOnly = 0;
  let baseCashBsOnly = 0;
  let cutoffTs = nowMs - 14 * DAY_MS;
  if (latestDrawerSession && latestDrawerSession.status === 'closed') {
    baseCashUsdOnly = Math.max(0, latestDrawerSession.declaredCashUsd || 0);
    baseCashBsOnly = Math.max(0, latestDrawerSession.declaredCashBs || 0);
    if (latestDrawerSession.closedAtTs) {
      cutoffTs = latestDrawerSession.closedAtTs;
    }
  }

  let recentNetUsd = 0;
  for (const tx of transactions) {
    if (tx.ts >= cutoffTs) {
      if (tx.type === 'income') recentNetUsd += tx.amountUsd || 0;
      else recentNetUsd -= tx.amountUsd || 0;
    }
  }

  const bsPart = Math.max(0, roundMoney(baseCashBsOnly));
  const combined = Math.max(
    0,
    roundMoney(baseCashUsdOnly + bsPart / safeRate + recentNetUsd + netExtraCapitalUsd)
  );
  const usdPart = Math.max(0, roundMoney(combined - bsPart / safeRate));
  return {
    availableUsd: combined,
    usdPart,
    bsPart,
    sourceLabel: 'caja y balance reciente',
  };
}

/**
 * Module 1: Pattern & Combo Discovery + Best-Selling Combo Learning
 */
export function analyzeComboPatternsAndBestSellers(params: {
  transactions: Transaction[];
  inventory: InventoryItem[];
  combos: MealCombo[];
  nowMs?: number;
}): {
  discoveries: Array<{
    key: string;
    mealCategory: MealComboCategory;
    count: number;
    prefill: SmartAdminComboPrefill;
  }>;
  comboPerformanceById: Record<string, SmartAdminComboPerformance>;
} {
  const { transactions, inventory, combos, nowMs = Date.now() } = params;
  const currentHour = new Date(nowMs).getHours();
  const currentWindow = getSuggestedMealCategoryForHour(currentHour);

  // Build existing combo fingerprints so we don't suggest combos already created
  const existingFingerprints = new Set<string>();
  for (const c of combos) {
    const ids = (c.components || [])
      .map((cp) => cp.productId || cp.productName.trim().toLowerCase())
      .filter(Boolean)
      .sort();
    if (ids.length >= 2) {
      existingFingerprints.add(ids.join('|'));
    }
    const nameKeys = (c.components || [])
      .map((cp) => cp.productName.trim().toLowerCase())
      .filter(Boolean)
      .sort();
    if (nameKeys.length >= 2) {
      existingFingerprints.add(`names:${nameKeys.join('|')}`);
    }
  }

  interface PairStat {
    a: InventoryItem;
    b: InventoryItem;
    totalCount: number;
    windowCounts: Record<MealComboCategory, number>;
    qtySumA: number;
    qtySumB: number;
    lastTs: number;
  }

  const pairStats = new Map<string, PairStat>();
  const comboSalesStats = new Map<
    string,
    {
      combo: MealCombo;
      totalSales: number;
      windowCounts: Record<MealComboCategory, number>;
      dayCounts: number[];
    }
  >();

  for (const combo of combos) {
    comboSalesStats.set(combo.id, {
      combo,
      totalSales: 0,
      windowCounts: { desayuno: 0, almuerzo: 0, cena: 0, personalizado: 0 },
      dayCounts: [0, 0, 0, 0, 0, 0, 0],
    });
  }

  for (const tx of transactions) {
    if (tx.type !== 'income') continue;
    const d = new Date(tx.ts || nowMs);
    const txWindow = getSuggestedMealCategoryForHour(d.getHours());
    const dayIdx = d.getDay();
    const lines = extractParsedLinesFromTx(tx, inventory, combos);
    if (lines.length === 0) continue;

    // Track existing combo sales
    for (const ln of lines) {
      if (ln.combo) {
        const entry = comboSalesStats.get(ln.combo.id);
        if (entry) {
          const addCount = Math.max(1, Math.round(ln.qty));
          entry.totalSales += addCount;
          entry.windowCounts[txWindow] += addCount;
          entry.dayCounts[dayIdx] += addCount;
        }
      }
    }

    // Deduplicate inventory items per invoice for pair co-occurrence
    const uniqueInTx = new Map<string, { item: InventoryItem; qty: number }>();
    for (const ln of lines) {
      if (!ln.inventoryItem) continue;
      const prev = uniqueInTx.get(ln.inventoryItem.id);
      if (prev) {
        prev.qty = roundQty(prev.qty + ln.qty);
      } else {
        uniqueInTx.set(ln.inventoryItem.id, { item: ln.inventoryItem, qty: ln.qty });
      }
    }

    const items = Array.from(uniqueInTx.values()).sort((x, y) =>
      x.item.id.localeCompare(y.item.id)
    );
    if (items.length < 2) continue;

    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const left = items[i];
        const right = items[j];
        const pairKey = `${left.item.id}|${right.item.id}`;
        const existing = pairStats.get(pairKey);
        if (existing) {
          existing.totalCount += 1;
          existing.windowCounts[txWindow] += 1;
          existing.qtySumA += left.qty;
          existing.qtySumB += right.qty;
          if (tx.ts > existing.lastTs) existing.lastTs = tx.ts;
        } else {
          pairStats.set(pairKey, {
            a: left.item,
            b: right.item,
            totalCount: 1,
            windowCounts: {
              desayuno: txWindow === 'desayuno' ? 1 : 0,
              almuerzo: txWindow === 'almuerzo' ? 1 : 0,
              cena: txWindow === 'cena' ? 1 : 0,
              personalizado: 0,
            },
            qtySumA: left.qty,
            qtySumB: right.qty,
            lastTs: tx.ts,
          });
        }
      }
    }
  }

  // Build unsaved combo discoveries
  const discoveries: Array<{
    key: string;
    mealCategory: MealComboCategory;
    count: number;
    prefill: SmartAdminComboPrefill;
  }> = [];

  const sortedPairs = Array.from(pairStats.entries())
    .filter(([, st]) => st.totalCount >= 2)
    .sort(([, s1], [, s2]) => {
      if (s2.totalCount !== s1.totalCount) return s2.totalCount - s1.totalCount;
      return s2.lastTs - s1.lastTs;
    });

  for (const [key, st] of sortedPairs) {
    const idFingerprint = [st.a.id, st.b.id].sort().join('|');
    const nameFingerprint = `names:${[st.a.name.trim().toLowerCase(), st.b.name.trim().toLowerCase()]
      .sort()
      .join('|')}`;
    if (existingFingerprints.has(idFingerprint) || existingFingerprints.has(nameFingerprint)) {
      continue;
    }

    // Pick dominant time window
    let dominantWindow: MealComboCategory = 'desayuno';
    let dominantCount = st.windowCounts.desayuno;
    for (const cat of ['almuerzo', 'cena'] as const) {
      if (st.windowCounts[cat] > dominantCount) {
        dominantCount = st.windowCounts[cat];
        dominantWindow = cat;
      }
    }
    const mealCategory: MealComboCategory = dominantCount >= 2 ? dominantWindow : 'personalizado';

    const avgQtyA = st.a.unit === 'Unid.' ? Math.max(1, Math.round(st.qtySumA / st.totalCount)) : roundQty(Math.max(0.25, st.qtySumA / st.totalCount));
    const avgQtyB = st.b.unit === 'Unid.' ? Math.max(1, Math.round(st.qtySumB / st.totalCount)) : roundQty(Math.max(0.25, st.qtySumB / st.totalCount));

    const components: MealComboComponent[] = [
      {
        productId: st.a.id,
        productName: st.a.name,
        unit: st.a.unit,
        quantity: avgQtyA,
        unitPriceSnapshot: st.a.salePrice,
      },
      {
        productId: st.b.id,
        productName: st.b.name,
        unit: st.b.unit,
        quantity: avgQtyB,
        unitPriceSnapshot: st.b.salePrice,
      },
    ];

    const normalSum = roundMoney(st.a.salePrice * avgQtyA + st.b.salePrice * avgQtyB);
    const suggestedFixedPriceUsd = normalSum > 0 ? roundMoney(normalSum * 0.95) : 0;
    const catLabel = getMealCategoryLabel(mealCategory);

    discoveries.push({
      key,
      mealCategory,
      count: st.totalCount,
      prefill: {
        name: `Combo ${catLabel}: ${st.a.name.split(' ')[0]} + ${st.b.name.split(' ')[0]}`,
        mealCategory,
        pricingMode: 'fixed',
        fixedPriceUsd: suggestedFixedPriceUsd,
        components,
        notes: `Sugerido por patrón de ${st.totalCount} ventas juntas`,
      },
    });
  }

  // Build existing combo performance map
  const comboPerformanceById: Record<string, SmartAdminComboPerformance> = {};
  const rankedNow: Array<{ id: string; scoreNow: number; total: number }> = [];

  for (const [id, st] of comboSalesStats.entries()) {
    if (st.totalSales <= 0) continue;
    let peakCategory: MealComboCategory = currentWindow;
    let peakWindowCount = 0;
    for (const cat of ['desayuno', 'almuerzo', 'cena'] as const) {
      if (st.windowCounts[cat] > peakWindowCount) {
        peakWindowCount = st.windowCounts[cat];
        peakCategory = cat;
      }
    }
    let peakDayIdx = 0;
    let peakDayCount = -1;
    st.dayCounts.forEach((c, idx) => {
      if (c > peakDayCount) {
        peakDayCount = c;
        peakDayIdx = idx;
      }
    });

    const salesNowWindow = st.windowCounts[currentWindow];
    const isTopNow = salesNowWindow >= 1;
    rankedNow.push({ id, scoreNow: salesNowWindow, total: st.totalSales });

    comboPerformanceById[id] = {
      comboId: id,
      salesCount: st.totalSales,
      peakCategory,
      peakDayLabel: WEEKDAY_LABELS_ES[peakDayIdx] || 'todos los días',
      isTopNow,
      badgeLabel: isTopNow
        ? `Top ${getMealCategoryLabel(currentWindow)}`
        : `Popular ${WEEKDAY_LABELS_ES[peakDayIdx]}`,
    };
  }

  rankedNow.sort((a, b) => (b.scoreNow !== a.scoreNow ? b.scoreNow - a.scoreNow : b.total - a.total));
  rankedNow.slice(0, 2).forEach((entry, idx) => {
    const perf = comboPerformanceById[entry.id];
    if (perf && entry.scoreNow > 0) {
      perf.isTopNow = true;
      perf.badgeLabel = idx === 0 ? `🔥 Top ${getMealCategoryLabel(currentWindow)}` : `⭐ Muy pedido ahora`;
    }
  });

  return {
    discoveries: discoveries.slice(0, 5),
    comboPerformanceById,
  };
}

// BLOCK: SMART_ADMIN_DEMAND_AND_CAPITAL
/**
 * Module 2: Precision Weekly Velocity, Stockout-Adjusted Demand & Capital Check
 */
export function analyzeDemandAndRestockWithCapital(params: {
  transactions: Transaction[];
  inventory: InventoryItem[];
  combos: MealCombo[];
  availableCapitalUsd: number;
  nowMs?: number;
}): SmartAdminRestockItem[] {
  const { transactions, inventory, combos, availableCapitalUsd, nowMs = Date.now() } = params;
  const week1Start = nowMs - 7 * DAY_MS;
  const week2Start = nowMs - 14 * DAY_MS;
  const window28Start = nowMs - 28 * DAY_MS;

  const comboMap = new Map(combos.map((c) => [c.id, c]));
  const thisWeekById = new Map<string, number>();
  const prevWeekById = new Map<string, number>();
  const total28ById = new Map<string, number>();
  const lastSale7dTsById = new Map<string, number>();
  const lastSale28dTsById = new Map<string, number>();

  const recordSaleForProduct = (pid: string, qty: number, txTs: number) => {
    total28ById.set(pid, roundQty((total28ById.get(pid) || 0) + qty));
    const prev28Ts = lastSale28dTsById.get(pid) || 0;
    if (txTs > prev28Ts) lastSale28dTsById.set(pid, txTs);

    if (txTs >= week1Start) {
      thisWeekById.set(pid, roundQty((thisWeekById.get(pid) || 0) + qty));
      const prev7Ts = lastSale7dTsById.get(pid) || 0;
      if (txTs > prev7Ts) lastSale7dTsById.set(pid, txTs);
    } else if (txTs >= week2Start) {
      prevWeekById.set(pid, roundQty((prevWeekById.get(pid) || 0) + qty));
    }
  };

  for (const tx of transactions) {
    if (tx.type !== 'income' || tx.ts < window28Start || tx.ts > nowMs) continue;
    const lines = extractParsedLinesFromTx(tx, inventory, combos);
    for (const ln of lines) {
      if (ln.inventoryItem) {
        recordSaleForProduct(ln.inventoryItem.id, ln.qty, tx.ts);
      } else if (ln.combo) {
        const c = comboMap.get(ln.combo.id) || ln.combo;
        for (const comp of c.components || []) {
          const usedQty = roundQty(comp.quantity * ln.qty);
          recordSaleForProduct(comp.productId, usedQty, tx.ts);
        }
      }
    }
  }

  const recommendations: SmartAdminRestockItem[] = [];

  for (const item of inventory) {
    const thisWeekSold = thisWeekById.get(item.id) || 0;
    const prevWeekSold = prevWeekById.get(item.id) || 0;
    const total28 = total28ById.get(item.id) || 0;
    const lastSale7dTs = lastSale7dTsById.get(item.id) || 0;

    // BLOCK: SMART_ADMIN_PROMO_ACTIONS — exclude "No reponer por ahora" items until rotation improves
    const pauseStillActive = Boolean(
      item.restockPaused &&
        !(item.restockPausedAtTs && thisWeekSold >= 2 && lastSale7dTs > item.restockPausedAtTs)
    );
    if (pauseStillActive) continue;

    if (thisWeekSold <= 0 && total28 <= 0) continue;

    const currentStock = Math.max(0, Number(item.quantity) || 0);
    const lastSaleTs = Math.max(lastSale28dTsById.get(item.id) || 0, item.lastSoldTs || 0);

    // Adjust velocity when product hit 0 stock so stockouts do not mask true demand
    let stockoutDays = 0;
    let activeDays7d = 7;
    if (currentStock <= 0) {
      if (thisWeekSold > 0 && lastSale7dTs > 0) {
        const daysSinceLastSale = Math.max(0, (nowMs - lastSale7dTs) / DAY_MS);
        if (daysSinceLastSale >= 0.75) {
          stockoutDays = Math.min(6, Math.round(daysSinceLastSale));
          activeDays7d = Math.max(1.5, 7 - daysSinceLastSale);
        }
      } else if (thisWeekSold === 0 && total28 > 0) {
        stockoutDays = 7;
      }
    }

    let activeDays28d = 28;
    if (currentStock <= 0 && lastSaleTs > 0 && lastSaleTs >= window28Start) {
      const daysOut28 = Math.max(0, (nowMs - lastSaleTs) / DAY_MS);
      activeDays28d = Math.max(7, 28 - Math.min(21, daysOut28));
    }

    const adjustedThisWeekPace =
      stockoutDays === 7
        ? Math.max(prevWeekSold, total28 / (activeDays28d / 7))
        : (thisWeekSold / activeDays7d) * 7;

    const dailyVelocity = roundQty(
      Math.max(adjustedThisWeekPace / 7, total28 / activeDays28d)
    );

    const growthPct =
      prevWeekSold > 0 && stockoutDays < 7
        ? Math.round(((adjustedThisWeekPace - prevWeekSold) / prevWeekSold) * 100)
        : prevWeekSold > 0 && stockoutDays === 7
        ? 0
        : thisWeekSold >= 3
        ? 100
        : 0;

    const daysRemaining =
      dailyVelocity > 0 ? +Math.max(0, currentStock / dailyVelocity).toFixed(1) : null;

    const projectedNextWeek = Math.max(
      adjustedThisWeekPace * (1 + Math.min(0.6, Math.max(0, growthPct / 100))),
      dailyVelocity * 7
    );

    const isStockedOut = currentStock <= 0 && (thisWeekSold > 0 || total28 >= 2);
    const needsGrowthRestock =
      growthPct >= 15 &&
      (thisWeekSold >= 2 || adjustedThisWeekPace >= 3) &&
      (daysRemaining === null || daysRemaining < 10);
    const needsVelocityRestock =
      currentStock < projectedNextWeek &&
      (thisWeekSold >= 2 || currentStock <= 3 || isStockedOut);
    const needsUrgentCoverage =
      daysRemaining !== null && daysRemaining <= 4 && (thisWeekSold >= 1 || total28 >= 2);

    if (!needsGrowthRestock && !needsVelocityRestock && !needsUrgentCoverage) continue;

    const rawDeficit = Math.max(1, projectedNextWeek - currentStock + dailyVelocity * 1.5);
    const recommendedUnitsBase = Math.max(1, Math.ceil(rawDeficit));

    // Resolve optional bulk purchasing config (priority: bulkUnitName/unitsPerBulk/bulkCost, fallback: packName/unitsPerPack)
    const hasPurchaseBulk = Boolean(item.unitsPerBulk && item.unitsPerBulk > 1);
    const hasLegacyPack = Boolean(!hasPurchaseBulk && item.unitsPerPack && item.unitsPerPack > 1);
    const bulkFactor = hasPurchaseBulk
      ? item.unitsPerBulk || 0
      : hasLegacyPack
      ? item.unitsPerPack || 0
      : 0;
    const packLabel = hasPurchaseBulk
      ? (item.bulkUnitName || 'bulto').trim().toLowerCase()
      : hasLegacyPack
      ? (item.packName || 'bulto').trim().toLowerCase()
      : undefined;

    const recommendedPacks =
      bulkFactor > 1 ? Math.max(1, Math.ceil(recommendedUnitsBase / bulkFactor)) : undefined;
    const effectiveOrderUnits =
      recommendedPacks && bulkFactor > 1
        ? roundQty(recommendedPacks * bulkFactor)
        : recommendedUnitsBase;

    const hasExplicitBulkCost = Boolean(hasPurchaseBulk && item.bulkCost && item.bulkCost > 0);
    const unitCostUsd =
      item.costPrice > 0
        ? +item.costPrice.toFixed(4)
        : hasExplicitBulkCost && item.bulkCost && bulkFactor > 1
        ? +(item.bulkCost / bulkFactor).toFixed(4)
        : Math.max(0.1, roundMoney((item.salePrice || 1) * 0.72));
    const costIsEstimated = !(item.costPrice > 0 || hasExplicitBulkCost);

    const bulkCostUsd =
      bulkFactor > 1
        ? hasExplicitBulkCost && item.bulkCost
          ? roundMoney(item.bulkCost)
          : roundMoney(unitCostUsd * bulkFactor)
        : undefined;

    const estimatedCostUsd =
      recommendedPacks && bulkCostUsd !== undefined
        ? roundMoney(recommendedPacks * bulkCostUsd)
        : roundMoney(effectiveOrderUnits * unitCostUsd);

    const capitalPermits = availableCapitalUsd >= estimatedCostUsd && availableCapitalUsd > 0;
    const affordableUnits =
      unitCostUsd > 0 ? Math.max(0, Math.floor(Math.max(0, availableCapitalUsd) / unitCostUsd)) : 0;
    const affordablePacks =
      bulkCostUsd && bulkCostUsd > 0
        ? Math.max(0, Math.floor(Math.max(0, availableCapitalUsd) / bulkCostUsd))
        : undefined;

    const affordableLabel =
      affordablePacks && affordablePacks > 0 && packLabel
        ? `${affordablePacks} ${pluralizeBulkEs(packLabel, affordablePacks)}`
        : affordableUnits > 0
        ? `${affordableUnits} ${item.unit}`
        : undefined;

    const qtyLabel =
      recommendedPacks && packLabel
        ? `${recommendedPacks} ${pluralizeBulkEs(packLabel, recommendedPacks)} (${effectiveOrderUnits} ${item.unit})`
        : `${effectiveOrderUnits} ${item.unit}`;

    let priorityScore = Math.max(0, growthPct) + Math.min(60, Math.round(dailyVelocity * 8));
    if (currentStock <= 0) priorityScore += 220;
    else if (daysRemaining !== null && daysRemaining <= 2) priorityScore += 140;
    else if (daysRemaining !== null && daysRemaining <= 4) priorityScore += 70;
    if (stockoutDays > 0) priorityScore += 40;

    recommendations.push({
      productId: item.id,
      productName: item.name,
      unit: item.unit,
      currentStock: roundQty(currentStock),
      thisWeekSold: roundQty(thisWeekSold),
      prevWeekSold: roundQty(prevWeekSold),
      growthPct,
      dailyVelocity,
      daysRemaining,
      stockoutDays,
      recommendedUnits: effectiveOrderUnits,
      recommendedPacks,
      packLabel,
      ...(bulkFactor > 1 ? { unitsPerBulk: bulkFactor } : {}),
      unitCostUsd,
      ...(bulkCostUsd !== undefined ? { bulkCostUsd } : {}),
      qtyLabel,
      estimatedCostUsd,
      costIsEstimated,
      affordableUnits,
      ...(affordablePacks !== undefined ? { affordablePacks } : {}),
      ...(affordableLabel ? { affordableLabel } : {}),
      capitalPermits,
      priorityScore,
    });
  }

  return recommendations.sort((a, b) => {
    if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
    if (b.growthPct !== a.growthPct) return b.growthPct - a.growthPct;
    return b.thisWeekSold - a.thisWeekSold;
  });
}

// BLOCK: SMART_ADMIN_DEAD_STOCK_AND_PROMO
/**
 * Module 3: Dead Stock & Trapped Capital Analyzer + Rescue Combo Pairing
 * Detects zero or near-zero sales items over configurable windows (14/21/30+ days),
 * excludes newly added items during grace period, calculates trapped capital,
 * and pairs each slow product with a high-velocity anchor item for margin-safe rescue combos.
 */
export function analyzeSlowMovingInventory(params: {
  inventory: InventoryItem[];
  transactions: Transaction[];
  combos?: MealCombo[];
  restockItems?: SmartAdminRestockItem[];
  slowWindowDays: number;
  nowMs?: number;
}): SmartAdminSlowProduct[] {
  const {
    inventory,
    transactions,
    combos = [],
    restockItems = [],
    slowWindowDays,
    nowMs = Date.now(),
  } = params;
  const clampedDays = Math.max(7, Math.min(60, Math.round(slowWindowDays || 21)));
  const windowMs = clampedDays * DAY_MS;
  const windowStart = nowMs - windowMs;
  const window28Start = nowMs - 28 * DAY_MS;
  const comboMap = new Map(combos.map((c) => [c.id, c]));

  const lastSaleById = new Map<string, number>();
  const soldWindowById = new Map<string, number>();
  const sold28dById = new Map<string, number>();
  let oldestBusinessTxTs: number | null = null;

  const trackSale = (pid: string, qty: number, ts: number) => {
    const prevTs = lastSaleById.get(pid) || 0;
    if (ts > prevTs) lastSaleById.set(pid, ts);
    if (ts >= windowStart && ts <= nowMs) {
      soldWindowById.set(pid, roundQty((soldWindowById.get(pid) || 0) + qty));
    }
    if (ts >= window28Start && ts <= nowMs) {
      sold28dById.set(pid, roundQty((sold28dById.get(pid) || 0) + qty));
    }
  };

  for (const tx of transactions) {
    if (tx.ts > 0 && (oldestBusinessTxTs === null || tx.ts < oldestBusinessTxTs)) {
      oldestBusinessTxTs = tx.ts;
    }
    if (tx.type !== 'income' || tx.ts > nowMs) continue;
    const lines = extractParsedLinesFromTx(tx, inventory, combos);
    for (const ln of lines) {
      if (ln.inventoryItem) {
        trackSale(ln.inventoryItem.id, ln.qty, tx.ts);
      } else if (ln.combo) {
        const c = comboMap.get(ln.combo.id) || ln.combo;
        for (const comp of c.components || []) {
          trackSale(comp.productId, roundQty(comp.quantity * ln.qty), tx.ts);
        }
      }
    }
  }

  const rawSlowEntries: Array<{
    item: InventoryItem;
    daysWithoutSale: number;
    recentSoldQty: number;
    lockedCapitalUsd: number;
    costIsEstimated: boolean;
    severity: 'warning' | 'critical';
  }> = [];

  for (const item of inventory) {
    const currentStock = Math.max(0, Number(item.quantity) || 0);
    if (currentStock <= 0 || item.salePrice <= 0) continue;

    // Exclude brand-new products added within the configured threshold / grace period
    const createdTs = item.createdAtTs && item.createdAtTs > 0 ? item.createdAtTs : null;
    if (createdTs && nowMs - createdTs < Math.max(7 * DAY_MS, windowMs) && !item.lastSoldTs) {
      continue;
    }

    const lastTxTs = lastSaleById.get(item.id) || 0;
    const itemLastTs = item.lastSoldTs || 0;
    const lastSoldTs = Math.max(lastTxTs, itemLastTs) || null;
    const recentSoldQty = roundQty(soldWindowById.get(item.id) || 0);

    let daysWithoutSale: number | null = null;
    if (lastSoldTs !== null) {
      const elapsedDays = Math.floor((nowMs - lastSoldTs) / DAY_MS);
      const isZeroSalesFlag = elapsedDays >= clampedDays;
      const isNearZeroFlag =
        recentSoldQty > 0 &&
        recentSoldQty <= 1 &&
        currentStock >= 6 &&
        elapsedDays >= Math.max(7, Math.floor(clampedDays * 0.5)) &&
        recentSoldQty / (currentStock + recentSoldQty) <= 0.12 &&
        (!createdTs || nowMs - createdTs >= windowMs);
      if (isZeroSalesFlag || isNearZeroFlag) {
        daysWithoutSale = Math.max(0, elapsedDays);
      }
    } else {
      const firstSeenTs = createdTs || oldestBusinessTxTs;
      if (firstSeenTs && nowMs - firstSeenTs >= windowMs) {
        daysWithoutSale = Math.floor((nowMs - firstSeenTs) / DAY_MS);
      }
    }

    if (daysWithoutSale === null) continue;

    const costIsEstimated = !(item.costPrice > 0);
    const effectiveUnitCost = item.costPrice > 0 ? item.costPrice : item.salePrice;
    const lockedCapitalUsd = roundMoney(currentStock * effectiveUnitCost);
    const severity: 'warning' | 'critical' = daysWithoutSale >= 30 ? 'critical' : 'warning';

    rawSlowEntries.push({
      item,
      daysWithoutSale,
      recentSoldQty,
      lockedCapitalUsd,
      costIsEstimated,
      severity,
    });
  }

  const slowIdSet = new Set(rawSlowEntries.map((e) => e.item.id));
  const restockIdSet = new Set(restockItems.map((r) => r.productId));
  const stapleCategories = new Set(['Víveres', 'Charcutería', 'Bebidas', 'Panadería', 'Lácteos']);

  const findBestAnchorItem = (slowItem: InventoryItem): InventoryItem | undefined => {
    let best: { item: InventoryItem; score: number } | null = null;
    for (const cand of inventory) {
      if (cand.id === slowItem.id || slowIdSet.has(cand.id)) continue;
      if (cand.quantity <= 0 || cand.salePrice <= 0) continue;

      const vel28 = sold28dById.get(cand.id) || 0;
      const lastSoldCand = Math.max(lastSaleById.get(cand.id) || 0, cand.lastSoldTs || 0);
      const recentlySold = lastSoldCand > 0 && nowMs - lastSoldCand <= 10 * DAY_MS;

      let score = vel28 * 3;
      if (cand.pinnedBestSeller) score += 10;
      if (restockIdSet.has(cand.id)) score += 8;
      if (recentlySold) score += 4;
      if (cand.category === slowItem.category) score += 3;
      else if (stapleCategories.has(cand.category)) score += 2;

      if (score <= 0) continue;
      if (!best || score > best.score || (score === best.score && vel28 > (sold28dById.get(best.item.id) || 0))) {
        best = { item: cand, score };
      }
    }
    return best?.item;
  };

  return rawSlowEntries
    .map((entry) => {
      const { item, daysWithoutSale, recentSoldQty, lockedCapitalUsd, costIsEstimated, severity } =
        entry;
      const anchorItem = findBestAnchorItem(item);

      const slowUnitCost =
        item.costPrice > 0 ? item.costPrice : roundMoney((item.salePrice || 1) * 0.72);
      const minSafeSingle = item.costPrice > 0 ? roundMoney(item.costPrice * 1.02) : 0.05;
      const suggestedPromoPriceUsd = Math.min(
        roundMoney(item.salePrice),
        Math.max(minSafeSingle, roundMoney(item.salePrice * 0.85))
      );

      let rescueComboPrefill: SmartAdminComboPrefill | undefined;
      if (anchorItem) {
        const anchorQty =
          anchorItem.unit === 'Kg' && anchorItem.quantity >= 0.5 && anchorItem.salePrice >= 6
            ? 0.5
            : 1;
        const slowQty = 1;
        const components: MealComboComponent[] = [
          {
            productId: anchorItem.id,
            productName: anchorItem.name,
            unit: anchorItem.unit,
            quantity: anchorQty,
            unitPriceSnapshot: anchorItem.salePrice,
          },
          {
            productId: item.id,
            productName: item.name,
            unit: item.unit,
            quantity: slowQty,
            unitPriceSnapshot: item.salePrice,
          },
        ];
        const normalBundlePrice = roundMoney(
          anchorItem.salePrice * anchorQty + item.salePrice * slowQty
        );
        const anchorUnitCost =
          anchorItem.costPrice > 0
            ? anchorItem.costPrice
            : roundMoney((anchorItem.salePrice || 1) * 0.72);
        const totalBundleCost = roundMoney(
          anchorUnitCost * anchorQty + slowUnitCost * slowQty
        );
        const minSafeBundlePrice = roundMoney(totalBundleCost * 1.05);
        const promoTargetPrice = roundMoney(normalBundlePrice * 0.88);
        const safeFixedPriceUsd = Math.min(
          normalBundlePrice,
          Math.max(minSafeBundlePrice, promoTargetPrice)
        );
        const anchorWord = anchorItem.name.split(' ')[0] || anchorItem.name;
        const slowWord = item.name.split(' ')[0] || item.name;
        const mealCategory: MealComboCategory =
          anchorItem.category === 'Charcutería' || anchorItem.category === 'Panadería'
            ? 'desayuno'
            : 'personalizado';

        rescueComboPrefill = {
          name: `Combo Gancho: ${anchorWord} + ${slowWord}`.slice(0, 72),
          mealCategory,
          pricingMode: 'fixed',
          fixedPriceUsd: safeFixedPriceUsd,
          components,
          notes: `Combo gancho para rotar ${item.name} (${daysWithoutSale}d sin venta) con ${anchorItem.name}`,
        };
      }

      return {
        productId: item.id,
        productName: item.name,
        unit: item.unit,
        currentStock: roundQty(item.quantity),
        salePrice: item.salePrice,
        costPrice: item.costPrice || 0,
        daysWithoutSale,
        lockedCapitalUsd,
        recentSoldQty,
        costIsEstimated,
        severity,
        ...(anchorItem
          ? { anchorProductId: anchorItem.id, anchorProductName: anchorItem.name }
          : {}),
        ...(rescueComboPrefill ? { rescueComboPrefill } : {}),
        suggestedPromoPriceUsd,
        ...(item.promoActive ? { promoActive: true } : {}),
        ...(item.originalSalePrice ? { originalSalePrice: item.originalSalePrice } : {}),
        ...(item.restockPaused ? { restockPaused: true } : {}),
      };
    })
    .sort((a, b) => b.lockedCapitalUsd - a.lockedCapitalUsd);
}

// BLOCK: TOWER_AI_HABIT_ADAPTATION
function formatHourRangeEs(startHour: number, endHour: number): string {
  const fmt = (h: number) => `${String((h + 24) % 24).padStart(2, '0')}:00`;
  return `${fmt(startHour)}–${fmt(endHour)}`;
}

function getSlotLabelEs(slot: 'morning' | 'midday' | 'evening'): 'mañana' | 'tarde' | 'noche' {
  if (slot === 'morning') return 'mañana';
  if (slot === 'midday') return 'tarde';
  return 'noche';
}

function mapHabitKeyToShortcut(
  key: string,
  count: number
): TowerAiQuickShortcut | null {
  switch (key) {
    case 'caja':
      return { id: 'caja', label: 'Caja', actionKind: 'go_to_tab', targetTab: 'caja', count };
    case 'inv':
      return { id: 'inv', label: 'Inventarios', actionKind: 'go_to_tab', targetTab: 'inv', count };
    case 'fia':
      return { id: 'fia', label: 'Fiados', actionKind: 'go_to_tab', targetTab: 'fia', count };
    case 'set':
      return { id: 'set', label: 'Ajustes', actionKind: 'go_to_tab', targetTab: 'set', count };
    case 'combos':
      return { id: 'combos', label: 'Combos', actionKind: 'create_combo', count };
    case 'shopping_list':
      return { id: 'shopping_list', label: 'Lista Compra', actionKind: 'open_restock_list', count };
    case 'slow_stock':
      return { id: 'slow_stock', label: 'Estancado', actionKind: 'open_slow_stock_list', count };
    case 'route_loadout':
      return { id: 'route_loadout', label: 'Carga Ruta', actionKind: 'open_route_loadout', count };
    default:
      return null;
  }
}

/**
 * Module 4: User Habit Adaptation (tracks mode, workflow shortcuts & peak hours by time window)
 */
export function analyzeUserHabits(params: {
  habitProfile: SmartAdminHabitProfile;
  currentOpMode: OperationalMode;
  transactions?: Transaction[];
  hasRestockItems?: boolean;
  hasSlowProducts?: boolean;
  nowMs?: number;
}): {
  preferredModeForHour: OperationalMode | null;
  preferredModeMatches: number;
  preferredModeForSlot: OperationalMode | null;
  preferredModeLabelForSlot: string | null;
  preferredActionsForHour: string[];
  peakHoursLabel: string | null;
  quickShortcuts: TowerAiQuickShortcut[];
  timeSlotLabel: 'mañana' | 'tarde' | 'noche';
} {
  const {
    habitProfile,
    currentOpMode,
    transactions = [],
    hasRestockItems = false,
    hasSlowProducts = false,
    nowMs = Date.now(),
  } = params;
  const currentHour = new Date(nowMs).getHours();
  const currentSlot = getWindowSlotFromHour(currentHour);
  const recentCutoff = nowMs - 30 * DAY_MS;

  const modeCounts = { store: 0, street: 0 };
  const slotActionCounts = new Map<string, number>();
  const globalActionCounts = new Map<string, number>();
  const hourBuckets = new Array<number>(24).fill(0);

  for (const ev of habitProfile.events) {
    if (ev.ts < recentCutoff) continue;
    const h = Math.max(0, Math.min(23, Math.floor(ev.hour)));
    hourBuckets[h] += 1;

    if (ev.kind === 'action' || ev.kind === 'tab') {
      globalActionCounts.set(ev.key, (globalActionCounts.get(ev.key) || 0) + 1);
    }

    const evSlot = getWindowSlotFromHour(ev.hour);
    if (evSlot !== currentSlot) continue;
    if (ev.kind === 'mode') {
      if (ev.key === 'store') modeCounts.store += 1;
      if (ev.key === 'street') modeCounts.street += 1;
    } else if (ev.kind === 'action' || ev.kind === 'tab') {
      slotActionCounts.set(ev.key, (slotActionCounts.get(ev.key) || 0) + 1);
    }
  }

  for (const tx of transactions) {
    if (tx.type !== 'income' || tx.ts < recentCutoff || tx.ts > nowMs) continue;
    const h = new Date(tx.ts).getHours();
    hourBuckets[h] += 2; // weight real sales higher for peak hours
  }

  let preferredModeForSlot: OperationalMode | null = null;
  if (modeCounts.street >= 3 && modeCounts.street > modeCounts.store) {
    preferredModeForSlot = 'street';
  } else if (modeCounts.store >= 3 && modeCounts.store > modeCounts.street) {
    preferredModeForSlot = 'store';
  }

  let preferredModeForHour: OperationalMode | null = null;
  let preferredModeMatches = 0;
  if (preferredModeForSlot === 'street' && currentOpMode !== 'street') {
    preferredModeForHour = 'street';
    preferredModeMatches = modeCounts.street;
  } else if (preferredModeForSlot === 'store' && currentOpMode !== 'store') {
    preferredModeForHour = 'store';
    preferredModeMatches = modeCounts.store;
  }

  const preferredActionsForHour = Array.from(slotActionCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([k]) => k);

  // Peak 3-hour sliding window across activity
  let bestWindowStart = -1;
  let bestWindowScore = 0;
  for (let start = 0; start < 24; start++) {
    const score =
      hourBuckets[start] + hourBuckets[(start + 1) % 24] + hourBuckets[(start + 2) % 24];
    if (score > bestWindowScore) {
      bestWindowScore = score;
      bestWindowStart = start;
    }
  }
  const peakHoursLabel =
    bestWindowScore >= 4 && bestWindowStart >= 0
      ? formatHourRangeEs(bestWindowStart, bestWindowStart + 3)
      : null;

  // Build ranked quick-jump shortcuts (blend slot actions + global habits + relevant operational fallbacks)
  const mergedCounts = new Map<string, number>();
  for (const [k, v] of globalActionCounts.entries()) {
    mergedCounts.set(k, v);
  }
  for (const [k, v] of slotActionCounts.entries()) {
    mergedCounts.set(k, (mergedCounts.get(k) || 0) + v * 2);
  }

  const shortcuts: TowerAiQuickShortcut[] = [];
  const seenIds = new Set<string>();
  const rankedKeys = Array.from(mergedCounts.entries()).sort((a, b) => b[1] - a[1]);
  for (const [key, count] of rankedKeys) {
    const sc = mapHabitKeyToShortcut(key, count);
    if (!sc || seenIds.has(sc.id)) continue;
    if (sc.actionKind === 'open_restock_list' && !hasRestockItems) continue;
    if (sc.actionKind === 'open_slow_stock_list' && !hasSlowProducts) continue;
    shortcuts.push(sc);
    seenIds.add(sc.id);
    if (shortcuts.length >= 4) break;
  }

  const defaults: Array<Omit<TowerAiQuickShortcut, 'count'>> = [
    ...(currentOpMode === 'street' || preferredModeForSlot === 'street'
      ? [{ id: 'route_loadout', label: 'Carga Ruta', actionKind: 'open_route_loadout' as const }]
      : []),
    { id: 'caja', label: 'Caja', actionKind: 'go_to_tab', targetTab: 'caja' },
    { id: 'inv', label: 'Inventarios', actionKind: 'go_to_tab', targetTab: 'inv' },
    { id: 'fia', label: 'Fiados', actionKind: 'go_to_tab', targetTab: 'fia' },
    ...(hasRestockItems
      ? [{ id: 'shopping_list', label: 'Lista Compra', actionKind: 'open_restock_list' as const }]
      : []),
  ];
  for (const def of defaults) {
    if (shortcuts.length >= 4) break;
    if (seenIds.has(def.id)) continue;
    shortcuts.push({ ...def, count: 0 });
    seenIds.add(def.id);
  }

  // // BLOCK: MODE_LABEL_PUESTO_COMERCIAL
  const preferredModeLabelForSlot =
    preferredModeForSlot === 'street'
      ? 'Ambulante / Ruta / Puesto Comercial'
      : preferredModeForSlot === 'store'
      ? 'Local / Negocio / Abasto'
      : null;

  return {
    preferredModeForHour,
    preferredModeMatches,
    preferredModeForSlot,
    preferredModeLabelForSlot,
    preferredActionsForHour,
    peakHoursLabel,
    quickShortcuts: shortcuts,
    timeSlotLabel: getSlotLabelEs(currentSlot),
  };
}

/**
 * Builds the Daily Executive Pulse ("Resumen TOWER AI") comparing today's sales pace
 * against the user's historical average and surfacing the #1 priority action across Modules 1-3.
 */
export function buildTowerAiDailyPulse(params: {
  transactions: Transaction[];
  prioritizedInsights: SmartAdminInsight[];
  peakHoursLabel: string | null;
  timeSlotLabel: 'mañana' | 'tarde' | 'noche';
  preferredModeForSlot: OperationalMode | null;
  preferredModeLabelForSlot: string | null;
  nowMs?: number;
}): TowerAiDailyPulse {
  const {
    transactions,
    prioritizedInsights,
    peakHoursLabel,
    timeSlotLabel,
    preferredModeForSlot,
    preferredModeLabelForSlot,
    nowMs = Date.now(),
  } = params;

  const nowDate = new Date(nowMs);
  const todayStart = new Date(
    nowDate.getFullYear(),
    nowDate.getMonth(),
    nowDate.getDate(),
    0,
    0,
    0,
    0
  ).getTime();
  const baselineStart = todayStart - 28 * DAY_MS;

  let todaySalesUsd = 0;
  let todayTxCount = 0;
  const pastDaysTotals = new Map<string, number>();

  for (const tx of transactions) {
    if (tx.type !== 'income' || tx.ts > nowMs) continue;
    const amt = Math.max(0, Number(tx.amountUsd) || 0);
    if (tx.ts >= todayStart) {
      todaySalesUsd += amt;
      todayTxCount += 1;
    } else if (tx.ts >= baselineStart) {
      const d = new Date(tx.ts);
      const dayKey = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      pastDaysTotals.set(dayKey, (pastDaysTotals.get(dayKey) || 0) + amt);
    }
  }

  todaySalesUsd = roundMoney(todaySalesUsd);
  const activePastDays = pastDaysTotals.size;
  const totalPastUsd = Array.from(pastDaysTotals.values()).reduce((s, v) => s + v, 0);
  const usualDailyAvgUsd =
    activePastDays >= 2 ? roundMoney(totalPastUsd / activePastDays) : 0;

  let paceDeltaPct: number | null = null;
  let paceStatus: TowerAiDailyPulse['paceStatus'] = 'no_baseline';
  let paceSummaryLine = '';

  if (usualDailyAvgUsd > 0) {
    paceDeltaPct = Math.round(((todaySalesUsd - usualDailyAvgUsd) / usualDailyAvgUsd) * 100);
    if (todaySalesUsd <= 0) {
      paceStatus = 'idle_today';
      paceSummaryLine = `Sin ventas hoy aún · Promedio habitual: ${formatUsd(usualDailyAvgUsd)}/día`;
    } else if (paceDeltaPct >= 10) {
      paceStatus = 'above';
      paceSummaryLine = `Hoy: ${formatUsd(todaySalesUsd)} (+${paceDeltaPct}% sobre tu promedio de ${formatUsd(usualDailyAvgUsd)}/día)`;
    } else if (paceDeltaPct <= -15) {
      paceStatus = 'below';
      paceSummaryLine = `Hoy: ${formatUsd(todaySalesUsd)} (${paceDeltaPct}% vs. promedio de ${formatUsd(usualDailyAvgUsd)}/día)`;
    } else {
      paceStatus = 'on_track';
      const sign = paceDeltaPct > 0 ? `+${paceDeltaPct}%` : `${paceDeltaPct}%`;
      paceSummaryLine = `Hoy: ${formatUsd(todaySalesUsd)} (${sign} · ritmo normal vs. ${formatUsd(usualDailyAvgUsd)}/día)`;
    }
  } else if (todaySalesUsd > 0) {
    paceStatus = 'no_baseline';
    paceSummaryLine = `Hoy llevas ${formatUsd(todaySalesUsd)} en ${todayTxCount} ${
      todayTxCount === 1 ? 'venta' : 'ventas'
    }`;
  } else {
    paceStatus = 'no_baseline';
    paceSummaryLine = `Jornada de ${timeSlotLabel} lista para registrar ventas`;
  }

  const topActionInsight =
    prioritizedInsights.find(
      (i) => i.type === 'restock_capital' || i.type === 'slow_stock' || i.type === 'combo_discovery'
    ) || prioritizedInsights[0];

  let topPriorityLabel = 'Operación estable y al día';
  if (topActionInsight) {
    if (topActionInsight.type === 'restock_capital' && topActionInsight.restockItem) {
      topPriorityLabel = topActionInsight.restockItem.capitalPermits
        ? `Prioridad: Reponer ${topActionInsight.restockItem.productName} (capital cubre)`
        : `Prioridad: Cuidar capital al reponer ${topActionInsight.restockItem.productName}`;
    } else if (topActionInsight.type === 'slow_stock' && topActionInsight.slowProduct) {
      topPriorityLabel = `Prioridad: Liberar ${formatUsd(topActionInsight.slowProduct.lockedCapitalUsd)} en ${topActionInsight.slowProduct.productName}`;
    } else if (topActionInsight.type === 'combo_discovery') {
      topPriorityLabel = `Prioridad: ${topActionInsight.title}`;
    } else {
      topPriorityLabel = `Prioridad: ${topActionInsight.title}`;
    }
  }

  return {
    todaySalesUsd,
    todayTxCount,
    usualDailyAvgUsd,
    paceDeltaPct,
    paceStatus,
    paceSummaryLine,
    topPriorityLabel,
    ...(topActionInsight?.primaryActionKind
      ? { topPriorityActionKind: topActionInsight.primaryActionKind }
      : {}),
    ...(topActionInsight?.id ? { topPriorityInsightId: topActionInsight.id } : {}),
    peakHoursLabel,
    timeSlotLabel,
    preferredModeForSlot,
    preferredModeLabelForSlot,
  };
}

/**
 * Generates the unified, prioritized TOWER AI report.
 */
export function generateSmartAdminReport(params: {
  transactions: Transaction[];
  inventory: InventoryItem[];
  combos: MealCombo[];
  activeDrawerSession?: DrawerSession | null;
  latestDrawerSession?: DrawerSession | null;
  capitalMovements?: CapitalMovement[];
  rate: number;
  currentOpMode: OperationalMode;
  habitProfile: SmartAdminHabitProfile;
  nowMs?: number;
}): SmartAdminReport {
  const {
    transactions,
    inventory,
    combos,
    activeDrawerSession,
    latestDrawerSession,
    capitalMovements = [],
    rate,
    currentOpMode,
    habitProfile,
    nowMs = Date.now(),
  } = params;

  const {
    availableUsd: availableCapitalUsd,
    usdPart: availableCapitalUsdPart,
    bsPart: availableCapitalBsPart,
    sourceLabel: capitalSourceLabel,
  } = computeAvailableCapitalUsd({
    transactions,
    activeDrawerSession,
    latestDrawerSession,
    capitalMovements,
    rate,
    nowMs,
  });

  const { discoveries, comboPerformanceById } = analyzeComboPatternsAndBestSellers({
    transactions,
    inventory,
    combos,
    nowMs,
  });

  const restockItems = analyzeDemandAndRestockWithCapital({
    transactions,
    inventory,
    combos,
    availableCapitalUsd,
    nowMs,
  });

  const slowWindowDays = habitProfile.slowWindowDays || 21;
  const slowProducts = analyzeSlowMovingInventory({
    inventory,
    transactions,
    combos,
    restockItems,
    slowWindowDays,
    nowMs,
  });
  const totalSlowLockedCapitalUsd = roundMoney(
    slowProducts.reduce((sum, item) => sum + item.lockedCapitalUsd, 0)
  );

  const {
    preferredModeForHour,
    preferredModeMatches,
    preferredModeForSlot,
    preferredModeLabelForSlot,
    preferredActionsForHour,
    peakHoursLabel,
    quickShortcuts,
    timeSlotLabel,
  } = analyzeUserHabits({
    habitProfile,
    currentOpMode,
    transactions,
    hasRestockItems: restockItems.length > 0,
    hasSlowProducts: slowProducts.length > 0,
    nowMs,
  });

  const insights: SmartAdminInsight[] = [];

  // 1. Combo Discovery Insights
  if (discoveries.length > 0) {
    const topDisc = discoveries[0];
    const prodNames = topDisc.prefill.components.map((c) => c.productName).join(' + ');
    const windowPhrase = getTimeWindowPhrase(topDisc.mealCategory);
    insights.push({
      id: `combo_disc_${topDisc.key}`,
      type: 'combo_discovery',
      priority: 92,
      badge: 'Aprendizaje de Combos',
      title: `Patrón detectado (${topDisc.count} ventas juntos)`,
      message: `Tus clientes suelen llevar ${prodNames} ${windowPhrase}. ¿Crear combo rápido?`,
      accentTone: 'amber',
      primaryActionLabel: 'Crear Combo',
      primaryActionKind: 'create_combo',
      comboPrefill: topDisc.prefill,
    });
  }

  // Best-selling existing combo insight
  const topPerf = Object.values(comboPerformanceById)
    .filter((p) => p.isTopNow && p.salesCount >= 2)
    .sort((a, b) => b.salesCount - a.salesCount)[0];
  if (topPerf) {
    const comboObj = combos.find((c) => c.id === topPerf.comboId);
    if (comboObj) {
      insights.push({
        id: `combo_star_${comboObj.id}`,
        type: 'combo_star',
        priority: 65,
        badge: topPerf.badgeLabel || 'Combo Estrella',
        title: `${comboObj.name} destaca a esta hora`,
        message: `Este combo suma ${topPerf.salesCount} ventas y rinde mejor los ${topPerf.peakDayLabel} (${getMealCategoryLabel(topPerf.peakCategory)}). Ya quedó priorizado en Caja.`,
        accentTone: 'indigo',
      });
    }
  }

  // 2. Demand & Restock with Capital Check (// BLOCK: SMART_ADMIN_DEMAND_AND_CAPITAL)
  if (restockItems.length > 0) {
    const topRestock = restockItems[0];
    const shortQty =
      topRestock.recommendedPacks && topRestock.packLabel
        ? `${topRestock.recommendedPacks} ${pluralizeBulkEs(topRestock.packLabel, topRestock.recommendedPacks)}`
        : `${topRestock.recommendedUnits} ${topRestock.unit}`;
    const costLabel = `Costo est.: ${formatUsd(topRestock.estimatedCostUsd)}`;
    const stockoutNote =
      topRestock.stockoutDays > 0
        ? ` (ajustado por ${topRestock.stockoutDays}d sin stock)`
        : '';

    let restockMessage = '';
    if (topRestock.capitalPermits) {
      const lead =
        topRestock.growthPct > 0
          ? `Esta semana vendiste +${topRestock.growthPct}% de ${topRestock.productName}${stockoutNote}.`
          : topRestock.currentStock <= 0
          ? `${topRestock.productName} está agotado${stockoutNote} y su ritmo pide reposición.`
          : `${topRestock.productName} lleva ritmo de ${formatNum(topRestock.dailyVelocity, 1)} ${topRestock.unit}/día (quedan ~${formatNum(topRestock.daysRemaining ?? 0, 1)} días).`;
      restockMessage = `${lead} Te recomiendo comprar ${shortQty} extra para la próxima semana (${costLabel}) — tu capital en caja (${formatUsd(availableCapitalUsd)}) lo cubre sin problema.`;
    } else {
      const daysTag =
        topRestock.currentStock <= 0
          ? 'está agotado'
          : topRestock.daysRemaining !== null
          ? `se agota en ~${formatNum(topRestock.daysRemaining, topRestock.daysRemaining < 2 ? 1 : 0)} días`
          : 'tiene stock crítico';
      const growthTag = topRestock.growthPct > 0 ? ` (+${topRestock.growthPct}% demanda)` : '';
      let priorityHint = `tu capital actual (${formatUsd(availableCapitalUsd)}) es muy ajustado: reponlo apenas ingrese efectivo.`;
      if (
        topRestock.recommendedPacks &&
        topRestock.packLabel &&
        topRestock.affordablePacks &&
        topRestock.affordablePacks > 0 &&
        topRestock.bulkCostUsd
      ) {
        const partialCost = roundMoney(topRestock.affordablePacks * topRestock.bulkCostUsd);
        priorityHint = `prioriza ${topRestock.affordablePacks} ${pluralizeBulkEs(topRestock.packLabel, topRestock.affordablePacks)} (${formatUsd(partialCost)}) primero.`;
      } else if (topRestock.affordableUnits > 0) {
        const partialCost = roundMoney(topRestock.affordableUnits * topRestock.unitCostUsd);
        priorityHint = `prioriza ${topRestock.affordableUnits} ${topRestock.unit} (${formatUsd(partialCost)}) primero.`;
      }
      restockMessage = `${topRestock.productName} ${daysTag}${growthTag}${stockoutNote}. Reponer ${shortQty} cuesta ${formatUsd(topRestock.estimatedCostUsd)}, pero tu capital actual (${formatUsd(availableCapitalUsd)}) es ajustado: ${priorityHint}`;
    }

    insights.push({
      id: `restock_${topRestock.productId}`,
      type: 'restock_capital',
      priority: topRestock.capitalPermits ? 95 : 98,
      badge: topRestock.capitalPermits ? 'Compra y Capital' : 'Capital Ajustado',
      title: `Reposición sugerida: ${topRestock.productName}`,
      message: restockMessage,
      accentTone: topRestock.capitalPermits ? 'emerald' : 'orange',
      primaryActionLabel: 'Ver Lista de Compra',
      primaryActionKind: 'open_restock_list',
      restockItem: topRestock,
    });
  }

  // 3. Dead Stock & Trapped Capital + Rescue Actions (// BLOCK: SMART_ADMIN_DEAD_STOCK_AND_PROMO)
  if (slowProducts.length > 0) {
    const topSlow = slowProducts[0];
    const qtyText =
      topSlow.unit === 'Unid.'
        ? `${formatNum(topSlow.currentStock, topSlow.currentStock % 1 !== 0 ? 1 : 0)} ${
            topSlow.currentStock === 1 ? 'unidad' : 'unidades'
          }`
        : `${formatNum(topSlow.currentStock, 1)} ${topSlow.unit}`;
    const totalNote =
      slowProducts.length > 1
        ? ` (Total estancado en ${slowProducts.length} productos: ${formatUsd(totalSlowLockedCapitalUsd)})`
        : '';

    insights.push({
      id: `slow_${topSlow.productId}`,
      type: 'slow_stock',
      priority: topSlow.severity === 'critical' ? 88 : 82,
      badge:
        topSlow.severity === 'critical'
          ? `Capital Crítico · ${topSlow.daysWithoutSale}d`
          : `Capital Estancado · ${topSlow.daysWithoutSale}d`,
      title: `${topSlow.productName} (${formatUsd(topSlow.lockedCapitalUsd)} estancados)`,
      message: `Tienes ${formatUsd(topSlow.lockedCapitalUsd)} estancados en ${qtyText} de ${topSlow.productName} (${topSlow.daysWithoutSale} días sin venderse). Evita comprarlo de nuevo por ahora o ármalo en un combo gancho para recuperar capital.${totalNote}`,
      accentTone: 'orange',
      primaryActionLabel: topSlow.rescueComboPrefill ? 'Crear Combo Gancho' : 'Aplicar Oferta Rápida',
      primaryActionKind: topSlow.rescueComboPrefill ? 'create_combo' : 'apply_discount',
      ...(topSlow.rescueComboPrefill
        ? {
            secondaryActionLabel: 'Aplicar Oferta Rápida',
            secondaryActionKind: 'apply_discount' as const,
            comboPrefill: topSlow.rescueComboPrefill,
          }
        : {}),
      slowProduct: topSlow,
    });
  }

  // 4. User Habit Adaptation (// BLOCK: TOWER_AI_HABIT_ADAPTATION & // BLOCK: TOWER_AI_BRANDING)
  if (preferredModeForHour) {
    const isStreet = preferredModeForHour === 'street';
    const shortModeLabel = isStreet ? 'Ambulante / Ruta / Puesto Comercial' : 'Local / Negocio / Abasto';
    insights.push({
      id: `habit_mode_${preferredModeForHour}_${getWindowSlotFromHour(new Date(nowMs).getHours())}`,
      type: 'habit_adaptation',
      priority: 86,
      badge: 'Rutina TORRE IA',
      title: isStreet ? 'Sueles operar en Ruta a esta hora' : 'Sueles operar en Local a esta hora',
      message: isStreet
        ? `Sueles operar en ${shortModeLabel} a esta hora (${preferredModeMatches} veces recientes) — ¿cambiar modo o revisar carga del día?`
        : `Sueles operar en ${shortModeLabel} a esta hora (${preferredModeMatches} veces recientes) — ¿cambiar modo o ir directo a Caja?`,
      accentTone: 'blue',
      primaryActionLabel: isStreet ? 'Cambiar a Ruta' : 'Cambiar a Local',
      primaryActionKind: 'switch_mode',
      ...(isStreet
        ? {
            secondaryActionLabel: 'Carga del Día',
            secondaryActionKind: 'open_route_loadout' as const,
          }
        : {}),
      targetMode: preferredModeForHour,
    });
  }

  // Filter out recently dismissed insights
  const activeInsights = insights
    .filter((ins) => {
      const dismissedAt = habitProfile.dismissedIds[ins.id];
      return !(typeof dismissedAt === 'number' && nowMs - dismissedAt < DISMISS_TTL_MS);
    })
    .sort((a, b) => b.priority - a.priority);

  const dailyPulse = buildTowerAiDailyPulse({
    transactions,
    prioritizedInsights: activeInsights,
    peakHoursLabel,
    timeSlotLabel,
    preferredModeForSlot,
    preferredModeLabelForSlot,
    nowMs,
  });

  return {
    availableCapitalUsd,
    availableCapitalUsdPart,
    availableCapitalBsPart,
    capitalSourceLabel,
    insights: activeInsights,
    topInsights: activeInsights.slice(0, 3),
    totalActiveInsights: activeInsights.length,
    restockItems,
    slowProducts,
    totalSlowLockedCapitalUsd,
    comboDiscoveries: discoveries,
    comboPerformanceById,
    preferredModeForHour,
    preferredActionsForHour,
    quickShortcuts,
    dailyPulse,
    slowWindowDays,
  };
}
