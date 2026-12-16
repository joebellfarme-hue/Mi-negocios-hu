// BLOCK: INVENTORY_COMBOS
import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Edit3,
  PackageCheck,
  Plus,
  Power,
  Search,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import {
  InventoryItem,
  MealCombo,
  MealComboCategory,
  MealComboComponent,
  MealComboPricingMode,
  SmartAdminComboPrefill,
} from '../../types';
import {
  computeComboFinancials,
  formatComponentQty,
  getMealCategoryMeta,
  MEAL_CATEGORY_LIST,
} from '../../utils/comboLogic';
import { formatBs, formatUsd, parseNum } from '../../utils/format';

interface Block4CombosPanelProps {
  open: boolean;
  rate: number;
  isAdmin: boolean;
  inventory: InventoryItem[];
  combos: MealCombo[];
  // BLOCK: SMART_ADMIN_UI
  initialDraft?: SmartAdminComboPrefill | null;
  onSaveCombo: (params: {
    editId?: string;
    name: string;
    mealCategory: MealComboCategory;
    active: boolean;
    pricingMode: MealComboPricingMode;
    fixedPriceUsd: number;
    components: MealComboComponent[];
    notes?: string;
  }) => Promise<void>;
  onToggleComboActive: (combo: MealCombo) => Promise<void>;
  onDeleteCombo: (combo: MealCombo) => Promise<void>;
  onClose: () => void;
  onToast: (type: 'success' | 'error' | 'warning' | 'info', text: string) => void;
}

export const Block4CombosPanel: React.FC<Block4CombosPanelProps> = ({
  open,
  rate,
  isAdmin,
  inventory,
  combos,
  initialDraft = null,
  onSaveCombo,
  onToggleComboActive,
  onDeleteCombo,
  onClose,
  onToast,
}) => {
  const [editId, setEditId] = useState<string | undefined>(undefined);
  const [name, setName] = useState('');
  const [mealCategory, setMealCategory] = useState<MealComboCategory>('desayuno');
  const [active, setActive] = useState(true);
  const [pricingMode, setPricingMode] = useState<MealComboPricingMode>('fixed');
  const [fixedPriceStr, setFixedPriceStr] = useState('');
  const [notes, setNotes] = useState('');
  const [components, setComponents] = useState<MealComboComponent[]>([]);

  // Component picker state
  const [prodSearch, setProdSearch] = useState('');
  const [selectedProdId, setSelectedProdId] = useState('');
  const [compQtyStr, setCompQtyStr] = useState('1');
  const [saving, setSaving] = useState(false);

  // List filter
  const [catFilter, setCatFilter] = useState<'all' | MealComboCategory>('all');

  // BLOCK: SMART_ADMIN_UI
  useEffect(() => {
    if (!open || !initialDraft) return;
    setEditId(undefined);
    setName(initialDraft.name || '');
    setMealCategory(initialDraft.mealCategory || 'desayuno');
    setActive(true);
    setPricingMode(initialDraft.pricingMode || 'fixed');
    setFixedPriceStr(
      initialDraft.fixedPriceUsd > 0 ? String(initialDraft.fixedPriceUsd) : ''
    );
    setNotes(initialDraft.notes || '');
    setComponents((initialDraft.components || []).map((c) => ({ ...c })));
  }, [open, initialDraft]);

  const filteredProducts = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    const list = q
      ? inventory.filter(
          (i) =>
            i.name.toLowerCase().includes(q) ||
            i.category.toLowerCase().includes(q) ||
            (i.barcode || '').toLowerCase().includes(q)
        )
      : inventory;
    return list.slice(0, 60);
  }, [inventory, prodSearch]);

  const draftPreview = useMemo(() => {
    const mockCombo: MealCombo = {
      id: editId || 'draft',
      ownerId: 'preview',
      name: name || 'Combo',
      mealCategory,
      active,
      pricingMode,
      fixedPriceUsd: Math.max(0, parseNum(fixedPriceStr)),
      components,
    };
    return computeComboFinancials(mockCombo, inventory);
  }, [editId, name, mealCategory, active, pricingMode, fixedPriceStr, components, inventory]);

  const visibleCombos = useMemo(() => {
    const base =
      catFilter === 'all'
        ? combos
        : combos.filter((c) => c.mealCategory === catFilter);
    return [...base].sort((a, b) => {
      if (a.active !== b.active) return a.active ? -1 : 1;
      return a.name.localeCompare(b.name, 'es');
    });
  }, [combos, catFilter]);

  if (!open) return null;

  const resetForm = () => {
    setEditId(undefined);
    setName('');
    setMealCategory('desayuno');
    setActive(true);
    setPricingMode('fixed');
    setFixedPriceStr('');
    setNotes('');
    setComponents([]);
    setProdSearch('');
    setSelectedProdId('');
    setCompQtyStr('1');
  };

  const handleLoadEdit = (combo: MealCombo) => {
    setEditId(combo.id);
    setName(combo.name);
    setMealCategory(combo.mealCategory);
    setActive(combo.active);
    setPricingMode(combo.pricingMode);
    setFixedPriceStr(combo.fixedPriceUsd > 0 ? String(combo.fixedPriceUsd) : '');
    setNotes(combo.notes || '');
    setComponents(combo.components.map((c) => ({ ...c })));
  };

  const handleAddComponent = () => {
    const prod =
      inventory.find((p) => p.id === selectedProdId) ||
      (filteredProducts.length > 0 && !selectedProdId ? filteredProducts[0] : undefined);
    if (!prod) {
      onToast('error', 'Selecciona un producto válido del inventario.');
      return;
    }
    const qty = parseNum(compQtyStr);
    if (!qty || qty <= 0) {
      onToast('error', 'Ingresa una cantidad mayor a 0 (ej. 1 o 0.5).');
      return;
    }
    setComponents((prev) => {
      const existing = prev.find((c) => c.productId === prod.id);
      if (existing) {
        return prev.map((c) =>
          c.productId === prod.id
            ? {
                ...c,
                quantity: Math.round((c.quantity + qty) * 1000) / 1000,
                unitPriceSnapshot: prod.salePrice,
              }
            : c
        );
      }
      return [
        ...prev,
        {
          productId: prod.id,
          productName: prod.name,
          unit: prod.unit,
          quantity: Math.round(qty * 1000) / 1000,
          unitPriceSnapshot: prod.salePrice,
        },
      ];
    });
    setCompQtyStr('1');
    setSelectedProdId('');
    setProdSearch('');
  };

  const handleUpdateComponentQty = (productId: string, rawVal: string) => {
    const parsed = parseNum(rawVal);
    if (parsed <= 0) return;
    setComponents((prev) =>
      prev.map((c) =>
        c.productId === productId
          ? { ...c, quantity: Math.round(parsed * 1000) / 1000 }
          : c
      )
    );
  };

  const handleRemoveComponent = (productId: string) => {
    setComponents((prev) => prev.filter((c) => c.productId !== productId));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      onToast('error', 'Escribe un nombre para el combo (ej. Combo Desayuno).');
      return;
    }
    if (components.length === 0) {
      onToast('error', 'Agrega al menos un producto del inventario al combo.');
      return;
    }
    const fixedVal = Math.max(0, +parseNum(fixedPriceStr).toFixed(2));
    if (pricingMode === 'fixed' && fixedVal <= 0) {
      onToast('error', 'Ingresa un precio fijo en USD mayor a 0 o usa suma automática.');
      return;
    }

    setSaving(true);
    try {
      await onSaveCombo({
        editId,
        name: name.trim(),
        mealCategory,
        active,
        pricingMode,
        fixedPriceUsd: pricingMode === 'fixed' ? fixedVal : draftPreview.calculatedPriceUsd,
        components,
        notes: notes.trim() || undefined,
      });
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 modal-overlay flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Combos y Kits de Comida"
    >
      <div className="surface-card rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-[var(--border-subtle)]">
        <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 bg-[var(--bg-card-muted)]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[var(--accent-primary)] text-white inline-flex items-center justify-center shrink-0">
              <Utensils className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-[var(--text-primary)] truncate">
                Combos y Kits desde Inventario ({combos.length})
              </h3>
              <p className="text-[11px] text-[var(--text-secondary)] truncate">
                Arma combos de Desayuno, Almuerzo, Cena o Personalizados con descuento automático de existencias.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-card)] shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-4 sm:space-y-5 min-w-0">
          {isAdmin && (
            <form
              onSubmit={handleSubmit}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card-muted)]/60 p-3 sm:p-4 space-y-3 sm:space-y-3.5 min-w-0"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h4 className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">
                  {editId ? 'Editar Combo Existente' : 'Crear Nuevo Combo / Kit'}
                </h4>
                {editId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="text-xs font-semibold text-red-600 hover:underline"
                  >
                    Cancelar edición
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <div className="sm:col-span-5 space-y-1">
                  <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                    Nombre del combo
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ej. Combo Arepa / Almuerzo Completo"
                    maxLength={80}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border theme-input text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div className="sm:col-span-4 space-y-1">
                  <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                    Horario / Categoría
                  </label>
                  <select
                    value={mealCategory}
                    onChange={(e) => setMealCategory(e.target.value as MealComboCategory)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border theme-input text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    {MEAL_CATEGORY_LIST.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-3 flex items-end">
                  <button
                    type="button"
                    onClick={() => setActive((prev) => !prev)}
                    className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                      active
                        ? 'bg-emerald-600/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-200/60 dark:bg-slate-800 border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>{active ? 'Activo en Caja' : 'Pausado'}</span>
                  </button>
                </div>
              </div>

              {/* Add ingredient from inventory */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 space-y-2.5">
                <p className="text-[11px] font-bold text-[var(--text-primary)]">
                  Ingredientes / Productos del Inventario (soporta decimales ej. 0.5 Kg)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 min-w-0">
                  <div className="sm:col-span-4 relative min-w-0">
                    <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={prodSearch}
                      onChange={(e) => {
                        setProdSearch(e.target.value);
                        setSelectedProdId('');
                      }}
                      placeholder="Filtrar producto…"
                      className="w-full min-h-[40px] pl-8 pr-2.5 py-1.5 rounded-xl border theme-input text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <select
                      value={selectedProdId || filteredProducts[0]?.id || ''}
                      onChange={(e) => setSelectedProdId(e.target.value)}
                      className="w-full min-h-[40px] px-2.5 py-1.5 rounded-xl border theme-input text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                    >
                      {filteredProducts.length === 0 ? (
                        <option value="">Sin productos</option>
                      ) : (
                        filteredProducts.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.quantity} {p.unit} · {formatUsd(p.salePrice)})
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={compQtyStr}
                      onChange={(e) => setCompQtyStr(e.target.value)}
                      placeholder="Cant. (0.5)"
                      className="w-full min-h-[40px] px-2.5 py-1.5 rounded-xl border theme-input text-xs font-mono-num focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <button
                      type="button"
                      onClick={handleAddComponent}
                      className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 inline-flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Agregar</span>
                    </button>
                  </div>
                </div>

                {components.length > 0 ? (
                  <div className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)] pt-2">
                    {components.map((comp) => {
                      const invItem = inventory.find((x) => x.id === comp.productId);
                      return (
                        <div
                          key={comp.productId}
                          className="py-1.5 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-[var(--text-primary)] truncate">
                              {comp.productName}
                            </p>
                            <p className="text-[10px] text-[var(--text-secondary)]">
                              Stock actual: {invItem ? `${invItem.quantity} ${invItem.unit}` : 'No encontrado'} ·{' '}
                              {invItem ? formatUsd(invItem.salePrice) : formatUsd(comp.unitPriceSnapshot || 0)}/{comp.unit}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <input
                              type="number"
                              step="any"
                              min="0.001"
                              value={comp.quantity}
                              onChange={(e) =>
                                handleUpdateComponentQty(comp.productId, e.target.value)
                              }
                              className="w-20 min-h-[34px] px-2 py-1 rounded-lg border theme-input text-xs font-mono-num text-right"
                            />
                            <span className="text-[11px] font-semibold text-[var(--text-secondary)] w-10">
                              {comp.unit}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveComponent(comp.productId)}
                              aria-label="Quitar ingrediente"
                              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-red-500 hover:bg-red-500/10"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-[11px] text-[var(--text-muted)] text-center py-2">
                    Agrega ingredientes reales (ej. Harina PAN 1 Unid. + Queso Blanco 0.5 Kg + Mantequilla 1 Unid.).
                  </p>
                )}
              </div>

              {/* Pricing mode & margin preview */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                <div className="sm:col-span-5 space-y-1">
                  <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                    Modo de precio del combo
                  </label>
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-xl border theme-pill-group">
                    <button
                      type="button"
                      onClick={() => setPricingMode('fixed')}
                      className={`min-h-[36px] px-2 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                        pricingMode === 'fixed' ? 'theme-pill-active' : 'theme-pill'
                      }`}
                    >
                      Precio Fijo ($)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPricingMode('calculated')}
                      className={`min-h-[36px] px-2 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                        pricingMode === 'calculated' ? 'theme-pill-active' : 'theme-pill'
                      }`}
                    >
                      Suma Automática
                    </button>
                  </div>
                </div>

                <div className="sm:col-span-3 space-y-1">
                  <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                    {pricingMode === 'fixed' ? 'Precio del combo ($)' : 'Calculado ($)'}
                  </label>
                  {pricingMode === 'fixed' ? (
                    <input
                      type="text"
                      inputMode="decimal"
                      value={fixedPriceStr}
                      onChange={(e) => setFixedPriceStr(e.target.value)}
                      placeholder={
                        draftPreview.calculatedPriceUsd > 0
                          ? `Ej. ${draftPreview.calculatedPriceUsd.toFixed(2)}`
                          : 'Ej. 5.50'
                      }
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl border theme-input text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  ) : (
                    <div className="min-h-[42px] px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] text-sm font-bold font-mono-num text-[var(--text-primary)] flex items-center">
                      {formatUsd(draftPreview.calculatedPriceUsd)}
                    </div>
                  )}
                </div>

                <div className="sm:col-span-4 space-y-1">
                  <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                    Nota corta (opcional)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Ej. Combo ahorro mañana"
                    maxLength={240}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border theme-input text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              {components.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] px-3 py-2 text-xs">
                  <span>
                    Suma normal: <strong className="font-mono-num">{formatUsd(draftPreview.calculatedPriceUsd)}</strong> ·{' '}
                    Precio combo: <strong className="font-mono-num text-emerald-600 dark:text-emerald-400">{formatUsd(draftPreview.unitPriceUsd)}</strong>{' '}
                    ({formatBs(draftPreview.unitPriceUsd, rate)})
                  </span>
                  <span>
                    Costo: <strong className="font-mono-num">{formatUsd(draftPreview.unitCostUsd)}</strong> ·{' '}
                    Ganancia: <strong className="font-mono-num text-blue-600 dark:text-blue-400">{formatUsd(draftPreview.profitUsd)}</strong> ·{' '}
                    Armables: <strong className="font-mono-num">{draftPreview.availableUnits}</strong>
                  </span>
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="w-full sm:w-auto min-h-[42px] px-5 py-2 rounded-xl btn-primary-gradient text-xs font-bold disabled:opacity-60"
              >
                {saving
                  ? 'Guardando…'
                  : editId
                  ? 'Guardar Cambios del Combo'
                  : 'Crear Combo en Inventario'}
              </button>
            </form>
          )}

          {/* Existing combos list */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1 p-1 rounded-xl border theme-pill-group overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setCatFilter('all')}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap ${
                    catFilter === 'all' ? 'theme-pill-active' : 'theme-pill'
                  }`}
                >
                  Todos ({combos.length})
                </button>
                {MEAL_CATEGORY_LIST.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setCatFilter(m.id)}
                    className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap ${
                      catFilter === m.id ? 'theme-pill-active' : 'theme-pill'
                    }`}
                  >
                    {m.label} ({combos.filter((c) => c.mealCategory === m.id).length})
                  </button>
                ))}
              </div>
            </div>

            {visibleCombos.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-6 text-center text-xs text-[var(--text-muted)]">
                No hay combos registrados en esta categoría todavía.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {visibleCombos.map((combo) => {
                  const meta = getMealCategoryMeta(combo.mealCategory);
                  const fin = computeComboFinancials(combo, inventory);
                  return (
                    <div
                      key={combo.id}
                      className={`rounded-xl border p-3.5 space-y-2.5 ${
                        combo.active
                          ? 'border-[var(--border-subtle)] bg-[var(--bg-card)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-card-muted)]/60 opacity-75'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${meta.badgeClass}`}
                            >
                              {meta.label}
                            </span>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                combo.active
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-slate-500/15 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {combo.active ? 'Activo' : 'Inactivo'}
                            </span>
                          </div>
                          <h5 className="text-sm font-bold text-[var(--text-primary)] mt-1 truncate">
                            {combo.name}
                          </h5>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-bold font-mono-num text-emerald-600 dark:text-emerald-400">
                            {formatUsd(fin.unitPriceUsd)}
                          </p>
                          <p className="text-[11px] font-mono-num text-[var(--text-secondary)]">
                            {formatBs(fin.unitPriceUsd, rate)}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-1">
                        {combo.components.map((cp) => (
                          <div
                            key={`${combo.id}_${cp.productId}`}
                            className="flex items-center justify-between text-xs text-[var(--text-secondary)]"
                          >
                            <span className="truncate pr-2">• {cp.productName}</span>
                            <span className="font-mono-num font-semibold shrink-0">
                              {formatComponentQty(cp.quantity, cp.unit)}
                            </span>
                          </div>
                        ))}
                      </div>

                      {combo.notes && (
                        <p className="text-[11px] text-[var(--text-muted)] italic">
                          {combo.notes}
                        </p>
                      )}

                      <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2 flex-wrap">
                        <div className="inline-flex items-center gap-1 text-[11px] font-semibold">
                          {fin.availableUnits > 0 ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                              <PackageCheck className="w-3.5 h-3.5" />
                              Armables: {fin.availableUnits}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              Sin stock ({fin.shortages[0]?.name || 'ingrediente'})
                            </span>
                          )}
                          {isAdmin && (
                            <span className="text-[var(--text-muted)] ml-1.5">
                              · Ganancia {formatUsd(fin.profitUsd)}
                            </span>
                          )}
                        </div>

                        {isAdmin && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void onToggleComboActive(combo)}
                              title={combo.active ? 'Desactivar combo' : 'Activar combo'}
                              className="min-h-[32px] px-2 py-1 rounded-lg border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-card-muted)] inline-flex items-center gap-1"
                            >
                              <Power className="w-3 h-3" />
                              <span>{combo.active ? 'Pausar' : 'Activar'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleLoadEdit(combo)}
                              title="Editar combo"
                              className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-blue-600 hover:bg-blue-500/10"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void onDeleteCombo(combo)}
                              title="Eliminar combo"
                              className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-red-500 hover:bg-red-500/10"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
