import assert from 'node:assert/strict';
import test from 'node:test';
import {
  APP_PROMO_MAX_ACCOUNTS,
  APP_PROMO_PRICE_USD,
  APP_REGULAR_PRICE_USD,
  getEffectiveLicensePricing,
  isAddonOrMaintenanceSale,
  SMART_ADMIN_PRICE_USD,
} from './pricingLogic';

test('First 10 accounts (0..9) receive $20 Todo Incluido promo with TORRE IA at $0', () => {
  for (const count of [0, 1, 5, 9]) {
    const info = getEffectiveLicensePricing(count);
    assert.equal(info.isPromoActive, true, `count=${count} should have promo active`);
    assert.equal(info.promoLimit, APP_PROMO_MAX_ACCOUNTS);
    assert.equal(info.promoRemaining, 10 - count);
    assert.equal(info.currentPriceUsd, APP_PROMO_PRICE_USD);
    assert.equal(info.smartAdminPriceUsd, 0);
    assert.equal(info.smartAdminIncludedInPromo, true);
    assert.equal(info.bundleTotalUsd, 20);
  }
});

test('Accounts 11+ (activatedCount >= 10) charge $20 App + $5 TORRE IA ($25 total)', () => {
  for (const count of [10, 11, 25]) {
    const info = getEffectiveLicensePricing(count);
    assert.equal(info.isPromoActive, false, `count=${count} should end promo`);
    assert.equal(info.promoRemaining, 0);
    assert.equal(info.currentPriceUsd, APP_REGULAR_PRICE_USD);
    assert.equal(info.smartAdminPriceUsd, SMART_ADMIN_PRICE_USD);
    assert.equal(info.smartAdminIncludedInPromo, false);
    assert.equal(info.bundleTotalUsd, 25);
  }
});

test('isAddonOrMaintenanceSale counts $20 Todo Incluido & $25 bundle as main accounts, excludes $5 IA & $1 maintenance', () => {
  // Promo $20 Todo Incluido with TORRE IA text in key/method must count toward the 10-account cap
  assert.equal(
    isAddonOrMaintenanceSale({
      amountUsd: 20,
      paymentMethod: 'Promo $20 (Todo Incluido)',
      activationKey: 'Nube + TORRE IA (Promo $20)',
    }),
    false
  );

  // Offline promo bundle (FULL + IA5) at $20 must count toward the 10-account cap
  assert.equal(
    isAddonOrMaintenanceSale({
      amountUsd: 20,
      paymentMethod: 'Pago Móvil',
      activationKey: 'FULL-1234-ABCD + IA5-5678-EFGH',
    }),
    false
  );

  // Account #11+ App + IA ($25) bundle must count as main account
  assert.equal(
    isAddonOrMaintenanceSale({
      amountUsd: 25,
      paymentMethod: 'TORRE IA + App',
      activationKey: 'Activación Nube + TORRE IA',
    }),
    false
  );

  // Standalone $5 TORRE IA add-on must NOT advance the 10-account main counter
  assert.equal(
    isAddonOrMaintenanceSale({
      amountUsd: 5,
      paymentMethod: 'TORRE IA ($5)',
      activationKey: 'IA5-1234-5678',
    }),
    true
  );

  // Monthly $1 maintenance must NOT advance the 10-account main counter
  assert.equal(
    isAddonOrMaintenanceSale({
      amountUsd: 1,
      paymentMethod: 'Mantenimiento ($1/mes)',
      activationKey: 'Mantenimiento 30 días',
    }),
    true
  );
});
