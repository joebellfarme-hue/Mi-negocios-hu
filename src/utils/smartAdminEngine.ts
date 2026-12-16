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
  TowerAiAdminGuideSectionId,
  TowerAiAppLesson,
  TowerAiDailyPulse,
  TowerAiDataIssue,
  TowerAiGuideAction,
  TowerAiGuideIntent,
  TowerAiGuideResponse,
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
// BLOCK: MICRO_RETAIL_POS_AND_INVENTORY
import { computeMicroRetailStockBreakdown } from './microRetailEngine';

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
  // BLOCK: TOWER_AI_DATA_AUDITOR
  dataIssues: TowerAiDataIssue[];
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
  dataIssues: [],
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

// BLOCK: TOWER_AI_COMBO_NAMES
/**
 * Generates natural Spanish combo names aligned with Venezuelan store moments of day
 * (breakfast, lunch, afternoon snack, dinner, late-night treat), while staying 100% editable.
 */
export function buildNaturalTowerAiComboName(params: {
  mealCategory: MealComboCategory;
  avgHour?: number;
  existingNames?: Set<string>;
  productNames?: string[];
  isRescueCombo?: boolean;
}): string {
  const { mealCategory, avgHour, existingNames, productNames = [], isRescueCombo = false } = params;

  let baseName = 'Combo práctico del día';
  if (typeof avgHour === 'number' && Number.isFinite(avgHour)) {
    const h = ((Math.round(avgHour) % 24) + 24) % 24;
    if (h >= 5 && h < 12) {
      baseName = 'Combo para el Desayuno';
    } else if (h >= 12 && h < 15) {
      baseName = 'Combo para el Almuerzo';
    } else if (h >= 15 && h < 18) {
      baseName = 'Combo merienda de la tarde';
    } else if (h >= 18 && h < 21) {
      baseName = 'Combo de la cena';
    } else {
      baseName = 'Gusto de la noche';
    }
  } else if (mealCategory === 'desayuno') {
    baseName = 'Combo para el Desayuno';
  } else if (mealCategory === 'almuerzo') {
    baseName = 'Combo para el Almuerzo';
  } else if (mealCategory === 'cena') {
    baseName = 'Combo de la cena';
  } else if (isRescueCombo) {
    baseName = 'Combo ahorro del día';
  }

  const shortKeyword = (productNames[0] || '').trim().split(/\s+/)[0] || '';
  if (isRescueCombo && shortKeyword) {
    const rescueCandidate = `${baseName} · ${shortKeyword}`.slice(0, 72);
    if (!existingNames || !existingNames.has(rescueCandidate.toLowerCase())) {
      existingNames?.add(rescueCandidate.toLowerCase());
      return rescueCandidate;
    }
  }

  if (!existingNames || !existingNames.has(baseName.toLowerCase())) {
    existingNames?.add(baseName.toLowerCase());
    return baseName;
  }

  if (shortKeyword) {
    const withProduct = `${baseName} · ${shortKeyword}`.slice(0, 72);
    if (!existingNames.has(withProduct.toLowerCase())) {
      existingNames.add(withProduct.toLowerCase());
      return withProduct;
    }
  }

  let idx = 2;
  while (existingNames.has(`${baseName} (${idx})`.toLowerCase()) && idx < 20) {
    idx += 1;
  }
  const numbered = `${baseName} (${idx})`;
  existingNames.add(numbered.toLowerCase());
  return numbered;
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
    hourSum: number;
    qtySumA: number;
    qtySumB: number;
    lastTs: number;
  }

  const pairStats = new Map<string, PairStat>();
  const existingComboNames = new Set(
    combos.map((c) => (c.name || '').trim().toLowerCase()).filter(Boolean)
  );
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
          existing.hourSum += d.getHours();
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
            hourSum: d.getHours(),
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
    const avgHour = Math.round(st.hourSum / Math.max(1, st.totalCount));
    // // BLOCK: TOWER_AI_COMBO_NAMES
    const naturalComboName = buildNaturalTowerAiComboName({
      mealCategory,
      avgHour,
      existingNames: existingComboNames,
      productNames: [st.a.name, st.b.name],
    });

    discoveries.push({
      key,
      mealCategory,
      count: st.totalCount,
      prefill: {
        name: naturalComboName,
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
        const mealCategory: MealComboCategory =
          anchorItem.category === 'Charcutería' || anchorItem.category === 'Panadería'
            ? 'desayuno'
            : 'personalizado';
        // // BLOCK: TOWER_AI_COMBO_NAMES
        const rescueName = buildNaturalTowerAiComboName({
          mealCategory,
          productNames: [item.name, anchorItem.name],
          isRescueCombo: true,
        });

        rescueComboPrefill = {
          name: rescueName,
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

  const dataIssues = auditBusinessDataErrors({
    inventory,
    combos,
    transactions,
    rate,
  });

  const insights: SmartAdminInsight[] = [];

  // 0. Data Error Auditor Insight (// BLOCK: TOWER_AI_DATA_AUDITOR)
  if (dataIssues.length > 0) {
    const criticalCount = dataIssues.filter((d) => d.severity === 'critical').length;
    const firstIssue = dataIssues[0];
    insights.push({
      id: `data_audit_${dataIssues.length}_${criticalCount}`,
      type: 'data_audit',
      priority: criticalCount > 0 ? 97 : 84,
      badge: criticalCount > 0 ? `Error Crítico · ${dataIssues.length}` : `Revisar Datos · ${dataIssues.length}`,
      title:
        dataIssues.length === 1
          ? `Error detectado: ${firstIssue.productName}`
          : `${dataIssues.length} errores de datos detectados en tu negocio`,
      message:
        dataIssues.length === 1
          ? `${firstIssue.title}. ${firstIssue.detail} Puedes corregirlo directo desde TORRE IA.`
          : `Detecté ${dataIssues.length} ajustes por corregir (ej. ${firstIssue.productName}: ${firstIssue.title.toLowerCase()}). Revísalos y corrígelos en segundos para evitar descuadres.`,
      accentTone: criticalCount > 0 ? 'orange' : 'amber',
      primaryActionLabel: 'Revisar y Corregir',
      primaryActionKind: 'open_data_auditor',
      secondaryActionLabel: 'Ir a Inventarios',
      secondaryActionKind: 'go_to_tab',
      targetTab: 'inv',
    });
  }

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

  // 5. Practical Store Administration Advice (// BLOCK: TOWER_AI_ADMIN_GUIDE)
  const hasActiveInventoryOrSales = inventory.length > 0 || transactions.length > 0;
  if (hasActiveInventoryOrSales) {
    // 5a. Cash register change ("sencillo") & sales impulse advice
    const lowUsdCash = activeDrawerSession
      ? activeDrawerSession.openingCashUsd < 15 && availableCapitalUsd < 30
      : availableCapitalUsd < 20;
    const lowBsChange = activeDrawerSession
      ? activeDrawerSession.openingCashBs < 400 && availableCapitalBsPart < 600
      : availableCapitalBsPart < 500;

    if (lowUsdCash || lowBsChange) {
      insights.push({
        id: 'admin_cash_sencillo',
        type: 'admin_advice',
        priority: 76,
        badge: 'Consejo de Caja',
        title: 'Cuida el sencillo en Caja para no frenar ventas',
        message: `Tu disponibilidad actual (${formatUsd(availableCapitalUsd)}) tiene poco margen de cambio. Asegura billetes pequeños y sencillo en Bs antes de horas pico para cobrar rápido y seguir impulsando el negocio.`,
        accentTone: 'blue',
        primaryActionLabel: 'Ver Guía Administrativa',
        primaryActionKind: 'open_admin_guide',
        adminGuideSection: 'cash',
      });
    }

    // 5b. Restock scaling + slow-item cutback + capital recovery advice
    const fastTop = restockItems[0];
    const slowTop = slowProducts[0];
    if (fastTop && fastTop.recommendedPacks && fastTop.packLabel && fastTop.unitsPerBulk) {
      const prevApproxPacks = Math.max(1, Math.round(fastTop.thisWeekSold / fastTop.unitsPerBulk));
      const scaledPacks = Math.max(prevApproxPacks + 1, fastTop.recommendedPacks);
      const packName = pluralizeBulkEs(fastTop.packLabel, scaledPacks);
      const prevPackWord = pluralizeBulkEs(fastTop.packLabel, prevApproxPacks);
      const cutbackSuffix = slowTop
        ? ` Al mismo tiempo, recorta pedidos de ${slowTop.productName} (${slowTop.daysWithoutSale}d sin salir) y recupéralo con ofertas o combos.`
        : ' Prioriza tu capital en los productos que rotan todos los días y evita sobrecargar mercancía lenta.';

      insights.push({
        id: `admin_scale_${fastTop.productId}`,
        type: 'admin_advice',
        priority: 74,
        badge: 'Gestión de Inventario',
        title: `Escala pedido en ${fastTop.productName}`,
        message: `${fastTop.productName} movió ~${prevApproxPacks} ${prevPackWord} recientemente a ritmo de ${formatNum(fastTop.dailyVelocity, 1)} ${fastTop.unit}/día. Considera subir el próximo pedido a ${scaledPacks} ${packName} para no quedarte corto.${cutbackSuffix}`,
        accentTone: 'emerald',
        primaryActionLabel: 'Ver Guía Administrativa',
        primaryActionKind: 'open_admin_guide',
        adminGuideSection: 'restock',
      });
    } else if (slowTop) {
      insights.push({
        id: 'admin_capital_recovery',
        type: 'admin_advice',
        priority: 70,
        badge: 'Recuperar Capital',
        title: 'Prioriza los más vendidos y mueve los lentos',
        message: `Tienes ${formatUsd(totalSlowLockedCapitalUsd)} detenidos en inventario lento (como ${slowTop.productName}). Reduce sus próximas compras, activa ofertas/rebajas o combos gancho para recuperar ese efectivo e invertirlo en lo que más sale.`,
        accentTone: 'amber',
        primaryActionLabel: 'Ver Guía Administrativa',
        primaryActionKind: 'open_admin_guide',
        adminGuideSection: 'capital',
      });
    }
  }

  // 6. Micro-retail alert: fractionable products down to their last open pack (// BLOCK: MICRO_RETAIL_POS_AND_INVENTORY)
  const lastOpenPackItems = inventory
    .filter((item) => !item.restockPaused && item.microRetailEnabled && item.unitsPerPack && item.unitsPerPack > 1)
    .map((item) => ({ item, breakdown: computeMicroRetailStockBreakdown(item) }))
    .filter((x) => x.breakdown.isLastPackOpen)
    .sort((a, b) => a.breakdown.looseUnits - b.breakdown.looseUnits);

  if (lastOpenPackItems.length > 0) {
    const first = lastOpenPackItems[0];
    const packLabelLower = first.breakdown.packName.toLowerCase();
    const isFemale = /a$|cajetilla|caja|bolsa/i.test(packLabelLower);
    const singleBadge = isFemale
      ? `Última ${first.breakdown.packName} Abierta`
      : `Último ${first.breakdown.packName} Abierto`;

    const title =
      lastOpenPackItems.length === 1
        ? `${isFemale ? 'Última' : 'Último'} ${packLabelLower} abierta: ${first.item.name}`
        : `${lastOpenPackItems.length} productos en su última caja/cajetilla abierta`;

    const message =
      lastOpenPackItems.length === 1
        ? `Solo quedan ${formatNum(first.breakdown.looseUnits, 0)} unidades sueltas de ${first.item.name} en su última ${packLabelLower} abierta (0 selladas). Conviene reponer antes de quedar en cero.`
        : `Solo quedan unidades sueltas sin cajas/cajetillas selladas en: ${lastOpenPackItems
            .slice(0, 3)
            .map((x) => `${x.item.name} (${formatNum(x.breakdown.looseUnits, 0)} unid.)`)
            .join(', ')}${lastOpenPackItems.length > 3 ? ` y ${lastOpenPackItems.length - 3} más` : ''}. Conviene reponer pronto.`;

    insights.push({
      id: 'micro_retail_last_pack_open',
      type: 'micro_retail_alert',
      priority: 94,
      badge: lastOpenPackItems.length === 1 ? singleBadge : 'Última Caja/Cajetilla Abierta',
      title,
      message,
      accentTone: 'amber',
      primaryActionLabel: restockItems.length > 0 ? 'Ver Lista de Compra' : 'Ir a Inventarios',
      primaryActionKind: restockItems.length > 0 ? 'open_restock_list' : 'go_to_tab',
      ...(restockItems.length === 0 ? { targetTab: 'inv' as const } : {}),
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
    dataIssues,
    slowWindowDays,
  };
}

// BLOCK: TOWER_AI_DATA_AUDITOR
export function auditBusinessDataErrors(params: {
  inventory: InventoryItem[];
  combos?: MealCombo[];
  transactions?: Transaction[];
  rate: number;
}): TowerAiDataIssue[] {
  const { inventory, rate } = params;
  const issues: TowerAiDataIssue[] = [];

  if (!Number.isFinite(rate) || rate <= 0) {
    issues.push({
      id: 'audit_rate_invalid',
      productName: 'Tasa de cambio ($ / Bs)',
      kind: 'invalid_exchange_rate',
      severity: 'critical',
      title: 'La tasa de cambio está en 0 o inválida',
      detail: 'Sin una tasa válida, los montos en bolívares y vueltos en Caja no calculan correctamente.',
      currentValueLabel: `${formatNum(Number.isFinite(rate) ? rate : 0, 2)} Bs/$`,
      suggestedValueLabel: 'Configurar tasa BCV o del día en la barra superior',
      fixKind: 'go_to_settings',
      fixLabel: 'Ajustar Tasa',
    });
  }

  const nameBuckets = new Map<string, InventoryItem[]>();

  for (const item of inventory) {
    const normName = normalizeGuideQueryEs(item.name || '');
    if (normName) {
      const list = nameBuckets.get(normName) || [];
      list.push(item);
      nameBuckets.set(normName, list);
    }

    // 1. Negative stock
    if (item.quantity < -0.001) {
      issues.push({
        id: `audit_neg_${item.id}`,
        productId: item.id,
        productName: item.name,
        kind: 'negative_stock',
        severity: 'critical',
        title: 'Stock en negativo',
        detail: `Este producto marca existencia negativa (${formatNum(item.quantity, 2)} ${item.unit}). Ponlo en 0 o ajusta al conteo físico real.`,
        currentValueLabel: `${formatNum(item.quantity, 2)} ${item.unit}`,
        suggestedValueLabel: `0 ${item.unit} (reiniciar a cero)`,
        fixKind: 'reset_negative_stock',
        fixLabel: 'Poner en 0',
        suggestedNumber: 0,
      });
    }

    // 2. Missing sale price ($0)
    if (!Number.isFinite(item.salePrice) || item.salePrice <= 0) {
      const hasCost = Number.isFinite(item.costPrice) && item.costPrice > 0;
      const suggested = hasCost ? roundMoney(item.costPrice * 1.3) : 1;
      issues.push({
        id: `audit_noprice_${item.id}`,
        productId: item.id,
        productName: item.name,
        kind: 'missing_sale_price',
        severity: 'critical',
        title: 'Sin precio de venta ($0)',
        detail: hasCost
          ? `Tiene costo (${formatUsd(item.costPrice)}) pero su precio de venta está en $0.00. Al cobrarlo saldrá gratis en Caja.`
          : 'El precio de venta está en $0.00. Asígnale su precio antes de facturarlo en Caja.',
        currentValueLabel: '$0,00',
        suggestedValueLabel: hasCost ? `${formatUsd(suggested)} (+30% sobre costo)` : `${formatUsd(suggested)} (o escribe tu precio)`,
        fixKind: 'set_suggested_sale_price',
        fixLabel: `Fijar ${formatUsd(suggested)}`,
        suggestedNumber: suggested,
        allowManualNumber: true,
        manualNumberLabel: 'Precio de venta ($)',
      });
    } else if (
      Number.isFinite(item.costPrice) &&
      item.costPrice > 0 &&
      item.salePrice <= item.costPrice &&
      !item.promoActive
    ) {
      // 3. Selling at loss or 0% margin (excluding intentional active rescue promos)
      const suggested = roundMoney(item.costPrice * 1.25);
      issues.push({
        id: `audit_loss_${item.id}`,
        productId: item.id,
        productName: item.name,
        kind: 'selling_at_loss',
        severity: 'critical',
        title:
          item.salePrice < item.costPrice
            ? 'Precio de venta por debajo del costo (pérdida)'
            : 'Precio de venta igual al costo (sin ganancia)',
        detail: `Cuesta ${formatUsd(item.costPrice)} y lo vendes en ${formatUsd(item.salePrice)}. Cada venta resta rentabilidad al negocio.`,
        currentValueLabel: `Venta ${formatUsd(item.salePrice)} vs Costo ${formatUsd(item.costPrice)}`,
        suggestedValueLabel: `${formatUsd(suggested)} (+25% margen)`,
        fixKind: 'set_suggested_sale_price',
        fixLabel: `Subir a ${formatUsd(suggested)}`,
        suggestedNumber: suggested,
        allowManualNumber: true,
        manualNumberLabel: 'Nuevo precio ($)',
      });
    }

    // 4. Micro-retail open pack inconsistencies
    if (item.microRetailEnabled && item.unitsPerPack && item.unitsPerPack > 1) {
      const unitsPerPack = Math.round(item.unitsPerPack);
      if (
        item.openPackUnits !== undefined &&
        (item.openPackUnits > Math.max(0, item.quantity) + 0.001 || item.openPackUnits >= unitsPerPack)
      ) {
        const clampedTotal = Math.max(0, Math.round(item.quantity));
        const normalizedOpen =
          clampedTotal <= 0
            ? 0
            : Math.min(clampedTotal, Math.round(item.openPackUnits)) % unitsPerPack;
        issues.push({
          id: `audit_openpack_${item.id}`,
          productId: item.id,
          productName: item.name,
          kind: 'invalid_micro_retail_open',
          severity: 'warning',
          title: 'Unidades abiertas desajustadas con el stock',
          detail: `Marca ${formatNum(item.openPackUnits, 0)} unidades abiertas, pero su cajetilla/paquete trae ${unitsPerPack} y el total es ${formatNum(item.quantity, 0)}.`,
          currentValueLabel: `${formatNum(item.openPackUnits, 0)} sueltas abiertas`,
          suggestedValueLabel: `${normalizedOpen} sueltas abiertas`,
          fixKind: 'normalize_open_pack_units',
          fixLabel: 'Corregir conteo abierto',
          suggestedNumber: normalizedOpen,
        });
      }

      if (
        item.packPrice &&
        item.packPrice > 0 &&
        item.salePrice > 0 &&
        item.packPrice > roundMoney(item.salePrice * unitsPerPack) + 0.01
      ) {
        const suggestedPack = roundMoney(item.salePrice * unitsPerPack * 0.95);
        issues.push({
          id: `audit_overpack_${item.id}`,
          productId: item.id,
          productName: item.name,
          kind: 'overpriced_pack',
          severity: 'warning',
          title: 'El paquete completo cuesta más que por unidades sueltas',
          detail: `${unitsPerPack} unidades sueltas suman ${formatUsd(item.salePrice * unitsPerPack)}, pero el paquete completo está en ${formatUsd(item.packPrice)}.`,
          currentValueLabel: `${formatUsd(item.packPrice)} / paquete`,
          suggestedValueLabel: `${formatUsd(suggestedPack)} (-5% frente a sueltas)`,
          fixKind: 'set_suggested_pack_price',
          fixLabel: `Ajustar a ${formatUsd(suggestedPack)}`,
          suggestedNumber: suggestedPack,
          allowManualNumber: true,
          manualNumberLabel: 'Precio del paquete ($)',
        });
      }
    } else if (item.packPrice && item.packPrice > 0 && (!item.unitsPerPack || item.unitsPerPack <= 1)) {
      issues.push({
        id: `audit_packunits_${item.id}`,
        productId: item.id,
        productName: item.name,
        kind: 'pack_missing_units',
        severity: 'warning',
        title: 'Precio por paquete sin cantidad de unidades por paquete',
        detail: `Tiene precio de paquete (${formatUsd(item.packPrice)}), pero falta indicar cuántas unidades trae el paquete.`,
        currentValueLabel: `${item.unitsPerPack || 0} unid/paquete`,
        suggestedValueLabel: 'Definir unidades por paquete en Inventarios',
        fixKind: 'go_to_inventory',
        fixLabel: 'Editar en Inventarios',
      });
    }

    // 5. Bulk cost vs unit cost large mismatch
    if (
      item.unitsPerBulk &&
      item.unitsPerBulk > 1 &&
      item.bulkCost &&
      item.bulkCost > 0 &&
      item.costPrice > 0
    ) {
      const expectedBulkCost = roundMoney(item.costPrice * item.unitsPerBulk);
      const diffRatio = Math.abs(item.bulkCost - expectedBulkCost) / Math.max(0.01, expectedBulkCost);
      if (diffRatio > 0.45) {
        issues.push({
          id: `audit_bulkcost_${item.id}`,
          productId: item.id,
          productName: item.name,
          kind: 'invalid_bulk_cost_ratio',
          severity: 'warning',
          title: 'Costo por bulto desfasado frente al costo unitario',
          detail: `El bulto de ${item.unitsPerBulk} ${item.unit} figura en ${formatUsd(item.bulkCost)}, pero ${item.unitsPerBulk} × ${formatUsd(item.costPrice)} da ${formatUsd(expectedBulkCost)}.`,
          currentValueLabel: `Bulto ${formatUsd(item.bulkCost)}`,
          suggestedValueLabel: `${formatUsd(expectedBulkCost)} (${item.unitsPerBulk} × costo unitario)`,
          fixKind: 'align_bulk_cost',
          fixLabel: `Alinear a ${formatUsd(expectedBulkCost)}`,
          suggestedNumber: expectedBulkCost,
          allowManualNumber: true,
          manualNumberLabel: 'Costo del bulto ($)',
        });
      }
    }
  }

  // 6. Duplicate normalized names
  for (const [, list] of nameBuckets.entries()) {
    if (list.length > 1) {
      issues.push({
        id: `audit_dup_${list[0].id}`,
        productId: list[0].id,
        productName: list[0].name,
        kind: 'duplicate_product_name',
        severity: 'warning',
        title: `Nombre repetido (${list.length} fichas iguales)`,
        detail: `Existen ${list.length} productos con el mismo nombre «${list[0].name}». Unifícalos o diferencia el nombre para no dividir el stock.`,
        currentValueLabel: `${list.length} fichas repetidas`,
        suggestedValueLabel: 'Renombrar o fusionar en Inventarios',
        fixKind: 'go_to_inventory',
        fixLabel: 'Ver en Inventarios',
      });
    }
  }

  return issues.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'critical' ? -1 : 1;
    return a.productName.localeCompare(b.productName, 'es');
  });
}

// BLOCK: TOWER_AI_APP_TUTOR
export const TOWER_AI_APP_LESSONS: TowerAiAppLesson[] = [
  {
    id: 'tutor_caja_cobro',
    badge: 'Caja · Cobro Rápido',
    title: 'Cómo facturar en Caja, cobrar mixto y dar vuelto',
    summary:
      'Agrega productos por buscador, código corto o escáner; cobra con uno o varios métodos a la vez y genera factura o ticket Bluetooth.',
    steps: [
      'En Caja, busca por nombre, escanea código de barras o escribe el código corto (ej. «CO1» o «BM2») para agregar al carrito.',
      'Elige 1 método de pago (Divisas $, Efectivo Bs, Pago Móvil, Punto) o activa «+ Pago mixto» si el cliente combina monedas.',
      'Si el cliente entrega de más, anota lo recibido y el sistema calcula el vuelto exacto en $ y Bs según la tasa activa.',
    ],
    practicalTip:
      'Si sacas efectivo de la gaveta para gastos o retiros, regístralo en «Salida / Retiro» para que tu cierre cuadre exacto.',
    targetTab: 'caja',
    targetLabel: 'Ir a Caja',
  },
  {
    id: 'tutor_micro_retail',
    badge: 'Al Detal · Unidades Sueltas',
    title: 'Cómo vender unidades sueltas, cajetillas y brazos (cigarros, dulces)',
    summary:
      'Compra por bulto o cartón y vende 1 unidad suelta, 1 cajetilla o 1 brazo desde el mismo producto sin crear fichas repetidas.',
    steps: [
      'En Inventarios, edita o crea el producto (ej. Cigarros Consul) y activa «Venta Fraccionada al Detal por Unidad».',
      'Ingresa cuántas unidades trae la cajetilla/paquete (ej. 20) y, si quieres, cuántas cajetillas trae el brazo (ej. 10) + un código corto (ej. «CS1»).',
      'En Caja toca los botones rápidos «+1 Unid. suelta», «+1 Cajetilla» o «+1 Brazo». Si no quedan sueltas, el sistema abre automáticamente una cajetilla sellada.',
    ],
    practicalTip:
      'Los artículos sin código de barras se encuentran al instante tecleando su código corto de 2–4 letras en el buscador de Caja.',
    targetTab: 'inv',
    targetLabel: 'Configurar en Inventarios',
  },
  {
    id: 'tutor_inventarios_bultos',
    badge: 'Inventarios · Bultos y Balanza',
    title: 'Cómo cargar mercancía por bulto, peso (Kg) y vencimientos FIFO',
    summary:
      'Registra bultos con costo automático por unidad, controla lotes por fecha de vencimiento y pesa productos por kilos o gramos.',
    steps: [
      'Al agregar un producto en Inventarios, usa «Configuración de Bulto / Caja» para anotar cuántas unidades trae cada bulto y cuánto cuesta.',
      'Para queso, jamón o granos, elige unidad «Kg» y en Caja podrás digitar gramos o monto en $ / Bs directo en la balanza.',
      'Si manejas lotes con vencimiento, los lotes más próximos a vencer se descuentan primero (FIFO) al vender.',
    ],
    practicalTip:
      'Si ves algún precio o existencia equivocada, entra a «Corregir Datos» aquí en TORRE IA para arreglarlo en un toque.',
    targetTab: 'inv',
    targetLabel: 'Ir a Inventarios',
  },
  {
    id: 'tutor_fiados',
    badge: 'Fiados · Cobros WhatsApp',
    title: 'Cómo anotar fiados, registrar abonos y cobrar por WhatsApp',
    summary:
      'Descuenta el inventario en el momento que entregas mercancía fiada y controla abonos parciales hasta saldar la cuenta.',
    steps: [
      'Entra a la pestaña Fiados, selecciona o crea al cliente, agrega los productos fiados y guarda la cuenta.',
      'Para cobrar sin discusiones, toca el botón de WhatsApp/Recibo junto a «Abonar» para enviar su detalle actualizado.',
      'Cuando el cliente abone una parte o el total, toca «Abonar», indica el monto en $ y marca si ese dinero entra a la Caja actual.',
    ],
    practicalTip:
      'Si el cliente paga en efectivo en Caja, activa «Ingresar a Caja» al registrar el abono para que sume a tu arqueo del día.',
    targetTab: 'fia',
    targetLabel: 'Ir a Fiados',
  },
  {
    id: 'tutor_modos_updates',
    badge: 'Ajustes · Modos y Actualizaciones',
    title: 'Cómo usar Modo Local vs. Puesto Comercial y actualizar sin perder datos',
    summary:
      'Adapta la pantalla si vendes en local fijo o en ruta/puesto ambulante, ajusta tu tasa y actualiza la app de forma segura.',
    steps: [
      'En la barra superior alterna entre «Local / Negocio» y «Ambulante / Ruta / Puesto Comercial» (con lista de carga del día).',
      'Cambia la tasa del dólar en cualquier momento desde el indicador superior; todo el catálogo se recalcula al instante en Bs.',
      'Cuando salga una actualización disponible, toca «Guía y Novedades» o «Actualizar Ahora»: tus ventas, fiados e inventario nunca se borran.',
    ],
    practicalTip:
      'Si trabajas sin correo y luego quieres respaldo en la nube, ve a Ajustes y vincula tu cuenta Google para subir tus datos sin duplicarlos.',
    targetTab: 'set',
    targetLabel: 'Ir a Ajustes',
  },
];

// BLOCK: TOWER_AI_ADMIN_GUIDE
export interface TowerAiAdminGuideSection {
  id: TowerAiAdminGuideSectionId;
  title: string;
  subtitle: string;
  checklist: string[];
  practicalExample: string;
}

/**
 * Initial practical Administrative Guide inside TORRE IA for small store / route owners.
 */
export const TOWER_AI_ADMIN_GUIDE_SECTIONS: TowerAiAdminGuideSection[] = [
  {
    id: 'cash',
    title: '1. Caja y Sencillo Listo',
    subtitle: 'Evita perder ventas rápidas por falta de cambio',
    checklist: [
      'Asegura sencillo suficiente al abrir turno: billetes pequeños en dólares y bolívares en efectivo para dar vuelto sin trabas.',
      'No mezcles gastos personales con la gaveta; si sacas dinero, regístralo como retiro para que tu cuadre diario sea exacto.',
      'Revisa el capital real disponible antes de hacer compras grandes al proveedor.',
    ],
    practicalExample:
      'Regla práctica: si un cliente quiere llevar algo rápido y no hay vuelto, muchas veces se va. Tener cambio listo acelera la fila y protege la venta.',
  },
  {
    id: 'restock',
    title: '2. Compras según Velocidad Real',
    subtitle: 'Escala lo que vuela y recorta lo que se frena',
    checklist: [
      'Observa en cuántos días se agota cada lote o bulto de tus productos estrella antes de volver a pedir.',
      'Si un producto de alta rotación se vende más rápido de lo normal, aumenta proporcionalmente el siguiente pedido para no quedar en cero.',
      'Recorta o pausa los pedidos de mercancía con baja salida hasta liberar lo que ya tienes en estante.',
    ],
    practicalExample:
      'Ejemplo real: si compraste 20 bultos de Harina PAN y se vendieron en 5 días, la próxima compra puedes subirla a 25 bultos mientras reduces pedidos de productos lentos.',
  },
  {
    id: 'capital',
    title: '3. Recuperar Capital Estancado',
    subtitle: 'Convierte inventario lento en efectivo para lo más vendido',
    checklist: [
      'Prioriza siempre tu dinero en los productos de rotación diaria (los que pagan la operación y traen clientes todos los días).',
      'Cuando un artículo pase 14, 21 o 30 días sin moverse, frena su compra ("Pausar Compra") para no seguir enterrando capital.',
      'Únelo en un Combo Gancho con un producto estrella o aplica una oferta / rebaja controlada para recuperar el dinero rápido.',
    ],
    practicalExample:
      'Ejemplo real: es mejor recuperar $35 con una rebaja del 15% o un combo atractivo hoy e invertirlos en productos de venta diaria, que tener $40 inmóviles por meses.',
  },
  {
    id: 'sales',
    title: '4. Impulso por Horario y Combos',
    subtitle: 'Vende más en cada momento del día',
    checklist: [
      'Prepara combos listos en Caja según el horario: "Combo para el Desayuno", "Combo para el Almuerzo", "Combo merienda de la tarde", "Combo de la cena" y "Gusto de la noche".',
      'Ofrece promociones visibles en mostrador o por WhatsApp en tus horas de menor movimiento para mantener el flujo de caja activo.',
      'Usa el modo "Local / Negocio / Abasto" o "Ambulante / Ruta / Puesto Comercial" según tu jornada para que TORRE IA ajuste sus alertas a tu rutina.',
    ],
    practicalExample:
      'Ejemplo real: juntar harina + queso + mantequilla en un "Combo para el Desayuno" te ahorra tiempo en Caja y sube el valor de cada compra.',
  },
];

// BLOCK: TOWER_AI_INTERACTIVE_GUIDE
function normalizeGuideQueryEs(raw: string): string {
  return (raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function detectTowerAiGuideIntent(rawQuery: string): TowerAiGuideIntent {
  const q = normalizeGuideQueryEs(rawQuery);
  if (!q) return 'general';

  if (
    /(actualizar|actualizacion|novedad|novedades|que cambio|cambios|nueva version|version nueva|paso a paso para actualizar)/.test(
      q
    )
  ) {
    return 'app_update';
  }
  if (
    /(error|errores|corregir|arreglar|auditoria|revisar datos|datos mal|mal cargado|negativo|sin precio|duplicado|perdida|por debajo del costo)/.test(
      q
    )
  ) {
    return 'data_audit';
  }
  if (
    /(como funciona|enseñame|ensename|tutorial|aprender|como uso|como se usa|para que sirve|como cobro|como registro|como vendo|como cargo|cigarro|cigarros|suelto|sueltos|cajetilla|codigo corto|fiado|fiados|pago mixto|arqueo|cierre|balanza|ayuda con la app)/.test(
      q
    )
  ) {
    return 'app_tutorial';
  }
  if (
    /(dejar de comprar|no comprar|no debo comprar|evitar comprar|frenar compra|pausar compra|recortar pedido)/.test(
      q
    )
  ) {
    return 'stop_buying';
  }
  if (
    /(capital|viaje|viajar|que compro|compro|comprar|hace falta|que falta|reponer|reposicion|bulto|bultos|surtir|surtido|proveedor|al mayor|llevar|llevo|pedido|lista de compra|mercancia)/.test(
      q
    )
  ) {
    return 'restock_trip';
  }
  if (
    /(combo|combos|no se vende|no sale|lento|lentos|estancado|estancados|hueso|oferta|rebaja|liquidar|promocion|rotar|arma|armame|desayuno|almuerzo|merienda|cena|noche)/.test(
      q
    )
  ) {
    return 'slow_combo';
  }
  if (
    /(caja|sencillo|vuelto|cambio|ventas hoy|como vamos|prioridad|gaveta|efectivo|turno|dinero|saldo)/.test(
      q
    )
  ) {
    return 'cash_ops';
  }
  return 'general';
}

/**
 * Local, zero-API-cost conversational administrator engine for TORRE IA.
 * Connects user questions directly to live SmartAdminReport, inventory velocity,
 * combos, trapped capital, data audit issues, app tutorials, and cash/drawer balance.
 */
export function askTowerAiGuide(
  query: string,
  context: {
    report: SmartAdminReport;
    inventory: InventoryItem[];
    combos?: MealCombo[];
    businessName?: string;
    rate?: number;
    nowMs?: number;
  }
): TowerAiGuideResponse {
  const {
    report,
    inventory,
    combos = [],
    businessName = 'Mi Negocio Móvil',
    nowMs = Date.now(),
  } = context;
  const intent = detectTowerAiGuideIntent(query);
  const qNorm = normalizeGuideQueryEs(query);
  const currentHour = new Date(nowMs).getHours();
  const existingNames = new Set(
    combos.map((c) => (c.name || '').trim().toLowerCase()).filter(Boolean)
  );

  // 0A. App Update & Release Notes Intent (// BLOCK: APP_UPDATE_GUIDE)
  if (intent === 'app_update') {
    return {
      intent: 'app_update',
      title: 'Cómo actualizar la app paso a paso sin perder tus datos',
      summary:
        'Actualizar nunca borra tu inventario, tus ventas ni tus fiados. Solo descarga las mejoras nuevas y puedes revisar cada cambio antes.',
      bullets: [
        'Paso 1: Verifica que no estés en medio de una factura o editando un producto sin guardar.',
        'Paso 2: Abre «Guía de Actualizaciones» y toca «Buscar Actualización» o «Aplicar Actualización».',
        'Paso 3: Al volver, revisa los ajustes recomendados (Venta Fraccionada al Detal, Códigos Cortos y Revisión de Errores en TORRE IA).',
      ],
      highlightBox:
        'Novedades recientes: ahora tienes Venta Fraccionada (unidades sueltas, cajetillas y brazos), tutor interactivo en TORRE IA y corrector automático de datos.',
      actions: [
        {
          id: 'open_upd_guide',
          label: 'Abrir Guía de Actualización',
          kind: 'open_update_guide',
          primary: true,
        },
        {
          id: 'open_auditor_from_upd',
          label:
            report.dataIssues.length > 0
              ? `Revisar errores (${report.dataIssues.length})`
              : 'Auditar datos',
          kind: 'open_data_auditor',
        },
      ],
      followUpPrompts: [
        '🛠️ Revisar y corregir errores en mis datos',
        '📘 Enséñame cómo funciona la app paso a paso',
      ],
    };
  }

  // 0B. Data Error Auditor Intent (// BLOCK: TOWER_AI_DATA_AUDITOR)
  if (intent === 'data_audit') {
    const issues = report.dataIssues || [];
    if (issues.length === 0) {
      return {
        intent: 'data_audit',
        title: '¡Tu catálogo y tasa pasaron la auditoría sin errores!',
        summary: `Revisé tus ${inventory.length} productos y la tasa de cambio activa: no hay stocks negativos, precios en $0 ni ventas por debajo del costo.`,
        bullets: [
          'Todos los precios de venta están por encima de cero y cuidando tu margen.',
          'Las existencias y configuraciones de cajetillas/bultos están coherentes.',
          'Puedes volver a auditar en cualquier momento después de cargar mercancía nueva.',
        ],
        highlightBox:
          'Buena práctica: después de un conteo físico o una actualización, abre «Corregir Datos» para confirmar que todo siga cuadrado.',
        actions: [
          {
            id: 'go_inv_clean',
            label: 'Ver Inventarios',
            kind: 'go_to_inventarios',
            primary: true,
          },
          {
            id: 'open_tutor_clean',
            label: 'Aprender trucos de la app',
            kind: 'open_app_tutor',
          },
        ],
        followUpPrompts: [
          '🛒 Voy a comprar / ir a la capital: ¿qué llevo?',
          '📘 Enséñame cómo funciona la app paso a paso',
        ],
      };
    }

    const criticalCount = issues.filter((i) => i.severity === 'critical').length;
    return {
      intent: 'data_audit',
      title: `Detecté ${issues.length} ${issues.length === 1 ? 'error de datos' : 'errores de datos'} para corregir`,
      summary:
        criticalCount > 0
          ? `Hay ${criticalCount} ${criticalCount === 1 ? 'error crítico' : 'errores críticos'} (como precio $0, venta en pérdida o stock negativo) que pueden afectar tu Caja.`
          : 'Encontré ajustes de configuración en empaques o bultos que conviene alinear para que los cálculos queden exactos.',
      bullets: issues.slice(0, 5).map(
        (iss) =>
          `${iss.productName}: ${iss.title} (${iss.currentValueLabel} → sugerido: ${iss.suggestedValueLabel}).`
      ),
      highlightBox:
        'Toca «Corregir Errores» para arreglarlos en un toque o escribir el precio exacto sin salir de TORRE IA.',
      actions: [
        {
          id: 'open_data_fix_panel',
          label: `Corregir Errores (${issues.length})`,
          kind: 'open_data_auditor',
          primary: true,
        },
        {
          id: 'go_inv_audit',
          label: 'Ir a Inventarios',
          kind: 'go_to_inventarios',
        },
      ],
      followUpPrompts: [
        '📘 Enséñame cómo funciona la app paso a paso',
        '🔄 Cómo actualizar la app sin perder datos',
      ],
    };
  }

  // 0C. Interactive App Tutor Intent (// BLOCK: TOWER_AI_APP_TUTOR)
  if (intent === 'app_tutorial') {
    const matchedLesson =
      /(cigarro|cigarros|suelto|sueltos|cajetilla|brazo|detal|fraccion|caramelo|galleta)/.test(qNorm)
        ? TOWER_AI_APP_LESSONS.find((l) => l.id === 'tutor_micro_retail')
        : /(fiado|fiados|abono|credito|debe|whatsapp)/.test(qNorm)
        ? TOWER_AI_APP_LESSONS.find((l) => l.id === 'tutor_fiados')
        : /(inventario|bulto|bultos|fifo|lote|vencimiento|balanza|kilo|gramo|cargar producto)/.test(qNorm)
        ? TOWER_AI_APP_LESSONS.find((l) => l.id === 'tutor_inventarios_bultos')
        : /(modo|puesto comercial|ruta|tasa|ajuste|nube|respaldo)/.test(qNorm)
        ? TOWER_AI_APP_LESSONS.find((l) => l.id === 'tutor_modos_updates')
        : /(caja|cobro|vuelto|pago mixto|arqueo|cierre|codigo corto|escaner|factura|ticket)/.test(qNorm)
        ? TOWER_AI_APP_LESSONS.find((l) => l.id === 'tutor_caja_cobro')
        : undefined;

    if (matchedLesson) {
      const tabActionKind: TowerAiGuideAction['kind'] =
        matchedLesson.targetTab === 'inv'
          ? 'go_to_inventarios'
          : matchedLesson.targetTab === 'fia'
          ? 'go_to_fiados'
          : matchedLesson.targetTab === 'set'
          ? 'go_to_ajustes'
          : 'go_to_caja';

      return {
        intent: 'app_tutorial',
        title: matchedLesson.title,
        summary: matchedLesson.summary,
        bullets: matchedLesson.steps,
        highlightBox: `Consejo rápido: ${matchedLesson.practicalTip}`,
        actions: [
          {
            id: `tutor_go_${matchedLesson.id}`,
            label: matchedLesson.targetLabel,
            kind: tabActionKind,
            primary: true,
          },
          {
            id: 'tutor_all_lessons',
            label: 'Ver todas las lecciones',
            kind: 'open_app_tutor',
          },
        ],
        followUpPrompts: [
          '🚬 ¿Cómo vendo unidades sueltas y cajetillas?',
          '🛠️ Revisar y corregir errores en mis datos',
          '🔄 Cómo actualizar la app sin perder datos',
        ],
      };
    }

    return {
      intent: 'app_tutorial',
      title: 'Aprende cómo funciona Mi Negocio Móvil paso a paso',
      summary:
        'Puedo guiarte en vivo por cada parte de tu negocio. Aquí tienes lo esencial de los módulos principales:',
      bullets: TOWER_AI_APP_LESSONS.map((l) => `${l.badge}: ${l.summary}`),
      highlightBox:
        'Abre «Aprende la App» para ver los 3 pasos exactos de cada módulo y saltar directo a practicarlo.',
      actions: [
        {
          id: 'open_full_tutor',
          label: 'Abrir Lecciones Paso a Paso',
          kind: 'open_app_tutor',
          primary: true,
        },
        {
          id: 'tutor_open_audit',
          label:
            report.dataIssues.length > 0
              ? `Corregir Datos (${report.dataIssues.length})`
              : 'Revisar Datos',
          kind: 'open_data_auditor',
        },
      ],
      followUpPrompts: [
        '🚬 ¿Cómo vendo unidades sueltas y cajetillas?',
        '💳 ¿Cómo anoto fiados y cobro por WhatsApp?',
        '🔄 Cómo actualizar la app sin perder datos',
      ],
    };
  }

  // 1. Restock / Trip to Capital Intent
  if (intent === 'restock_trip') {
    const restockById = new Set(report.restockItems.map((r) => r.productId));
    const urgentOrNear = report.restockItems.filter(
      (r) => r.currentStock <= 0 || r.daysRemaining === null || r.daysRemaining <= 5 || r.growthPct >= 15
    );
    const restockPool = urgentOrNear.length > 0 ? urgentOrNear : report.restockItems;

    const fallbackLowItems = inventory
      .filter(
        (item) =>
          !item.restockPaused &&
          !restockById.has(item.id) &&
          item.quantity <= 3 &&
          item.salePrice > 0
      )
      .slice(0, 4);

    type TripLine = {
      name: string;
      qtyLabel: string;
      costUsd: number;
      statusNote: string;
      scaleNote?: string;
    };

    const tripLines: TripLine[] = restockPool.slice(0, 8).map((r) => {
      const statusNote =
        r.currentStock <= 0
          ? 'agotado'
          : r.daysRemaining !== null
          ? `queda ~${formatNum(r.daysRemaining, r.daysRemaining < 2 ? 1 : 0)}d`
          : `stock ${formatNum(r.currentStock, 1)} ${r.unit}`;

      let scaleNote: string | undefined;
      if (r.recommendedPacks && r.packLabel && r.unitsPerBulk && r.thisWeekSold >= r.unitsPerBulk) {
        const prevPacks = Math.max(1, Math.round(r.thisWeekSold / r.unitsPerBulk));
        if (r.recommendedPacks > prevPacks || r.growthPct >= 15) {
          scaleNote = `salió rápido (~${prevPacks} ${pluralizeBulkEs(r.packLabel, prevPacks)}/sem) → sube a ${r.recommendedPacks} ${pluralizeBulkEs(r.packLabel, r.recommendedPacks)}`;
        }
      }

      return {
        name: r.productName,
        qtyLabel: r.qtyLabel,
        costUsd: r.estimatedCostUsd,
        statusNote,
        scaleNote,
      };
    });

    const fallbackLastOpenItems = inventory
      .filter((item) => {
        if (item.restockPaused || restockById.has(item.id)) return false;
        if (!item.microRetailEnabled || !item.unitsPerPack || item.unitsPerPack <= 1) return false;
        return computeMicroRetailStockBreakdown(item).isLastPackOpen;
      })
      .slice(0, 4);

    const lastOpenIds = new Set(fallbackLastOpenItems.map((x) => x.id));

    for (const openItem of fallbackLastOpenItems) {
      if (tripLines.length >= 8) break;
      const bd = computeMicroRetailStockBreakdown(openItem);
      const hasBrazo = Boolean(bd.unitsPerBrazo > 0 && bd.packsPerBrazo > 1);
      const targetUnits = hasBrazo ? bd.unitsPerBrazo : bd.unitsPerPack;
      const qtyLabel = hasBrazo
        ? `1 ${bd.brazoName.toLowerCase()} (${bd.packsPerBrazo} ${pluralizeBulkEs(bd.packName, bd.packsPerBrazo)})`
        : `1 ${bd.packName.toLowerCase()} (${bd.unitsPerPack} ${openItem.unit})`;
      const unitCost = openItem.costPrice > 0 ? openItem.costPrice : roundMoney(openItem.salePrice * 0.72);
      const estCost = roundMoney(targetUnits * unitCost);
      tripLines.push({
        name: openItem.name,
        qtyLabel,
        costUsd: estCost,
        statusNote: `última ${bd.packName.toLowerCase()} abierta (${formatNum(bd.looseUnits, 0)} unid.)`,
      });
    }

    for (const low of fallbackLowItems) {
      if (tripLines.length >= 8) break;
      if (lastOpenIds.has(low.id)) continue;
      const hasBulk = Boolean(low.unitsPerBulk && low.unitsPerBulk > 1);
      const bulkUnit = (low.bulkUnitName || 'bulto').trim().toLowerCase();
      const targetUnits = hasBulk && low.unitsPerBulk ? low.unitsPerBulk : Math.max(6, Math.ceil(6 - low.quantity));
      const unitCost = low.costPrice > 0 ? low.costPrice : roundMoney(low.salePrice * 0.72);
      const estCost =
        hasBulk && low.bulkCost && low.bulkCost > 0
          ? roundMoney(low.bulkCost)
          : roundMoney(targetUnits * unitCost);
      tripLines.push({
        name: low.name,
        qtyLabel: hasBulk ? `1 ${bulkUnit} (${targetUnits} ${low.unit})` : `${targetUnits} ${low.unit}`,
        costUsd: estCost,
        statusNote: low.quantity <= 0 ? 'agotado' : `solo ${formatNum(low.quantity, 1)} ${low.unit}`,
      });
    }

    if (tripLines.length === 0) {
      return {
        intent: 'restock_trip',
        title: 'Inventario bien surtido para este viaje',
        summary: `Tus productos activos tienen existencia suficiente para los próximos días. Tu capital disponible es ${formatUsd(report.availableCapitalUsd)}.`,
        bullets: [
          'No detecto productos críticos ni por agotarse en los próximos 3–5 días.',
          ...(report.slowProducts.length > 0
            ? [
                `Evita comprar mercancía lenta como ${report.slowProducts
                  .slice(0, 2)
                  .map((s) => s.productName)
                  .join(' y ')} (${formatUsd(report.totalSlowLockedCapitalUsd)} estancados).`,
              ]
            : ['Guarda tu efectivo o aprovecha oportunidades puntuales en tus productos de mayor rotación.']),
        ],
        highlightBox:
          'Consejo del administrador: si vas al mayor, compra solo tus productos ancla si consigues mejor costo por bulto.',
        actions: [
          { id: 'go_inv', label: 'Revisar Inventarios', kind: 'go_to_inventarios', primary: true },
          ...(report.slowProducts.length > 0
            ? [{ id: 'slow_open', label: 'Ver capital estancado', kind: 'open_slow_stock_list' as const }]
            : []),
        ],
        followUpPrompts: [
          '💵 Revisar caja, sencillo y prioridad de hoy',
          '🎁 Ármame un combo con lo que poco se vende',
        ],
      };
    }

    const totalCostUsd = roundMoney(tripLines.reduce((sum, l) => sum + l.costUsd, 0));
    const capitalCoversAll = report.availableCapitalUsd >= totalCostUsd && report.availableCapitalUsd > 0;
    let runningBudget = Math.max(0, report.availableCapitalUsd);
    let affordableCount = 0;
    for (const l of tripLines) {
      if (l.costUsd <= runningBudget + 0.01) {
        runningBudget = roundMoney(runningBudget - l.costUsd);
        affordableCount += 1;
      } else {
        break;
      }
    }

    const bullets = tripLines.map((l) => {
      const scaleText = l.scaleNote ? ` · ${l.scaleNote}` : '';
      return `${l.name}: llevar ${l.qtyLabel} (~${formatUsd(l.costUsd)} · ${l.statusNote}${scaleText})`;
    });

    if (report.slowProducts.length > 0) {
      bullets.push(
        `No reponer en este viaje: ${report.slowProducts
          .slice(0, 2)
          .map((s) => `${s.productName} (${s.daysWithoutSale}d sin salir)`)
          .join(', ')}.`
      );
    }

    const whatsappTripText = [
      `*LISTA DE COMPRA PARA EL VIAJE — ${businessName}*`,
      `Capital en caja: ${formatUsd(report.availableCapitalUsd)} | Estimado lista: ${formatUsd(totalCostUsd)}`,
      '',
      ...tripLines.map((l) => `• ${l.name}: ${l.qtyLabel} (~${formatUsd(l.costUsd)})`),
    ].join('\n');

    const highlightBox = capitalCoversAll
      ? `Tu capital en caja (${formatUsd(report.availableCapitalUsd)}) cubre todo este pedido (~${formatUsd(totalCostUsd)}) y te quedan ~${formatUsd(report.availableCapitalUsd - totalCostUsd)} de respaldo para sencillo.`
      : `Pedido estimado: ${formatUsd(totalCostUsd)} vs. capital en caja ${formatUsd(report.availableCapitalUsd)}. Prioriza los primeros ${Math.max(1, affordableCount)} productos más vendidos y deja reserva de sencillo.`;

    return {
      intent: 'restock_trip',
      title: `Lista recomendada para tu viaje (${tripLines.length} prod.)`,
      summary:
        'Incluye productos agotados, los que caen en 3–5 días según tu ritmo de venta y ajustes de bultos para tus más vendidos:',
      bullets,
      highlightBox,
      actions: [
        {
          id: 'copy_trip',
          label: 'Copiar lista para el viaje',
          kind: 'copy_shopping_list',
          primary: true,
          copyText: whatsappTripText,
        },
        ...(report.restockItems.length > 0
          ? [{ id: 'open_restock', label: 'Ajustar cantidades', kind: 'open_restock_list' as const }]
          : []),
        { id: 'go_inv', label: 'Ver Inventarios', kind: 'go_to_inventarios' },
      ],
      followUpPrompts: [
        '🛑 ¿Qué productos debo dejar de comprar?',
        '💵 Revisar caja, sencillo y prioridad de hoy',
      ],
    };
  }

  // 2. Stop-Buying / Slow-Stock Cutback Intent
  if (intent === 'stop_buying') {
    const pausedItems = inventory.filter((i) => i.restockPaused);
    if (report.slowProducts.length === 0 && pausedItems.length === 0) {
      return {
        intent: 'stop_buying',
        title: 'Sin frenos críticos de inventario por ahora',
        summary: `No tienes productos estancados por más de ${report.slowWindowDays} días. Mantén tu capital enfocado en los de mayor rotación diaria.`,
        bullets: [
          'Revisa cada semana qué artículos tardan más en moverse antes de repetir pedido.',
          'Si ves mercancía acumulada, arma un combo o aplica una rebaja rápida antes de que cumpla el mes.',
        ],
        actions: [
          { id: 'go_inv', label: 'Ver Inventarios', kind: 'go_to_inventarios', primary: true },
        ],
        followUpPrompts: [
          '🛒 Voy a comprar / ir a la capital: ¿qué llevo?',
          '🎁 Ármame un combo con lo que poco se vende',
        ],
      };
    }

    const topSlow = report.slowProducts[0];
    const bullets = report.slowProducts.slice(0, 5).map(
      (sp) =>
        `${sp.productName}: ${formatUsd(sp.lockedCapitalUsd)} estancados (${sp.daysWithoutSale}d sin salida, stock ${formatNum(sp.currentStock, 1)} ${sp.unit})`
    );
    if (pausedItems.length > 0 && bullets.length < 5) {
      bullets.push(
        `Ya tienes ${pausedItems.length} producto(s) marcados como «No reponer por ahora».`
      );
    }

    return {
      intent: 'stop_buying',
      title: `Frena compra en ${report.slowProducts.length || pausedItems.length} producto(s)`,
      summary:
        report.slowProducts.length > 0
          ? `Tienes ${formatUsd(report.totalSlowLockedCapitalUsd)} atrapados en mercancía lenta. No vuelvas a pedirlos hasta recuperar ese dinero:`
          : 'Ya pausaste la compra de artículos lentos; enfoca tus recursos en vender lo que queda en estante:',
      bullets,
      highlightBox:
        'Plan de rescate: pausa nuevos pedidos, únelos en un combo con un producto estrella o activa una oferta de liquidación.',
      actions: [
        ...(topSlow
          ? [
              {
                id: 'discount_slow',
                label: 'Aplicar oferta',
                kind: 'apply_discount' as const,
                primary: true,
                slowProduct: topSlow,
              },
            ]
          : []),
        ...(topSlow?.rescueComboPrefill
          ? [
              {
                id: 'combo_slow',
                label: 'Crear este combo',
                kind: 'create_combo' as const,
                comboPrefill: topSlow.rescueComboPrefill,
              },
            ]
          : []),
        { id: 'open_slow', label: 'Ver todo el estancado', kind: 'open_slow_stock_list' },
      ],
      followUpPrompts: [
        '🎁 Ármame un combo con lo que poco se vende',
        '🛒 Voy a comprar / ir a la capital: ¿qué llevo?',
      ],
    };
  }

  // 3. Slow-Moving / Rescue Combo Ideas Intent
  if (intent === 'slow_combo') {
    const topSlow = report.slowProducts.find((s) => s.rescueComboPrefill) || report.slowProducts[0];
    const topDisc = report.comboDiscoveries[0];

    if (topSlow && topSlow.rescueComboPrefill) {
      const mealCat = getSuggestedMealCategoryForHour(currentHour);
      const naturalComboName = buildNaturalTowerAiComboName({
        mealCategory: topSlow.rescueComboPrefill.mealCategory === 'personalizado' ? mealCat : topSlow.rescueComboPrefill.mealCategory,
        avgHour: currentHour,
        existingNames: new Set(existingNames),
        productNames: [topSlow.productName, topSlow.anchorProductName || ''],
        isRescueCombo: true,
      });
      const prefill: SmartAdminComboPrefill = {
        ...topSlow.rescueComboPrefill,
        name: naturalComboName,
      };
      const compDesc = prefill.components
        .map((c) => `${formatNum(c.quantity, 1)} ${c.unit} de ${c.productName}`)
        .join(' + ');

      return {
        intent: 'slow_combo',
        title: `Idea de combo: "${prefill.name}"`,
        summary: `${topSlow.productName} lleva ${topSlow.daysWithoutSale} días sin salir (${formatUsd(topSlow.lockedCapitalUsd)} retenidos). Emparejarlo con ${topSlow.anchorProductName || 'tu producto estrella'} acelera la recuperación:`,
        bullets: [
          `Nombre sugerido (editable): ${prefill.name}`,
          `Incluye: ${compDesc}`,
          `Precio recomendado: ${formatUsd(prefill.fixedPriceUsd)} (protege tu costo y resulta atractivo para el cliente).`,
        ],
        highlightBox:
          'También puedes aplicar una rebaja directa en mostrador si prefieres venderlo individual más rápido.',
        actions: [
          {
            id: 'create_rescue_combo',
            label: 'Crear este combo',
            kind: 'create_combo',
            primary: true,
            comboPrefill: prefill,
          },
          {
            id: 'apply_rescue_discount',
            label: 'Aplicar oferta',
            kind: 'apply_discount',
            slowProduct: topSlow,
          },
          { id: 'open_slow_all', label: 'Ver estancados', kind: 'open_slow_stock_list' },
        ],
        followUpPrompts: [
          '🛑 ¿Qué productos debo dejar de comprar?',
          '💵 Revisar caja, sencillo y prioridad de hoy',
        ],
      };
    }

    if (topDisc) {
      const prefill = topDisc.prefill;
      const compDesc = prefill.components
        .map((c) => `${formatNum(c.quantity, 1)} ${c.unit} de ${c.productName}`)
        .join(' + ');
      return {
        intent: 'slow_combo',
        title: `Combo natural sugerido: "${prefill.name}"`,
        summary: `Detecté que tus clientes llevan juntos estos productos (${topDisc.count} veces). Armarlo como combo agiliza Caja y sube la venta:`,
        bullets: [
          `Nombre sugerido (editable): ${prefill.name}`,
          `Incluye: ${compDesc}`,
          `Precio sugerido: ${formatUsd(prefill.fixedPriceUsd)}`,
        ],
        actions: [
          {
            id: 'create_pattern_combo',
            label: 'Crear este combo',
            kind: 'create_combo',
            primary: true,
            comboPrefill: prefill,
          },
          { id: 'open_all_combos', label: 'Abrir módulo de Combos', kind: 'open_combos' },
        ],
        followUpPrompts: [
          '🛒 Voy a comprar / ir a la capital: ¿qué llevo?',
          '💵 Revisar caja, sencillo y prioridad de hoy',
        ],
      };
    }

    // Fallback: pair lowest-turnover available item with top-selling or staple item
    const available = inventory.filter((i) => i.quantity > 0 && i.salePrice > 0);
    if (available.length >= 2) {
      const sortedByRecent = [...available].sort(
        (a, b) => (a.lastSoldTs || 0) - (b.lastSoldTs || 0)
      );
      const slowCand = sortedByRecent[0];
      const anchorCand =
        [...available]
          .reverse()
          .find((x) => x.id !== slowCand.id && (x.pinnedBestSeller || x.lastSoldTs)) ||
        available.find((x) => x.id !== slowCand.id)!;

      const mealCat = getSuggestedMealCategoryForHour(currentHour);
      const naturalName = buildNaturalTowerAiComboName({
        mealCategory: mealCat,
        avgHour: currentHour,
        existingNames: new Set(existingNames),
        productNames: [slowCand.name, anchorCand.name],
      });
      const anchorQty = anchorCand.unit === 'Kg' && anchorCand.salePrice >= 6 ? 0.5 : 1;
      const normalSum = roundMoney(anchorCand.salePrice * anchorQty + slowCand.salePrice);
      const costFloor = roundMoney(
        ((anchorCand.costPrice > 0 ? anchorCand.costPrice : anchorCand.salePrice * 0.72) * anchorQty +
          (slowCand.costPrice > 0 ? slowCand.costPrice : slowCand.salePrice * 0.72)) *
          1.05
      );
      const suggestedPrice = Math.min(normalSum, Math.max(costFloor, roundMoney(normalSum * 0.9)));

      const prefill: SmartAdminComboPrefill = {
        name: naturalName,
        mealCategory: mealCat,
        pricingMode: 'fixed',
        fixedPriceUsd: suggestedPrice,
        components: [
          {
            productId: anchorCand.id,
            productName: anchorCand.name,
            unit: anchorCand.unit,
            quantity: anchorQty,
            unitPriceSnapshot: anchorCand.salePrice,
          },
          {
            productId: slowCand.id,
            productName: slowCand.name,
            unit: slowCand.unit,
            quantity: 1,
            unitPriceSnapshot: slowCand.salePrice,
          },
        ],
        notes: `Combo sugerido por TORRE IA (${naturalName})`,
      };

      return {
        intent: 'slow_combo',
        title: `Propuesta de combo: "${naturalName}"`,
        summary:
          'No tienes mercancía crítica estancada, pero puedes combinar tu producto de menor rotación reciente con uno de salida rápida:',
        bullets: [
          `Nombre sugerido (editable): ${naturalName}`,
          `Incluye: ${anchorQty} ${anchorCand.unit} de ${anchorCand.name} + 1 ${slowCand.unit} de ${slowCand.name}`,
          `Precio sugerido: ${formatUsd(suggestedPrice)} (vs. ${formatUsd(normalSum)} por separado).`,
        ],
        actions: [
          {
            id: 'create_fallback_combo',
            label: 'Crear este combo',
            kind: 'create_combo',
            primary: true,
            comboPrefill: prefill,
          },
          { id: 'open_all_combos', label: 'Ver mis combos', kind: 'open_combos' },
        ],
        followUpPrompts: [
          '🛒 Voy a comprar / ir a la capital: ¿qué llevo?',
          '💵 Revisar caja, sencillo y prioridad de hoy',
        ],
      };
    }

    return {
      intent: 'slow_combo',
      title: 'Agrega al menos 2 productos con stock para armar combos',
      summary:
        'Aún faltan productos activos en inventario para combinar un artículo de salida rápida con uno más lento.',
      bullets: [
        'Carga tus productos principales (ej. Harina PAN, queso, bebidas, café) en Inventarios.',
        'Luego pide a TORRE IA un «Combo para el Desayuno», «Combo para el Almuerzo» o «Combo merienda de la tarde».',
      ],
      actions: [{ id: 'go_inv', label: 'Ir a Inventarios', kind: 'go_to_inventarios', primary: true }],
      followUpPrompts: ['💵 Revisar caja, sencillo y prioridad de hoy'],
    };
  }

  // 4. Cash & Daily Operations Intent
  if (intent === 'cash_ops') {
    const pulse = report.dailyPulse;
    const lowSencilloUsd = report.availableCapitalUsdPart < 20;
    const lowSencilloBs = report.availableCapitalBsPart < 500;
    const sencilloNote =
      lowSencilloUsd || lowSencilloBs
        ? `Atención al sencillo: tienes ${formatUsd(report.availableCapitalUsdPart)} y ${formatNum(report.availableCapitalBsPart, 0)} Bs de referencia. Asegura cambio pequeño ($1–$5 y Bs) para no trancar ventas rápidas.`
        : `Buen respaldo de sencillo (${formatUsd(report.availableCapitalUsdPart)} + ${formatNum(report.availableCapitalBsPart, 0)} Bs) para operar fluido en mostrador.`;

    const bullets = [
      pulse.paceSummaryLine,
      sencilloNote,
      pulse.topPriorityLabel,
      ...(pulse.peakHoursLabel
        ? [`Tu franja más movida suele ser ${pulse.peakHoursLabel}: ten combos y cambio listos antes de esa hora.`]
        : ['Registra cada gasto o retiro aparte para que el arqueo del cierre cuadre exacto.']),
    ];

    const priorityAction: TowerAiGuideAction | null =
      report.restockItems.length > 0
        ? { id: 'prio_restock', label: 'Ver lista de compra', kind: 'open_restock_list' }
        : report.slowProducts.length > 0
        ? { id: 'prio_slow', label: 'Ver capital estancado', kind: 'open_slow_stock_list' }
        : null;

    return {
      intent: 'cash_ops',
      title: 'Estado de Caja, Sencillo y Prioridad de Hoy',
      summary: `Capital en ${report.capitalSourceLabel}: ${formatUsd(report.availableCapitalUsd)}. Así va tu jornada de ${pulse.timeSlotLabel}:`,
      bullets,
      highlightBox:
        'Regla de oro del administrador: mantener sencillo disponible en Caja e impulsar tus combos del horario evita perder ventas rápidas.',
      actions: [
        { id: 'go_caja', label: 'Ir a Caja', kind: 'go_to_caja', primary: true },
        ...(priorityAction ? [priorityAction] : []),
      ],
      followUpPrompts: [
        '🛒 Voy a comprar / ir a la capital: ¿qué llevo?',
        '🎁 Ármame un combo con lo que poco se vende',
      ],
    };
  }

  // 5. General / Fallback Guidance
  const pulse = report.dailyPulse;
  const issueCount = report.dataIssues.length;
  return {
    intent: 'general',
    title: 'Resumen en vivo de tu negocio',
    summary: `Hoy llevas ${formatUsd(pulse.todaySalesUsd)} (${pulse.todayTxCount} ${pulse.todayTxCount === 1 ? 'venta' : 'ventas'}) y dispones de ${formatUsd(report.availableCapitalUsd)} de capital en caja.`,
    bullets: [
      pulse.topPriorityLabel,
      ...(issueCount > 0
        ? [
            `Auditoría de datos: encontré ${issueCount} ${issueCount === 1 ? 'error' : 'errores'} (ej. ${report.dataIssues[0].productName}: ${report.dataIssues[0].title.toLowerCase()}) que puedes corregir aquí mismo.`,
          ]
        : ['Auditoría de datos limpia: sin precios en $0 ni existencias en negativo.']),
      report.restockItems.length > 0
        ? `${report.restockItems.length} producto(s) piden reposición pronta según tu velocidad de ventas.`
        : 'Tus productos de alta salida tienen stock cubierto por ahora.',
      report.slowProducts.length > 0
        ? `${report.slowProducts.length} producto(s) acumulan ${formatUsd(report.totalSlowLockedCapitalUsd)} estancados: conviene moverlos con combos u ofertas.`
        : 'Sin capital estancado crítico en este momento.',
    ],
    highlightBox:
      'Puedes preguntarme cómo funciona cualquier parte de la app, revisar errores en tus datos, qué comprar para tu viaje o cómo actualizar paso a paso.',
    actions: [
      ...(issueCount > 0
        ? [
            {
              id: 'gen_audit',
              label: `Corregir Datos (${issueCount})`,
              kind: 'open_data_auditor' as const,
              primary: true,
            },
          ]
        : report.restockItems.length > 0
        ? [{ id: 'gen_restock', label: 'Ver lista de compra', kind: 'open_restock_list' as const, primary: true }]
        : [{ id: 'gen_caja', label: 'Ir a Caja', kind: 'go_to_caja' as const, primary: true }]),
      { id: 'gen_tutor', label: 'Aprende la App', kind: 'open_app_tutor' },
      ...(report.slowProducts.length > 0
        ? [{ id: 'gen_slow', label: 'Ver estancados', kind: 'open_slow_stock_list' as const }]
        : []),
    ],
    followUpPrompts: [
      '📘 Enséñame cómo funciona la app paso a paso',
      '🛠️ Revisar y corregir errores en mis datos',
      '🛒 Voy a comprar / ir a la capital: ¿qué llevo?',
      '🔄 Cómo actualizar la app sin perder datos',
    ],
  };
}


