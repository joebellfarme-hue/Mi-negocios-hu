// BLOCK: APP_UPDATE_GUIDE
import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Circle,
  Download,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import {
  APP_RECOMMENDED_ADJUSTMENTS,
  APP_RELEASE_NOTES,
  AppUpdateStatus,
  formatBuildLabel,
  markCurrentBuildNotesSeen,
} from '../../services/appUpdateService';
import { ActiveTab } from '../../types';

interface BlockAppUpdateGuideModalProps {
  open: boolean;
  onClose: () => void;
  appUpdateStatus: AppUpdateStatus;
  onCheckUpdate: () => Promise<void>;
  onApplyUpdate: () => Promise<void>;
  canNavigateTabs?: boolean;
  onNavigateTab?: (tab: ActiveTab) => void;
  onOpenDataAuditor?: () => void;
  dataIssuesCount?: number;
}

export const BlockAppUpdateGuideModal: React.FC<BlockAppUpdateGuideModalProps> = ({
  open,
  onClose,
  appUpdateStatus,
  onCheckUpdate,
  onApplyUpdate,
  canNavigateTabs = false,
  onNavigateTab,
  onOpenDataAuditor,
  dataIssuesCount = 0,
}) => {
  const [step1Ready, setStep1Ready] = useState(false);
  const [checkedAdjustments, setCheckedAdjustments] = useState<Record<string, boolean>>({});
  const [activeTabView, setActiveTabView] = useState<'steps' | 'changes'>('steps');

  useEffect(() => {
    if (!open) return;
    markCurrentBuildNotesSeen(appUpdateStatus.currentBuildId);
    if (appUpdateStatus.updateAvailable) {
      setActiveTabView('steps');
    }
  }, [open, appUpdateStatus.currentBuildId, appUpdateStatus.updateAvailable]);

  if (!open) return null;

  const toggleAdjustmentDone = (id: string) => {
    setCheckedAdjustments((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Guía de Actualizaciones y Ajustes"
    >
      <div className="w-full max-w-2xl max-h-[92vh] theme-modal rounded-t-3xl sm:rounded-2xl border shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-3.5 sm:px-4 py-3 theme-modal-header flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-blue-600/20 text-sky-300 inline-flex items-center justify-center shrink-0">
              <Download className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-bold truncate">
                Guía de Actualizaciones y Ajustes
              </h3>
              <p className="text-[11px] text-slate-300 truncate">
                Paso a paso seguro · sin borrar inventario, fiados ni ventas
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar Guía de Actualizaciones"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-300 hover:bg-white/10 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-3 sm:p-4 space-y-3.5 overflow-y-auto flex-1 min-w-0">
          {/* Status & Safety Strip */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-muted)]/60 p-3 space-y-2 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                      appUpdateStatus.updateAvailable
                        ? 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200'
                        : 'bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200'
                    }`}
                  >
                    {appUpdateStatus.updateAvailable
                      ? 'Actualización lista para instalar'
                      : 'App al día'}
                  </span>
                  <span className="text-[11px] font-mono-num text-[var(--text-secondary)]">
                    Compilación: {formatBuildLabel(appUpdateStatus.currentBuiltAt)}
                  </span>
                </div>
              </div>

              {appUpdateStatus.updateAvailable ? (
                <button
                  type="button"
                  disabled={appUpdateStatus.applying}
                  onClick={() => void onApplyUpdate()}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl btn-primary-gradient text-xs font-bold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-60 tap-feedback"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>
                    {appUpdateStatus.applying ? 'Instalando…' : 'Aplicar Actualización'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={appUpdateStatus.checking || appUpdateStatus.applying}
                  onClick={() => void onCheckUpdate()}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border theme-btn-outline text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-60"
                >
                  <RefreshCw
                    className={`w-4 h-4 text-[var(--accent-text)] ${
                      appUpdateStatus.checking ? 'animate-spin' : ''
                    }`}
                  />
                  <span>
                    {appUpdateStatus.checking ? 'Buscando…' : 'Buscar Actualización'}
                  </span>
                </button>
              )}
            </div>

            <div className="flex items-start gap-2 text-[11px] text-[var(--text-secondary)] leading-relaxed pt-1 border-t border-[var(--border-subtle)]/70">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <span>
                <strong className="text-[var(--text-primary)]">Tus datos están protegidos: </strong>
                actualizar solo recarga las mejoras de la app. Tu inventario, historial de ventas, clientes fiados y cierre de caja quedan intactos en tu equipo y en la nube.
              </span>
            </div>
          </div>

          {/* Segmented View Switcher */}
          <div className="grid grid-cols-2 gap-1.5 p-1 theme-pill-group rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTabView('steps')}
              className={`min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                activeTabView === 'steps' ? 'theme-pill-active' : 'theme-pill'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
              <span>Paso a Paso</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTabView('changes')}
              className={`min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                activeTabView === 'changes' ? 'theme-pill-active' : 'theme-pill'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>Qué Cambió ({APP_RELEASE_NOTES.length})</span>
            </button>
          </div>

          {activeTabView === 'steps' ? (
            <div className="space-y-3 min-w-0">
              {/* Step 1 */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 space-y-2 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-blue-500/15 text-blue-700 dark:text-blue-300 text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                      1
                    </span>
                    <div className="min-w-0">
                      <h4 className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">
                        Paso 1: Verifica que no tengas una venta o edición sin guardar
                      </h4>
                      <p className="text-xs text-[var(--text-secondary)] leading-relaxed mt-0.5">
                        Si estás cobrando un carrito en Caja o editando la ficha de un producto, guárdalo primero. La actualización recarga la pantalla al instante.
                      </p>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStep1Ready((prev) => !prev)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
                    step1Ready
                      ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                      : 'theme-btn-outline'
                  }`}
                >
                  {step1Ready ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  ) : (
                    <Circle className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                  )}
                  <span>
                    {step1Ready
                      ? 'Listo: ya guardé mis cambios o no tengo nada pendiente'
                      : 'Marcar como verificado'}
                  </span>
                </button>
              </div>

              {/* Step 2 */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 space-y-2.5 min-w-0">
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="w-6 h-6 rounded-full bg-blue-500/15 text-blue-700 dark:text-blue-300 text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <div className="min-w-0">
                    <h4 className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">
                      Paso 2: Descargar y aplicar la actualización segura
                    </h4>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed mt-0.5">
                      {appUpdateStatus.updateAvailable
                        ? 'Ya hay una nueva versión descargada y lista. Toca el botón azul para activarla ahora mismo.'
                        : 'Si estás conectado a internet o WiFi, toca «Buscar Actualización» para verificar si hay mejoras recientes disponibles.'}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {appUpdateStatus.updateAvailable ? (
                    <button
                      type="button"
                      disabled={appUpdateStatus.applying}
                      onClick={() => void onApplyUpdate()}
                      className="min-h-[44px] px-4 py-2 rounded-xl btn-primary-gradient text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60 tap-feedback"
                    >
                      <Download className="w-4 h-4 shrink-0" />
                      <span>
                        {appUpdateStatus.applying
                          ? 'Aplicando y recargando…'
                          : 'Instalar Actualización Ahora'}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={appUpdateStatus.checking || appUpdateStatus.applying}
                      onClick={() => void onCheckUpdate()}
                      className="min-h-[44px] px-4 py-2 rounded-xl border theme-btn-outline text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                    >
                      <RefreshCw
                        className={`w-4 h-4 text-[var(--accent-text)] ${
                          appUpdateStatus.checking ? 'animate-spin' : ''
                        }`}
                      />
                      <span>
                        {appUpdateStatus.checking
                          ? 'Consultando servidor…'
                          : 'Buscar Actualización Ahora'}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveTabView('changes')}
                    className="min-h-[44px] px-3 py-2 rounded-xl border theme-btn-outline text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <span>Ver lista de cambios</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Step 3 — Recommended Post-Update Adjustments */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 space-y-2.5 min-w-0">
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="w-6 h-6 rounded-full bg-blue-500/15 text-blue-700 dark:text-blue-300 text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <div className="min-w-0">
                    <h4 className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">
                      Paso 3: Ajustes recomendados después de actualizar
                    </h4>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed mt-0.5">
                      Aprovecha estas configuraciones rápidas para sacarle provecho a los cambios nuevos:
                    </p>
                  </div>
                </div>

                <div className="divide-y divide-[var(--border-subtle)]">
                  {APP_RECOMMENDED_ADJUSTMENTS.map((adj) => {
                    const isDone = Boolean(checkedAdjustments[adj.id]);
                    const isAuditBtn = adj.actionKind === 'open_data_auditor';
                    return (
                      <div key={adj.id} className="py-2.5 first:pt-1 last:pb-1 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => toggleAdjustmentDone(adj.id)}
                            className="flex items-start gap-2 text-left min-w-0 flex-1"
                          >
                            {isDone ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                            ) : (
                              <Circle className="w-4 h-4 text-[var(--text-muted)] shrink-0 mt-0.5" />
                            )}
                            <div className="min-w-0">
                              <p
                                className={`text-xs font-bold leading-snug ${
                                  isDone
                                    ? 'line-through text-[var(--text-muted)]'
                                    : 'text-[var(--text-primary)]'
                                }`}
                              >
                                {adj.title}
                              </p>
                              <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed mt-0.5">
                                {adj.detail}
                              </p>
                            </div>
                          </button>

                          {canNavigateTabs && (
                            <>
                              {isAuditBtn && onOpenDataAuditor && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    onOpenDataAuditor();
                                  }}
                                  className="min-h-[38px] px-2.5 py-1 rounded-xl border theme-btn-outline text-[11px] font-bold inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
                                >
                                  <Wrench className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                                  <span>
                                    {dataIssuesCount > 0
                                      ? `${adj.actionLabel} (${dataIssuesCount})`
                                      : adj.actionLabel}
                                  </span>
                                </button>
                              )}
                              {!isAuditBtn && adj.targetTab && onNavigateTab && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    onNavigateTab(adj.targetTab!);
                                  }}
                                  className="min-h-[38px] px-2.5 py-1 rounded-xl border theme-btn-outline text-[11px] font-bold inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
                                >
                                  <span>{adj.actionLabel}</span>
                                  <ArrowRight className="w-3 h-3" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5 min-w-0">
              {APP_RELEASE_NOTES.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 space-y-1.5 min-w-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-500/12 text-blue-700 dark:text-blue-300 border border-blue-500/25">
                      {item.tag}
                    </span>
                    {canNavigateTabs && item.targetTab && onNavigateTab && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onNavigateTab(item.targetTab!);
                        }}
                        className="text-[11px] font-bold text-[var(--accent-text)] hover:underline inline-flex items-center gap-1"
                      >
                        <span>Probar ahora</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  <h4 className="text-xs sm:text-sm font-bold text-[var(--text-primary)] leading-snug">
                    {item.title}
                  </h4>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {item.summary}
                  </p>
                  <p className="text-[11px] text-emerald-800 dark:text-emerald-300 bg-emerald-500/8 border border-emerald-500/20 rounded-lg px-2.5 py-1.5 leading-relaxed">
                    <strong>Para qué te sirve: </strong>
                    {item.userBenefit}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-3.5 sm:px-4 py-3 border-t border-[var(--border-subtle)] bg-[var(--bg-card-muted)] flex items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] text-[var(--text-muted)] truncate">
            Mi Negocio Móvil · Actualización segura
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 rounded-xl btn-primary-gradient text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Entendido</span>
          </button>
        </div>
      </div>
    </div>
  );
};
