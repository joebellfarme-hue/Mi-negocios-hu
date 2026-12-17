// BLOCK: SMART_ADMIN_UPSELL_CARD & // BLOCK: TOWER_AI_BRANDING
import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  KeyRound,
  MessageSquare,
  Radio,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  applyOfflineActivationKey,
  getEffectiveLicensePricing,
  LicensePricingInfo,
  LocalLicenseState,
  SMART_ADMIN_PRICE_USD,
} from '../../services/licenseService';
import { LicenseStatus } from '../../types';

interface BlockSmartAdminUpsellCardProps {
  businessName: string;
  deviceCode: string;
  isLocalMode: boolean;
  isAdmin: boolean;
  collapsed: boolean;
  hasPendingRequest?: boolean;
  pricing?: LicensePricingInfo;
  licenseStatus?: LicenseStatus;
  onToggleCollapsed: () => void;
  onRequestViaMessages: () => void;
  onLocalSmartAdminActivated?: (nextState: LocalLicenseState) => void;
  onToast: (type: 'success' | 'error' | 'warning' | 'info', text: string) => void;
}

export const BlockSmartAdminUpsellCard: React.FC<BlockSmartAdminUpsellCardProps> = ({
  deviceCode,
  isLocalMode,
  isAdmin,
  collapsed,
  hasPendingRequest = false,
  pricing: pricingProp,
  licenseStatus = 'trial',
  onToggleCollapsed,
  onRequestViaMessages,
  onLocalSmartAdminActivated,
  onToast,
}) => {
  const [showKeyBox, setShowKeyBox] = useState(false);
  const [keyInput, setKeyInput] = useState('');
  const pricing = pricingProp ?? getEffectiveLicensePricing(0);
  const isPromo = pricing.isPromoActive;

  const handleApplyKey = (e: React.FormEvent) => {
    e.preventDefault();
    const res = applyOfflineActivationKey(keyInput);
    if (!res.ok || !res.state) {
      onToast('error', res.message);
      return;
    }
    onToast('success', res.message);
    setKeyInput('');
    setShowKeyBox(false);
    if (onLocalSmartAdminActivated) {
      onLocalSmartAdminActivated(res.state);
    }
  };

  return (
    <section
      aria-label="TORRE IA · Tu Administradora Inteligente"
      className="surface-card rounded-2xl border border-[var(--border-subtle)] overflow-hidden mb-3"
    >
      {/* Crisp Control-Tower Header Strip (// BLOCK: TOWER_AI_BRANDING & // BLOCK: RESPONSIVE_VIEWPORT_SCALE) */}
      <div className="px-2.5 sm:px-3.5 py-2 sm:py-2.5 flex flex-wrap items-center justify-between gap-2 bg-[var(--bg-card-muted)]/70">
        <button
          type="button"
          onClick={onToggleCollapsed}
          className="flex items-center gap-2 sm:gap-2.5 min-w-0 text-left flex-1"
        >
          <span className="w-8 h-8 rounded-xl bg-slate-900 text-white dark:bg-indigo-600 inline-flex items-center justify-center shrink-0">
            <Radio className="w-4 h-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap text-xs sm:text-sm">
              <h2 className="font-extrabold tracking-tight text-[var(--text-primary)] whitespace-nowrap">
                TORRE IA
              </h2>
              <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
              <span className="text-[11px] font-semibold text-[var(--text-secondary)] truncate">
                Tu Administradora Inteligente
              </span>
              <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
              <span
                className={`text-[11px] font-bold font-mono-num whitespace-nowrap ${
                  isPromo
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-amber-700 dark:text-amber-300'
                }`}
              >
                {isPromo
                  ? `Incluido en Promo $${pricing.promoPriceUsd}`
                  : `+$${SMART_ADMIN_PRICE_USD} USD`}
              </span>
              {hasPendingRequest && (
                <>
                  <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
                  <span className="text-[11px] font-bold text-[var(--accent-text)] whitespace-nowrap">
                    Solicitud enviada
                  </span>
                </>
              )}
            </div>
            <p className="text-[11px] text-[var(--text-secondary)] truncate">
              {isPromo
                ? `Oferta primeras ${pricing.promoLimit} cuentas (quedan ${pricing.promoRemaining}): Todo Incluido por $${pricing.promoPriceUsd} · luego $${pricing.regularPriceUsd} + $${SMART_ADMIN_PRICE_USD}.`
                : 'Combos por horario, reposición vs. capital, rescate de capital estancado y tutor + corrector de datos.'}
            </p>
          </div>
        </button>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0 max-w-full">
          <button
            type="button"
            onClick={onRequestViaMessages}
            className="min-h-[34px] px-2.5 py-1 rounded-xl btn-primary-gradient text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap tap-feedback"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>
              {hasPendingRequest
                ? 'Ver Solicitud'
                : isPromo
                ? licenseStatus === 'active'
                  ? 'Reclamar TORRE IA (Promo)'
                  : `Promo Todo Incluido ($${pricing.promoPriceUsd})`
                : `Solicitar TORRE IA ($${SMART_ADMIN_PRICE_USD})`}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-expanded={!collapsed}
            className="min-h-[34px] px-2.5 py-1 rounded-xl border theme-btn-outline text-[11px] font-semibold inline-flex items-center gap-1"
          >
            <span>{collapsed ? 'Detalles' : 'Ocultar'}</span>
            {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Collapsible Benefits & Request Flow */}
      {!collapsed && (
        <div className="p-2.5 sm:p-3.5 space-y-2.5 sm:space-y-3 border-t border-[var(--border-subtle)] text-xs">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 sm:gap-2.5">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-muted)]/50 p-2.5 space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-[var(--text-primary)]">
                <Sparkles className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0" />
                <span>Combos Inteligentes</span>
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                Descubre qué productos compran juntos tus clientes por horario (desayuno, almuerzo, cena) y créalos en 1 toque.
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-muted)]/50 p-2.5 space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-[var(--text-primary)]">
                <TrendingUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Compra y Capital</span>
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                Calcula cuántos bultos o cajas pedir según tu velocidad de venta y los compara con tu efectivo disponible.
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-muted)]/50 p-2.5 space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-[var(--text-primary)]">
                <Radio className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>Capital Estancado y Corrector</span>
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                Detecta mercancía parada con combos gancho, enseña la app paso a paso y corrige errores de precios o stock.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <p className="text-[11px] text-[var(--text-secondary)]">
              <strong>TORRE IA</strong> funciona <strong>100% offline</strong> con tus datos locales, sin mensualidades ni consumo de API.{' '}
              {isPromo ? (
                <>
                  <strong className="text-emerald-700 dark:text-emerald-300">
                    Oferta primeras {pricing.promoLimit} cuentas (quedan {pricing.promoRemaining}):
                  </strong>{' '}
                  incluido gratis con tu licencia de{' '}
                  <strong className="font-mono-num text-[var(--text-primary)]">
                    ${pricing.promoPriceUsd} USD Todo Incluido
                  </strong>{' '}
                  (después del cupo #{pricing.promoLimit}: App ${pricing.regularPriceUsd} + TORRE IA ${SMART_ADMIN_PRICE_USD}).
                </>
              ) : (
                <>
                  Pago único adicional:{' '}
                  <strong className="font-mono-num text-[var(--text-primary)]">
                    +${SMART_ADMIN_PRICE_USD} USD
                  </strong>{' '}
                  (junto a la licencia de ${pricing.regularPriceUsd} USD).
                </>
              )}
              {!isAdmin && ' (Puedes consultarlo o pedirlo al administrador).'}
            </p>

            <div className="flex flex-wrap items-center gap-2">
              {isLocalMode && (
                <button
                  type="button"
                  onClick={() => setShowKeyBox((prev) => !prev)}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl border theme-btn-outline text-[11px] font-semibold inline-flex items-center gap-1.5"
                >
                  <KeyRound className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                  <span>Ya tengo llave IA5</span>
                </button>
              )}

              <button
                type="button"
                onClick={onRequestViaMessages}
                className="min-h-[36px] px-3.5 py-1.5 rounded-xl btn-primary-gradient text-xs font-bold inline-flex items-center gap-1.5 tap-feedback"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>
                  {isPromo
                    ? licenseStatus === 'active'
                      ? 'Solicitar activación Promo ($0)'
                      : `Activar Todo Incluido ($${pricing.promoPriceUsd} USD)`
                    : `Solicitar TORRE IA por $${SMART_ADMIN_PRICE_USD} USD`}
                </span>
              </button>
            </div>
          </div>

          {showKeyBox && isLocalMode && (
            <form
              onSubmit={handleApplyKey}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-muted)] p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
            >
              <div className="flex-1 space-y-1">
                <label className="block text-[10px] font-semibold text-[var(--text-secondary)]">
                  Pega tu llave IA5 para el código <span className="font-mono-num">{deviceCode}</span>
                </label>
                <input
                  type="text"
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value.toUpperCase())}
                  placeholder="Ej. IA5-XXXX-XXXX"
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border theme-input text-xs font-mono-num uppercase"
                />
              </div>
              <button
                type="submit"
                className="min-h-[38px] px-3.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 inline-flex items-center justify-center gap-1.5 shrink-0"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Activar TORRE IA</span>
              </button>
            </form>
          )}
        </div>
      )}
    </section>
  );
};

