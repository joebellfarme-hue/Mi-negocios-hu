import type { SoldAccountRecord } from '../types';

export const APP_REGULAR_PRICE_USD = 20;
export const APP_PROMO_PRICE_USD = 20;
export const APP_PROMO_MAX_ACCOUNTS = 10;
export const APP_PRICE_USD = APP_REGULAR_PRICE_USD;
export const MAINTENANCE_PRICE_USD = 1;
// BLOCK: DEV_SMART_ADMIN_ROLLOUT
export const SMART_ADMIN_PRICE_USD = 5;

export interface LicensePricingInfo {
  regularPriceUsd: number;
  promoPriceUsd: number;
  promoLimit: number;
  activatedCount: number;
  promoRemaining: number;
  currentPriceUsd: number;
  isPromoActive: boolean;
  smartAdminRegularPriceUsd: number;
  smartAdminPriceUsd: number;
  smartAdminIncludedInPromo: boolean;
  bundleTotalUsd: number;
}

export function getEffectiveLicensePricing(activatedCount?: number): LicensePricingInfo {
  const safeCount = Math.max(0, Math.floor(Number(activatedCount) || 0));
  const isPromoActive = safeCount < APP_PROMO_MAX_ACCOUNTS;
  const promoRemaining = isPromoActive ? Math.max(0, APP_PROMO_MAX_ACCOUNTS - safeCount) : 0;
  const currentPriceUsd = isPromoActive ? APP_PROMO_PRICE_USD : APP_REGULAR_PRICE_USD;
  const smartAdminPriceUsd = isPromoActive ? 0 : SMART_ADMIN_PRICE_USD;
  return {
    regularPriceUsd: APP_REGULAR_PRICE_USD,
    promoPriceUsd: APP_PROMO_PRICE_USD,
    promoLimit: APP_PROMO_MAX_ACCOUNTS,
    activatedCount: safeCount,
    promoRemaining,
    currentPriceUsd,
    isPromoActive,
    smartAdminRegularPriceUsd: SMART_ADMIN_PRICE_USD,
    smartAdminPriceUsd,
    smartAdminIncludedInPromo: isPromoActive,
    bundleTotalUsd: currentPriceUsd + smartAdminPriceUsd,
  };
}

// BLOCK: DEV_SMART_ADMIN_ROLLOUT & // BLOCK: TOWER_AI_BRANDING
export function isAddonOrMaintenanceSale(
  s: Pick<SoldAccountRecord, 'amountUsd' | 'paymentMethod' | 'activationKey'>
): boolean {
  const amount = Number(s.amountUsd) || 0;
  const pm = (s.paymentMethod || '').toLowerCase();
  const ak = (s.activationKey || '').toLowerCase();

  // Main license sales ($20 promo Todo Incluido, $20 App base, or $25 App + TORRE IA)
  // must always count as a primary account toward the 10-account promo cap.
  if (amount >= APP_REGULAR_PRICE_USD || ak.includes('full-')) {
    return false;
  }

  return (
    pm.includes('mantenimiento') ||
    pm.includes('ia admin') ||
    pm.includes('torre ia') ||
    pm.includes('tower ai') ||
    pm.includes('asistente ia') ||
    ak.startsWith('ia5-') ||
    ak.includes('ia admin') ||
    ak.includes('torre ia') ||
    ak.includes('tower ai') ||
    (amount > 0 && amount <= SMART_ADMIN_PRICE_USD)
  );
}
