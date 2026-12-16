// BLOCK: MICRO_RETAIL_PACK_ENGINE
import { InventoryItem, UnitType } from '../types';
import { formatNum, formatQtyWithUnit, normalizeUnitType, unitDecimalPlaces } from './format';

export type MicroRetailPresentationKind = 'unit' | 'pack' | 'brazo' | 'bulto';

export interface MicroRetailSellOption {
  kind: MicroRetailPresentationKind;
  label: string;
  shortLabel: string;
  unitsPerPresentation: number;
  presentationPriceUsd: number;
  effectiveUnitPriceUsd: number;
  preferSealed: boolean;
}

export interface MicroRetailStockBreakdown {
  isFractionable: boolean;
  totalUnits: number;
  openPackUnits: number;
  sealedPacksTotal: number;
  bultos: number;
  brazos: number;
  packs: number;
  looseUnits: number;
  unitsPerPack: number;
  packsPerBrazo: number;
  brazosPerBulto: number;
  unitsPerBrazo: number;
  unitsPerBulto: number;
  packName: string;
  brazoName: string;
  bulkUnitName: string;
  isLastPackOpen: boolean;
  summaryBadgeEs: string | null;
}

export interface MicroRetailPreset {
  id: string;
  label: string;
  packName: string;
  unitsPerPack: number;
  brazoName: string;
  packsPerBrazo: number;
  bulkUnitName: string;
  brazosPerBulto: number;
  packsPerBultoDirect?: number;
}

export const MICRO_RETAIL_PRESETS: MicroRetailPreset[] = [
  {
    id: 'cigarros',
    label: 'Cigarros (20/caj · 10/brazo · 10/bulto)',
    packName: 'Cajetilla',
    unitsPerPack: 20,
    brazoName: 'Brazo',
    packsPerBrazo: 10,
    bulkUnitName: 'Bulto',
    brazosPerBulto: 10,
  },
  {
    id: 'caramelos',
    label: 'Caramelos (50/paq · 12/bulto)',
    packName: 'Paquete',
    unitsPerPack: 50,
    brazoName: '',
    packsPerBrazo: 0,
    bulkUnitName: 'Bulto',
    brazosPerBulto: 0,
    packsPerBultoDirect: 12,
  },
  {
    id: 'chupetas',
    label: 'Chupetas (24/paq · 12/caja)',
    packName: 'Paquete',
    unitsPerPack: 24,
    brazoName: '',
    packsPerBrazo: 0,
    bulkUnitName: 'Caja',
    brazosPerBulto: 0,
    packsPerBultoDirect: 12,
  },
  {
    id: 'galletas',
    label: 'Galletas (12/paq · 6/display · 4/caja)',
    packName: 'Paquete',
    unitsPerPack: 12,
    brazoName: 'Display',
    packsPerBrazo: 6,
    bulkUnitName: 'Caja',
    brazosPerBulto: 4,
  },
];

function round3(n: number): number {
  return Math.round((Number(n) || 0) * 1000) / 1000;
}

function round4(n: number): number {
  return Math.round((Number(n) || 0) * 10000) / 10000;
}

export function pluralizeMicroRetailLabel(name: string, count: number): string {
  const clean = (name || 'Unidad').trim();
  if (!clean) return Math.abs(count) === 1 ? 'unidad' : 'unidades';
  const lower = clean.toLowerCase();
  if (Math.abs(count) === 1) return lower;
  if (lower.endsWith('s')) return lower;
  if (/[aeiouáéíóú]$/i.test(lower)) return `${lower}s`;
  if (/z$/i.test(lower)) return `${lower.slice(0, -1)}ces`;
  return `${lower}es`;
}

export function isMicroRetailItem(item?: Partial<InventoryItem> | null): boolean {
  return Boolean(item && item.microRetailEnabled && item.unitsPerPack && item.unitsPerPack > 1);
}

export function resolveHierarchyUnits(item: Partial<InventoryItem>): {
  unitsPerPack: number;
  packsPerBrazo: number;
  brazosPerBulto: number;
  unitsPerBrazo: number;
  unitsPerBulto: number;
  packName: string;
  brazoName: string;
  bulkUnitName: string;
} {
  const unitsPerPack = item.unitsPerPack && item.unitsPerPack > 1 ? round3(item.unitsPerPack) : 0;
  const packsPerBrazo =
    unitsPerPack > 1 && item.packsPerBrazo && item.packsPerBrazo > 1
      ? Math.round(item.packsPerBrazo)
      : 0;
  const unitsPerBrazo = packsPerBrazo > 1 ? round3(unitsPerPack * packsPerBrazo) : 0;
  const brazosPerBulto =
    unitsPerBrazo > 0 && item.brazosPerBulto && item.brazosPerBulto > 1
      ? Math.round(item.brazosPerBulto)
      : 0;

  let unitsPerBulto = 0;
  if (brazosPerBulto > 1 && unitsPerBrazo > 0) {
    unitsPerBulto = round3(unitsPerBrazo * brazosPerBulto);
  } else if (item.unitsPerBulk && unitsPerPack > 1 && item.unitsPerBulk > unitsPerPack) {
    unitsPerBulto = round3(item.unitsPerBulk);
  } else if (item.unitsPerBulk && item.unitsPerBulk > 1 && unitsPerPack <= 1) {
    unitsPerBulto = round3(item.unitsPerBulk);
  }

  return {
    unitsPerPack,
    packsPerBrazo,
    brazosPerBulto,
    unitsPerBrazo,
    unitsPerBulto,
    packName: (item.packName || 'Cajetilla').trim() || 'Cajetilla',
    brazoName: (item.brazoName || 'Brazo').trim() || 'Brazo',
    bulkUnitName: (item.bulkUnitName || 'Bulto').trim() || 'Bulto',
  };
}

export function computeMicroRetailStockBreakdown(
  item: Partial<InventoryItem>
): MicroRetailStockBreakdown {
  const normUnit: UnitType = normalizeUnitType(item.unit);
  const totalUnits = round3(Number(item.quantity) || 0);
  const h = resolveHierarchyUnits(item);
  const isFractionable = Boolean(item.microRetailEnabled && h.unitsPerPack > 1);

  if (!isFractionable) {
    const simplePacks =
      h.unitsPerPack > 1 && totalUnits > 0
        ? Math.floor(totalUnits / h.unitsPerPack + 1e-9)
        : 0;
    const simpleLoose =
      h.unitsPerPack > 1 && totalUnits > 0
        ? round3(totalUnits - simplePacks * h.unitsPerPack)
        : Math.max(0, totalUnits);
    return {
      isFractionable: false,
      totalUnits,
      openPackUnits: 0,
      sealedPacksTotal: simplePacks,
      bultos: 0,
      brazos: 0,
      packs: simplePacks,
      looseUnits: simpleLoose,
      unitsPerPack: h.unitsPerPack,
      packsPerBrazo: h.packsPerBrazo,
      brazosPerBulto: h.brazosPerBulto,
      unitsPerBrazo: h.unitsPerBrazo,
      unitsPerBulto: h.unitsPerBulto,
      packName: h.packName,
      brazoName: h.brazoName,
      bulkUnitName: h.bulkUnitName,
      isLastPackOpen: false,
      summaryBadgeEs: null,
    };
  }

  if (totalUnits <= 0) {
    return {
      isFractionable: true,
      totalUnits,
      openPackUnits: 0,
      sealedPacksTotal: 0,
      bultos: 0,
      brazos: 0,
      packs: 0,
      looseUnits: 0,
      ...h,
      isLastPackOpen: false,
      summaryBadgeEs: null,
    };
  }

  const rawStoredOpen = Math.max(0, round3(Number(item.openPackUnits) || 0));
  let openPackUnits = 0;
  let sealedPacksTotal = 0;
  let looseUnits = 0;

  if (rawStoredOpen > 0) {
    openPackUnits = Math.min(totalUnits, rawStoredOpen);
    const sealedPool = Math.max(0, round3(totalUnits - openPackUnits));
    sealedPacksTotal = Math.floor(sealedPool / h.unitsPerPack + 1e-9);
    const extraRemainder = Math.max(0, round3(sealedPool - sealedPacksTotal * h.unitsPerPack));
    looseUnits = round3(openPackUnits + extraRemainder);
  } else {
    sealedPacksTotal = Math.floor(totalUnits / h.unitsPerPack + 1e-9);
    looseUnits = Math.max(0, round3(totalUnits - sealedPacksTotal * h.unitsPerPack));
    openPackUnits = looseUnits;
  }

  const packsPerBulto =
    h.unitsPerBulto > 0 && h.unitsPerPack > 0 && h.unitsPerBulto >= h.unitsPerPack
      ? Math.floor(h.unitsPerBulto / h.unitsPerPack + 1e-9)
      : 0;

  let remainingPacks = sealedPacksTotal;
  const bultos = packsPerBulto > 1 ? Math.floor(remainingPacks / packsPerBulto) : 0;
  if (bultos > 0) remainingPacks -= bultos * packsPerBulto;

  const brazos = h.packsPerBrazo > 1 ? Math.floor(remainingPacks / h.packsPerBrazo) : 0;
  if (brazos > 0) remainingPacks -= brazos * h.packsPerBrazo;

  const packs = remainingPacks;
  const isLastPackOpen = sealedPacksTotal === 0 && looseUnits > 0;

  const parts: string[] = [];
  if (bultos > 0) {
    parts.push(`${formatNum(bultos, 0)} ${pluralizeMicroRetailLabel(h.bulkUnitName, bultos)}`);
  }
  if (brazos > 0) {
    parts.push(`${formatNum(brazos, 0)} ${pluralizeMicroRetailLabel(h.brazoName, brazos)}`);
  }
  if (packs > 0) {
    parts.push(`${formatNum(packs, 0)} ${pluralizeMicroRetailLabel(h.packName, packs)}`);
  }
  if (looseUnits > 0) {
    const dec = unitDecimalPlaces(looseUnits, normUnit);
    parts.push(
      `${formatNum(looseUnits, dec)} ${
        normUnit === 'Unid.' ? (looseUnits === 1 ? 'unid. suelta' : 'unid. sueltas') : normUnit
      }`
    );
  }

  return {
    isFractionable: true,
    totalUnits,
    openPackUnits: looseUnits,
    sealedPacksTotal,
    bultos,
    brazos,
    packs,
    looseUnits,
    ...h,
    isLastPackOpen,
    summaryBadgeEs: parts.length > 0 ? parts.join(' + ') : formatQtyWithUnit(totalUnits, normUnit),
  };
}

/**
 * Automatic pack-opening stock deduction:
 * - For loose-unit sales (`preferSealed = false`): deducts from `openPackUnits` first.
 *   If `openPackUnits` has fewer units than `deductUnits`, automatically opens the
 *   required number of sealed packs (breaking down a brazo/bulto seamlessly) and
 *   leaves the remainder in `nextOpenPackUnits`.
 *   Example: 1 cigarette left in open pack of 20, sell 3 -> opens 1 cajetilla -> 18 left in open pack.
 * - For sealed presentations (`preferSealed = true`, e.g., selling 1 Cajetilla, 1 Brazo, 1 Bulto):
 *   deducts from sealed packs first when enough sealed units exist so the currently open
 *   loose pack stays intact.
 */
export function deductMicroRetailStock(params: {
  totalUnits: number;
  openPackUnits?: number;
  unitsPerPack?: number;
  deductUnits: number;
  preferSealed?: boolean;
}): {
  nextTotalUnits: number;
  nextOpenPackUnits: number;
  packsOpened: number;
  isLastPackOpen: boolean;
} {
  const total = round3(Number(params.totalUnits) || 0);
  const deduct = Math.max(0, round3(Number(params.deductUnits) || 0));
  const upp = params.unitsPerPack && params.unitsPerPack > 1 ? round3(params.unitsPerPack) : 0;

  if (upp <= 1) {
    const nextTotalUnits = round3(total - deduct);
    return {
      nextTotalUnits,
      nextOpenPackUnits: 0,
      packsOpened: 0,
      isLastPackOpen: false,
    };
  }

  const nextTotalUnits = round3(total - deduct);
  if (nextTotalUnits <= 0) {
    return {
      nextTotalUnits,
      nextOpenPackUnits: 0,
      packsOpened: 0,
      isLastPackOpen: false,
    };
  }

  const currentOpen =
    params.openPackUnits !== undefined && params.openPackUnits > 0
      ? Math.min(Math.max(0, total), round3(params.openPackUnits))
      : total > 0
      ? round3(total - Math.floor(total / upp + 1e-9) * upp)
      : 0;

  const sealedUnitsBefore = Math.max(0, round3(total - currentOpen));
  const sealedPacksBefore = Math.floor(sealedUnitsBefore / upp + 1e-9);

  if (params.preferSealed && sealedUnitsBefore >= deduct - 1e-6) {
    // Deduct from sealed inventory without touching the open pack
    const nextSealedPool = Math.max(0, round3(sealedUnitsBefore - deduct));
    const nextSealedPacks = Math.floor(nextSealedPool / upp + 1e-9);
    const leftoverSealed = Math.max(0, round3(nextSealedPool - nextSealedPacks * upp));
    const nextOpenPackUnits = round3(currentOpen + leftoverSealed);
    return {
      nextTotalUnits,
      nextOpenPackUnits,
      packsOpened: 0,
      isLastPackOpen: nextSealedPacks === 0 && nextOpenPackUnits > 0,
    };
  }

  // Loose-unit deduction (or mixed when sealed wasn't enough): consume openPackUnits first
  if (currentOpen >= deduct - 1e-6) {
    const nextOpenPackUnits = Math.max(0, round3(currentOpen - deduct));
    const remainingAfter = Math.max(0, round3(nextTotalUnits - nextOpenPackUnits));
    const sealedPacksAfter = Math.floor(remainingAfter / upp + 1e-9);
    return {
      nextTotalUnits,
      nextOpenPackUnits,
      packsOpened: 0,
      isLastPackOpen: sealedPacksAfter === 0 && nextOpenPackUnits > 0,
    };
  }

  const deficit = round3(deduct - currentOpen);
  const packsNeeded = Math.ceil((deficit - 1e-9) / upp);
  const packsOpened = Math.min(sealedPacksBefore, packsNeeded);
  const rawNextOpen = round3(currentOpen + packsOpened * upp - deduct);
  const nextOpenPackUnits = Math.max(0, Math.min(nextTotalUnits, rawNextOpen));
  const remainingAfter = Math.max(0, round3(nextTotalUnits - nextOpenPackUnits));
  const sealedPacksAfter = Math.floor(remainingAfter / upp + 1e-9);

  return {
    nextTotalUnits,
    nextOpenPackUnits,
    packsOpened,
    isLastPackOpen: sealedPacksAfter === 0 && nextOpenPackUnits > 0,
  };
}

export function getMicroRetailSellOptions(
  item: InventoryItem,
  priceTier: 'retail' | 'wholesale' = 'retail'
): MicroRetailSellOption[] {
  const unitPriceBase =
    priceTier === 'wholesale' && item.wholesalePrice && item.wholesalePrice > 0
      ? item.wholesalePrice
      : item.salePrice || 0;

  const h = resolveHierarchyUnits(item);
  const options: MicroRetailSellOption[] = [
    {
      kind: 'unit',
      label: item.unit === 'Unid.' ? 'Unidad suelta' : `1 ${item.unit}`,
      shortLabel: item.unit === 'Unid.' ? 'Unid. suelta' : item.unit,
      unitsPerPresentation: 1,
      presentationPriceUsd: round4(unitPriceBase),
      effectiveUnitPriceUsd: round4(unitPriceBase),
      preferSealed: false,
    },
  ];

  if (h.unitsPerPack > 1) {
    const packPrice =
      item.packPrice && item.packPrice > 0
        ? round4(item.packPrice)
        : round4(unitPriceBase * h.unitsPerPack);
    options.push({
      kind: 'pack',
      label: `${h.packName} (${formatNum(h.unitsPerPack, 0)} ${item.unit})`,
      shortLabel: h.packName,
      unitsPerPresentation: h.unitsPerPack,
      presentationPriceUsd: packPrice,
      effectiveUnitPriceUsd: round4(packPrice / h.unitsPerPack),
      preferSealed: true,
    });
  }

  if (item.microRetailEnabled && h.unitsPerBrazo > 1 && h.packsPerBrazo > 1) {
    const basePackTotal =
      item.packPrice && item.packPrice > 0
        ? item.packPrice * h.packsPerBrazo
        : unitPriceBase * h.unitsPerBrazo;
    const brazoPrice =
      item.brazoPrice && item.brazoPrice > 0 ? round4(item.brazoPrice) : round4(basePackTotal);
    options.push({
      kind: 'brazo',
      label: `${h.brazoName} (${formatNum(h.packsPerBrazo, 0)} ${pluralizeMicroRetailLabel(h.packName, h.packsPerBrazo)})`,
      shortLabel: h.brazoName,
      unitsPerPresentation: h.unitsPerBrazo,
      presentationPriceUsd: brazoPrice,
      effectiveUnitPriceUsd: round4(brazoPrice / h.unitsPerBrazo),
      preferSealed: true,
    });
  }

  if (item.microRetailEnabled && h.unitsPerBulto > h.unitsPerPack) {
    const brazoFallback =
      item.brazoPrice && item.brazoPrice > 0 && h.brazosPerBulto > 1
        ? item.brazoPrice * h.brazosPerBulto
        : item.packPrice && item.packPrice > 0 && h.unitsPerPack > 0
        ? (item.packPrice / h.unitsPerPack) * h.unitsPerBulto
        : unitPriceBase * h.unitsPerBulto;
    const bulkSalePrice =
      item.bulkSalePrice && item.bulkSalePrice > 0
        ? round4(item.bulkSalePrice)
        : round4(brazoFallback);
    options.push({
      kind: 'bulto',
      label: `${h.bulkUnitName} (${formatNum(h.unitsPerBulto, 0)} ${item.unit})`,
      shortLabel: h.bulkUnitName,
      unitsPerPresentation: h.unitsPerBulto,
      presentationPriceUsd: bulkSalePrice,
      effectiveUnitPriceUsd: round4(bulkSalePrice / h.unitsPerBulto),
      preferSealed: true,
    });
  }

  return options;
}

export function normalizeQuickCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '-')
    .slice(0, 32);
}

export function matchesProductSearchQuery(item: InventoryItem, rawQuery: string): boolean {
  const q = (rawQuery || '').trim().toLowerCase();
  if (!q) return true;
  if (
    item.name.toLowerCase().includes(q) ||
    item.category.toLowerCase().includes(q) ||
    (item.barcode || '').toLowerCase().includes(q) ||
    (item.quickCode || '').toLowerCase().includes(q)
  ) {
    return true;
  }
  const tokens = q.split(/\s+/).filter(Boolean);
  if (tokens.length > 1) {
    const haystack = `${item.name} ${item.category} ${item.quickCode || ''} ${item.barcode || ''}`.toLowerCase();
    return tokens.every((t) => haystack.includes(t));
  }
  return false;
}
