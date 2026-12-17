// BLOCK: SMART_ADMIN_UI & // BLOCK: TOWER_AI_BRANDING & // BLOCK: TOWER_AI_HABIT_ADAPTATION & // BLOCK: TOWER_AI_ADMIN_GUIDE & // BLOCK: TOWER_AI_INTERACTIVE_GUIDE_UI
import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCopy,
  ClipboardList,
  Clock,
  Download,
  GraduationCap,
  Layers,
  MessageCircle,
  MessageSquare,
  Minus,
  Package,
  PauseCircle,
  Percent,
  PlayCircle,
  Plus,
  Radio,
  RotateCcw,
  Send,
  ShoppingBag,
  Sparkles,
  Tag,
  TrendingUp,
  Truck,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import {
  ActiveTab,
  InventoryItem,
  MealCombo,
  OperationalMode,
  SmartAdminComboPrefill,
  SmartAdminInsight,
  SmartAdminSlowProduct,
  TowerAiAdminGuideSectionId,
  TowerAiDataIssue,
  TowerAiGuideAction,
  TowerAiGuideResponse,
  TowerAiQuickShortcut,
} from '../../types';
import { formatBs, formatNum, formatUsd, parseNum } from '../../utils/format';
import { buildWhatsappUrl } from '../../utils/invoiceUtils';
import {
  askTowerAiGuide,
  SmartAdminReport,
  TOWER_AI_ADMIN_GUIDE_SECTIONS,
  TOWER_AI_APP_LESSONS,
} from '../../utils/smartAdminEngine';

const TOWER_AI_QUICK_ASK_CHIPS: string[] = [
  '📘 Enséñame cómo funciona la app paso a paso',
  '🛠️ Revisar y corregir errores en mis datos',
  '🛒 Voy a comprar / ir a la capital: ¿qué llevo?',
  '🎁 Ármame un combo con lo que poco se vende',
  '💵 Revisar caja, sencillo y prioridad de hoy',
  '🔄 Cómo actualizar la app sin perder datos',
];

interface BlockSmartAdminCardProps {
  businessName: string;
  rate: number;
  isAdmin: boolean;
  privacyMode?: boolean;
  collapsed: boolean;
  slowWindowDays: number;
  hasDismissedInsights: boolean;
  hasHabitEvents?: boolean;
  report: SmartAdminReport;
  inventory: InventoryItem[];
  combos?: MealCombo[];
  onToggleCollapsed: () => void;
  onChangeSlowWindowDays: (days: number) => void;
  onDismissInsight: (insightId: string) => void;
  onResetDismissed: () => void;
  onResetHabits: () => void;
  onCreateComboFromSuggestion: (prefill: SmartAdminComboPrefill) => void;
  onSwitchMode: (nextMode: OperationalMode) => void;
  onGoToTab: (tab: ActiveTab) => void;
  onGoToInventarios: () => void;
  onOpenCombos: () => void;
  onOpenRouteLoadout: () => void;
  onTrackAction: (actionKey: string) => void;
  onApplyPromoDiscount: (
    item: InventoryItem,
    newSalePriceUsd: number,
    promoMeta?: { promoActive: boolean; originalSalePrice?: number }
  ) => Promise<void>;
  onTogglePauseRestock: (item: InventoryItem, paused: boolean) => Promise<void>;
  onUpdateItemDetails?: (
    item: InventoryItem,
    patch: {
      salePrice?: number;
      packPrice?: number;
      bulkCost?: number;
      openPackUnits?: number;
    }
  ) => Promise<void>;
  onAdjustItemQuantity?: (item: InventoryItem, delta: number) => Promise<void>;
  onOpenUpdateGuide?: () => void;
  openAuditorSignal?: number;
  onToast: (type: 'success' | 'error' | 'warning' | 'info', text: string) => void;
}

const ACCENT_STYLES: Record<
  SmartAdminInsight['accentTone'],
  { card: string; badge: string }
> = {
  amber: {
    card: 'border-amber-400/50 bg-amber-500/8',
    badge: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  },
  emerald: {
    card: 'border-emerald-400/50 bg-emerald-500/8',
    badge: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  },
  orange: {
    card: 'border-orange-400/50 bg-orange-500/8',
    badge: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30',
  },
  blue: {
    card: 'border-blue-400/50 bg-blue-500/8',
    badge: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30',
  },
  indigo: {
    card: 'border-indigo-400/50 bg-indigo-500/8',
    badge: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
  },
};

export const BlockSmartAdminCard: React.FC<BlockSmartAdminCardProps> = ({
  businessName,
  rate,
  isAdmin,
  privacyMode = false,
  collapsed,
  slowWindowDays,
  hasDismissedInsights,
  hasHabitEvents = false,
  report,
  inventory,
  combos = [],
  onToggleCollapsed,
  onChangeSlowWindowDays,
  onDismissInsight,
  onResetDismissed,
  onResetHabits,
  onCreateComboFromSuggestion,
  onSwitchMode,
  onGoToTab,
  onGoToInventarios,
  onOpenCombos,
  onOpenRouteLoadout,
  onTrackAction,
  onApplyPromoDiscount,
  onTogglePauseRestock,
  onUpdateItemDetails,
  onAdjustItemQuantity,
  onOpenUpdateGuide,
  openAuditorSignal = 0,
  onToast,
}) => {
  const [showAllInsights, setShowAllInsights] = useState(false);
  const [showRestockModal, setShowRestockModal] = useState(false);
  const [selectedRestockIds, setSelectedRestockIds] = useState<Record<string, boolean>>({});
  const [customRestockQtys, setCustomRestockQtys] = useState<Record<string, number>>({});
  const [supplierPhone, setSupplierPhone] = useState('');

  // BLOCK: SMART_ADMIN_PROMO_ACTIONS
  const [showSlowStockModal, setShowSlowStockModal] = useState(false);
  const [discountTarget, setDiscountTarget] = useState<SmartAdminSlowProduct | null>(null);
  const [discountPriceStr, setDiscountPriceStr] = useState('');
  const [confirmBelowCost, setConfirmBelowCost] = useState(false);
  const [savingDiscount, setSavingDiscount] = useState(false);
  const [pausingItemId, setPausingItemId] = useState<string | null>(null);
  // BLOCK: TOWER_AI_ADMIN_GUIDE & // BLOCK: TOWER_AI_INTERACTIVE_GUIDE_UI & // BLOCK: TOWER_AI_APP_TUTOR & // BLOCK: TOWER_AI_DATA_AUDITOR
  const [showAdminGuideModal, setShowAdminGuideModal] = useState(false);
  const [activeGuideSection, setActiveGuideSection] =
    useState<TowerAiAdminGuideSectionId>('cash');
  const [activeTutorLessonId, setActiveTutorLessonId] = useState<string>(
    TOWER_AI_APP_LESSONS[0]?.id || 'tutor_caja_cobro'
  );
  const [guideViewMode, setGuideViewMode] = useState<'chat' | 'tutor' | 'auditor' | 'manual'>(
    'chat'
  );
  const [guideInput, setGuideInput] = useState('');
  const [guideMessages, setGuideMessages] = useState<
    Array<{ id: string; query: string; response: TowerAiGuideResponse }>
  >([]);
  const [copiedGuideActionId, setCopiedGuideActionId] = useState<string | null>(null);
  const [auditManualInputs, setAuditManualInputs] = useState<Record<string, string>>({});
  const [fixingAuditId, setFixingAuditId] = useState<string | null>(null);
  const guideScrollRef = useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (openAuditorSignal > 0) {
      setGuideViewMode('auditor');
      setShowAdminGuideModal(true);
    }
  }, [openAuditorSignal]);

  // BLOCK: SMART_ADMIN_SHOPPING_LIST_UI
  const pluralizePackEs = (label: string, count: number): string => {
    const clean = (label || 'bulto').trim().toLowerCase();
    if (count === 1) return clean;
    if (clean.endsWith('s')) return clean;
    if (/[aeiouáéíóú]$/i.test(clean)) return `${clean}s`;
    return `${clean}es`;
  };

  const getItemDefaultQty = (item: (typeof report.restockItems)[number]): number =>
    item.recommendedPacks && item.unitsPerBulk && item.unitsPerBulk > 1
      ? item.recommendedPacks
      : item.recommendedUnits;

  const getItemPricingMeta = (item: (typeof report.restockItems)[number], rawQty?: number) => {
    const isBulk = Boolean(item.recommendedPacks && item.unitsPerBulk && item.unitsPerBulk > 1 && item.packLabel);
    const activeQty = Math.max(1, Math.round(rawQty ?? getItemDefaultQty(item)));
    const unitCost = isBulk
      ? item.bulkCostUsd ?? +(item.estimatedCostUsd / Math.max(1, item.recommendedPacks || 1)).toFixed(2)
      : item.unitCostUsd;
    const lineCostUsd = +(activeQty * unitCost).toFixed(2);
    const totalUnits = isBulk && item.unitsPerBulk ? +(activeQty * item.unitsPerBulk).toFixed(2) : activeQty;
    const qtyLabel =
      isBulk && item.packLabel
        ? `${activeQty} ${pluralizePackEs(item.packLabel, activeQty)} (${totalUnits} ${item.unit})`
        : `${activeQty} ${item.unit}`;
    return { isBulk, activeQty, unitCost, lineCostUsd, totalUnits, qtyLabel };
  };

  const openRestockModal = () => {
    onTrackAction('shopping_list');
    const initialSelected: Record<string, boolean> = {};
    const initialQtys: Record<string, number> = {};
    for (const item of report.restockItems) {
      initialSelected[item.productId] = true;
      initialQtys[item.productId] = getItemDefaultQty(item);
    }
    setSelectedRestockIds(initialSelected);
    setCustomRestockQtys(initialQtys);
    setShowRestockModal(true);
  };

  const handleAutoFitToCapital = () => {
    let remaining = Math.max(0, report.availableCapitalUsd);
    const nextSelected: Record<string, boolean> = {};
    const nextQtys: Record<string, number> = {};

    for (const item of report.restockItems) {
      const meta = getItemPricingMeta(item, getItemDefaultQty(item));
      if (meta.unitCost <= 0 || remaining < meta.unitCost) {
        nextSelected[item.productId] = false;
        nextQtys[item.productId] = meta.activeQty;
        continue;
      }
      const maxAffordable = Math.floor(remaining / meta.unitCost);
      const chosenQty = Math.min(meta.activeQty, maxAffordable);
      if (chosenQty >= 1) {
        nextSelected[item.productId] = true;
        nextQtys[item.productId] = chosenQty;
        remaining = +(remaining - chosenQty * meta.unitCost).toFixed(2);
      } else {
        nextSelected[item.productId] = false;
        nextQtys[item.productId] = meta.activeQty;
      }
    }
    setSelectedRestockIds(nextSelected);
    setCustomRestockQtys(nextQtys);
    onToast('info', 'Lista ajustada al capital disponible en caja.');
  };

  // BLOCK: SMART_ADMIN_PROMO_ACTIONS
  const openDiscountModal = (slow: SmartAdminSlowProduct) => {
    const suggested =
      slow.suggestedPromoPriceUsd && slow.suggestedPromoPriceUsd > 0
        ? slow.suggestedPromoPriceUsd
        : Math.max(0.05, +(slow.salePrice * 0.85).toFixed(2));
    setDiscountTarget(slow);
    setDiscountPriceStr(String(suggested));
    setConfirmBelowCost(false);
  };

  const handleTogglePauseItem = async (productId: string) => {
    if (!isAdmin) {
      onToast('warning', 'Solo un administrador puede pausar compras de productos.');
      return;
    }
    const invItem = inventory.find((i) => i.id === productId);
    if (!invItem) {
      onToast('error', 'Producto no encontrado en inventario.');
      return;
    }
    setPausingItemId(productId);
    try {
      const nextPaused = !invItem.restockPaused;
      await onTogglePauseRestock(invItem, nextPaused);
      onToast(
        'info',
        nextPaused
          ? `${invItem.name} marcado como "No reponer por ahora".`
          : `Compra reanudada para ${invItem.name}.`
      );
    } finally {
      setPausingItemId(null);
    }
  };

  const selectedRestockList = useMemo(
    () => report.restockItems.filter((r) => selectedRestockIds[r.productId] !== false),
    [report.restockItems, selectedRestockIds]
  );

  const totalRestockCostUsd = useMemo(
    () =>
      +selectedRestockList
        .reduce((sum, r) => sum + getItemPricingMeta(r, customRestockQtys[r.productId]).lineCostUsd, 0)
        .toFixed(2),
    [selectedRestockList, customRestockQtys]
  );

  const restockWhatsappText = useMemo(() => {
    if (selectedRestockList.length === 0) return '';
    const lines = [
      `*LISTA DE COMPRA INTELIGENTE — ${businessName}*`,
      `Capital en caja: ${formatUsd(report.availableCapitalUsd)} | Inversión est.: ${formatUsd(totalRestockCostUsd)} (${formatBs(totalRestockCostUsd, rate)})`,
      '',
      ...selectedRestockList.map((r) => {
        const meta = getItemPricingMeta(r, customRestockQtys[r.productId]);
        return `• ${r.productName}: pedir ${meta.qtyLabel} (Stock: ${formatNum(r.currentStock, 1)} | Est.: ${formatUsd(meta.lineCostUsd)})`;
      }),
    ];
    return lines.join('\n');
  }, [selectedRestockList, customRestockQtys, businessName, report.availableCapitalUsd, totalRestockCostUsd, rate]);

  const handleActionClick = (insight: SmartAdminInsight, kind?: string) => {
    if (!kind) return;
    if (kind === 'create_combo' && insight.comboPrefill) {
      onCreateComboFromSuggestion(insight.comboPrefill);
      return;
    }
    if (kind === 'open_restock_list') {
      openRestockModal();
      return;
    }
    if (kind === 'open_slow_stock_list') {
      onTrackAction('slow_stock');
      setShowSlowStockModal(true);
      return;
    }
    if (kind === 'open_route_loadout') {
      onTrackAction('route_loadout');
      onOpenRouteLoadout();
      return;
    }
    if (kind === 'apply_discount' && insight.slowProduct) {
      if (!isAdmin) {
        onToast('warning', 'Solo un administrador puede modificar precios de productos.');
        return;
      }
      openDiscountModal(insight.slowProduct);
      return;
    }
    if (kind === 'pause_restock' && insight.slowProduct) {
      void handleTogglePauseItem(insight.slowProduct.productId);
      return;
    }
    if (kind === 'switch_mode' && insight.targetMode) {
      onSwitchMode(insight.targetMode);
      return;
    }
    if (kind === 'open_admin_guide') {
      onTrackAction('admin_guide');
      setActiveGuideSection(insight.adminGuideSection || 'cash');
      setGuideViewMode(insight.adminGuideSection ? 'manual' : 'chat');
      setShowAdminGuideModal(true);
      return;
    }
    if (kind === 'open_data_auditor') {
      onTrackAction('data_auditor');
      setGuideViewMode('auditor');
      setShowAdminGuideModal(true);
      return;
    }
    if (kind === 'open_update_guide') {
      onOpenUpdateGuide?.();
      return;
    }
    if (kind === 'go_to_tab' && insight.targetTab) {
      onGoToTab(insight.targetTab);
    }
  };

  // BLOCK: TOWER_AI_INTERACTIVE_GUIDE_UI
  const initialGuideResponse = useMemo(
    () =>
      askTowerAiGuide('resumen', {
        report,
        inventory,
        combos,
        businessName,
        rate,
      }),
    [report, inventory, combos, businessName, rate]
  );

  const handleAskGuide = (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed) return;
    onTrackAction('admin_guide_ask');
    const response = askTowerAiGuide(trimmed, {
      report,
      inventory,
      combos,
      businessName,
      rate,
    });
    const nextEntry = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      query: trimmed,
      response,
    };
    setGuideMessages((prev) => [...prev.slice(-9), nextEntry]);
    setGuideViewMode('chat');
    setGuideInput('');
    setTimeout(() => {
      if (guideScrollRef.current) {
        guideScrollRef.current.scrollTop = guideScrollRef.current.scrollHeight;
      }
    }, 30);
  };

  const handleGuideAction = async (action: TowerAiGuideAction) => {
    if (action.kind === 'copy_shopping_list' && action.copyText) {
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(action.copyText);
        } else {
          const el = document.createElement('textarea');
          el.value = action.copyText;
          el.setAttribute('readonly', '');
          el.style.position = 'fixed';
          el.style.opacity = '0';
          document.body.appendChild(el);
          el.select();
          document.execCommand('copy');
          document.body.removeChild(el);
        }
        setCopiedGuideActionId(action.id);
        setTimeout(() => setCopiedGuideActionId((cur) => (cur === action.id ? null : cur)), 2000);
        onToast('success', 'Lista para el viaje copiada al portapapeles.');
      } catch {
        onToast('error', 'No se pudo copiar la lista automáticamente.');
      }
      return;
    }

    if (action.kind === 'open_restock_list') {
      setShowAdminGuideModal(false);
      openRestockModal();
      return;
    }

    if (action.kind === 'create_combo' && action.comboPrefill) {
      if (!isAdmin) {
        onToast('warning', 'Solo un administrador puede crear o editar combos.');
        return;
      }
      setShowAdminGuideModal(false);
      onCreateComboFromSuggestion(action.comboPrefill);
      return;
    }

    if (action.kind === 'apply_discount' && action.slowProduct) {
      if (!isAdmin) {
        onToast('warning', 'Solo un administrador puede modificar precios de productos.');
        return;
      }
      setShowAdminGuideModal(false);
      openDiscountModal(action.slowProduct);
      return;
    }

    if (action.kind === 'open_slow_stock_list') {
      onTrackAction('slow_stock');
      setShowAdminGuideModal(false);
      setShowSlowStockModal(true);
      return;
    }

    if (action.kind === 'go_to_caja') {
      setShowAdminGuideModal(false);
      onGoToTab('caja');
      return;
    }

    if (action.kind === 'go_to_inventarios') {
      setShowAdminGuideModal(false);
      onGoToInventarios();
      return;
    }

    if (action.kind === 'go_to_fiados') {
      setShowAdminGuideModal(false);
      onGoToTab('fia');
      return;
    }

    if (action.kind === 'go_to_ajustes') {
      setShowAdminGuideModal(false);
      onGoToTab('set');
      return;
    }

    if (action.kind === 'open_data_auditor') {
      onTrackAction('data_auditor');
      setGuideViewMode('auditor');
      return;
    }

    if (action.kind === 'open_app_tutor') {
      onTrackAction('app_tutor');
      setGuideViewMode('tutor');
      return;
    }

    if (action.kind === 'open_update_guide') {
      setShowAdminGuideModal(false);
      onOpenUpdateGuide?.();
      return;
    }

    if (action.kind === 'open_combos') {
      if (!isAdmin) {
        onToast('warning', 'Solo un administrador puede crear o editar combos.');
        return;
      }
      setShowAdminGuideModal(false);
      onOpenCombos();
    }
  };

  // BLOCK: TOWER_AI_DATA_AUDITOR
  const handleFixDataIssue = async (issue: TowerAiDataIssue) => {
    if (issue.fixKind === 'go_to_inventory') {
      setShowAdminGuideModal(false);
      onGoToInventarios();
      return;
    }
    if (issue.fixKind === 'go_to_settings') {
      setShowAdminGuideModal(false);
      onGoToTab('set');
      return;
    }
    if (!isAdmin) {
      onToast('warning', 'Solo un administrador puede corregir precios o existencias.');
      return;
    }
    const targetItem = issue.productId
      ? inventory.find((x) => x.id === issue.productId)
      : undefined;
    if (!targetItem) {
      onToast('error', 'Producto no encontrado en tu catálogo actual.');
      return;
    }

    const rawTyped = auditManualInputs[issue.id];
    const parsedTyped =
      rawTyped !== undefined && rawTyped.trim() !== '' ? +parseNum(rawTyped).toFixed(2) : null;
    const chosenNumber =
      issue.allowManualNumber && parsedTyped !== null
        ? parsedTyped
        : issue.suggestedNumber ?? 0;

    if (issue.allowManualNumber && chosenNumber <= 0) {
      onToast('warning', 'Ingresa un monto mayor a $0,00 para aplicar la corrección.');
      return;
    }

    setFixingAuditId(issue.id);
    try {
      if (issue.fixKind === 'reset_negative_stock') {
        if (!onAdjustItemQuantity) {
          onToast('info', 'Abre Inventarios para ajustar manualmente este producto.');
          return;
        }
        const delta = +Math.abs(targetItem.quantity).toFixed(3);
        if (delta > 0) {
          await onAdjustItemQuantity(targetItem, delta);
        }
        onToast('success', `${targetItem.name} reiniciado a 0 ${targetItem.unit}.`);
        return;
      }

      if (!onUpdateItemDetails) {
        onToast('info', 'Abre Inventarios para editar este producto.');
        return;
      }

      if (issue.fixKind === 'set_suggested_sale_price') {
        await onUpdateItemDetails(targetItem, { salePrice: chosenNumber });
        return;
      }

      if (issue.fixKind === 'normalize_open_pack_units') {
        await onUpdateItemDetails(targetItem, {
          openPackUnits: Math.max(0, Math.round(issue.suggestedNumber ?? 0)),
        });
        return;
      }

      if (issue.fixKind === 'set_suggested_pack_price') {
        await onUpdateItemDetails(targetItem, { packPrice: chosenNumber });
        return;
      }

      if (issue.fixKind === 'align_bulk_cost') {
        await onUpdateItemDetails(targetItem, { bulkCost: chosenNumber });
      }
    } finally {
      setFixingAuditId(null);
    }
  };

  const handleShortcutClick = (sc: TowerAiQuickShortcut) => {
    if (sc.actionKind === 'go_to_tab' && sc.targetTab) {
      onGoToTab(sc.targetTab);
      return;
    }
    if (sc.actionKind === 'open_restock_list') {
      openRestockModal();
      return;
    }
    if (sc.actionKind === 'open_slow_stock_list') {
      onTrackAction('slow_stock');
      setShowSlowStockModal(true);
      return;
    }
    if (sc.actionKind === 'open_route_loadout') {
      onTrackAction('route_loadout');
      onOpenRouteLoadout();
      return;
    }
    if (sc.actionKind === 'create_combo') {
      onTrackAction('combos');
      onOpenCombos();
    }
  };

  const parsedDiscountPrice = Math.max(0, +parseNum(discountPriceStr).toFixed(2));
  const isDiscountBelowCost = Boolean(
    discountTarget &&
      discountTarget.costPrice > 0 &&
      parsedDiscountPrice > 0 &&
      parsedDiscountPrice < discountTarget.costPrice
  );

  const handleSaveDiscount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!discountTarget) return;
    const nextPrice = parsedDiscountPrice;
    if (nextPrice <= 0) {
      onToast('error', 'Ingresa un precio promocional válido mayor a $0,00.');
      return;
    }
    if (discountTarget.costPrice > 0 && nextPrice < discountTarget.costPrice && !confirmBelowCost) {
      onToast('warning', 'Marca la casilla de confirmación para vender por debajo del costo.');
      return;
    }
    const invItem = inventory.find((i) => i.id === discountTarget.productId);
    if (!invItem) {
      onToast('error', 'Producto no encontrado en inventario.');
      setDiscountTarget(null);
      return;
    }
    setSavingDiscount(true);
    try {
      await onApplyPromoDiscount(invItem, nextPrice, {
        promoActive: true,
        originalSalePrice: invItem.originalSalePrice || invItem.salePrice,
      });
      setDiscountTarget(null);
    } finally {
      setSavingDiscount(false);
    }
  };

  const handleRestoreRegularPrice = async () => {
    if (!discountTarget) return;
    const invItem = inventory.find((i) => i.id === discountTarget.productId);
    if (!invItem) {
      setDiscountTarget(null);
      return;
    }
    const restorePrice = invItem.originalSalePrice && invItem.originalSalePrice > 0
      ? invItem.originalSalePrice
      : invItem.salePrice;
    setSavingDiscount(true);
    try {
      await onApplyPromoDiscount(invItem, restorePrice, { promoActive: false });
      setDiscountTarget(null);
    } finally {
      setSavingDiscount(false);
    }
  };

  const visibleInsights = showAllInsights ? report.insights : report.topInsights;
  const topPriorityInsight = report.dailyPulse.topPriorityInsightId
    ? report.insights.find((i) => i.id === report.dailyPulse.topPriorityInsightId)
    : undefined;

  const hasContent =
    report.topInsights.length > 0 ||
    report.restockItems.length > 0 ||
    report.slowProducts.length > 0 ||
    report.dailyPulse.todayTxCount > 0 ||
    report.dailyPulse.usualDailyAvgUsd > 0 ||
    inventory.length > 0 ||
    hasDismissedInsights;

  if (!hasContent && report.availableCapitalUsd <= 0) {
    return null;
  }

  return (
    <>
      {/* // BLOCK: TOWER_AI_BRANDING & // BLOCK: TOWER_AI_HABIT_ADAPTATION & // BLOCK: RESPONSIVE_VIEWPORT_SCALE */}
      <section
        aria-label="TORRE IA · Tu Administradora Inteligente"
        className="surface-card rounded-2xl border border-[var(--border-subtle)] overflow-hidden mb-3"
      >
        {/* Crisp Control-Tower Dark Gradient Hero */}
        <div className="bg-gradient-to-br from-slate-900 via-blue-950 to-emerald-950 text-white px-3 sm:px-4 py-2.5 sm:py-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={onToggleCollapsed}
              className="flex items-center gap-2 sm:gap-2.5 min-w-0 text-left flex-1"
            >
              <span className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 inline-flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap text-xs sm:text-sm">
                  <h2 className="font-black tracking-tight text-white whitespace-nowrap">
                    TORRE IA · Tu Administradora
                  </h2>
                  <span
                    className={`text-[10px] font-black px-2 py-0.5 rounded-full whitespace-nowrap ${
                      report.totalActiveInsights > 0
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-emerald-500 text-slate-950'
                    }`}
                  >
                    {report.totalActiveInsights > 0
                      ? `${report.totalActiveInsights} ${report.totalActiveInsights === 1 ? 'alerta' : 'alertas'}`
                      : 'ACTIVA'}
                  </span>
                </div>
                <p className="text-[11px] text-emerald-300/90 truncate">
                  100% Offline · Sin internet ni APIs
                </p>
              </div>
            </button>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0 max-w-full">
              {report.slowProducts.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onTrackAction('slow_stock');
                    setShowSlowStockModal(true);
                  }}
                  title={`Ver capital estancado (${formatUsd(report.totalSlowLockedCapitalUsd)})`}
                  className="min-h-[34px] px-2 sm:px-2.5 py-1 rounded-xl border border-white/15 bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                >
                  <Tag className="w-3.5 h-3.5 text-amber-300" />
                  <span className="hidden sm:inline">Estancado</span>
                  <span className="font-mono-num">({report.slowProducts.length})</span>
                </button>
              )}
              {report.restockItems.length > 0 && (
                <button
                  type="button"
                  onClick={openRestockModal}
                  className="min-h-[34px] px-2 sm:px-2.5 py-1 rounded-xl border border-white/15 bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                >
                  <ClipboardList className="w-3.5 h-3.5 text-emerald-300" />
                  <span className="hidden sm:inline">Lista Compra</span>
                  <span className="font-mono-num">({report.restockItems.length})</span>
                </button>
              )}
              {hasDismissedInsights && !collapsed && (
                <button
                  type="button"
                  onClick={onResetDismissed}
                  title="Mostrar sugerencias ocultadas"
                  className="min-h-[34px] px-2 py-1 rounded-xl border border-white/15 bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span className="hidden sm:inline">Restaurar</span>
                </button>
              )}
              {report.dataIssues.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onTrackAction('data_auditor');
                    setGuideViewMode('auditor');
                    setShowAdminGuideModal(true);
                  }}
                  title="Revisar y corregir errores detectados en precios o inventario"
                  className="min-h-[34px] px-2 sm:px-2.5 py-1 rounded-xl border border-amber-400/50 bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                >
                  <Wrench className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">Corregir</span>
                  <span className="font-mono-num">({report.dataIssues.length})</span>
                </button>
              )}
              {/* // BLOCK: TOWER_AI_ADMIN_GUIDE & // BLOCK: TOWER_AI_INTERACTIVE_GUIDE_UI */}
              <button
                type="button"
                onClick={() => {
                  onTrackAction('admin_guide');
                  setGuideViewMode('chat');
                  setShowAdminGuideModal(true);
                }}
                title="Abrir Guía Interactiva y Tutor de TORRE IA"
                aria-label="Abrir Guía Interactiva"
                className="min-h-[34px] px-2 sm:px-2.5 py-1 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shadow-xs transition-colors"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Guía y Tutor</span>
                <span className="sm:hidden">Guía</span>
              </button>
              <button
                type="button"
                onClick={onToggleCollapsed}
                aria-expanded={!collapsed}
                className="min-h-[34px] px-2 sm:px-2.5 py-1 rounded-xl border border-white/15 bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
              >
                <span>{collapsed ? 'Abrir' : 'Ocultar'}</span>
                {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {!collapsed && (
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-white/10 border border-white/10 p-2 sm:p-2.5 min-w-0">
                <p className="text-[10px] text-slate-300 font-semibold truncate">Ventas Hoy</p>
                <p
                  className={`text-xs sm:text-sm font-black font-mono-num text-white truncate ${
                    privacyMode ? 'privacy-blur select-none' : ''
                  }`}
                >
                  {formatUsd(report.dailyPulse.todaySalesUsd)}
                </p>
              </div>
              <div className="rounded-xl bg-white/10 border border-white/10 p-2 sm:p-2.5 min-w-0">
                <p className="text-[10px] text-slate-300 font-semibold truncate">
                  Caja Libre ({report.capitalSourceLabel})
                </p>
                <p
                  className={`text-xs sm:text-sm font-black font-mono-num text-emerald-300 truncate ${
                    privacyMode ? 'privacy-blur select-none' : ''
                  }`}
                >
                  {formatUsd(report.availableCapitalUsd)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onTrackAction('admin_guide');
                  setGuideViewMode('chat');
                  setShowAdminGuideModal(true);
                  handleAskGuide('¿Qué compro hoy?');
                }}
                className={`rounded-xl p-2 sm:p-2.5 text-left min-w-0 transition-colors ${
                  report.restockItems.length > 0
                    ? 'bg-amber-500/20 border border-amber-400/35 hover:bg-amber-500/30'
                    : 'bg-white/10 border border-white/10 hover:bg-white/15'
                }`}
              >
                <p className="text-[10px] text-amber-200 font-semibold truncate">Alertas Stock</p>
                <p className="text-xs sm:text-sm font-black font-mono-num text-amber-300 truncate">
                  {report.restockItems.length > 0
                    ? `${report.restockItems.length} ${report.restockItems.length === 1 ? 'crítica' : 'críticas'}`
                    : 'Stock al día ✓'}
                </p>
              </button>
            </div>
          )}
        </div>

        {/* Collapsible TORRE IA Body */}
        {!collapsed && (
          <div className="p-2.5 sm:p-3.5 space-y-2.5 sm:space-y-3 transition-opacity duration-200">
            {/* // BLOCK: TOWER_AI_HABIT_ADAPTATION — Daily Executive Pulse ("Resumen TORRE IA") */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-muted)]/45 p-2.5 sm:p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Activity className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap text-xs">
                      <span className="font-bold text-[var(--text-primary)]">Resumen TORRE IA</span>
                      <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
                      <span
                        className={`font-mono-num font-semibold ${
                          report.dailyPulse.paceStatus === 'above'
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : report.dailyPulse.paceStatus === 'below'
                            ? 'text-amber-700 dark:text-amber-300'
                            : 'text-[var(--text-secondary)]'
                        } ${privacyMode ? 'privacy-blur select-none' : ''}`}
                      >
                        {report.dailyPulse.paceSummaryLine}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      onTrackAction('admin_guide');
                      setGuideViewMode('chat');
                      setShowAdminGuideModal(true);
                      handleAskGuide('¿Qué compro hoy?');
                    }}
                    className="min-h-[30px] px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0 transition-colors"
                  >
                    <MessageSquare className="w-3 h-3" />
                    <span>¿Qué compro hoy?</span>
                  </button>
                  {report.dailyPulse.peakHoursLabel && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)] font-mono-num flex-wrap">
                      <Clock className="w-3 h-3 text-[var(--accent-text)] shrink-0" />
                      <span>Pico: {report.dailyPulse.peakHoursLabel}</span>
                    {report.dailyPulse.preferredModeLabelForSlot && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-sans">
                          {report.dailyPulse.preferredModeForSlot === 'street' ? 'Ruta / Puesto' : 'Local'} ({report.dailyPulse.timeSlotLabel})
                        </span>
                      </>
                    )}
                  </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border-subtle)]/70">
                <div className="flex flex-wrap items-center gap-1.5 min-w-0 text-[11px]">
                  <span className="font-semibold text-[var(--text-primary)] break-words">
                    {report.dailyPulse.topPriorityLabel}
                  </span>
                  {topPriorityInsight?.primaryActionKind && topPriorityInsight.primaryActionLabel && (
                    <button
                      type="button"
                      onClick={() =>
                        handleActionClick(topPriorityInsight, topPriorityInsight.primaryActionKind)
                      }
                      className="text-[11px] font-bold text-[var(--accent-text)] hover:underline inline-flex items-center gap-0.5 shrink-0"
                    >
                      <span>{topPriorityInsight.primaryActionLabel}</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {report.quickShortcuts.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
                    <span className="text-[10px] text-[var(--text-muted)]">Accesos:</span>
                    {report.quickShortcuts.map((sc) => (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => handleShortcutClick(sc)}
                        className="min-h-[28px] px-2 sm:px-2.5 py-0.5 rounded-lg border theme-btn-outline text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <span>{sc.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Filter & Window Bar */}
            <div className="flex items-center justify-between gap-2 flex-wrap text-[11px]">
              <span className="text-[var(--text-secondary)] flex items-center gap-1 min-w-0">
                <Sparkles className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0" />
                <span>Prioridades activas según tus ventas, stock, capital y rutina:</span>
              </span>
              <div className="inline-flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] text-[var(--text-muted)]">Baja rotación:</span>
                {[14, 21, 30].map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => onChangeSlowWindowDays(days)}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors ${
                      slowWindowDays === days ? 'theme-pill-active' : 'theme-pill'
                    }`}
                  >
                    {days}d
                  </button>
                ))}
                {hasHabitEvents && (
                  <button
                    type="button"
                    onClick={onResetHabits}
                    title="Reiniciar aprendizaje local de hábitos y modos"
                    className="ml-1 px-2 py-0.5 rounded-md text-[10px] font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]"
                  >
                    Reiniciar hábitos
                  </button>
                )}
              </div>
            </div>

            {visibleInsights.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border-subtle)] px-3 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                <span>
                  A medida que registres ventas e inventario, TORRE IA detectará combos frecuentes, reposición con control de capital, capital estancado y hábitos por horario.
                </span>
                {hasDismissedInsights && (
                  <button
                    type="button"
                    onClick={onResetDismissed}
                    className="text-xs font-bold text-[var(--accent-text)] hover:underline inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Ver sugerencias ocultadas</span>
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  {visibleInsights.map((insight) => {
                    const style = ACCENT_STYLES[insight.accentTone];
                    return (
                      <div
                        key={insight.id}
                        className={`rounded-xl border p-3 flex flex-col justify-between gap-2.5 ${style.card}`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${style.badge}`}
                            >
                              {insight.badge}
                            </span>
                            <button
                              type="button"
                              onClick={() => onDismissInsight(insight.id)}
                              aria-label="Ocultar recomendación"
                              title="Ocultar por 24 horas"
                              className="w-6 h-6 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)] shrink-0"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <h3 className="text-xs font-bold text-[var(--text-primary)] leading-snug">
                            {insight.title}
                          </h3>
                          <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                            {insight.message}
                          </p>
                        </div>

                        {(insight.primaryActionLabel || insight.secondaryActionLabel || (insight.type === 'slow_stock' && insight.slowProduct)) && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            {insight.primaryActionLabel && insight.primaryActionKind && (
                              <button
                                type="button"
                                onClick={() => handleActionClick(insight, insight.primaryActionKind)}
                                className="min-h-[34px] px-2.5 py-1 rounded-lg btn-primary-gradient text-[11px] font-bold inline-flex items-center gap-1 tap-feedback"
                              >
                                {insight.primaryActionKind === 'create_combo' && (
                                  <Layers className="w-3.5 h-3.5" />
                                )}
                                {insight.primaryActionKind === 'open_restock_list' && (
                                  <ShoppingBag className="w-3.5 h-3.5" />
                                )}
                                {insight.primaryActionKind === 'apply_discount' && (
                                  <Percent className="w-3.5 h-3.5" />
                                )}
                                {(insight.primaryActionKind === 'switch_mode' ||
                                  insight.primaryActionKind === 'open_route_loadout') && (
                                  <Truck className="w-3.5 h-3.5" />
                                )}
                                {insight.primaryActionKind === 'open_admin_guide' && (
                                  <BookOpen className="w-3.5 h-3.5" />
                                )}
                                {insight.primaryActionKind === 'go_to_tab' && (
                                  <Package className="w-3.5 h-3.5" />
                                )}
                                <span>{insight.primaryActionLabel}</span>
                              </button>
                            )}
                            {insight.secondaryActionLabel && insight.secondaryActionKind && (
                              <button
                                type="button"
                                onClick={() => handleActionClick(insight, insight.secondaryActionKind)}
                                className="min-h-[34px] px-2.5 py-1 rounded-lg border theme-btn-outline text-[11px] font-semibold inline-flex items-center gap-1"
                              >
                                {insight.secondaryActionKind === 'apply_discount' ? (
                                  <Percent className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                                ) : insight.secondaryActionKind === 'open_route_loadout' ? (
                                  <Truck className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                                ) : (
                                  <Layers className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                                )}
                                <span>{insight.secondaryActionLabel}</span>
                              </button>
                            )}
                            {insight.type === 'slow_stock' && insight.slowProduct && (
                              <button
                                type="button"
                                disabled={pausingItemId === insight.slowProduct.productId}
                                onClick={() => void handleTogglePauseItem(insight.slowProduct!.productId)}
                                className="min-h-[34px] px-2.5 py-1 rounded-lg border theme-btn-outline text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                              >
                                {insight.slowProduct.restockPaused ? (
                                  <PlayCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                ) : (
                                  <PauseCircle className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
                                )}
                                <span>
                                  {insight.slowProduct.restockPaused ? 'Reanudar Compra' : 'Pausar Compra'}
                                </span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {report.insights.length > 3 && (
                  <div className="flex justify-center pt-0.5">
                    <button
                      type="button"
                      onClick={() => setShowAllInsights((prev) => !prev)}
                      className="text-[11px] font-bold text-[var(--accent-text)] hover:underline inline-flex items-center gap-1"
                    >
                      <span>
                        {showAllInsights
                          ? 'Mostrar solo top 3 prioridades'
                          : `Ver todas las alertas (${report.insights.length})`}
                      </span>
                      {showAllInsights ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </section>

      {/* // BLOCK: SMART_ADMIN_SHOPPING_LIST_UI & // BLOCK: TOWER_AI_BRANDING */}
      {showRestockModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Lista de Compra · TORRE IA"
        >
          <div className="w-full max-w-xl max-h-[90vh] theme-modal rounded-t-3xl sm:rounded-2xl border shadow-2xl overflow-hidden flex flex-col">
            <div className="px-4 py-3.5 theme-modal-header flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <TrendingUp className="w-4 h-4 text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <h3 className="text-sm font-bold truncate">Lista de Compra · TORRE IA</h3>
                  <p className="text-[11px] text-slate-300 truncate">
                    Velocidad semanal, ajuste por agotamiento y cruce real con capital
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowRestockModal(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-300 hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 sm:p-4 space-y-3 overflow-y-auto flex-1">
              {/* Capital Comparison Strip */}
              <div
                className={`rounded-xl border p-3 text-xs space-y-1.5 ${
                  report.availableCapitalUsd >= totalRestockCostUsd
                    ? 'border-emerald-400/50 bg-emerald-500/10'
                    : 'border-amber-400/50 bg-amber-500/10'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Wallet className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                    <div>
                      <span>
                        Capital ({report.capitalSourceLabel}):{' '}
                        <strong className="font-mono-num">{formatUsd(report.availableCapitalUsd)}</strong>{' '}
                        <span className="text-[11px] text-[var(--text-muted)] font-mono-num">
                          ({formatBs(report.availableCapitalUsd, rate)})
                        </span>
                      </span>
                      {(report.availableCapitalUsdPart > 0 || report.availableCapitalBsPart > 0) && (
                        <p className="text-[10px] text-[var(--text-secondary)] font-mono-num">
                          Detalle: {formatUsd(report.availableCapitalUsdPart)} +{' '}
                          {formatNum(report.availableCapitalBsPart, 0)} Bs
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <p>
                      Selección:{' '}
                      <strong className="font-mono-num">{formatUsd(totalRestockCostUsd)}</strong>
                    </p>
                    <p className="text-[10px] font-mono-num text-[var(--text-muted)]">
                      {formatBs(totalRestockCostUsd, rate)}
                    </p>
                  </div>
                </div>

                {totalRestockCostUsd > 0 && (
                  <div className="pt-1.5 border-t border-[var(--border-subtle)]/70 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    {report.availableCapitalUsd >= totalRestockCostUsd ? (
                      <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                        Cubre todo · Saldo libre tras compra:{' '}
                        <strong className="font-mono-num">
                          {formatUsd(report.availableCapitalUsd - totalRestockCostUsd)}
                        </strong>
                      </span>
                    ) : (
                      <>
                        <span className="font-semibold text-amber-700 dark:text-amber-300">
                          Faltan{' '}
                          <strong className="font-mono-num">
                            {formatUsd(totalRestockCostUsd - report.availableCapitalUsd)}
                          </strong>{' '}
                          para cubrir todo lo marcado
                        </span>
                        <button
                          type="button"
                          onClick={handleAutoFitToCapital}
                          className="px-2.5 py-1 rounded-lg bg-amber-600 text-white text-[10px] font-bold hover:bg-amber-700 transition-colors"
                        >
                          Ajustar a mi capital
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>

              {report.restockItems.length > 0 && (
                <div className="flex items-center justify-between gap-2 text-[11px] px-0.5">
                  <span className="text-[var(--text-secondary)] font-medium">
                    {selectedRestockList.length} de {report.restockItems.length} seleccionados
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const all: Record<string, boolean> = {};
                        report.restockItems.forEach((r) => {
                          all[r.productId] = true;
                        });
                        setSelectedRestockIds(all);
                      }}
                      className="font-semibold text-[var(--accent-text)] hover:underline"
                    >
                      Todos
                    </button>
                    <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
                    <button
                      type="button"
                      onClick={() => {
                        const none: Record<string, boolean> = {};
                        report.restockItems.forEach((r) => {
                          none[r.productId] = false;
                        });
                        setSelectedRestockIds(none);
                      }}
                      className="font-semibold text-[var(--text-secondary)] hover:underline"
                    >
                      Ninguno
                    </button>
                  </div>
                </div>
              )}

              {report.restockItems.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] text-center py-6">
                  Tus productos con rotación tienen existencias suficientes por ahora.
                </p>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-muted)]/50 px-3">
                  {report.restockItems.map((item) => {
                    const checked = selectedRestockIds[item.productId] !== false;
                    const meta = getItemPricingMeta(item, customRestockQtys[item.productId]);
                    return (
                      <div
                        key={item.productId}
                        className={`py-2.5 flex items-start justify-between gap-2.5 ${
                          !checked ? 'opacity-60' : ''
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setSelectedRestockIds((prev) => ({
                                ...prev,
                                [item.productId]: e.target.checked,
                              }))
                            }
                            aria-label={`Incluir ${item.productName}`}
                            className="mt-1 w-4 h-4 accent-blue-600 rounded shrink-0 cursor-pointer"
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-bold text-[var(--text-primary)] truncate">
                                {item.productName}
                              </span>
                              {item.currentStock <= 0 ? (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-500/15 text-red-700 dark:text-red-300">
                                  Sin stock
                                </span>
                              ) : item.daysRemaining !== null ? (
                                <span
                                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                    item.daysRemaining <= 2
                                      ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                                      : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                  }`}
                                >
                                  ~{formatNum(item.daysRemaining, item.daysRemaining < 2 ? 1 : 0)}d rest.
                                </span>
                              ) : null}
                              {item.growthPct > 0 && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                                  +{item.growthPct}% sem.
                                </span>
                              )}
                              {item.stockoutDays > 0 && (
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-orange-500/15 text-orange-700 dark:text-orange-300">
                                  {item.stockoutDays}d agotado
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[var(--text-secondary)]">
                              Stock: <strong>{formatNum(item.currentStock, 1)} {item.unit}</strong> · Ritmo:{' '}
                              <span className="font-mono-num">
                                {formatNum(item.dailyVelocity, 1)}/{item.unit}/d
                              </span>
                            </p>
                            <p className="text-[11px] text-[var(--text-secondary)]">
                              Pedir: <strong className="text-[var(--accent-text)]">{meta.qtyLabel}</strong> ·{' '}
                              <span className="font-mono-num">
                                {formatUsd(meta.unitCost)}/{meta.isBulk ? item.packLabel : item.unit}
                                {item.costIsEstimated ? ' (est.)' : ''}
                              </span>
                            </p>
                            {!item.capitalPermits && item.affordableLabel && (
                              <p className="text-[10px] text-amber-600 dark:text-amber-400">
                                Capital justo: prioriza {item.affordableLabel} primero.
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                          <div className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)]">
                            <button
                              type="button"
                              onClick={() =>
                                setCustomRestockQtys((prev) => ({
                                  ...prev,
                                  [item.productId]: Math.max(1, (prev[item.productId] ?? meta.activeQty) - 1),
                                }))
                              }
                              aria-label={`Restar cantidad de ${item.productName}`}
                              className="w-7 h-7 flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="px-1.5 text-xs font-bold font-mono-num text-[var(--text-primary)] min-w-[24px] text-center">
                              {meta.activeQty}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setCustomRestockQtys((prev) => ({
                                  ...prev,
                                  [item.productId]: (prev[item.productId] ?? meta.activeQty) + 1,
                                }))
                              }
                              aria-label={`Sumar cantidad de ${item.productName}`}
                              className="w-7 h-7 flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          <div className="text-right">
                            <p className="text-xs font-bold font-mono-num text-[var(--text-primary)]">
                              {formatUsd(meta.lineCostUsd)}
                            </p>
                            <p className="text-[10px] font-mono-num text-[var(--text-muted)]">
                              {formatBs(meta.lineCostUsd, rate)}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                  WhatsApp del proveedor (opcional)
                </label>
                <input
                  type="tel"
                  value={supplierPhone}
                  onChange={(e) => setSupplierPhone(e.target.value)}
                  placeholder="Ej. 04141234567"
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border theme-input text-xs"
                />
              </div>
            </div>

            <div className="px-4 py-3 border-t border-[var(--border-subtle)] bg-[var(--bg-card-muted)] flex flex-wrap items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setShowRestockModal(false);
                  onGoToInventarios();
                }}
                className="min-h-[40px] px-3 rounded-xl border theme-btn-outline text-xs font-semibold"
              >
                Ir a Inventarios
              </button>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={selectedRestockList.length === 0}
                  onClick={() => {
                    void navigator.clipboard
                      ?.writeText(restockWhatsappText)
                      .then(() => onToast('success', 'Lista de compra copiada al portapapeles'))
                      .catch(() => onToast('error', 'No se pudo copiar el texto'));
                  }}
                  className="min-h-[40px] px-3 rounded-xl border theme-btn-outline text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <ClipboardCopy className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                  <span>Copiar</span>
                </button>
                <a
                  href={buildWhatsappUrl(supplierPhone, restockWhatsappText)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] px-3.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 inline-flex items-center gap-1.5"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Enviar WhatsApp</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* // BLOCK: SMART_ADMIN_PROMO_ACTIONS — Trapped Capital & Rescue Modal */}
      {showSlowStockModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Capital Estancado y Combos Gancho"
        >
          <div className="w-full max-w-xl max-h-[90vh] theme-modal rounded-t-3xl sm:rounded-2xl border shadow-2xl overflow-hidden flex flex-col">
            <div className="px-4 py-3.5 theme-modal-header flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Tag className="w-4 h-4 text-orange-400 shrink-0" />
                <div className="min-w-0">
                  <h3 className="text-sm font-bold truncate">Capital Estancado y Liquidación</h3>
                  <p className="text-[11px] text-slate-300 truncate">
                    Combos gancho, ofertas rápidas y pausa de compras ({slowWindowDays}+ días)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSlowStockModal(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-300 hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 sm:p-4 space-y-3 overflow-y-auto flex-1">
              <div className="rounded-xl border border-orange-400/50 bg-orange-500/10 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="text-[var(--text-secondary)]">Capital total estancado: </span>
                  <strong className="font-mono-num text-[var(--text-primary)]">
                    {formatUsd(report.totalSlowLockedCapitalUsd)}
                  </strong>{' '}
                  <span className="text-[11px] text-[var(--text-muted)] font-mono-num">
                    ({formatBs(report.totalSlowLockedCapitalUsd, rate)})
                  </span>
                </div>
                <div className="inline-flex items-center gap-1">
                  {[14, 21, 30].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => onChangeSlowWindowDays(d)}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                        slowWindowDays === d ? 'theme-pill-active' : 'theme-pill'
                      }`}
                    >
                      {d}d
                    </button>
                  ))}
                </div>
              </div>

              {report.slowProducts.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] text-center py-6">
                  No hay productos con capital estancado para el rango de {slowWindowDays} días.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {report.slowProducts.map((sp) => (
                    <div
                      key={sp.productId}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-muted)]/60 p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h4 className="text-xs font-bold text-[var(--text-primary)] truncate">
                              {sp.productName}
                            </h4>
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                sp.severity === 'critical'
                                  ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                                  : 'bg-orange-500/15 text-orange-700 dark:text-orange-300'
                              }`}
                            >
                              {sp.daysWithoutSale}d sin salida
                            </span>
                            {sp.promoActive && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-700 dark:text-rose-300">
                                Oferta / Liquidación
                              </span>
                            )}
                            {sp.restockPaused && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-500/15 text-slate-600 dark:text-slate-300">
                                No reponer por ahora
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[var(--text-secondary)] font-mono-num">
                            Stock: <strong>{formatNum(sp.currentStock, 1)} {sp.unit}</strong> · Venta:{' '}
                            <strong>{formatUsd(sp.salePrice)}</strong>
                            {sp.costPrice > 0 ? ` · Costo: ${formatUsd(sp.costPrice)}` : ''}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-xs font-bold font-mono-num text-orange-700 dark:text-orange-300">
                            {formatUsd(sp.lockedCapitalUsd)}
                          </p>
                          <p className="text-[10px] text-[var(--text-muted)]">estancados</p>
                        </div>
                      </div>

                      {sp.rescueComboPrefill && sp.anchorProductName && (
                        <p className="text-[11px] text-[var(--text-secondary)] bg-[var(--bg-card)] rounded-lg px-2.5 py-1.5 border border-[var(--border-subtle)]">
                          Combo Gancho sugerido: <strong>{sp.anchorProductName}</strong> +{' '}
                          <strong>{sp.productName}</strong> por{' '}
                          <strong className="font-mono-num text-emerald-700 dark:text-emerald-300">
                            {formatUsd(sp.rescueComboPrefill.fixedPriceUsd)}
                          </strong>
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5">
                        {sp.rescueComboPrefill && (
                          <button
                            type="button"
                            onClick={() => {
                              if (!isAdmin) {
                                onToast('warning', 'Solo un administrador puede crear combos.');
                                return;
                              }
                              setShowSlowStockModal(false);
                              onCreateComboFromSuggestion(sp.rescueComboPrefill!);
                            }}
                            className="min-h-[34px] px-2.5 py-1 rounded-lg btn-primary-gradient text-[11px] font-bold inline-flex items-center gap-1"
                          >
                            <Layers className="w-3.5 h-3.5" />
                            <span>Crear Combo Gancho</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            if (!isAdmin) {
                              onToast('warning', 'Solo un administrador puede modificar precios.');
                              return;
                            }
                            openDiscountModal(sp);
                          }}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg border theme-btn-outline text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          <Percent className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                          <span>{sp.promoActive ? 'Editar Oferta' : 'Aplicar Oferta Rápida'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={pausingItemId === sp.productId}
                          onClick={() => void handleTogglePauseItem(sp.productId)}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg border theme-btn-outline text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          {sp.restockPaused ? (
                            <PlayCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <PauseCircle className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
                          )}
                          <span>{sp.restockPaused ? 'Reanudar Compra' : 'Pausar Compra'}</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="px-4 py-3 border-t border-[var(--border-subtle)] bg-[var(--bg-card-muted)] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowSlowStockModal(false);
                  onGoToInventarios();
                }}
                className="min-h-[38px] px-3 rounded-xl border theme-btn-outline text-xs font-semibold"
              >
                Ir a Inventarios
              </button>
              <button
                type="button"
                onClick={() => setShowSlowStockModal(false)}
                className="min-h-[38px] px-4 rounded-xl btn-primary-gradient text-xs font-bold"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* // BLOCK: SMART_ADMIN_PROMO_ACTIONS — Quick Promotional Discount Modal */}
      {discountTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Aplicar Oferta Rápida"
        >
          <form
            onSubmit={handleSaveDiscount}
            className="w-full max-w-md theme-modal rounded-t-3xl sm:rounded-2xl border shadow-2xl overflow-hidden flex flex-col"
          >
            <div className="px-4 py-3.5 theme-modal-header flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-bold truncate">Aplicar Oferta Rápida / Liquidación</h3>
                <p className="text-[11px] text-slate-300 truncate">{discountTarget.productName}</p>
              </div>
              <button
                type="button"
                onClick={() => setDiscountTarget(null)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-300 hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-3 text-xs">
              <div className="rounded-xl bg-[var(--bg-card-muted)] border border-[var(--border-subtle)] p-3 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Precio actual: <strong className="font-mono-num">{formatUsd(discountTarget.salePrice)}</strong>
                </span>
                <span>
                  Costo: <strong className="font-mono-num">{formatUsd(discountTarget.costPrice)}</strong>
                </span>
                <span>
                  Estancado: <strong className="font-mono-num">{formatUsd(discountTarget.lockedCapitalUsd)}</strong>
                </span>
              </div>

              <div className="space-y-1">
                <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                  Aplicar rebaja rápida (marca el producto con «Oferta / Liquidación»):
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {[10, 15, 20].map((pct) => {
                    const promo = Math.max(0.05, +(discountTarget.salePrice * (1 - pct / 100)).toFixed(2));
                    const safeFloor = discountTarget.costPrice > 0 ? +(discountTarget.costPrice * 1.02).toFixed(2) : 0.05;
                    const belowCostChip = discountTarget.costPrice > 0 && promo < discountTarget.costPrice;
                    return (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => {
                          setDiscountPriceStr(String(promo));
                          if (promo >= safeFloor) setConfirmBelowCost(false);
                        }}
                        className="min-h-[42px] rounded-xl border theme-option-card px-2 py-1.5 text-center"
                      >
                        <p className="font-bold text-[var(--accent-text)]">-{pct}%</p>
                        <p className="text-[11px] font-mono-num">{formatUsd(promo)}</p>
                        {belowCostChip && (
                          <p className="text-[9px] text-red-600 font-semibold">Bajo costo</p>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                  Nuevo precio promocional ($ USD)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={discountPriceStr}
                  onChange={(e) => {
                    setDiscountPriceStr(e.target.value);
                    setConfirmBelowCost(false);
                  }}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border theme-input text-sm font-mono-num"
                />
                {parsedDiscountPrice > 0 && (
                  <p className="text-[11px] text-[var(--text-secondary)] font-mono-num">
                    Equivale a {formatBs(parsedDiscountPrice, rate)}
                    {discountTarget.costPrice > 0
                      ? ` · Margen: ${formatUsd(parsedDiscountPrice - discountTarget.costPrice)}`
                      : ''}
                  </p>
                )}
              </div>

              {isDiscountBelowCost && (
                <div className="rounded-xl border border-red-400/60 bg-red-500/10 p-3 space-y-2 text-[11px]">
                  <div className="flex items-start gap-2 text-red-700 dark:text-red-300 font-semibold">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Atención: {formatUsd(parsedDiscountPrice)} está por debajo del costo unitario (
                      {formatUsd(discountTarget.costPrice)}).
                    </span>
                  </div>
                  <label className="flex items-start gap-2 cursor-pointer text-[var(--text-primary)]">
                    <input
                      type="checkbox"
                      checked={confirmBelowCost}
                      onChange={(e) => setConfirmBelowCost(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-red-600 rounded shrink-0"
                    />
                    <span>Confirmo vender por debajo del costo para liquidar este inventario rápido</span>
                  </label>
                </div>
              )}
            </div>

            <div className="px-4 py-3 border-t border-[var(--border-subtle)] bg-[var(--bg-card-muted)] flex flex-wrap items-center justify-between gap-2">
              {discountTarget.promoActive ? (
                <button
                  type="button"
                  disabled={savingDiscount}
                  onClick={() => void handleRestoreRegularPrice()}
                  className="min-h-[40px] px-3 rounded-xl border theme-btn-outline text-xs font-semibold text-rose-600 dark:text-rose-400"
                >
                  Quitar Oferta
                </button>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDiscountTarget(null)}
                  className="min-h-[40px] px-3.5 rounded-xl border theme-btn-outline text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingDiscount || (isDiscountBelowCost && !confirmBelowCost)}
                  className="min-h-[40px] px-4 rounded-xl btn-primary-gradient text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                  <span>{savingDiscount ? 'Guardando…' : 'Activar Oferta'}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* // BLOCK: TOWER_AI_ADMIN_GUIDE & // BLOCK: TOWER_AI_INTERACTIVE_GUIDE_UI & // BLOCK: RESPONSIVE_VIEWPORT_SCALE */}
      {showAdminGuideModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Guía Administrativa Interactiva · TORRE IA"
        >
          <div className="w-full max-w-2xl max-h-[92vh] theme-modal rounded-t-3xl sm:rounded-2xl border shadow-2xl overflow-hidden flex flex-col">
            <div className="px-3.5 sm:px-4 py-3 sm:py-3.5 theme-modal-header flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <MessageSquare className="w-4 h-4 text-sky-400 shrink-0" />
                <div className="min-w-0">
                  <h3 className="text-sm font-bold truncate">Guía Administrativa · TORRE IA</h3>
                  <p className="text-[11px] text-slate-300 truncate">
                    Asistente local con tus datos reales de caja, stock y combos
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAdminGuideModal(false)}
                aria-label="Cerrar Guía Administrativa"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-300 hover:bg-white/10 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div
              ref={guideScrollRef}
              className="p-3 sm:p-4 space-y-3 overflow-y-auto flex-1 min-w-0"
            >
              {/* Live Store Snapshot */}
              <div className="grid grid-cols-3 gap-2 text-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-muted)]/60 p-2.5">
                <div className="min-w-0">
                  <p className="text-[10px] text-[var(--text-muted)]">Capital en Caja</p>
                  <p className="text-xs sm:text-sm font-bold font-mono-num text-[var(--text-primary)] truncate">
                    {privacyMode ? '•••' : formatUsd(report.availableCapitalUsd)}
                  </p>
                </div>
                <div className="min-w-0 border-x border-[var(--border-subtle)] px-1">
                  <p className="text-[10px] text-[var(--text-muted)]">Por Reponer</p>
                  <p className="text-xs sm:text-sm font-bold font-mono-num text-emerald-700 dark:text-emerald-300 truncate">
                    {report.restockItems.length} prod.
                  </p>
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] text-[var(--text-muted)]">Estancado</p>
                  <p className="text-xs sm:text-sm font-bold font-mono-num text-orange-700 dark:text-orange-300 truncate">
                    {privacyMode ? '•••' : formatUsd(report.totalSlowLockedCapitalUsd)}
                  </p>
                </div>
              </div>

              {/* Interactive Assistant / App Tutor / Data Error Corrector / 4-Pillar Manual Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 p-1 theme-pill-group rounded-xl overflow-x-auto max-w-full min-w-0">
                  <button
                    type="button"
                    onClick={() => setGuideViewMode('chat')}
                    className={`min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                      guideViewMode === 'chat' ? 'theme-pill-active' : 'theme-pill'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>Pregúntale</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setGuideViewMode('tutor')}
                    className={`min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                      guideViewMode === 'tutor' ? 'theme-pill-active' : 'theme-pill'
                    }`}
                  >
                    <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                    <span>Aprende la App</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setGuideViewMode('auditor')}
                    className={`min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                      guideViewMode === 'auditor' ? 'theme-pill-active' : 'theme-pill'
                    }`}
                  >
                    <Wrench className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      Corregir Datos
                      {report.dataIssues.length > 0 ? ` (${report.dataIssues.length})` : ''}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setGuideViewMode('manual')}
                    className={`min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                      guideViewMode === 'manual' ? 'theme-pill-active' : 'theme-pill'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5 shrink-0" />
                    <span>Manual Admin</span>
                  </button>
                </div>
                {guideViewMode === 'chat' && guideMessages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setGuideMessages([])}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg border theme-btn-outline text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Nueva consulta</span>
                  </button>
                )}
              </div>

              {guideViewMode === 'chat' ? (
                <div className="space-y-3 min-w-0">
                  {/* One-Tap Quick-Ask Chips */}
                  <div className="space-y-1.5 min-w-0">
                    <p className="text-[11px] font-semibold text-[var(--text-secondary)]">
                      Consultas rápidas de un toque:
                    </p>
                    <div className="flex flex-wrap gap-1.5 min-w-0">
                      {TOWER_AI_QUICK_ASK_CHIPS.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => handleAskGuide(chip)}
                          className="min-h-[36px] px-2.5 py-1.5 rounded-xl border theme-btn-outline text-[11px] font-semibold text-left whitespace-normal break-words hover:border-[var(--accent-text)] transition-colors"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Conversation / Live Actionable Cards */}
                  <div className="space-y-3 min-w-0">
                    {guideMessages.length === 0 ? (
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 sm:p-3.5 space-y-2.5 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-lg bg-slate-900 text-white dark:bg-indigo-600 inline-flex items-center justify-center shrink-0">
                            <Radio className="w-3.5 h-3.5" />
                          </span>
                          <div className="min-w-0">
                            <h4 className="text-xs sm:text-sm font-bold text-[var(--text-primary)] leading-snug">
                              {initialGuideResponse.title}
                            </h4>
                          </div>
                        </div>
                        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                          {initialGuideResponse.summary}
                        </p>
                        <ul className="space-y-1.5 text-xs text-[var(--text-primary)]">
                          {initialGuideResponse.bullets.map((line, idx) => (
                            <li key={idx} className="flex items-start gap-2 leading-relaxed">
                              <span className="mt-0.5 w-4 h-4 rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[10px] font-bold flex items-center justify-center shrink-0">
                                {idx + 1}
                              </span>
                              <span className="min-w-0 break-words">{line}</span>
                            </li>
                          ))}
                        </ul>
                        {initialGuideResponse.highlightBox && (
                          <div className="rounded-xl border border-blue-200 dark:border-sky-800/60 bg-blue-50/70 dark:bg-sky-950/30 p-2.5 text-[11px] text-[var(--text-secondary)] leading-relaxed">
                            {initialGuideResponse.highlightBox}
                          </div>
                        )}
                        {initialGuideResponse.actions.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            {initialGuideResponse.actions.map((act) => (
                              <button
                                key={act.id}
                                type="button"
                                onClick={() => void handleGuideAction(act)}
                                className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${
                                  act.primary
                                    ? 'btn-primary-gradient tap-feedback'
                                    : 'border theme-btn-outline font-semibold'
                                }`}
                              >
                                {act.kind === 'copy_shopping_list' && (
                                  <ClipboardCopy className="w-3.5 h-3.5 shrink-0" />
                                )}
                                {act.kind === 'create_combo' && (
                                  <Layers className="w-3.5 h-3.5 shrink-0" />
                                )}
                                {act.kind === 'apply_discount' && (
                                  <Percent className="w-3.5 h-3.5 shrink-0" />
                                )}
                                {act.kind === 'open_data_auditor' && (
                                  <Wrench className="w-3.5 h-3.5 shrink-0" />
                                )}
                                {act.kind === 'open_app_tutor' && (
                                  <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                                )}
                                {act.kind === 'open_update_guide' && (
                                  <Download className="w-3.5 h-3.5 shrink-0" />
                                )}
                                {act.kind === 'go_to_caja' && (
                                  <Wallet className="w-3.5 h-3.5 shrink-0" />
                                )}
                                <span>{act.label}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      guideMessages.map((msg) => (
                        <div key={msg.id} className="space-y-2 min-w-0">
                          {/* User Query Bubble */}
                          <div className="flex justify-end">
                            <div className="max-w-[88%] rounded-2xl rounded-br-sm bg-slate-900 text-white dark:bg-indigo-600 px-3 py-2 text-xs font-medium break-words">
                              {msg.query}
                            </div>
                          </div>

                          {/* TORRE IA Actionable Card */}
                          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 sm:p-3.5 space-y-2.5 min-w-0">
                            <div className="flex items-start gap-2 min-w-0">
                              <span className="w-6 h-6 rounded-lg bg-slate-900 text-white dark:bg-indigo-600 inline-flex items-center justify-center shrink-0 mt-0.5">
                                <Radio className="w-3.5 h-3.5" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <h4 className="text-xs sm:text-sm font-bold text-[var(--text-primary)] leading-snug break-words">
                                  {msg.response.title}
                                </h4>
                                <p className="text-xs text-[var(--text-secondary)] leading-relaxed mt-0.5 break-words">
                                  {msg.response.summary}
                                </p>
                              </div>
                            </div>

                            {msg.response.bullets.length > 0 && (
                              <ul className="space-y-1.5 text-xs text-[var(--text-primary)]">
                                {msg.response.bullets.map((line, i) => (
                                  <li key={i} className="flex items-start gap-2 leading-relaxed">
                                    <span className="mt-0.5 w-4 h-4 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold flex items-center justify-center shrink-0">
                                      {i + 1}
                                    </span>
                                    <span className="min-w-0 break-words">{line}</span>
                                  </li>
                                ))}
                              </ul>
                            )}

                            {msg.response.highlightBox && (
                              <div className="rounded-xl border border-blue-200 dark:border-sky-800/60 bg-blue-50/70 dark:bg-sky-950/30 p-2.5 text-[11px] text-[var(--text-secondary)] leading-relaxed break-words">
                                {msg.response.highlightBox}
                              </div>
                            )}

                            {msg.response.actions.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                {msg.response.actions.map((act) => {
                                  const isCopied = copiedGuideActionId === act.id;
                                  return (
                                    <button
                                      key={act.id}
                                      type="button"
                                      onClick={() => void handleGuideAction(act)}
                                      className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${
                                        act.primary
                                          ? 'btn-primary-gradient tap-feedback'
                                          : 'border theme-btn-outline font-semibold'
                                      }`}
                                    >
                                      {act.kind === 'copy_shopping_list' &&
                                        (isCopied ? (
                                          <Check className="w-3.5 h-3.5 shrink-0" />
                                        ) : (
                                          <ClipboardCopy className="w-3.5 h-3.5 shrink-0" />
                                        ))}
                                      {act.kind === 'create_combo' && (
                                        <Layers className="w-3.5 h-3.5 shrink-0" />
                                      )}
                                      {act.kind === 'apply_discount' && (
                                        <Percent className="w-3.5 h-3.5 shrink-0" />
                                      )}
                                      {act.kind === 'open_restock_list' && (
                                        <ClipboardList className="w-3.5 h-3.5 shrink-0" />
                                      )}
                                      {act.kind === 'open_slow_stock_list' && (
                                        <Tag className="w-3.5 h-3.5 shrink-0" />
                                      )}
                                      {act.kind === 'open_data_auditor' && (
                                        <Wrench className="w-3.5 h-3.5 shrink-0" />
                                      )}
                                      {act.kind === 'open_app_tutor' && (
                                        <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                                      )}
                                      {act.kind === 'open_update_guide' && (
                                        <Download className="w-3.5 h-3.5 shrink-0" />
                                      )}
                                      {act.kind === 'go_to_caja' && (
                                        <Wallet className="w-3.5 h-3.5 shrink-0" />
                                      )}
                                      <span>{isCopied ? 'Lista copiada' : act.label}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}

                            {msg.response.followUpPrompts.length > 0 && (
                              <div className="pt-2 border-t border-[var(--border-subtle)]/70 space-y-1.5">
                                <span className="block text-[10px] font-semibold text-[var(--text-muted)]">
                                  Seguir preguntando:
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                  {msg.response.followUpPrompts.map((fp) => (
                                    <button
                                      key={fp}
                                      type="button"
                                      onClick={() => handleAskGuide(fp)}
                                      className="min-h-[32px] px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card-muted)]/60 hover:border-[var(--accent-text)] text-[11px] font-semibold text-[var(--text-primary)] text-left whitespace-normal break-words transition-colors"
                                    >
                                      {fp}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ) : guideViewMode === 'tutor' ? (
                /* // BLOCK: TOWER_AI_APP_TUTOR */
                <div className="space-y-3 min-w-0">
                  <div className="flex items-center gap-1 p-1 theme-pill-group rounded-xl overflow-x-auto max-w-full">
                    {TOWER_AI_APP_LESSONS.map((lesson) => (
                      <button
                        key={lesson.id}
                        type="button"
                        onClick={() => setActiveTutorLessonId(lesson.id)}
                        className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                          activeTutorLessonId === lesson.id ? 'theme-pill-active' : 'theme-pill'
                        }`}
                      >
                        {lesson.badge}
                      </button>
                    ))}
                  </div>

                  {(() => {
                    const activeLesson =
                      TOWER_AI_APP_LESSONS.find((l) => l.id === activeTutorLessonId) ||
                      TOWER_AI_APP_LESSONS[0];
                    return (
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 sm:p-4 space-y-3 min-w-0">
                        <div className="space-y-1 min-w-0">
                          <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-500/12 text-blue-700 dark:text-blue-300 border border-blue-500/25">
                            {activeLesson.badge}
                          </span>
                          <h4 className="text-sm font-bold text-[var(--text-primary)] leading-snug">
                            {activeLesson.title}
                          </h4>
                          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                            {activeLesson.summary}
                          </p>
                        </div>

                        <ul className="space-y-2 text-xs text-[var(--text-primary)]">
                          {activeLesson.steps.map((step, i) => (
                            <li key={i} className="flex items-start gap-2 leading-relaxed">
                              <span className="mt-0.5 w-4 h-4 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold flex items-center justify-center shrink-0">
                                {i + 1}
                              </span>
                              <span className="min-w-0 break-words">{step}</span>
                            </li>
                          ))}
                        </ul>

                        <div className="rounded-xl border border-blue-200 dark:border-sky-800/60 bg-blue-50/70 dark:bg-sky-950/30 p-2.5 text-[11px] text-[var(--text-secondary)] leading-relaxed">
                          <strong className="text-[var(--text-primary)]">Consejo de TORRE IA: </strong>
                          {activeLesson.practicalTip}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setShowAdminGuideModal(false);
                              onGoToTab(activeLesson.targetTab);
                            }}
                            className="min-h-[40px] px-3.5 rounded-xl btn-primary-gradient text-xs font-bold inline-flex items-center gap-1.5 tap-feedback"
                          >
                            <span>{activeLesson.targetLabel}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                          {onOpenUpdateGuide && (
                            <button
                              type="button"
                              onClick={() => {
                                setShowAdminGuideModal(false);
                                onOpenUpdateGuide();
                              }}
                              className="min-h-[40px] px-3 rounded-xl border theme-btn-outline text-xs font-semibold inline-flex items-center gap-1.5"
                            >
                              <Download className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                              <span>Guía de Actualización</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              ) : guideViewMode === 'auditor' ? (
                /* // BLOCK: TOWER_AI_DATA_AUDITOR */
                <div className="space-y-3 min-w-0">
                  {report.dataIssues.length === 0 ? (
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/8 p-4 space-y-2.5 text-center">
                      <div className="w-10 h-10 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center mx-auto">
                        <CheckCircle2 className="w-5 h-5" />
                      </div>
                      <h4 className="text-sm font-bold text-[var(--text-primary)]">
                        ¡Sin errores detectados en tus datos!
                      </h4>
                      <p className="text-xs text-[var(--text-secondary)] leading-relaxed max-w-md mx-auto">
                        Todos tus productos tienen precios coherentes, no hay existencias negativas y la tasa de cambio está activa.
                      </p>
                      <div className="flex flex-wrap justify-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setGuideViewMode('tutor')}
                          className="min-h-[38px] px-3.5 rounded-xl border theme-btn-outline text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <GraduationCap className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                          <span>Aprende trucos de la App</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-2.5 text-xs text-[var(--text-primary)] flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                        <span className="leading-relaxed">
                          Revisé tu inventario, precios y tasa. Corrige cada punto en un toque o ajusta el monto sugerido antes de seguir facturando:
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        {report.dataIssues.map((issue) => {
                          const isBusy = fixingAuditId === issue.id;
                          const manualVal =
                            auditManualInputs[issue.id] ??
                            (issue.suggestedNumber !== undefined ? String(issue.suggestedNumber) : '');
                          return (
                            <div
                              key={issue.id}
                              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 space-y-2 min-w-0"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span
                                    className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                                      issue.severity === 'critical'
                                        ? 'bg-red-500/12 text-red-700 dark:text-red-300 border-red-500/30'
                                        : 'bg-amber-500/12 text-amber-800 dark:text-amber-200 border-amber-500/30'
                                    }`}
                                  >
                                    {issue.severity === 'critical' ? 'Crítico' : 'Revisar'}
                                  </span>
                                  <h4 className="text-xs sm:text-sm font-bold text-[var(--text-primary)] truncate">
                                    {issue.productName}
                                  </h4>
                                </div>
                                <span className="text-[11px] font-mono-num text-[var(--text-muted)]">
                                  Actual: <strong className="text-[var(--text-primary)]">{issue.currentValueLabel}</strong>
                                </span>
                              </div>

                              <p className="text-xs font-semibold text-[var(--text-primary)]">
                                {issue.title}
                              </p>
                              <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                                {issue.detail}
                              </p>

                              <div className="flex flex-wrap items-end justify-between gap-2 pt-1 border-t border-[var(--border-subtle)]/70">
                                {issue.allowManualNumber ? (
                                  <div className="flex items-center gap-2 min-w-0 flex-1">
                                    <label
                                      htmlFor={`audit_num_${issue.id}`}
                                      className="text-[11px] font-semibold text-[var(--text-secondary)] whitespace-nowrap"
                                    >
                                      {issue.manualNumberLabel || 'Nuevo valor ($)'}:
                                    </label>
                                    <input
                                      id={`audit_num_${issue.id}`}
                                      type="text"
                                      inputMode="decimal"
                                      value={manualVal}
                                      onChange={(e) =>
                                        setAuditManualInputs((prev) => ({
                                          ...prev,
                                          [issue.id]: e.target.value,
                                        }))
                                      }
                                      className="w-24 min-h-[38px] px-2.5 py-1 rounded-xl theme-input text-xs font-mono-num"
                                    />
                                  </div>
                                ) : (
                                  <span className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold">
                                    Sugerido: {issue.suggestedValueLabel}
                                  </span>
                                )}

                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleFixDataIssue(issue)}
                                  className="min-h-[40px] px-3 py-1.5 rounded-xl btn-primary-gradient text-xs font-bold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-50 tap-feedback"
                                >
                                  <Wrench className="w-3.5 h-3.5 shrink-0" />
                                  <span>{isBusy ? 'Corrigiendo…' : issue.fixLabel}</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <>
                  {/* Section Tabs (4-Pillar Practical Manual) */}
                  <div className="flex items-center gap-1 p-1 theme-pill-group rounded-xl overflow-x-auto max-w-full">
                    {TOWER_AI_ADMIN_GUIDE_SECTIONS.map((sec) => (
                      <button
                        key={sec.id}
                        type="button"
                        onClick={() => setActiveGuideSection(sec.id)}
                        className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                          activeGuideSection === sec.id ? 'theme-pill-active' : 'theme-pill'
                        }`}
                      >
                        {sec.title}
                      </button>
                    ))}
                  </div>

                  {/* Active Section Card */}
                  {(() => {
                    const activeSec =
                      TOWER_AI_ADMIN_GUIDE_SECTIONS.find((s) => s.id === activeGuideSection) ||
                      TOWER_AI_ADMIN_GUIDE_SECTIONS[0];
                    return (
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 sm:p-4 space-y-3">
                        <div>
                          <h4 className="text-sm font-bold text-[var(--text-primary)]">
                            {activeSec.title}
                          </h4>
                          <p className="text-xs text-[var(--text-secondary)]">{activeSec.subtitle}</p>
                        </div>

                        <ul className="space-y-2 text-xs text-[var(--text-primary)]">
                          {activeSec.checklist.map((line, i) => (
                            <li key={i} className="flex items-start gap-2 leading-relaxed">
                              <span className="mt-0.5 w-4 h-4 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold flex items-center justify-center shrink-0">
                                {i + 1}
                              </span>
                              <span>{line}</span>
                            </li>
                          ))}
                        </ul>

                        <div className="rounded-xl border border-blue-200 dark:border-sky-800/60 bg-blue-50/70 dark:bg-sky-950/30 p-2.5 text-[11px] text-[var(--text-secondary)] leading-relaxed">
                          <strong className="text-[var(--text-primary)]">Consejo práctico: </strong>
                          {activeSec.practicalExample}
                        </div>

                        {/* Direct Contextual Action */}
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {activeSec.id === 'cash' && (
                            <button
                              type="button"
                              onClick={() => {
                                setShowAdminGuideModal(false);
                                onGoToTab('caja');
                              }}
                              className="min-h-[36px] px-3 rounded-xl btn-primary-gradient text-xs font-bold inline-flex items-center gap-1.5"
                            >
                              <Wallet className="w-3.5 h-3.5" />
                              <span>Ir a Caja</span>
                            </button>
                          )}
                          {activeSec.id === 'restock' && (
                            <>
                              {report.restockItems.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setShowAdminGuideModal(false);
                                    openRestockModal();
                                  }}
                                  className="min-h-[36px] px-3 rounded-xl btn-primary-gradient text-xs font-bold inline-flex items-center gap-1.5"
                                >
                                  <ClipboardList className="w-3.5 h-3.5" />
                                  <span>Abrir Lista de Compra</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setShowAdminGuideModal(false);
                                  onGoToInventarios();
                                }}
                                className="min-h-[36px] px-3 rounded-xl border theme-btn-outline text-xs font-semibold"
                              >
                                Ver Inventarios
                              </button>
                            </>
                          )}
                          {activeSec.id === 'capital' && (
                            <>
                              {report.slowProducts.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setShowAdminGuideModal(false);
                                    setShowSlowStockModal(true);
                                  }}
                                  className="min-h-[36px] px-3 rounded-xl btn-primary-gradient text-xs font-bold inline-flex items-center gap-1.5"
                                >
                                  <Tag className="w-3.5 h-3.5" />
                                  <span>Ver Capital Estancado</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setShowAdminGuideModal(false);
                                  onOpenCombos();
                                }}
                                className="min-h-[36px] px-3 rounded-xl border theme-btn-outline text-xs font-semibold inline-flex items-center gap-1.5"
                              >
                                <Layers className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                                <span>Crear Combo / Oferta</span>
                              </button>
                            </>
                          )}
                          {activeSec.id === 'sales' && (
                            <button
                              type="button"
                              onClick={() => {
                                setShowAdminGuideModal(false);
                                onOpenCombos();
                              }}
                              className="min-h-[36px] px-3 rounded-xl btn-primary-gradient text-xs font-bold inline-flex items-center gap-1.5"
                            >
                              <Layers className="w-3.5 h-3.5" />
                              <span>Administrar Combos por Horario</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </>
              )}
            </div>

            {/* Bottom Input / Footer */}
            {guideViewMode === 'chat' ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleAskGuide(guideInput);
                }}
                className="px-3 sm:px-4 py-2.5 sm:py-3 border-t border-[var(--border-subtle)] bg-[var(--bg-card-muted)] flex items-center gap-2 shrink-0 min-w-0"
              >
                <input
                  type="text"
                  value={guideInput}
                  onChange={(e) => setGuideInput(e.target.value)}
                  placeholder="Ej: ¿Cómo vendo cigarros sueltos o qué errores tengo?"
                  aria-label="Escribe tu pregunta para TORRE IA"
                  className="min-w-0 flex-1 theme-input rounded-xl px-3 py-2 text-xs sm:text-sm min-h-[42px]"
                />
                <button
                  type="submit"
                  disabled={!guideInput.trim()}
                  aria-label="Enviar consulta a TORRE IA"
                  className="min-h-[42px] px-3 sm:px-4 rounded-xl btn-primary-gradient text-xs font-bold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-50 tap-feedback"
                >
                  <Send className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline">Preguntar</span>
                </button>
              </form>
            ) : (
              <div className="px-3.5 sm:px-4 py-3 border-t border-[var(--border-subtle)] bg-[var(--bg-card-muted)] flex items-center justify-between gap-2 shrink-0">
                <span className="text-[11px] text-[var(--text-muted)] truncate">
                  {guideViewMode === 'tutor'
                    ? 'TORRE IA · Aprende cómo funciona la app'
                    : guideViewMode === 'auditor'
                    ? 'TORRE IA · Auditoría y corrección de datos'
                    : 'TORRE IA · Manual de administración'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowAdminGuideModal(false)}
                  className="min-h-[38px] px-4 rounded-xl btn-primary-gradient text-xs font-bold shrink-0"
                >
                  Entendido
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
