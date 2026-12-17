import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import {
  ArrowLeftRight,
  BellRing,
  BookOpen,
  CircleDollarSign,
  Download,
  Gift,
  GraduationCap,
  Handshake,
  KeyRound,
  LogOut,
  MessageSquare,
  MoreVertical,
  Package,
  RefreshCw,
  Settings,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { AjustesTab } from './components/AjustesTab';
import { BrandLogoBadge, BrandingPatch } from './components/blocks/Block1BrandingEngine';
import {
  applyThemeToDocument,
  CurrencyRateConverterModal,
  detectActiveHoliday,
  getSavedHolidayAuto,
  getSavedHolidayPreview,
  getSavedPrivacyMode,
  getSavedThemeId,
  HolidayAccentStrip,
  HolidayHeaderBadge,
  maskEmailForPrivacy,
  normalizeAppThemeId,
  PrivacyModeToggleButton,
  saveHolidayAuto,
  saveHolidayPreview,
  savePrivacyMode,
  saveThemeId,
} from './components/blocks/Block1ThemeAndHolidays';
import { QuickModeToggle } from './components/blocks/Block2ModeSwitcher';
// BLOCK: SMART_ADMIN_UI
import { Block4CombosPanel } from './components/blocks/Block4CombosPanel';
import { Block4RouteLoadoutModal } from './components/blocks/Block4RouteLoadout';
import { BlockAppUpdateGuideModal } from './components/blocks/BlockAppUpdateGuideModal';
import { BlockSmartAdminCard } from './components/blocks/BlockSmartAdminCard';
// BLOCK: SMART_ADMIN_UPSELL_CARD
import { BlockSmartAdminUpsellCard } from './components/blocks/BlockSmartAdminUpsellCard';
import { CajaTab } from './components/CajaTab';
import { CreatorPanelTab, CreatorSubView } from './components/CreatorPanelTab';
import { FiadosTab } from './components/FiadosTab';
import { GuideModal } from './components/GuideModal';
import { InventariosTab } from './components/InventariosTab';
import { LegalModal, LegalTab } from './components/LegalModal';
import { LicenseLockScreen } from './components/LicenseLockScreen';
import { DrawerHandoffInfo, LoginView, StorageMode } from './components/LoginView';
import { MarketingKitView } from './components/MarketingKitView';
import { Modal } from './components/Modal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PublicStorefrontView } from './components/PublicStorefrontView';
import { PWAInstallBanner, PWAInstallButton } from './components/PWAInstallButton';
import { SupportModal, SupportPrefillDraft } from './components/SupportModal';
import {
  auth,
  db,
  firebaseProjectId,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  addItemsToExistingFiado,
  addTask,
  adjustInventoryQuantity,
  buildLegacyBackupPayload,
  checkBusinessState,
  claimLinkedBusinessAccess,
  closeDrawerSession,
  closeRouteLoadout,
  commitFiado,
  commitInvoice,
  createAutonomousCloudBusiness,
  createCounterfeitBill,
  createReturnableLoan,
  createRouteLoadout,
  createStaffMember,
  createSupplierPayable,
  deleteCounterfeitBill,
  deleteCustomerRecord,
  deleteFiado,
  deleteInventoryItem,
  deleteMealCombo,
  deleteRateLogsByIds,
  deleteReturnableLoan,
  deleteRouteLoadout,
  deleteShrinkageLog,
  deleteStaffMember,
  deleteSupplierPayable,
  deleteTask,
  deleteTransaction,
  findLinkedBusinessesForEmail,
  importBackupJson,
  loadPublicStorefront,
  logRateChange,
  mergeLocalWorkspaceIntoCloud,
  openDrawerSession,
  payFiado,
  PublicStorefrontSnapshot,
  recordPayablePayment,
  recordReturnableReturn,
  recordSecurityPanicAudit,
  recordShrinkageLog,
  resetStaffPin,
  resolveAudit,
  submitPublicStorefrontOrder,
  syncPublicStorefrontCatalog,
  toggleMealComboActive,
  toggleTask,
  updateBusinessAppearance,
  updateBusinessBranding,
  updateBusinessCustomCategories,
  updateBusinessFiscalData,
  updateBusinessMasterPin,
  updateBusinessOpMode,
  updateBusinessRate,
  updateBusinessRecoveryData,
  updateBusinessStorefrontData,
  updateInventoryItemDetails,
  updateStaffMember,
  updateStorefrontOrder,
  updateTransactionRating,
  upsertCustomerRecord,
  upsertInventoryItem,
  upsertMealCombo,
} from './services/businessDb';
import {
  addFifoLot,
  deductFifoLots,
  normalizeQualityTier,
} from './utils/block4Logic';
import {
  buildOrderCode,
  buildOrderQrToken,
  encodeStorefrontSettings,
  parseStorefrontSettings,
} from './utils/block5Logic';
// BLOCK: MICRO_RETAIL_PACK_ENGINE
import { deductMicroRetailStock, normalizeQuickCode } from './utils/microRetailEngine';
import {
  computeDrawerExpectation,
  encodeInvoiceMetadata,
  findDuplicateReference,
  formatPaymentSummary,
  generateInvoiceNo,
  parseFiscalProfile,
  PAYMENT_METHODS,
} from './utils/invoiceUtils';
import {
  applyAppUpdate,
  AppUpdateStatus,
  checkForAppUpdate,
  getAppUpdateStatus,
  hasUnseenBuildNotes,
  markCurrentBuildNotesSeen,
  subscribeAppUpdate,
} from './services/appUpdateService';
import { computeStaffPinSignature } from './services/recoveryService';
import {
  captureIncomingReferral,
  clientUpdateCreatorMessage,
  EMPTY_PAYMENT_SETTINGS,
  ensureCloudLicense,
  fetchCreatorPaymentSettings,
  getCachedPaymentSettings,
  getEffectiveLicensePricing,
  getLicenseRemainingDays,
  getLocalLicenseState,
  getOrCreateDeviceCode,
  hydrateLocalLicenseFromBackup,
  isCreatorEmail,
  isLicenseBlocked,
  isSmartAdminActivationRequestMessage,
  loadDeveloperSmartAdminPreview,
  LocalLicenseState,
  refreshLocalLicenseClock,
  saveDeveloperSmartAdminPreview,
  sendDeveloperMessage,
  SMART_ADMIN_PRICE_USD,
  SMART_ADMIN_REQUEST_TAG,
} from './services/licenseService';
import {
  applyLocalCartLines,
  createAutonomousLocalWorkspace,
  importLegacyBackupToLocal,
  loadLocalSnapshot,
  LocalStoreSnapshot,
  saveLocalSnapshot,
} from './services/localDb';
import {
  ActiveTab,
  AppThemeId,
  BusinessConfig,
  CartLine,
  CategoryType,
  CounterfeitBillDenomination,
  CounterfeitBillRecord,
  CreatorPaymentSettings,
  CustomerRecord,
  DeveloperMessage,
  DrawerExpectation,
  DrawerSession,
  FiadoAccount,
  HolidayId,
  InventoryAudit,
  InventoryItem,
  InventoryLot,
  InvoiceMetadata,
  LicenseRecord,
  MealCombo,
  MealComboCategory,
  MealComboComponent,
  MealComboPricingMode,
  MessageAttachmentPayload,
  OperationalMode,
  PayableKind,
  PayableStatus,
  PaymentEntry,
  PaymentMethodName,
  QualityTier,
  RateLog,
  RestockTask,
  ReturnableLoan,
  ReturnablePartyType,
  RouteLoadout,
  RouteLoadoutItem,
  ShrinkageLog,
  ShrinkageReason,
  SmartAdminComboPrefill,
  SmartAdminHabitProfile,
  SoldAccountRecord,
  StaffAccessInvite,
  StaffMember,
  StaffRole,
  StaffShift,
  StorefrontOrder,
  StorefrontOrderItem,
  StorefrontOrderStatus,
  StorefrontSettings,
  SupplierPayable,
  ToastMessage,
  Transaction,
  TransactionType,
  UnitType,
} from './types';
import {
  encodeCustomCategories,
  formatNum,
  formatUsd,
  getShiftShortLabel,
  makeDocId,
  normalizeEmail,
  normalizeStaffShift,
  normalizeUnitType,
  nowStr,
  parseCustomCategories,
  parseMathQty,
  parseNum,
  sortInventoryByCategoryAndName,
  truncate,
  unitDecimalPlaces,
} from './utils/format';
// BLOCK: SMART_ADMIN_ENGINE & // BLOCK: TOWER_AI_HABIT_ADAPTATION
import {
  appendSmartAdminHabitEvent,
  dismissSmartAdminInsightInProfile,
  EMPTY_SMART_ADMIN_REPORT,
  generateSmartAdminReport,
  hydrateSmartAdminHabitsFromIdb,
  loadSmartAdminHabits,
  resetDismissedSmartAdminInsights,
  resetSmartAdminHabitsInProfile,
  saveSmartAdminHabits,
} from './utils/smartAdminEngine';

type PendingDeleteAction =
  | { kind: 'tx'; item: Transaction }
  | { kind: 'inv'; item: InventoryItem }
  | { kind: 'fia'; item: FiadoAccount }
  | null;

const MODE_PREF_KEY = 'mi_negocio_storage_mode';
const OP_MODE_PREF_KEY = 'mi_negocio_op_mode_pref';
const KEEP_SESSION_PREF_KEY = 'mi_negocio_keep_session_open';
const PERSISTED_SHIFT_KEY = 'mi_negocio_active_shift_v1';

interface PersistedShiftSession {
  mode: 'cloud' | 'local';
  businessUid: string;
  staffId: string;
  pinSig: string;
  activeTab: ActiveTab;
}

function readKeepSessionPref(): boolean {
  try {
    return localStorage.getItem(KEEP_SESSION_PREF_KEY) !== 'false';
  } catch {
    return true;
  }
}

function readPersistedShift(): PersistedShiftSession | null {
  try {
    const raw = localStorage.getItem(PERSISTED_SHIFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedShiftSession>;
    if (
      (parsed.mode === 'cloud' || parsed.mode === 'local') &&
      typeof parsed.businessUid === 'string' &&
      parsed.businessUid &&
      typeof parsed.staffId === 'string' &&
      parsed.staffId &&
      typeof parsed.pinSig === 'string' &&
      parsed.pinSig
    ) {
      const validTab: ActiveTab =
        parsed.activeTab === 'inv' ||
        parsed.activeTab === 'fia' ||
        parsed.activeTab === 'set' ||
        parsed.activeTab === 'creator'
          ? parsed.activeTab
          : 'caja';
      return {
        mode: parsed.mode,
        businessUid: parsed.businessUid,
        staffId: parsed.staffId,
        pinSig: parsed.pinSig,
        activeTab: validTab,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writePersistedShift(session: PersistedShiftSession): void {
  try {
    localStorage.setItem(PERSISTED_SHIFT_KEY, JSON.stringify(session));
  } catch {
    // ignore
  }
}

function clearPersistedShift(): void {
  try {
    localStorage.removeItem(PERSISTED_SHIFT_KEY);
  } catch {
    // ignore
  }
}

function MainApp({ onOpenMarketingKit }: { onOpenMarketingKit: () => void }) {
  const [mode, setMode] = useState<StorageMode>(() => {
    try {
      const saved = localStorage.getItem(MODE_PREF_KEY);
      if (saved === 'local' || saved === 'cloud') return saved;
    } catch {
      // ignore
    }
    return 'none';
  });
  const modeRef = useRef<StorageMode>(mode);
  modeRef.current = mode;

  // Set when user explicitly clicks Google sign-in / link local -> cloud so local mode isn't hijacked
  const explicitCloudActionRef = useRef(false);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [readyUid, setReadyUid] = useState<string | null>(null);
  const [activeBusinessUid, setActiveBusinessUid] = useState<string | null>(null);
  const [linkedBusinesses, setLinkedBusinesses] = useState<StaffAccessInvite[]>([]);
  const [preferredStaffId, setPreferredStaffId] = useState<string | null>(null);
  const [cloudNeedsSetup, setCloudNeedsSetup] = useState(false);
  const [cloudError, setCloudError] = useState(false);
  const [authErrorDetail, setAuthErrorDetail] = useState<string | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [localMergeOffer, setLocalMergeOffer] = useState<'none' | 'upload' | 'merge'>('none');
  const [uploadingLocal, setUploadingLocal] = useState(false);
  const mergeDismissedUidsRef = useRef<Set<string>>(new Set());

  // Cloud state
  const [cloudBusiness, setCloudBusiness] = useState<BusinessConfig | null>(null);
  const [cloudStaff, setCloudStaff] = useState<StaffMember[]>([]);
  const [cloudInventory, setCloudInventory] = useState<InventoryItem[]>([]);
  const [cloudTransactions, setCloudTransactions] = useState<Transaction[]>([]);
  const [cloudFiados, setCloudFiados] = useState<FiadoAccount[]>([]);
  const [cloudTasks, setCloudTasks] = useState<RestockTask[]>([]);
  const [cloudAudits, setCloudAudits] = useState<InventoryAudit[]>([]);
  const [cloudRateLogs, setCloudRateLogs] = useState<RateLog[]>([]);
  const [cloudDrawerSessions, setCloudDrawerSessions] = useState<DrawerSession[]>([]);
  const [cloudRouteLoadouts, setCloudRouteLoadouts] = useState<RouteLoadout[]>([]);
  const [cloudCustomers, setCloudCustomers] = useState<CustomerRecord[]>([]);
  const [cloudPayables, setCloudPayables] = useState<SupplierPayable[]>([]);
  const [cloudShrinkageLogs, setCloudShrinkageLogs] = useState<ShrinkageLog[]>([]);
  const [cloudCounterfeitBills, setCloudCounterfeitBills] = useState<CounterfeitBillRecord[]>([]);
  const [cloudReturnables, setCloudReturnables] = useState<ReturnableLoan[]>([]);
  const [cloudOrders, setCloudOrders] = useState<StorefrontOrder[]>([]);
  const [cloudCombos, setCloudCombos] = useState<MealCombo[]>([]);

  // Public self-service storefront route (?tienda=<uid|local>) & in-app preview
  const [publicTiendaId, setPublicTiendaId] = useState<string | null>(() => {
    try {
      const val = new URLSearchParams(window.location.search).get('tienda');
      return val && val.trim() ? val.trim() : null;
    } catch {
      return null;
    }
  });
  const [publicPreviewOpen, setPublicPreviewOpen] = useState(false);
  const [publicStorefrontData, setPublicStorefrontData] = useState<PublicStorefrontSnapshot | null>(null);
  const [publicStorefrontLoading, setPublicStorefrontLoading] = useState(false);
  const [publicStorefrontError, setPublicStorefrontError] = useState(false);

  // Licensing, Sold Accounts & Developer Messages state
  const [cloudLicense, setCloudLicense] = useState<LicenseRecord | null>(null);
  const [allLicenses, setAllLicenses] = useState<LicenseRecord[]>([]);
  const [soldAccounts, setSoldAccounts] = useState<SoldAccountRecord[]>([]);
  const [allDeveloperMessages, setAllDeveloperMessages] = useState<DeveloperMessage[]>([]);
  const [myDeveloperMessages, setMyDeveloperMessages] = useState<DeveloperMessage[]>([]);
  const [paymentSettings, setPaymentSettings] = useState<CreatorPaymentSettings>(() =>
    getCachedPaymentSettings()
  );
  const [creatorSubView, setCreatorSubView] = useState<CreatorSubView>('licenses');
  const [creatorAlertModalOpen, setCreatorAlertModalOpen] = useState(false);
  const alertedUnreadKeyRef = useRef<string>('');
  const alertedClientUnreadKeyRef = useRef<string>('');
  const [localLicense, setLocalLicense] = useState<LocalLicenseState>(() => getLocalLicenseState());
  const [showVoluntaryActivation, setShowVoluntaryActivation] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Local independent state
  const [localSnapshot, setLocalSnapshot] = useState<LocalStoreSnapshot>({
    business: null,
    staff: [],
    inventory: [],
    transactions: [],
    fiados: [],
    tasks: [],
    audits: [],
    rateLogs: [],
    drawerSessions: [],
    routeLoadouts: [],
    customers: [],
    payables: [],
    shrinkageLogs: [],
    counterfeitBills: [],
    returnables: [],
    orders: [],
    combos: [],
  });
  const [localLoaded, setLocalLoaded] = useState(false);
  const localRef = useRef(localSnapshot);
  localRef.current = localSnapshot;

  const [localOpModePref, setLocalOpModePref] = useState<OperationalMode | null>(() => {
    try {
      const saved = localStorage.getItem(OP_MODE_PREF_KEY);
      return saved === 'street' || saved === 'store' ? saved : null;
    } catch {
      return null;
    }
  });
  const [routeModalOpen, setRouteModalOpen] = useState(false);
  // BLOCK: SMART_ADMIN_UI
  const [smartComboModalState, setSmartComboModalState] = useState<{
    open: boolean;
    prefill: SmartAdminComboPrefill | null;
  }>({ open: false, prefill: null });
  const [smartAdminHabits, setSmartAdminHabits] = useState<SmartAdminHabitProfile>(() =>
    loadSmartAdminHabits('default')
  );
  // BLOCK: DEV_SMART_ADMIN_ROLLOUT
  const [creatorSmartAdminPreview, setCreatorSmartAdminPreview] = useState<boolean>(() =>
    loadDeveloperSmartAdminPreview()
  );
  const [localThemePref, setLocalThemePref] = useState<AppThemeId>(() => getSavedThemeId());
  const [holidayAuto, setHolidayAuto] = useState<boolean>(() => getSavedHolidayAuto());
  const [holidayPreview, setHolidayPreview] = useState<HolidayId>(() => getSavedHolidayPreview());
  const [privacyMode, setPrivacyMode] = useState<boolean>(() => getSavedPrivacyMode());
  const [rateConverterOpen, setRateConverterOpen] = useState(false);
  const [trainingMode, setTrainingMode] = useState(false);
  const [sandboxData, setSandboxData] = useState<LocalStoreSnapshot | null>(null);

  const [keepSessionOpen, setKeepSessionOpen] = useState<boolean>(() => readKeepSessionPref());
  const keepSessionRef = useRef(keepSessionOpen);
  keepSessionRef.current = keepSessionOpen;

  const [currentStaff, setCurrentStaff] = useState<StaffMember | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('caja');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [guideOpen, setGuideOpen] = useState(false);
  const [legalOpen, setLegalOpen] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalTab>('privacy');
  const [supportModalOpen, setSupportModalOpen] = useState(false);
  const [supportInitialTab, setSupportInitialTab] = useState<'message' | 'referral'>('message');
  // BLOCK: SMART_ADMIN_UPSELL_CARD
  const [supportPrefillDraft, setSupportPrefillDraft] = useState<SupportPrefillDraft | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [appUpdateStatus, setAppUpdateStatus] = useState<AppUpdateStatus>(() =>
    getAppUpdateStatus()
  );
  // BLOCK: APP_UPDATE_GUIDE & // BLOCK: TOWER_AI_DATA_AUDITOR
  const [updateGuideOpen, setUpdateGuideOpen] = useState(false);
  const [unseenBuildNotes, setUnseenBuildNotes] = useState<boolean>(() =>
    hasUnseenBuildNotes()
  );
  const [openAuditorSignal, setOpenAuditorSignal] = useState(0);

  // Modals
  const [rateModalOpen, setRateModalOpen] = useState(false);
  const [newRateStr, setNewRateStr] = useState('');

  const [changePinModalOpen, setChangePinModalOpen] = useState(false);
  const [ownCurrPin, setOwnCurrPin] = useState('');
  const [ownNextPin, setOwnNextPin] = useState('');
  const [ownConfirmPin, setOwnConfirmPin] = useState('');

  const [pendingDelete, setPendingDelete] = useState<PendingDeleteAction>(null);
  const [pinInput, setPinInput] = useState('');

  const [payingFiado, setPayingFiado] = useState<FiadoAccount | null>(null);
  const [abonoStr, setAbonoStr] = useState('');
  const [abonoToCaja, setAbonoToCaja] = useState(true);
  const [abonoPayMethod, setAbonoPayMethod] = useState<PaymentMethodName>('Efectivo (Bs)');
  const [abonoPayRef, setAbonoPayRef] = useState('');

  const pushToast = useCallback((type: ToastMessage['type'], text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const openLegal = useCallback((tab: LegalTab) => {
    setLegalTab(tab);
    setLegalOpen(true);
  }, []);

  useEffect(() => {
    return subscribeAppUpdate(setAppUpdateStatus);
  }, []);

  const handleManualCheckUpdate = async () => {
    if (appUpdateStatus.updateAvailable) {
      pushToast('info', 'Aplicando actualización más reciente…');
      await applyAppUpdate();
      return;
    }
    const res = await checkForAppUpdate();
    if (res.status === 'offline') {
      pushToast('warning', 'Sin conexión a internet. Conéctate para buscar actualizaciones.');
    } else if (res.status === 'update_available') {
      pushToast('info', 'Nueva actualización encontrada. Aplicando ahora…');
      await applyAppUpdate();
    } else {
      pushToast('success', 'Ya tienes la versión más reciente instalada');
    }
  };

  const persistModePref = (nextMode: StorageMode) => {
    modeRef.current = nextMode;
    setMode(nextMode);
    try {
      if (nextMode === 'none') localStorage.removeItem(MODE_PREF_KEY);
      else localStorage.setItem(MODE_PREF_KEY, nextMode);
    } catch {
      // ignore
    }
  };

  // Capture incoming referral code (?ref=...), load local IndexedDB snapshot, hydrate license mirror, and fetch payment settings on boot
  useEffect(() => {
    captureIncomingReferral();
    let active = true;
    hydrateLocalLicenseFromBackup().then((lic) => {
      if (active) {
        setLocalLicense(lic);
      }
    });
    loadLocalSnapshot().then((snap) => {
      if (active) {
        const sortedSnap = {
          ...snap,
          inventory: sortInventoryByCategoryAndName(snap.inventory),
        };
        localRef.current = sortedSnap;
        setLocalSnapshot(sortedSnap);
        setLocalLoaded(true);
      }
    });
    fetchCreatorPaymentSettings().then((settings) => {
      if (active) {
        setPaymentSettings(settings || EMPTY_PAYMENT_SETTINGS);
      }
    });

    const syncClock = () => {
      setNowMs(Date.now());
      if (modeRef.current === 'local') {
        setLocalLicense(refreshLocalLicenseClock());
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncClock();
      }
    };
    const interval = window.setInterval(syncClock, 30000);
    window.addEventListener('focus', syncClock);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener('focus', syncClock);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const initCloudSessionForUser = useCallback(
    async (user: User, isMounted?: () => boolean) => {
      setReadyUid(null);
      setActiveBusinessUid(null);
      setPreferredStaffId(null);
      setCloudNeedsSetup(false);
      setCloudError(false);
      setLocalMergeOffer('none');
      setDataLoading(true);
      try {
        await ensureCloudLicense({ uid: user.uid, email: user.email });
        const [ownState, invites] = await Promise.all([
          checkBusinessState(user.uid),
          user.email ? findLinkedBusinessesForEmail(user.email) : Promise.resolve([]),
        ]);
        if (isMounted && !isMounted()) return;

        setLinkedBusinesses(invites);
        const snap = localRef.current;
        const localReady = Boolean(snap.business && snap.staff.length > 0);
        const dismissed = mergeDismissedUidsRef.current.has(user.uid);
        const savedShift = keepSessionRef.current ? readPersistedShift() : null;

        if (
          savedShift &&
          savedShift.mode === 'cloud' &&
          savedShift.businessUid !== user.uid
        ) {
          const matchingInvite = invites.find((i) => i.ownerId === savedShift.businessUid);
          if (matchingInvite && user.email) {
            try {
              await claimLinkedBusinessAccess({
                invite: matchingInvite,
                memberUid: user.uid,
                memberEmail: user.email,
              });
              if (isMounted && !isMounted()) return;
              setPreferredStaffId(matchingInvite.staffId);
              setCloudNeedsSetup(false);
              setActiveBusinessUid(matchingInvite.ownerId);
              setReadyUid(matchingInvite.ownerId);
              return;
            } catch {
              clearPersistedShift();
            }
          } else {
            clearPersistedShift();
          }
        }

        if (ownState.exists && ownState.hasStaff) {
          setCloudNeedsSetup(false);
          setActiveBusinessUid(user.uid);
          setReadyUid(user.uid);
          if (localReady && !dismissed) {
            setLocalMergeOffer('merge');
          }
        } else if (invites.length > 0) {
          setCloudNeedsSetup(true);
          setDataLoading(false);
          if (localReady && !dismissed) {
            setLocalMergeOffer('upload');
          }
        } else {
          setCloudNeedsSetup(true);
          setDataLoading(false);
          if (localReady && !dismissed) {
            setLocalMergeOffer('upload');
          }
        }
      } catch (err) {
        console.error(err);
        if (!isMounted || isMounted()) {
          setCloudError(true);
          setDataLoading(false);
          pushToast('error', 'No se pudo verificar el espacio del negocio en la nube');
        }
      }
    },
    [pushToast]
  );

  // Listen to Firebase Auth (without hijacking intentional offline/local mode)
  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        setAuthErrorDetail(null);
        if (modeRef.current === 'local' && !explicitCloudActionRef.current) {
          // Stay in offline/local mode; user did not ask to switch to Google Cloud
          if (active) setAuthReady(true);
          return;
        }
        explicitCloudActionRef.current = false;
        persistModePref('cloud');
        await initCloudSessionForUser(user, () => active);
      } else {
        setReadyUid(null);
        setActiveBusinessUid(null);
        setLinkedBusinesses([]);
        setPreferredStaffId(null);
        setCloudNeedsSetup(false);
        setCloudError(false);
        setLocalMergeOffer('none');
        setCloudBusiness(null);
        setCloudStaff([]);
        setCloudInventory([]);
        setCloudTransactions([]);
        setCloudFiados([]);
        setCloudTasks([]);
        setCloudAudits([]);
        setCloudRateLogs([]);
        setCloudDrawerSessions([]);
        setCloudRouteLoadouts([]);
        setCloudCustomers([]);
        setCloudPayables([]);
        setCloudShrinkageLogs([]);
        setCloudCounterfeitBills([]);
        setCloudReturnables([]);
        setCloudOrders([]);
        setCloudCombos([]);
        setCloudLicense(null);
        setAllLicenses([]);
        setSoldAccounts([]);
        setAllDeveloperMessages([]);
        setMyDeveloperMessages([]);
        setCreatorAlertModalOpen(false);
        alertedUnreadKeyRef.current = '';
        alertedClientUnreadKeyRef.current = '';
        setDataLoading(false);
      }
      if (active) {
        setAuthReady(true);
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, [initCloudSessionForUser]);

  // Real-time listener for active Cloud License (+ creator license/messages tools)
  const licenseOwnerUid = activeBusinessUid || firebaseUser?.uid || null;

  useEffect(() => {
    if (mode !== 'cloud' || !authReady || !firebaseUser || !licenseOwnerUid) return;
    const uid = firebaseUser.uid;
    const unsubOwnLic = onSnapshot(
      doc(db, 'licenses', licenseOwnerUid),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setCloudLicense({
            id: snap.id,
            ownerId: d.ownerId,
            email: d.email || '',
            businessName: d.businessName || 'Mi Negocio Móvil',
            status: d.status,
            trialEndsAtMs: Number(d.trialEndsAtMs) || 0,
            maintenanceUntilMs:
              typeof d.maintenanceUntilMs === 'number' ? d.maintenanceUntilMs : undefined,
            smartAdminEnabled: Boolean(d.smartAdminEnabled),
            deviceCode: d.deviceCode || '',
            notes: d.notes || '',
          });
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `licenses/${licenseOwnerUid}`)
    );

    let unsubAllLic: (() => void) | undefined;
    let unsubSoldAccounts: (() => void) | undefined;
    let unsubAllMessages: (() => void) | undefined;
    let unsubMySentMessages: (() => void) | undefined;
    let unsubMyReceivedMessages: (() => void) | undefined;

    const parseDevMsgDoc = (docSnap: {
      id: string;
      data: () => Record<string, unknown>;
    }): DeveloperMessage => {
      const d = docSnap.data();
      const cat = d.category;
      return {
        id: docSnap.id,
        senderUid: typeof d.senderUid === 'string' ? d.senderUid : '',
        senderEmail: typeof d.senderEmail === 'string' ? d.senderEmail : '',
        businessName: typeof d.businessName === 'string' && d.businessName ? d.businessName : 'Mi Negocio Móvil',
        senderName: typeof d.senderName === 'string' && d.senderName ? d.senderName : 'Usuario',
        deviceCode: typeof d.deviceCode === 'string' ? d.deviceCode : '',
        category:
          cat === 'activacion' ||
          cat === 'sugerencia' ||
          cat === 'queja' ||
          cat === 'aviso'
            ? cat
            : 'consulta',
        message: typeof d.message === 'string' ? d.message : '',
        status: d.status === 'resolved' || d.status === 'read' ? d.status : 'unread',
        reply: typeof d.reply === 'string' ? d.reply : '',
        dateTimeStr: typeof d.dateTimeStr === 'string' ? d.dateTimeStr : '',
        recipientUid: typeof d.recipientUid === 'string' ? d.recipientUid : '',
        fromCreator: Boolean(d.fromCreator),
        targetBusinessName: typeof d.targetBusinessName === 'string' ? d.targetBusinessName : '',
        attachmentName: typeof d.attachmentName === 'string' ? d.attachmentName : undefined,
        attachmentType: typeof d.attachmentType === 'string' ? d.attachmentType : undefined,
        attachmentData: typeof d.attachmentData === 'string' ? d.attachmentData : undefined,
      };
    };

    if (isCreatorEmail(firebaseUser.email)) {
      unsubAllLic = onSnapshot(
        query(collection(db, 'licenses'), orderBy('updatedAt', 'desc'), limit(200)),
        (snap) => {
          const list: LicenseRecord[] = snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              ownerId: d.ownerId,
              email: d.email || '',
              businessName: d.businessName || 'Mi Negocio Móvil',
              status: d.status,
              trialEndsAtMs: Number(d.trialEndsAtMs) || 0,
              maintenanceUntilMs:
                typeof d.maintenanceUntilMs === 'number' ? d.maintenanceUntilMs : undefined,
              smartAdminEnabled: Boolean(d.smartAdminEnabled),
              deviceCode: d.deviceCode || '',
              notes: d.notes || '',
            };
          });
          list.sort((a, b) => a.businessName.localeCompare(b.businessName));
          setAllLicenses(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'licenses')
      );

      unsubSoldAccounts = onSnapshot(
        query(collection(db, 'soldAccounts'), where('ownerId', '==', uid), limit(300)),
        (snap) => {
          const rows: SoldAccountRecord[] = snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              ownerId: d.ownerId,
              licenseId: d.licenseId || '',
              clientName: d.clientName || 'Cliente',
              businessName: d.businessName || 'Mi Negocio Móvil',
              contact: d.contact || '',
              accessMode: d.accessMode === 'cloud' ? 'cloud' : 'offline',
              deviceCode: d.deviceCode || '',
              activationKey: d.activationKey || '',
              amountUsd: parseNum(d.amountUsd),
              paymentMethod: d.paymentMethod || '',
              saleDate: d.saleDate || '',
              notes: d.notes || '',
            };
          });
          rows.sort((a, b) => b.id.localeCompare(a.id));
          setSoldAccounts(rows);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'soldAccounts')
      );

      unsubAllMessages = onSnapshot(
        query(collection(db, 'developerMessages'), orderBy('createdAt', 'desc'), limit(200)),
        (snap) => {
          const rows = snap.docs.map((docSnap) => parseDevMsgDoc(docSnap));
          rows.sort((a, b) => b.id.localeCompare(a.id));
          setAllDeveloperMessages(rows);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'developerMessages')
      );
    } else {
      let sentRows: DeveloperMessage[] = [];
      let receivedRows: DeveloperMessage[] = [];
      const mergeClientMessages = () => {
        const byId = new Map<string, DeveloperMessage>();
        for (const m of sentRows) byId.set(m.id, m);
        for (const m of receivedRows) byId.set(m.id, m);
        const merged = Array.from(byId.values()).sort((a, b) => b.id.localeCompare(a.id));
        setMyDeveloperMessages(merged);
      };

      unsubMySentMessages = onSnapshot(
        query(collection(db, 'developerMessages'), where('senderUid', '==', uid), limit(50)),
        (snap) => {
          sentRows = snap.docs.map((docSnap) => parseDevMsgDoc(docSnap));
          mergeClientMessages();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'developerMessages')
      );

      unsubMyReceivedMessages = onSnapshot(
        query(collection(db, 'developerMessages'), where('recipientUid', '==', uid), limit(50)),
        (snap) => {
          receivedRows = snap.docs.map((docSnap) => parseDevMsgDoc(docSnap));
          mergeClientMessages();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'developerMessages')
      );
    }

    return () => {
      unsubOwnLic();
      if (unsubAllLic) unsubAllLic();
      if (unsubSoldAccounts) unsubSoldAccounts();
      if (unsubAllMessages) unsubAllMessages();
      if (unsubMySentMessages) unsubMySentMessages();
      if (unsubMyReceivedMessages) unsubMyReceivedMessages();
    };
  }, [mode, authReady, firebaseUser, licenseOwnerUid]);

  // Firestore real-time listeners for active business workspace (own or employer's via multi-access)
  useEffect(() => {
    if (mode !== 'cloud' || !authReady || !firebaseUser || !readyUid || !activeBusinessUid) return;
    if (readyUid !== activeBusinessUid) return;
    const bizUid = activeBusinessUid;
    setDataLoading(true);

    const unsubBiz = onSnapshot(
      doc(db, 'businesses', bizUid),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setCloudBusiness({
            ownerId: d.ownerId,
            name: d.name || 'Mi Negocio Móvil',
            rate: parseNum(d.rate),
            masterPin: d.masterPin || '1234',
            recoveryData: typeof d.recoveryData === 'string' ? d.recoveryData : undefined,
            customCategoriesData:
              typeof d.customCategoriesData === 'string' ? d.customCategoriesData : undefined,
            fiscalData: typeof d.fiscalData === 'string' ? d.fiscalData : undefined,
            storefrontData: typeof d.storefrontData === 'string' ? d.storefrontData : undefined,
            opMode: d.opMode === 'street' ? 'street' : d.opMode === 'store' ? 'store' : undefined,
            logoData: typeof d.logoData === 'string' ? d.logoData : undefined,
            mascotName: typeof d.mascotName === 'string' ? d.mascotName : undefined,
            mascotData: typeof d.mascotData === 'string' ? d.mascotData : undefined,
            mascotAlertData:
              typeof d.mascotAlertData === 'string' ? d.mascotAlertData : undefined,
            mascotActionData:
              typeof d.mascotActionData === 'string' ? d.mascotActionData : undefined,
            mascotCelebrationData:
              typeof d.mascotCelebrationData === 'string' ? d.mascotCelebrationData : undefined,
            themeId: typeof d.themeId === 'string' ? normalizeAppThemeId(d.themeId) : undefined,
            holidayEffectsEnabled:
              typeof d.holidayEffectsEnabled === 'boolean' ? d.holidayEffectsEnabled : undefined,
          });
        }
        setDataLoading(false);
      },
      (err) => {
        setDataLoading(false);
        handleFirestoreError(err, OperationType.GET, `businesses/${bizUid}`);
      }
    );

    const unsubStaff = onSnapshot(
      query(collection(db, `businesses/${bizUid}/staff`), limit(50)),
      (snap) => {
        const rows: StaffMember[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            ownerId: d.ownerId,
            name: d.name,
            pin: d.pin,
            role: d.role === 'admin' ? 'admin' : 'cajero',
            ...(typeof d.shift === 'string' ? { shift: normalizeStaffShift(d.shift) } : {}),
            isOwner: Boolean(d.isOwner),
            linkedEmail: typeof d.linkedEmail === 'string' ? d.linkedEmail : '',
          };
        });
        rows.sort((a, b) =>
          a.isOwner === b.isOwner ? a.name.localeCompare(b.name) : a.isOwner ? -1 : 1
        );
        setCloudStaff(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `businesses/${bizUid}/staff`)
    );

    const unsubInv = onSnapshot(
      query(collection(db, `businesses/${bizUid}/inventory`), limit(500)),
      (snap) => {
        const rows: InventoryItem[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          let lots: InventoryLot[] | undefined;
          if (typeof d.lotsData === 'string' && d.lotsData.trim()) {
            try {
              const parsed = JSON.parse(d.lotsData);
              if (Array.isArray(parsed)) lots = parsed as InventoryLot[];
            } catch {
              lots = undefined;
            }
          }
          const tier = normalizeQualityTier(
            typeof d.qualityTier === 'string' ? d.qualityTier : undefined
          );
          return {
            id: docSnap.id,
            ownerId: d.ownerId,
            category: d.category,
            name: d.name,
            ...(typeof d.barcode === 'string' && d.barcode ? { barcode: d.barcode } : {}),
            quantity: parseNum(d.quantity),
            unit: normalizeUnitType(typeof d.unit === 'string' ? d.unit : undefined),
            salePrice: parseNum(d.salePrice),
            ...(typeof d.wholesalePrice === 'number' && d.wholesalePrice > 0
              ? { wholesalePrice: d.wholesalePrice }
              : {}),
            costPrice: parseNum(d.costPrice),
            ...(typeof d.packName === 'string' && d.packName ? { packName: d.packName } : {}),
            ...(typeof d.unitsPerPack === 'number' && d.unitsPerPack > 1
              ? { unitsPerPack: d.unitsPerPack }
              : {}),
            ...(typeof d.packPrice === 'number' && d.packPrice > 0
              ? { packPrice: d.packPrice }
              : {}),
            // BLOCK: INVENTORY_BULK_CONFIG
            ...(typeof d.bulkUnitName === 'string' && d.bulkUnitName
              ? { bulkUnitName: d.bulkUnitName }
              : {}),
            ...(typeof d.unitsPerBulk === 'number' && d.unitsPerBulk > 1
              ? { unitsPerBulk: d.unitsPerBulk }
              : {}),
            ...(typeof d.bulkCost === 'number' && d.bulkCost > 0
              ? { bulkCost: d.bulkCost }
              : {}),
            // BLOCK: MICRO_RETAIL_PACK_ENGINE
            ...(typeof d.quickCode === 'string' && d.quickCode
              ? { quickCode: d.quickCode }
              : {}),
            ...(d.microRetailEnabled ? { microRetailEnabled: true } : {}),
            ...(typeof d.openPackUnits === 'number' && d.openPackUnits > 0
              ? { openPackUnits: d.openPackUnits }
              : {}),
            ...(typeof d.brazoName === 'string' && d.brazoName
              ? { brazoName: d.brazoName }
              : {}),
            ...(typeof d.packsPerBrazo === 'number' && d.packsPerBrazo > 1
              ? { packsPerBrazo: d.packsPerBrazo }
              : {}),
            ...(typeof d.brazoPrice === 'number' && d.brazoPrice > 0
              ? { brazoPrice: d.brazoPrice }
              : {}),
            ...(typeof d.brazosPerBulto === 'number' && d.brazosPerBulto > 1
              ? { brazosPerBulto: d.brazosPerBulto }
              : {}),
            ...(typeof d.bulkSalePrice === 'number' && d.bulkSalePrice > 0
              ? { bulkSalePrice: d.bulkSalePrice }
              : {}),
            ...(typeof d.imageData === 'string' && d.imageData ? { imageData: d.imageData } : {}),
            ...(typeof d.imageUrl === 'string' && d.imageUrl ? { imageUrl: d.imageUrl } : {}),
            ...(typeof d.expirationDate === 'string' && d.expirationDate
              ? { expirationDate: d.expirationDate }
              : {}),
            ...(lots && lots.length > 0 ? { lots } : {}),
            ...(tier ? { qualityTier: tier } : {}),
            ...(typeof d.lastSoldTs === 'number' && d.lastSoldTs > 0
              ? { lastSoldTs: d.lastSoldTs }
              : {}),
            ...(typeof d.createdAtTs === 'number' && d.createdAtTs > 0
              ? { createdAtTs: d.createdAtTs }
              : {}),
            ...(d.pinnedBestSeller ? { pinnedBestSeller: true } : {}),
            // BLOCK: SMART_ADMIN_PROMO_ACTIONS
            ...(d.promoActive ? { promoActive: true } : {}),
            ...(typeof d.originalSalePrice === 'number' && d.originalSalePrice > 0
              ? { originalSalePrice: d.originalSalePrice }
              : {}),
            ...(d.restockPaused ? { restockPaused: true } : {}),
            ...(typeof d.restockPausedAtTs === 'number' && d.restockPausedAtTs > 0
              ? { restockPausedAtTs: d.restockPausedAtTs }
              : {}),
          };
        });
        setCloudInventory(sortInventoryByCategoryAndName(rows));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `businesses/${bizUid}/inventory`)
    );

    const unsubTx = onSnapshot(
      query(
        collection(db, `businesses/${bizUid}/transactions`),
        orderBy('ts', 'desc'),
        limit(500)
      ),
      (snap) => {
        const rows: Transaction[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            ownerId: d.ownerId,
            ts: Number(d.ts) || 0,
            dateStr: d.dateStr,
            timeStr: d.timeStr,
            description: d.description,
            amountUsd: parseNum(d.amountUsd),
            amountBs: parseNum(d.amountBs),
            profitUsd: parseNum(d.profitUsd),
            rate: parseNum(d.rate),
            type: d.type === 'expense' ? 'expense' : 'income',
            staffName: d.staffName,
            ...(typeof d.staffShift === 'string' ? { staffShift: normalizeStaffShift(d.staffShift) } : {}),
            clientName: d.clientName || '',
            invoiceNo: typeof d.invoiceNo === 'string' ? d.invoiceNo : undefined,
            paymentSummary: typeof d.paymentSummary === 'string' ? d.paymentSummary : undefined,
            invoiceData: typeof d.invoiceData === 'string' ? d.invoiceData : undefined,
            ...(typeof d.receiptPhotoData === 'string' && d.receiptPhotoData
              ? { receiptPhotoData: d.receiptPhotoData }
              : {}),
            ...(typeof d.satisfactionRating === 'number' && d.satisfactionRating >= 1
              ? { satisfactionRating: d.satisfactionRating }
              : {}),
          };
        });
        rows.sort((a, b) => b.ts - a.ts);
        setCloudTransactions(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `businesses/${bizUid}/transactions`)
    );

    const unsubFiados = onSnapshot(
      query(collection(db, `businesses/${bizUid}/fiados`), limit(300)),
      (snap) => {
        const rows: FiadoAccount[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            ownerId: d.ownerId,
            dateStr: d.dateStr,
            ...(typeof d.dueDate === 'string' && d.dueDate ? { dueDate: d.dueDate } : {}),
            clientName: d.clientName,
            ...(typeof d.customerPhone === 'string' && d.customerPhone
              ? { customerPhone: d.customerPhone }
              : {}),
            description: d.description,
            amountUsd: parseNum(d.amountUsd),
            ...(typeof d.initialAmountUsd === 'number'
              ? { initialAmountUsd: parseNum(d.initialAmountUsd) }
              : {}),
            ...(typeof d.paidUsd === 'number' ? { paidUsd: parseNum(d.paidUsd) } : {}),
            profitUsd: parseNum(d.profitUsd),
          };
        });
        rows.sort((a, b) => b.id.localeCompare(a.id));
        setCloudFiados(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `businesses/${bizUid}/fiados`)
    );

    const unsubTasks = onSnapshot(
      query(collection(db, `businesses/${bizUid}/tasks`), limit(200)),
      (snap) => {
        const rows: RestockTask[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            ownerId: d.ownerId,
            text: d.text,
            done: Boolean(d.done),
          };
        });
        rows.sort((a, b) => b.id.localeCompare(a.id));
        setCloudTasks(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `businesses/${bizUid}/tasks`)
    );

    const unsubAudits = onSnapshot(
      query(collection(db, `businesses/${bizUid}/audits`), limit(200)),
      (snap) => {
        const rows: InventoryAudit[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            ownerId: d.ownerId,
            dateTimeStr: d.dateTimeStr,
            message: d.message,
          };
        });
        rows.sort((a, b) => b.id.localeCompare(a.id));
        setCloudAudits(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `businesses/${bizUid}/audits`)
    );

    const unsubRateLogs = onSnapshot(
      query(collection(db, `businesses/${bizUid}/rateLogs`), limit(200)),
      (snap) => {
        const rows: RateLog[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            ownerId: d.ownerId,
            dateStr: d.dateStr,
            timeStr: d.timeStr,
            staffName: d.staffName,
            staffRole: d.staffRole === 'Cajero' ? 'Cajero' : 'Admin',
            ...(typeof d.staffShift === 'string' ? { staffShift: normalizeStaffShift(d.staffShift) } : {}),
            rate: parseNum(d.rate),
            reason: d.reason,
          };
        });
        rows.sort((a, b) => b.id.localeCompare(a.id));
        setCloudRateLogs(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `businesses/${bizUid}/rateLogs`)
    );

    const unsubDrawerSessions = onSnapshot(
      query(
        collection(db, `businesses/${bizUid}/drawerSessions`),
        orderBy('openedAtTs', 'desc'),
        limit(100)
      ),
      (snap) => {
        const rows: DrawerSession[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            ownerId: d.ownerId,
            status: d.status === 'closed' ? 'closed' : 'open',
            staffId: typeof d.staffId === 'string' ? d.staffId : '',
            staffName: typeof d.staffName === 'string' ? d.staffName : '',
            ...(typeof d.staffShift === 'string' ? { staffShift: normalizeStaffShift(d.staffShift) } : {}),
            openedAtTs: Number(d.openedAtTs) || 0,
            openedDateStr: typeof d.openedDateStr === 'string' ? d.openedDateStr : '',
            openedTimeStr: typeof d.openedTimeStr === 'string' ? d.openedTimeStr : '',
            openingCashUsd: parseNum(d.openingCashUsd),
            openingCashBs: parseNum(d.openingCashBs),
            ...(typeof d.handoffFrom === 'string' && d.handoffFrom ? { handoffFrom: d.handoffFrom } : {}),
            ...(typeof d.openingNote === 'string' && d.openingNote ? { openingNote: d.openingNote } : {}),
            ...(d.blindCount ? { blindCount: true } : {}),
            ...(d.status === 'closed'
              ? {
                  closedAtTs: Number(d.closedAtTs) || 0,
                  closedDateStr: typeof d.closedDateStr === 'string' ? d.closedDateStr : '',
                  closedTimeStr: typeof d.closedTimeStr === 'string' ? d.closedTimeStr : '',
                  declaredCashUsd: parseNum(d.declaredCashUsd),
                  declaredCashBs: parseNum(d.declaredCashBs),
                  declaredPosBs: parseNum(d.declaredPosBs),
                  declaredPosCount: Number(d.declaredPosCount) || 0,
                  expectedCashUsd: parseNum(d.expectedCashUsd),
                  expectedCashBs: parseNum(d.expectedCashBs),
                  expectedPosBs: parseNum(d.expectedPosBs),
                  diffUsd: parseNum(d.diffUsd),
                  diffBs: parseNum(d.diffBs),
                  ...(typeof d.closingNotes === 'string' && d.closingNotes
                    ? { closingNotes: d.closingNotes }
                    : {}),
                }
              : {}),
          };
        });
        rows.sort((a, b) => b.openedAtTs - a.openedAtTs);
        setCloudDrawerSessions(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `businesses/${bizUid}/drawerSessions`)
    );

    const unsubRouteLoadouts = onSnapshot(
      query(
        collection(db, `businesses/${bizUid}/routeLoadouts`),
        orderBy('openedAtTs', 'desc'),
        limit(60)
      ),
      (snap) => {
        const rows: RouteLoadout[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          let items: RouteLoadoutItem[] = [];
          if (typeof d.itemsData === 'string' && d.itemsData) {
            try {
              const parsed = JSON.parse(d.itemsData);
              if (Array.isArray(parsed)) items = parsed as RouteLoadoutItem[];
            } catch {
              items = [];
            }
          }
          return {
            id: docSnap.id,
            ownerId: d.ownerId,
            status: d.status === 'closed' ? 'closed' : 'active',
            staffId: typeof d.staffId === 'string' ? d.staffId : '',
            staffName: typeof d.staffName === 'string' ? d.staffName : '',
            ...(typeof d.staffShift === 'string' ? { staffShift: normalizeStaffShift(d.staffShift) } : {}),
            routeLabel: typeof d.routeLabel === 'string' ? d.routeLabel : 'Ruta del Día',
            openedAtTs: Number(d.openedAtTs) || 0,
            openedDateStr: typeof d.openedDateStr === 'string' ? d.openedDateStr : '',
            openedTimeStr: typeof d.openedTimeStr === 'string' ? d.openedTimeStr : '',
            items,
            totalLoadedUsd: parseNum(d.totalLoadedUsd),
            ...(d.status === 'closed'
              ? {
                  closedAtTs: Number(d.closedAtTs) || 0,
                  closedDateStr: typeof d.closedDateStr === 'string' ? d.closedDateStr : '',
                  closedTimeStr: typeof d.closedTimeStr === 'string' ? d.closedTimeStr : '',
                  totalSoldUsd: parseNum(d.totalSoldUsd),
                  totalReturnedUsd: parseNum(d.totalReturnedUsd),
                  cashCollectedUsd: parseNum(d.cashCollectedUsd),
                }
              : {}),
            ...(typeof d.notes === 'string' && d.notes ? { notes: d.notes } : {}),
          };
        });
        rows.sort((a, b) => b.openedAtTs - a.openedAtTs);
        setCloudRouteLoadouts(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `businesses/${bizUid}/routeLoadouts`)
    );

    const unsubCustomers = onSnapshot(
      query(collection(db, `businesses/${bizUid}/customers`), limit(300)),
      (snap) => {
        const rows: CustomerRecord[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            ownerId: d.ownerId,
            name: String(d.name || 'Cliente'),
            ...(typeof d.rif === 'string' && d.rif ? { rif: d.rif } : {}),
            ...(typeof d.phone === 'string' && d.phone ? { phone: d.phone } : {}),
            ...(typeof d.address === 'string' && d.address ? { address: d.address } : {}),
            ...(typeof d.notes === 'string' && d.notes ? { notes: d.notes } : {}),
            updatedAtTs: Number(d.updatedAtTs) || 0,
          };
        });
        rows.sort((a, b) => a.name.localeCompare(b.name));
        setCloudCustomers(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `businesses/${bizUid}/customers`)
    );

    const unsubPayables = onSnapshot(
      query(collection(db, `businesses/${bizUid}/payables`), limit(200)),
      (snap) => {
        const rows: SupplierPayable[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          const st: PayableStatus =
            d.status === 'paid' ? 'paid' : d.status === 'partial' ? 'partial' : 'pending';
          return {
            id: docSnap.id,
            ownerId: d.ownerId,
            kind: d.kind === 'fixed_expense' ? 'fixed_expense' : 'supplier',
            supplierName: String(d.supplierName || 'Proveedor'),
            ...(typeof d.invoiceNo === 'string' && d.invoiceNo ? { invoiceNo: d.invoiceNo } : {}),
            description: String(d.description || 'Factura'),
            amountUsd: parseNum(d.amountUsd),
            paidUsd: parseNum(d.paidUsd),
            ...(typeof d.dueDate === 'string' && d.dueDate ? { dueDate: d.dueDate } : {}),
            status: st,
            ...(typeof d.notes === 'string' && d.notes ? { notes: d.notes } : {}),
            createdDateStr: String(d.createdDateStr || ''),
          };
        });
        rows.sort((a, b) => b.id.localeCompare(a.id));
        setCloudPayables(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `businesses/${bizUid}/payables`)
    );

    const unsubShrinkage = onSnapshot(
      query(
        collection(db, `businesses/${bizUid}/shrinkageLogs`),
        orderBy('ts', 'desc'),
        limit(200)
      ),
      (snap) => {
        const rows: ShrinkageLog[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          const rs: ShrinkageReason =
            d.reason === 'expired' || d.reason === 'internal' || d.reason === 'other'
              ? d.reason
              : 'damaged';
          return {
            id: docSnap.id,
            ownerId: d.ownerId,
            ts: Number(d.ts) || 0,
            dateStr: String(d.dateStr || ''),
            timeStr: String(d.timeStr || ''),
            ...(typeof d.productId === 'string' && d.productId ? { productId: d.productId } : {}),
            productName: String(d.productName || 'Producto'),
            quantity: parseNum(d.quantity),
            unit: normalizeUnitType(typeof d.unit === 'string' ? d.unit : undefined),
            costUsd: parseNum(d.costUsd),
            reason: rs,
            ...(typeof d.notes === 'string' && d.notes ? { notes: d.notes } : {}),
            staffName: String(d.staffName || 'Admin'),
            ...(typeof d.staffShift === 'string' ? { staffShift: normalizeStaffShift(d.staffShift) } : {}),
          };
        });
        rows.sort((a, b) => b.ts - a.ts);
        setCloudShrinkageLogs(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `businesses/${bizUid}/shrinkageLogs`)
    );

    const unsubCounterfeitBills = onSnapshot(
      query(
        collection(db, `businesses/${bizUid}/counterfeitBills`),
        orderBy('ts', 'desc'),
        limit(200)
      ),
      (snap) => {
        const rows: CounterfeitBillRecord[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          const dnRaw = Number(d.denomination);
          const denomination: CounterfeitBillDenomination =
            dnRaw === 5 || dnRaw === 10 || dnRaw === 20 || dnRaw === 50 || dnRaw === 100
              ? dnRaw
              : 20;
          return {
            id: docSnap.id,
            ownerId: d.ownerId,
            denomination,
            serial: String(d.serial || ''),
            ...(typeof d.notes === 'string' && d.notes ? { notes: d.notes } : {}),
            reportedBy: String(d.reportedBy || 'Cajero'),
            ts: Number(d.ts) || 0,
            dateStr: String(d.dateStr || ''),
          };
        });
        rows.sort((a, b) => b.ts - a.ts);
        setCloudCounterfeitBills(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `businesses/${bizUid}/counterfeitBills`)
    );

    const unsubReturnables = onSnapshot(
      query(collection(db, `businesses/${bizUid}/returnables`), orderBy('ts', 'desc'), limit(200)),
      (snap) => {
        const rows: ReturnableLoan[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            ownerId: d.ownerId,
            partyType: d.partyType === 'supplier' ? 'supplier' : 'client',
            partyName: String(d.partyName || 'Cliente'),
            ...(typeof d.phone === 'string' && d.phone ? { phone: d.phone } : {}),
            itemType: String(d.itemType || 'Envase / Cesta'),
            qtyLoaned: Number(d.qtyLoaned) || 0,
            qtyReturned: Number(d.qtyReturned) || 0,
            ...(typeof d.depositUsd === 'number' && d.depositUsd > 0 ? { depositUsd: d.depositUsd } : {}),
            dateStr: String(d.dateStr || ''),
            ...(typeof d.notes === 'string' && d.notes ? { notes: d.notes } : {}),
            status: d.status === 'returned' ? 'returned' : 'pending',
            ts: Number(d.ts) || 0,
          };
        });
        rows.sort((a, b) => b.ts - a.ts);
        setCloudReturnables(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `businesses/${bizUid}/returnables`)
    );

    const unsubOrders = onSnapshot(
      query(collection(db, `publicStorefronts/${bizUid}/orders`), orderBy('createdAtTs', 'desc'), limit(200)),
      (snap) => {
        const rows: StorefrontOrder[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          let items: StorefrontOrderItem[] = [];
          if (typeof d.itemsData === 'string' && d.itemsData.trim()) {
            try {
              const parsed = JSON.parse(d.itemsData);
              if (Array.isArray(parsed)) items = parsed as StorefrontOrderItem[];
            } catch {
              items = [];
            }
          }
          const st: StorefrontOrderStatus =
            d.status === 'listo' ||
            d.status === 'en_camino' ||
            d.status === 'entregado' ||
            d.status === 'cancelado'
              ? d.status
              : 'recibido';
          return {
            id: docSnap.id,
            ownerId: d.ownerId || bizUid,
            orderCode: String(d.orderCode || 'PED-101'),
            qrToken: String(d.qrToken || ''),
            qrLocked: Boolean(d.qrLocked),
            status: st,
            paymentStatus: d.paymentStatus === 'pagado' ? 'pagado' : 'pago_al_retirar',
            fulfillmentType: d.fulfillmentType === 'delivery' ? 'delivery' : 'pickup',
            customerName: String(d.customerName || 'Cliente'),
            customerPhone: String(d.customerPhone || ''),
            ...(typeof d.deliveryAddress === 'string' && d.deliveryAddress
              ? { deliveryAddress: d.deliveryAddress }
              : {}),
            ...(typeof d.deliveryZoneName === 'string' && d.deliveryZoneName
              ? { deliveryZoneName: d.deliveryZoneName }
              : {}),
            deliveryFeeUsd: parseNum(d.deliveryFeeUsd),
            items,
            subtotalUsd: parseNum(d.subtotalUsd),
            totalUsd: parseNum(d.totalUsd),
            rateSnapshot: parseNum(d.rateSnapshot),
            createdAtTs: Number(d.createdAtTs) || 0,
            dateStr: String(d.dateStr || ''),
            timeStr: String(d.timeStr || ''),
            ...(typeof d.notes === 'string' && d.notes ? { notes: d.notes } : {}),
            ...(typeof d.courierId === 'string' && d.courierId ? { courierId: d.courierId } : {}),
            ...(typeof d.courierName === 'string' && d.courierName ? { courierName: d.courierName } : {}),
            ...(typeof d.courierPhone === 'string' && d.courierPhone ? { courierPhone: d.courierPhone } : {}),
            ...(d.courierReconciled ? { courierReconciled: true } : {}),
            ...(typeof d.deliveredAtTs === 'number' ? { deliveredAtTs: d.deliveredAtTs } : {}),
            ...(typeof d.deliveredBy === 'string' && d.deliveredBy ? { deliveredBy: d.deliveredBy } : {}),
            ...(typeof d.satisfactionRating === 'number' ? { satisfactionRating: d.satisfactionRating } : {}),
          };
        });
        rows.sort((a, b) => b.createdAtTs - a.createdAtTs);
        setCloudOrders(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `publicStorefronts/${bizUid}/orders`)
    );

    // BLOCK: COMBO_LOGIC
    const unsubCombos = onSnapshot(
      query(collection(db, `businesses/${bizUid}/combos`), limit(200)),
      (snap) => {
        const rows: MealCombo[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          let components: MealComboComponent[] = [];
          if (typeof d.itemsData === 'string' && d.itemsData.trim()) {
            try {
              const parsed = JSON.parse(d.itemsData);
              if (Array.isArray(parsed)) components = parsed as MealComboComponent[];
            } catch {
              components = [];
            }
          }
          const cat: MealComboCategory =
            d.mealCategory === 'almuerzo' ||
            d.mealCategory === 'cena' ||
            d.mealCategory === 'personalizado'
              ? d.mealCategory
              : 'desayuno';
          return {
            id: docSnap.id,
            ownerId: d.ownerId || bizUid,
            name: String(d.name || 'Combo'),
            mealCategory: cat,
            active: d.active !== false,
            pricingMode: d.pricingMode === 'calculated' ? 'calculated' : 'fixed',
            fixedPriceUsd: parseNum(d.fixedPriceUsd),
            components,
            ...(typeof d.notes === 'string' && d.notes ? { notes: d.notes } : {}),
            ...(typeof d.createdAtTs === 'number' ? { createdAtTs: d.createdAtTs } : {}),
            ...(typeof d.updatedAtTs === 'number' ? { updatedAtTs: d.updatedAtTs } : {}),
          };
        });
        rows.sort((a, b) => a.name.localeCompare(b.name, 'es'));
        setCloudCombos(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `businesses/${bizUid}/combos`)
    );

    return () => {
      unsubBiz();
      unsubStaff();
      unsubInv();
      unsubTx();
      unsubFiados();
      unsubTasks();
      unsubAudits();
      unsubRateLogs();
      unsubDrawerSessions();
      unsubRouteLoadouts();
      unsubCustomers();
      unsubPayables();
      unsubShrinkage();
      unsubCounterfeitBills();
      unsubReturnables();
      unsubOrders();
      unsubCombos();
    };
  }, [mode, authReady, firebaseUser, readyUid, activeBusinessUid]);

  const commitLocal = async (updater: (prev: LocalStoreSnapshot) => LocalStoreSnapshot) => {
    const next = updater(localRef.current);
    const normalized: LocalStoreSnapshot = {
      ...next,
      inventory: sortInventoryByCategoryAndName(next.inventory),
    };
    localRef.current = normalized;
    setLocalSnapshot(normalized);
    await saveLocalSnapshot(normalized);
  };

  // Active resolved state (either Cloud or Local)
  const isCloud = mode === 'cloud';
  const activeOwnerUid = isCloud
    ? activeBusinessUid || firebaseUser?.uid || 'cloud_pending'
    : 'local_device';
  const isBusinessOwner = !isCloud || Boolean(firebaseUser && activeOwnerUid === firebaseUser.uid);
  const isCreatorUser = isCloud && isCreatorEmail(firebaseUser?.email);
  const liveBusiness = isCloud ? cloudBusiness : localSnapshot.business;
  const staffList = isCloud ? cloudStaff : localSnapshot.staff;
  const liveInventory = isCloud ? cloudInventory : localSnapshot.inventory;
  const liveTransactions = isCloud ? cloudTransactions : localSnapshot.transactions;
  const liveFiados = isCloud ? cloudFiados : localSnapshot.fiados;
  const liveTasks = isCloud ? cloudTasks : localSnapshot.tasks;
  const liveAudits = isCloud ? cloudAudits : localSnapshot.audits;
  const liveRateLogs = isCloud ? cloudRateLogs : localSnapshot.rateLogs;
  const liveDrawerSessions = isCloud ? cloudDrawerSessions : localSnapshot.drawerSessions;
  const liveRouteLoadouts = isCloud ? cloudRouteLoadouts : localSnapshot.routeLoadouts || [];
  const liveCustomers = isCloud ? cloudCustomers : localSnapshot.customers || [];
  const livePayables = isCloud ? cloudPayables : localSnapshot.payables || [];
  const liveShrinkageLogs = isCloud ? cloudShrinkageLogs : localSnapshot.shrinkageLogs || [];
  const liveCounterfeitBills = isCloud
    ? cloudCounterfeitBills
    : localSnapshot.counterfeitBills || [];
  const liveReturnables = isCloud ? cloudReturnables : localSnapshot.returnables || [];
  const liveOrders = isCloud ? cloudOrders : localSnapshot.orders || [];
  const liveCombos = isCloud ? cloudCombos : localSnapshot.combos || [];

  const isSandbox = trainingMode && Boolean(sandboxData);
  const business = isSandbox ? sandboxData!.business : liveBusiness;
  const inventory = isSandbox ? sandboxData!.inventory : liveInventory;
  const transactions = isSandbox ? sandboxData!.transactions : liveTransactions;
  const fiados = isSandbox ? sandboxData!.fiados : liveFiados;
  const tasks = isSandbox ? sandboxData!.tasks : liveTasks;
  const audits = isSandbox ? sandboxData!.audits : liveAudits;
  const rateLogs = isSandbox ? sandboxData!.rateLogs : liveRateLogs;
  const drawerSessions = isSandbox ? sandboxData!.drawerSessions : liveDrawerSessions;
  const routeLoadouts = isSandbox ? sandboxData!.routeLoadouts || [] : liveRouteLoadouts;
  const customers = isSandbox ? sandboxData!.customers || [] : liveCustomers;
  const payables = isSandbox ? sandboxData!.payables || [] : livePayables;
  const shrinkageLogs = isSandbox ? sandboxData!.shrinkageLogs || [] : liveShrinkageLogs;
  const counterfeitBills = isSandbox
    ? sandboxData!.counterfeitBills || []
    : liveCounterfeitBills;
  const returnables = isSandbox ? sandboxData!.returnables || [] : liveReturnables;
  const orders = isSandbox ? sandboxData!.orders || [] : liveOrders;
  const combos = isSandbox ? sandboxData!.combos || [] : liveCombos;

  const commitLocalOrSandbox = async (
    updater: (prev: LocalStoreSnapshot) => LocalStoreSnapshot
  ) => {
    if (isSandbox) {
      setSandboxData((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        return {
          ...next,
          inventory: sortInventoryByCategoryAndName(next.inventory),
        };
      });
      return;
    }
    await commitLocal(updater);
  };

  const handleToggleTrainingMode = (next: boolean) => {
    if (next) {
      const cloned: LocalStoreSnapshot = JSON.parse(
        JSON.stringify({
          business: liveBusiness,
          staff: staffList,
          inventory: liveInventory,
          transactions: liveTransactions,
          fiados: liveFiados,
          tasks: liveTasks,
          audits: liveAudits,
          rateLogs: liveRateLogs,
          drawerSessions: liveDrawerSessions,
          routeLoadouts: liveRouteLoadouts,
          customers: liveCustomers,
          payables: livePayables,
          shrinkageLogs: liveShrinkageLogs,
          counterfeitBills: liveCounterfeitBills,
          returnables: liveReturnables,
          orders: liveOrders,
          combos: liveCombos,
        })
      );
      setSandboxData(cloned);
      setTrainingMode(true);
      pushToast(
        'warning',
        'Modo Capacitación activo: todas las ventas y cambios son simulados y no afectan tu caja ni inventario real.'
      );
    } else {
      setTrainingMode(false);
      setSandboxData(null);
      pushToast('info', 'Modo Capacitación finalizado. Volviste a tus datos reales.');
    }
  };

  const pendingPayablesCount = useMemo(
    () => payables.filter((p) => p.status !== 'paid' && p.amountUsd - p.paidUsd > 0.01).length,
    [payables]
  );

  const storefrontSettings: StorefrontSettings = useMemo(
    () => parseStorefrontSettings(business?.storefrontData),
    [business?.storefrontData]
  );

  const storefrontUrl = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const targetId = isCloud && activeOwnerUid !== 'cloud_pending' ? activeOwnerUid : 'local';
    return `${origin}/?tienda=${encodeURIComponent(targetId)}`;
  }, [isCloud, activeOwnerUid]);

  // Fetch public storefront snapshot when ?tienda=<uid> is in the URL
  useEffect(() => {
    if (!publicTiendaId || publicTiendaId === 'local') return;
    let active = true;
    setPublicStorefrontLoading(true);
    setPublicStorefrontError(false);
    loadPublicStorefront(publicTiendaId)
      .then((snap) => {
        if (!active) return;
        if (snap) {
          setPublicStorefrontData(snap);
        } else {
          setPublicStorefrontError(true);
        }
      })
      .catch((err) => {
        console.error(err);
        if (active) setPublicStorefrontError(true);
      })
      .finally(() => {
        if (active) setPublicStorefrontLoading(false);
      });
    return () => {
      active = false;
    };
  }, [publicTiendaId]);

  const activeRate = business?.rate || 0;

  // Sync live public storefront catalog to Firestore in cloud mode
  const lastSyncedCatalogKeyRef = useRef<string>('');
  useEffect(() => {
    if (isSandbox || !isCloud || !firebaseUser || !business || !activeBusinessUid) return;
    const compactDigest = JSON.stringify({
      name: business.name,
      rate: activeRate,
      sf: business.storefrontData || '',
      logo: business.logoData ? business.logoData.length : 0,
      mascot: business.mascotName || '',
      inv: inventory
        .filter((i) => i.quantity > 0 && i.salePrice > 0)
        .map((i) => `${i.id}:${i.name}:${i.salePrice}:${i.quantity}:${i.qualityTier || ''}`),
    });
    if (compactDigest === lastSyncedCatalogKeyRef.current) return;

    const timer = window.setTimeout(() => {
      lastSyncedCatalogKeyRef.current = compactDigest;
      void syncPublicStorefrontCatalog({
        uid: activeBusinessUid,
        businessName: business.name,
        rate: activeRate > 0 ? activeRate : 1,
        logoData: business.logoData,
        mascotName: business.mascotName,
        mascotData: business.mascotData,
        storefrontSettings,
        inventory,
      }).catch((err) => {
        console.warn('Public storefront sync skipped:', err);
      });
    }, 800);
    return () => window.clearTimeout(timer);
  }, [
    isSandbox,
    isCloud,
    firebaseUser,
    business,
    activeBusinessUid,
    activeRate,
    storefrontSettings,
    inventory,
  ]);

  const activeRouteLoadout = useMemo(
    () => routeLoadouts.find((r) => r.status === 'active') || null,
    [routeLoadouts]
  );
  const opMode: OperationalMode = isSandbox
    ? business?.opMode || 'store'
    : localOpModePref || business?.opMode || 'store';

  const effectiveThemeId: AppThemeId = isSandbox
    ? normalizeAppThemeId(business?.themeId)
    : isBusinessOwner && business?.themeId
    ? normalizeAppThemeId(business.themeId)
    : localThemePref;
  const effectiveHolidayAuto =
    business?.holidayEffectsEnabled !== undefined
      ? business.holidayEffectsEnabled
      : holidayAuto;
  const effectiveHoliday: HolidayId =
    holidayPreview !== 'none'
      ? holidayPreview
      : effectiveHolidayAuto
      ? detectActiveHoliday()
      : 'none';

  useEffect(() => {
    applyThemeToDocument(effectiveThemeId);
  }, [effectiveThemeId]);

  const latestDrawerSession = drawerSessions[0] || null;
  const drawerHandoffInfo: DrawerHandoffInfo = useMemo(() => {
    if (!latestDrawerSession) {
      return { status: 'none', cashUsd: 0, cashBs: 0 };
    }
    if (latestDrawerSession.status === 'closed') {
      return {
        status: 'closed',
        cashUsd: latestDrawerSession.declaredCashUsd || 0,
        cashBs: latestDrawerSession.declaredCashBs || 0,
        fromLabel: `${latestDrawerSession.staffName}${
          latestDrawerSession.closedTimeStr ? ` · ${latestDrawerSession.closedTimeStr}` : ''
        }`,
      };
    }
    const exp = computeDrawerExpectation({
      openingCashUsd: latestDrawerSession.openingCashUsd,
      openingCashBs: latestDrawerSession.openingCashBs,
      transactions: transactions.filter((t) => t.ts >= latestDrawerSession.openedAtTs),
      fallbackRate: activeRate,
    });
    return {
      status: 'open',
      cashUsd: exp.expectedCashUsd,
      cashBs: exp.expectedCashBs,
      fromLabel: latestDrawerSession.staffName,
      isEstimated: true,
    };
  }, [latestDrawerSession, transactions, activeRate]);

  const activeDrawerSession = useMemo(() => {
    if (!currentStaff) return null;
    return (
      drawerSessions.find((d) => d.status === 'open' && d.staffId === currentStaff.id) ||
      drawerSessions.find((d) => d.status === 'open') ||
      null
    );
  }, [drawerSessions, currentStaff]);

  // BLOCK: DEV_SMART_ADMIN_ROLLOUT
  const isSmartAdminUnlocked = isCreatorUser
    ? creatorSmartAdminPreview || Boolean(cloudLicense?.smartAdminEnabled)
    : isCloud
    ? Boolean(cloudLicense?.smartAdminEnabled)
    : Boolean(localLicense.smartAdminEnabled);

  const handleToggleCreatorSmartAdminPreview = useCallback((enabled: boolean) => {
    setCreatorSmartAdminPreview(enabled);
    saveDeveloperSmartAdminPreview(enabled);
  }, []);

  const hasPendingSmartAdminRequest = useMemo(
    () =>
      !isSmartAdminUnlocked &&
      myDeveloperMessages.some(
        (m) => isSmartAdminActivationRequestMessage(m) && m.status !== 'resolved'
      ),
    [isSmartAdminUnlocked, myDeveloperMessages]
  );

  // BLOCK: SMART_ADMIN_ENGINE & // BLOCK: TOWER_AI_HABIT_ADAPTATION
  const smartAdminScopeKey = isCloud ? activeOwnerUid : 'local_device';

  useEffect(() => {
    const localProfile = loadSmartAdminHabits(smartAdminScopeKey);
    setSmartAdminHabits(localProfile);
    let cancelled = false;
    if (localProfile.events.length === 0) {
      void hydrateSmartAdminHabitsFromIdb(smartAdminScopeKey).then((idbProfile) => {
        if (!cancelled && idbProfile && idbProfile.events.length > 0) {
          setSmartAdminHabits(idbProfile);
        }
      });
    }
    return () => {
      cancelled = true;
    };
  }, [smartAdminScopeKey]);

  const trackSmartAdminHabit = useCallback(
    (kind: 'mode' | 'tab' | 'action', key: string) => {
      if (!isSmartAdminUnlocked) return;
      setSmartAdminHabits((prev) => {
        const next = appendSmartAdminHabitEvent(prev, { kind, key });
        saveSmartAdminHabits(smartAdminScopeKey, next);
        return next;
      });
    },
    [isSmartAdminUnlocked, smartAdminScopeKey]
  );

  const handleSelectTab = useCallback(
    (nextTab: ActiveTab) => {
      setActiveTab(nextTab);
      trackSmartAdminHabit('tab', nextTab);
    },
    [trackSmartAdminHabit]
  );

  const handleToggleSmartAdminCollapsed = useCallback(() => {
    setSmartAdminHabits((prev) => {
      const next = { ...prev, assistantCollapsed: !prev.assistantCollapsed };
      saveSmartAdminHabits(smartAdminScopeKey, next);
      return next;
    });
  }, [smartAdminScopeKey]);

  const handleChangeSmartAdminSlowDays = useCallback(
    (days: number) => {
      setSmartAdminHabits((prev) => {
        const next = { ...prev, slowWindowDays: days };
        saveSmartAdminHabits(smartAdminScopeKey, next);
        return next;
      });
    },
    [smartAdminScopeKey]
  );

  const handleDismissSmartAdminInsight = useCallback(
    (insightId: string) => {
      setSmartAdminHabits((prev) => {
        const next = dismissSmartAdminInsightInProfile(prev, insightId);
        saveSmartAdminHabits(smartAdminScopeKey, next);
        return next;
      });
    },
    [smartAdminScopeKey]
  );

  const handleResetSmartAdminDismissed = useCallback(() => {
    setSmartAdminHabits((prev) => {
      const next = resetDismissedSmartAdminInsights(prev);
      saveSmartAdminHabits(smartAdminScopeKey, next);
      return next;
    });
  }, [smartAdminScopeKey]);

  const handleResetSmartAdminHabits = useCallback(() => {
    setSmartAdminHabits((prev) => {
      const next = resetSmartAdminHabitsInProfile(prev);
      saveSmartAdminHabits(smartAdminScopeKey, next);
      return next;
    });
    pushToast('info', 'Hábitos y rutinas de TORRE IA reiniciados.');
  }, [smartAdminScopeKey, pushToast]);

  const smartAdminReport = useMemo(() => {
    if (!isSmartAdminUnlocked) {
      return EMPTY_SMART_ADMIN_REPORT;
    }
    return generateSmartAdminReport({
      transactions,
      inventory,
      combos,
      activeDrawerSession,
      latestDrawerSession,
      rate: activeRate,
      currentOpMode: opMode,
      habitProfile: smartAdminHabits,
    });
  }, [
    isSmartAdminUnlocked,
    transactions,
    inventory,
    combos,
    activeDrawerSession,
    latestDrawerSession,
    activeRate,
    opMode,
    smartAdminHabits,
  ]);

  const customCategories = parseCustomCategories(business?.customCategoriesData);
  const unreadCreatorMessages = allDeveloperMessages.filter(
    (m) => !m.fromCreator && m.status === 'unread'
  );
  const unreadClientMessages =
    !isCreatorUser && isCloud
      ? myDeveloperMessages.filter((m) => Boolean(m.fromCreator) && m.status === 'unread')
      : [];

  // Auto-notify Creator when opening the app if there are unread client messages
  useEffect(() => {
    if (!isCreatorUser || !currentStaff || currentStaff.role !== 'admin') return;
    if (unreadCreatorMessages.length === 0) {
      alertedUnreadKeyRef.current = '';
      return;
    }
    const key = unreadCreatorMessages
      .map((m) => m.id)
      .sort()
      .join(',');
    if (key !== alertedUnreadKeyRef.current) {
      alertedUnreadKeyRef.current = key;
      setCreatorAlertModalOpen(true);
    }
  }, [isCreatorUser, currentStaff, unreadCreatorMessages]);

  // Auto-notify Cloud Client when Creator sends them a new message
  useEffect(() => {
    if (isCreatorUser || !isCloud || !currentStaff) return;
    if (unreadClientMessages.length === 0) {
      alertedClientUnreadKeyRef.current = '';
      return;
    }
    const key = unreadClientMessages
      .map((m) => m.id)
      .sort()
      .join(',');
    if (key !== alertedClientUnreadKeyRef.current) {
      alertedClientUnreadKeyRef.current = key;
      pushToast(
        'info',
        `Tienes ${unreadClientMessages.length} ${
          unreadClientMessages.length === 1
            ? 'mensaje nuevo del desarrollador'
            : 'mensajes nuevos del desarrollador'
        } en Soporte.`
      );
    }
  }, [isCreatorUser, isCloud, currentStaff, unreadClientMessages, pushToast]);

  const hasLocalWorkspace = Boolean(localSnapshot.business && localSnapshot.staff.length > 0);

  // Restore persisted shift session on reload/reopen and auto-revoke if admin deletes or changes PIN/email
  useEffect(() => {
    if (mode !== 'cloud' && mode !== 'local') return;
    const isWorkspaceLoaded =
      mode === 'local'
        ? localLoaded && hasLocalWorkspace
        : authReady && Boolean(firebaseUser && activeBusinessUid && readyUid === activeBusinessUid);
    if (!isWorkspaceLoaded || staffList.length === 0) return;

    const currentBizUid = mode === 'local' ? 'local_device' : activeBusinessUid!;

    if (!currentStaff) {
      if (!keepSessionOpen) return;
      const saved = readPersistedShift();
      if (!saved || saved.mode !== mode || saved.businessUid !== currentBizUid) return;

      const matched = staffList.find((s) => s.id === saved.staffId);
      const validPin =
        matched &&
        computeStaffPinSignature(matched.id, matched.pin, matched.role) === saved.pinSig;
      const validEmailAccess =
        mode === 'local' ||
        isBusinessOwner ||
        (matched &&
          normalizeEmail(matched.linkedEmail) === normalizeEmail(firebaseUser?.email));

      if (matched && validPin && validEmailAccess) {
        const allowCreator = isCreatorUser && matched.role === 'admin';
        const safeTab: ActiveTab =
          saved.activeTab === 'creator' && !allowCreator
            ? 'caja'
            : saved.activeTab === 'set' && matched.role !== 'admin'
            ? 'caja'
            : saved.activeTab;
        setCurrentStaff(matched);
        setActiveTab(safeTab);
      } else {
        clearPersistedShift();
      }
      return;
    }

    const matched = staffList.find((s) => s.id === currentStaff.id);
    if (!matched) {
      clearPersistedShift();
      setCurrentStaff(null);
      pushToast('warning', 'Tu usuario fue eliminado por el Administrador.');
      return;
    }
    if (matched.pin !== currentStaff.pin || matched.role !== currentStaff.role) {
      clearPersistedShift();
      setCurrentStaff(null);
      pushToast('warning', 'Tu contraseña o rol fue actualizado. Inicia sesión nuevamente.');
      return;
    }
    if (
      mode === 'cloud' &&
      !isBusinessOwner &&
      normalizeEmail(matched.linkedEmail) !== normalizeEmail(firebaseUser?.email)
    ) {
      clearPersistedShift();
      setCurrentStaff(null);
      pushToast('warning', 'Tu acceso multi-dispositivo fue revocado por el dueño.');
      return;
    }
    if (
      matched.name !== currentStaff.name ||
      matched.linkedEmail !== currentStaff.linkedEmail ||
      matched.shift !== currentStaff.shift
    ) {
      setCurrentStaff(matched);
    }
    if (keepSessionOpen) {
      writePersistedShift({
        mode,
        businessUid: currentBizUid,
        staffId: matched.id,
        pinSig: computeStaffPinSignature(matched.id, matched.pin, matched.role),
        activeTab,
      });
    }
  }, [
    mode,
    authReady,
    localLoaded,
    hasLocalWorkspace,
    firebaseUser,
    activeBusinessUid,
    readyUid,
    staffList,
    currentStaff,
    activeTab,
    isBusinessOwner,
    isCreatorUser,
    keepSessionOpen,
    pushToast,
  ]);
  const needsAdminSetup =
    (mode === 'cloud' && Boolean(firebaseUser) && cloudNeedsSetup) ||
    (mode === 'local' && !hasLocalWorkspace);

  // Enforce strict RBAC on activeTab in case staff role changes or non-creator navigates
  useEffect(() => {
    if (!currentStaff) return;
    const allowCreator = isCreatorUser && currentStaff.role === 'admin';
    if (activeTab === 'creator' && !allowCreator) {
      setActiveTab('caja');
    } else if (activeTab === 'set' && currentStaff.role !== 'admin') {
      setActiveTab('caja');
    }
  }, [activeTab, currentStaff, isCreatorUser]);

  // License evaluation (monotonic clock in local mode to prevent offline clock rollback)
  const effectiveLicense = isCloud ? cloudLicense : localLicense;
  const licenseRefNowMs = isCloud ? nowMs : Math.max(nowMs, localLicense.maxSeenAtMs);
  const licenseBlocked =
    !isCreatorUser &&
    mode !== 'none' &&
    Boolean(effectiveLicense) &&
    isLicenseBlocked(effectiveLicense!, licenseRefNowMs);
  const remainingTrialDays = effectiveLicense
    ? getLicenseRemainingDays(effectiveLicense.trialEndsAtMs, licenseRefNowMs)
    : 7;
  const licensePricing = useMemo(
    () => getEffectiveLicensePricing(paymentSettings.activatedCount),
    [paymentSettings.activatedCount]
  );

  const formatGoogleAuthError = (
    err: unknown
  ): { toast: string; detail?: string; expected: boolean } => {
    const code =
      typeof err === 'object' && err && 'code' in err ? String((err as { code?: unknown }).code) : '';
    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    if (code === 'auth/unauthorized-domain') {
      return {
        expected: true,
        toast: 'Dominio no autorizado en Firebase Auth. Revisa las instrucciones en pantalla.',
        detail: `El proyecto Firebase "${firebaseProjectId || 'actual'}" aún no tiene autorizado el dominio "${host}". Agrégalo en Firebase Console → Authentication → Settings → Authorized domains, o continúa en Modo Sin Conexión mientras tanto.`,
      };
    }
    if (code === 'auth/popup-blocked') {
      return {
        expected: true,
        toast: 'Tu navegador bloqueó la ventana emergente de Google.',
        detail: 'Permite las ventanas emergentes (pop-ups) para este sitio e inténtalo de nuevo.',
      };
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return {
        expected: true,
        toast: 'Se cerró la ventana de Google antes de iniciar sesión.',
      };
    }
    if (code === 'auth/network-request-failed') {
      return {
        expected: true,
        toast: 'Error de red al conectar con Google.',
        detail: 'Verifica tu conexión a internet o usa el Modo Sin Conexión.',
      };
    }
    return {
      expected: false,
      toast: 'No se pudo iniciar sesión con Google',
    };
  };

  const handleSelectCloudMode = async () => {
    explicitCloudActionRef.current = true;
    setAuthErrorDetail(null);
    if (!firebaseUser) {
      try {
        await signInWithPopup(auth, googleProvider);
        persistModePref('cloud');
      } catch (err) {
        explicitCloudActionRef.current = false;
        persistModePref('none');
        const formatted = formatGoogleAuthError(err);
        if (formatted.expected) {
          console.warn(formatted.detail || formatted.toast);
        } else {
          console.error(err);
        }
        if (formatted.detail) setAuthErrorDetail(formatted.detail);
        pushToast('error', formatted.toast);
      }
    } else {
      persistModePref('cloud');
      await initCloudSessionForUser(firebaseUser);
    }
  };

  const handleSelectLocalMode = () => {
    explicitCloudActionRef.current = false;
    setAuthErrorDetail(null);
    setLocalLicense(getLocalLicenseState());
    persistModePref('local');
  };

  const handleRetryCloudCheck = async () => {
    if (!firebaseUser) {
      await handleSelectCloudMode();
      return;
    }
    await initCloudSessionForUser(firebaseUser);
  };

  const handleSelectLinkedBusiness = async (invite: StaffAccessInvite) => {
    if (!firebaseUser || !firebaseUser.email) return;
    setDataLoading(true);
    try {
      await claimLinkedBusinessAccess({
        invite,
        memberUid: firebaseUser.uid,
        memberEmail: firebaseUser.email,
      });
      setPreferredStaffId(invite.staffId);
      setActiveBusinessUid(invite.ownerId);
      setReadyUid(invite.ownerId);
      setCloudNeedsSetup(false);
      setLocalMergeOffer('none');
      pushToast('success', `Conectado al equipo de ${invite.businessName}`);
    } catch (err) {
      console.error(err);
      setDataLoading(false);
      pushToast('error', 'No se pudo conectar al negocio vinculado. Verifica tu autorización.');
    }
  };

  const handleSwitchToOwnBusiness = async () => {
    if (!firebaseUser) return;
    await initCloudSessionForUser(firebaseUser);
  };

  const handleUploadOrMergeLocal = async (action: 'upload' | 'merge') => {
    if (!firebaseUser) return;
    setUploadingLocal(true);
    try {
      const res = await mergeLocalWorkspaceIntoCloud({
        uid: firebaseUser.uid,
        mode: action,
        localSnapshot: localRef.current,
        adminEmail: firebaseUser.email || undefined,
      });
      await ensureCloudLicense({
        uid: firebaseUser.uid,
        email: firebaseUser.email,
        businessName: localRef.current.business?.name,
      });
      setLocalMergeOffer('none');
      setCloudNeedsSetup(false);
      setActiveBusinessUid(firebaseUser.uid);
      setReadyUid(firebaseUser.uid);
      if (res.ownerStaff) {
        setCurrentStaff(res.ownerStaff);
        setActiveTab('caja');
      }
      pushToast(
        'success',
        action === 'upload'
          ? `Registro local subido a Google Nube (${res.count} registros)`
          : `Datos locales fusionados con Google Nube (${res.count} nuevos registros)`
      );
    } catch (err) {
      console.error(err);
      pushToast('error', 'No se pudo subir o fusionar los datos locales con la nube');
    } finally {
      setUploadingLocal(false);
    }
  };

  const handleDismissLocalMerge = () => {
    if (firebaseUser) {
      mergeDismissedUidsRef.current.add(firebaseUser.uid);
    }
    setLocalMergeOffer('none');
  };

  const handleLinkLocalWorkspaceFromAjustes = async () => {
    explicitCloudActionRef.current = true;
    try {
      let user = auth.currentUser;
      if (!user) {
        const cred = await signInWithPopup(auth, googleProvider);
        user = cred.user;
      }
      if (!user) return;
      const state = await checkBusinessState(user.uid);
      const mergeMode = state.exists && state.hasStaff ? 'merge' : 'upload';
      const res = await mergeLocalWorkspaceIntoCloud({
        uid: user.uid,
        mode: mergeMode,
        localSnapshot: localRef.current,
        adminEmail: user.email || undefined,
      });
      await ensureCloudLicense({
        uid: user.uid,
        email: user.email,
        businessName: localRef.current.business?.name,
      });
      setFirebaseUser(user);
      persistModePref('cloud');
      setCloudNeedsSetup(false);
      setActiveBusinessUid(user.uid);
      setReadyUid(user.uid);
      setLocalMergeOffer('none');
      pushToast(
        'success',
        mergeMode === 'upload'
          ? `¡Cuenta vinculada a ${user.email}! Tus datos ya están en la nube.`
          : `¡Cuenta fusionada con ${user.email}! (${res.count} registros agregados).`
      );
    } catch (err) {
      const formatted = formatGoogleAuthError(err);
      if (formatted.expected) {
        console.warn(formatted.detail || formatted.toast);
      } else {
        console.error(err);
      }
      pushToast(
        'error',
        formatted.detail || formatted.toast || 'No se pudo vincular el correo Google a tu registro.'
      );
    } finally {
      explicitCloudActionRef.current = false;
    }
  };

  const handleCloseShift = () => {
    clearPersistedShift();
    setTrainingMode(false);
    setSandboxData(null);
    setCurrentStaff(null);
    setMobileMenuOpen(false);
  };

  const handleToggleKeepSession = (next: boolean) => {
    keepSessionRef.current = next;
    setKeepSessionOpen(next);
    try {
      localStorage.setItem(KEEP_SESSION_PREF_KEY, next ? 'true' : 'false');
    } catch {
      // ignore
    }
    if (!next) {
      clearPersistedShift();
      pushToast('info', 'Al recargar la página se pedirá tu clave de turno');
    } else if (currentStaff && (mode === 'cloud' || mode === 'local')) {
      writePersistedShift({
        mode,
        businessUid: mode === 'local' ? 'local_device' : activeOwnerUid,
        staffId: currentStaff.id,
        pinSig: computeStaffPinSignature(currentStaff.id, currentStaff.pin, currentStaff.role),
        activeTab,
      });
      pushToast('success', 'La sesión se mantendrá abierta hasta que cierres turno');
    }
  };

  const handleExitMode = async () => {
    clearPersistedShift();
    setTrainingMode(false);
    setSandboxData(null);
    setCurrentStaff(null);
    setShowVoluntaryActivation(false);
    setMobileMenuOpen(false);
    explicitCloudActionRef.current = false;
    if (mode === 'cloud' && firebaseUser) {
      try {
        await signOut(auth);
      } catch {
        // ignore
      }
    }
    persistModePref('none');
  };

  const handleCreateAdminWorkspace = async (params: {
    businessName: string;
    adminName: string;
    adminPin: string;
    masterPin: string;
    rate: number;
    recoveryData?: string;
    openGuideAfter: boolean;
  }) => {
    try {
      if (mode === 'cloud' && firebaseUser) {
        const ownerStaff = await createAutonomousCloudBusiness({
          uid: firebaseUser.uid,
          businessName: params.businessName,
          adminName: params.adminName,
          adminPin: params.adminPin,
          masterPin: params.masterPin,
          rate: params.rate,
          recoveryData: params.recoveryData,
          linkedEmail: firebaseUser.email || undefined,
        });
        await ensureCloudLicense({
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          businessName: params.businessName,
        });
        setCloudNeedsSetup(false);
        setActiveBusinessUid(firebaseUser.uid);
        setReadyUid(firebaseUser.uid);
        setLocalMergeOffer('none');
        setCurrentStaff(ownerStaff);
        setActiveTab('caja');
        pushToast('success', `Bienvenido ${ownerStaff.name}. Administrador creado en la nube.`);
        if (params.openGuideAfter) setGuideOpen(true);
        return;
      }

      if (mode === 'local') {
        const { snapshot, adminStaff } = createAutonomousLocalWorkspace({
          businessName: params.businessName,
          adminName: params.adminName,
          adminPin: params.adminPin,
          masterPin: params.masterPin,
          rate: params.rate,
          recoveryData: params.recoveryData,
        });
        localRef.current = snapshot;
        setLocalSnapshot(snapshot);
        await saveLocalSnapshot(snapshot);
        setLocalLicense(getLocalLicenseState());
        setCurrentStaff(adminStaff);
        setActiveTab('caja');
        pushToast('success', `Bienvenido ${adminStaff.name}. Administrador creado sin conexión.`);
        if (params.openGuideAfter) setGuideOpen(true);
      }
    } catch (err) {
      console.error(err);
      pushToast('error', 'No se pudo crear el espacio del negocio');
      throw err;
    }
  };

  const handleResetStaffPin = async (params: {
    staffId: string;
    newPin: string;
    alsoResetMasterPin: boolean;
  }) => {
    if (isSandbox) {
      pushToast('warning', 'Sal del Modo Capacitación para modificar contraseñas reales.');
      return;
    }
    const cleanPin = truncate(params.newPin.trim(), 32);
    try {
      if (mode === 'cloud' && firebaseUser) {
        await resetStaffPin(activeOwnerUid, params.staffId, cleanPin);
        if (params.alsoResetMasterPin && isBusinessOwner) {
          await updateBusinessMasterPin(activeOwnerUid, cleanPin);
        }
      } else if (mode === 'local') {
        await commitLocal((prev) => ({
          ...prev,
          staff: prev.staff.map((s) => (s.id === params.staffId ? { ...s, pin: cleanPin } : s)),
          business:
            params.alsoResetMasterPin && prev.business
              ? { ...prev.business, masterPin: cleanPin }
              : prev.business,
        }));
      }

      setCurrentStaff((prev) =>
        prev && prev.id === params.staffId ? { ...prev, pin: cleanPin } : prev
      );
    } catch (err) {
      console.error(err);
      pushToast('error', 'No se pudo actualizar la contraseña');
      throw err;
    }
  };

  const handleConfirmChangeOwnPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentStaff) return;
    if (ownCurrPin !== currentStaff.pin) {
      pushToast('error', 'Tu contraseña actual no coincide');
      return;
    }
    if (ownNextPin.trim().length < 2) {
      pushToast('error', 'La nueva contraseña debe tener al menos 2 caracteres');
      return;
    }
    if (ownNextPin.trim() !== ownConfirmPin.trim()) {
      pushToast('error', 'Las contraseñas nuevas no coinciden');
      return;
    }
    try {
      await handleResetStaffPin({
        staffId: currentStaff.id,
        newPin: ownNextPin.trim(),
        alsoResetMasterPin: false,
      });
      setOwnCurrPin('');
      setOwnNextPin('');
      setOwnConfirmPin('');
      setChangePinModalOpen(false);
      pushToast('success', 'Contraseña de acceso actualizada');
    } catch {
      // handled in handleResetStaffPin
    }
  };

  const handleStartShift = async (
    chosenStaff: StaffMember,
    newRate: number,
    openingCashUsd: number,
    openingCashBs: number
  ) => {
    try {
      const ns = nowStr();
      const roundedNewRate = +newRate.toFixed(2);
      const cleanOpeningUsd = +Math.max(0, openingCashUsd).toFixed(2);
      const cleanOpeningBs = +Math.max(0, openingCashBs).toFixed(2);
      const handoffFrom = latestDrawerSession?.staffName || '';
      const rateChanged = Math.abs(roundedNewRate - activeRate) >= 0.005;
      const latestLog = rateLogs[0];
      const shouldLogStart =
        rateChanged ||
        !latestLog ||
        latestLog.dateStr !== ns.dt ||
        latestLog.staffName !== chosenStaff.name;

      if (isCloud && firebaseUser) {
        if (rateChanged) {
          await updateBusinessRate(activeOwnerUid, roundedNewRate);
        }
        if (shouldLogStart) {
          await logRateChange(
            activeOwnerUid,
            chosenStaff.name,
            chosenStaff.role === 'admin' ? 'Admin' : 'Cajero',
            roundedNewRate,
            rateChanged ? 'Inicio de turno (cambio de tasa)' : 'Inicio de turno',
            chosenStaff.shift
          );
        }
        await openDrawerSession({
          uid: activeOwnerUid,
          staff: chosenStaff,
          openingCashUsd: cleanOpeningUsd,
          openingCashBs: cleanOpeningBs,
          handoffFrom,
        });
      } else if (mode === 'local') {
        const newLog: RateLog | null = shouldLogStart
          ? {
              id: makeDocId('rl'),
              ownerId: 'local_device',
              dateStr: ns.dt,
              timeStr: ns.tm,
              staffName: chosenStaff.name,
              staffRole: chosenStaff.role === 'admin' ? 'Admin' : 'Cajero',
              ...(chosenStaff.shift ? { staffShift: chosenStaff.shift } : {}),
              rate: roundedNewRate,
              reason: rateChanged ? 'Inicio de turno (cambio de tasa)' : 'Inicio de turno',
            }
          : null;
        const newDrawer: DrawerSession = {
          id: makeDocId('drw'),
          ownerId: 'local_device',
          status: 'open',
          staffId: chosenStaff.id,
          staffName: chosenStaff.name,
          ...(chosenStaff.shift ? { staffShift: chosenStaff.shift } : {}),
          openedAtTs: Date.now(),
          openedDateStr: ns.dt,
          openedTimeStr: ns.tm,
          openingCashUsd: cleanOpeningUsd,
          openingCashBs: cleanOpeningBs,
          ...(handoffFrom ? { handoffFrom } : {}),
        };
        await commitLocal((prev) => ({
          ...prev,
          business:
            rateChanged && prev.business
              ? { ...prev.business, rate: roundedNewRate }
              : prev.business,
          rateLogs: newLog ? [newLog, ...prev.rateLogs] : prev.rateLogs,
          drawerSessions: [newDrawer, ...prev.drawerSessions],
        }));
      }

      if (keepSessionRef.current && (mode === 'cloud' || mode === 'local')) {
        writePersistedShift({
          mode,
          businessUid: mode === 'local' ? 'local_device' : activeOwnerUid,
          staffId: chosenStaff.id,
          pinSig: computeStaffPinSignature(chosenStaff.id, chosenStaff.pin, chosenStaff.role),
          activeTab: 'caja',
        });
      }
      setCurrentStaff(chosenStaff);
      setActiveTab('caja');
      pushToast('success', `Turno iniciado: ${chosenStaff.name}`);
    } catch (err) {
      console.error(err);
      pushToast('error', 'No se pudo iniciar el turno. Revisa tu conexión.');
      throw err;
    }
  };

  const handleSaveArqueo = async (params: {
    declaredCashUsd: number;
    declaredCashBs: number;
    declaredPosBs: number;
    declaredPosCount: number;
    expectation: DrawerExpectation;
    blindCount?: boolean;
    notes?: string;
  }) => {
    if (!currentStaff) return;
    try {
      if (!isSandbox && isCloud && firebaseUser) {
        let sessionId = activeDrawerSession?.id;
        if (!sessionId) {
          const created = await openDrawerSession({
            uid: activeOwnerUid,
            staff: currentStaff,
            openingCashUsd: 0,
            openingCashBs: 0,
          });
          sessionId = created.id;
        }
        await closeDrawerSession({
          uid: activeOwnerUid,
          sessionId,
          declaredCashUsd: params.declaredCashUsd,
          declaredCashBs: params.declaredCashBs,
          declaredPosBs: params.declaredPosBs,
          declaredPosCount: params.declaredPosCount,
          expectedCashUsd: params.expectation.expectedCashUsd,
          expectedCashBs: params.expectation.expectedCashBs,
          expectedPosBs: params.expectation.expectedPosBs,
          closingNotes: params.notes,
          blindCount: params.blindCount,
        });
      } else {
        const ns = nowStr();
        const closedAtTs = Date.now();
        const cleanUsd = +Math.max(0, params.declaredCashUsd).toFixed(2);
        const cleanBs = +Math.max(0, params.declaredCashBs).toFixed(2);
        const cleanPosBs = +Math.max(0, params.declaredPosBs).toFixed(2);
        const cleanPosCnt = Math.max(0, Math.round(params.declaredPosCount));
        const expUsd = +params.expectation.expectedCashUsd.toFixed(2);
        const expBs = +params.expectation.expectedCashBs.toFixed(2);
        const expPosBs = +params.expectation.expectedPosBs.toFixed(2);
        const targetId = activeDrawerSession?.id;

        await commitLocalOrSandbox((prev) => {
          const exists = targetId && prev.drawerSessions.some((d) => d.id === targetId);
          if (exists) {
            return {
              ...prev,
              drawerSessions: prev.drawerSessions.map((d) =>
                d.id === targetId
                  ? {
                      ...d,
                      status: 'closed',
                      closedAtTs,
                      closedDateStr: ns.dt,
                      closedTimeStr: ns.tm,
                      declaredCashUsd: cleanUsd,
                      declaredCashBs: cleanBs,
                      declaredPosBs: cleanPosBs,
                      declaredPosCount: cleanPosCnt,
                      expectedCashUsd: expUsd,
                      expectedCashBs: expBs,
                      expectedPosBs: expPosBs,
                      diffUsd: +(cleanUsd - expUsd).toFixed(2),
                      diffBs: +(cleanBs - expBs).toFixed(2),
                      closingNotes: truncate((params.notes || '').trim(), 300),
                      ...(params.blindCount ? { blindCount: true } : {}),
                    }
                  : d
              ),
            };
          }
          const createdClosed: DrawerSession = {
            id: makeDocId('drw'),
            ownerId: 'local_device',
            status: 'closed',
            staffId: currentStaff.id,
            staffName: currentStaff.name,
            ...(currentStaff.shift ? { staffShift: currentStaff.shift } : {}),
            openedAtTs: closedAtTs,
            openedDateStr: ns.dt,
            openedTimeStr: ns.tm,
            openingCashUsd: 0,
            openingCashBs: 0,
            closedAtTs,
            closedDateStr: ns.dt,
            closedTimeStr: ns.tm,
            declaredCashUsd: cleanUsd,
            declaredCashBs: cleanBs,
            declaredPosBs: cleanPosBs,
            declaredPosCount: cleanPosCnt,
            expectedCashUsd: expUsd,
            expectedCashBs: expBs,
            expectedPosBs: expPosBs,
            diffUsd: +(cleanUsd - expUsd).toFixed(2),
            diffBs: +(cleanBs - expBs).toFixed(2),
            closingNotes: truncate((params.notes || '').trim(), 300),
            ...(params.blindCount ? { blindCount: true } : {}),
          };
          return {
            ...prev,
            drawerSessions: [createdClosed, ...prev.drawerSessions],
          };
        });
      }
      pushToast(
        'success',
        params.blindCount ? 'Cierre ciego de turno guardado' : 'Arqueo de gaveta guardado'
      );
    } catch (err) {
      console.error(err);
      pushToast('error', 'No se pudo guardar el arqueo de gaveta');
      throw err;
    }
  };

  // BLOCK: MODE_SWITCHER
  const handleChangeOpMode = async (nextMode: OperationalMode) => {
    // BLOCK: SMART_ADMIN_ENGINE
    trackSmartAdminHabit('mode', nextMode);
    if (isSandbox) {
      await commitLocalOrSandbox((prev) => ({
        ...prev,
        business: prev.business ? { ...prev.business, opMode: nextMode } : prev.business,
      }));
      // // BLOCK: MODE_LABEL_PUESTO_COMERCIAL
      pushToast(
        'info',
        nextMode === 'street'
          ? 'Modo Ambulante / Ruta / Puesto Comercial activado (simulación)'
          : 'Modo Local / Negocio / Abasto activado (simulación)'
      );
      return;
    }
    setLocalOpModePref(nextMode);
    try {
      localStorage.setItem(OP_MODE_PREF_KEY, nextMode);
    } catch {
      // ignore
    }
    try {
      if (isBusinessOwner) {
        if (isCloud && firebaseUser) {
          await updateBusinessOpMode(activeOwnerUid, nextMode);
        } else if (mode === 'local') {
          await commitLocal((prev) => ({
            ...prev,
            business: prev.business ? { ...prev.business, opMode: nextMode } : prev.business,
          }));
        }
      }
      pushToast(
        'info',
        nextMode === 'street'
          ? 'Modo Ambulante / Ruta / Puesto Comercial activado'
          : 'Modo Local / Negocio / Abasto activado'
      );
    } catch (err) {
      console.error(err);
      pushToast('warning', 'Modo aplicado en este dispositivo');
    }
  };

  // BLOCK: COMBO_LOGIC
  const handleSaveCombo = async (params: {
    editId?: string;
    name: string;
    mealCategory: MealComboCategory;
    active: boolean;
    pricingMode: MealComboPricingMode;
    fixedPriceUsd: number;
    components: MealComboComponent[];
    notes?: string;
  }) => {
    try {
      if (!isSandbox && isCloud && firebaseUser) {
        await upsertMealCombo({ uid: activeOwnerUid, ...params });
      } else {
        const nowTs = Date.now();
        const comboId = params.editId || makeDocId('cmb');
        const nextCombo: MealCombo = {
          id: comboId,
          ownerId: 'local_device',
          name: truncate(params.name.trim() || 'Combo', 80),
          mealCategory: params.mealCategory,
          active: Boolean(params.active),
          pricingMode: params.pricingMode,
          fixedPriceUsd: Math.max(0, +Number(params.fixedPriceUsd || 0).toFixed(2)),
          components: params.components,
          ...(params.notes ? { notes: truncate(params.notes.trim(), 240) } : {}),
          createdAtTs: nowTs,
          updatedAtTs: nowTs,
        };
        await commitLocalOrSandbox((prev) => {
          const cur = prev.combos || [];
          const exists = cur.some((c) => c.id === comboId);
          return {
            ...prev,
            combos: exists
              ? cur.map((c) => (c.id === comboId ? { ...c, ...nextCombo, createdAtTs: c.createdAtTs || nowTs } : c))
              : [nextCombo, ...cur],
          };
        });
      }
      pushToast('success', params.editId ? `Combo actualizado: ${params.name}` : `Combo creado: ${params.name}`);
    } catch (err) {
      console.error(err);
      pushToast('error', 'No se pudo guardar el combo');
      throw err;
    }
  };

  const handleToggleComboActive = async (combo: MealCombo) => {
    const nextActive = !combo.active;
    try {
      if (!isSandbox && isCloud && firebaseUser) {
        await toggleMealComboActive(activeOwnerUid, combo.id, nextActive);
      } else {
        await commitLocalOrSandbox((prev) => ({
          ...prev,
          combos: (prev.combos || []).map((c) =>
            c.id === combo.id ? { ...c, active: nextActive, updatedAtTs: Date.now() } : c
          ),
        }));
      }
      pushToast('info', nextActive ? `Combo "${combo.name}" activado` : `Combo "${combo.name}" pausado`);
    } catch (err) {
      console.error(err);
      pushToast('error', 'No se pudo cambiar el estado del combo');
    }
  };

  const handleDeleteCombo = async (combo: MealCombo) => {
    try {
      if (!isSandbox && isCloud && firebaseUser) {
        await deleteMealCombo(activeOwnerUid, combo.id);
      } else {
        await commitLocalOrSandbox((prev) => ({
          ...prev,
          combos: (prev.combos || []).filter((c) => c.id !== combo.id),
        }));
      }
      pushToast('success', `Combo "${combo.name}" eliminado`);
    } catch (err) {
      console.error(err);
      pushToast('error', 'No se pudo eliminar el combo');
    }
  };

  const handleSaveBranding = async (patch: BrandingPatch) => {
    try {
      if (!isSandbox && isCloud && firebaseUser) {
        await updateBusinessBranding(activeOwnerUid, patch);
      } else if (mode === 'local' || isSandbox) {
        await commitLocalOrSandbox((prev) => ({
          ...prev,
          business: prev.business
            ? {
                ...prev.business,
                ...(patch.logoData !== undefined ? { logoData: patch.logoData || undefined } : {}),
                ...(patch.mascotName !== undefined
                  ? { mascotName: truncate(patch.mascotName.trim() || 'Koda Max', 40) }
                  : {}),
                ...(patch.mascotData !== undefined
                  ? { mascotData: patch.mascotData || undefined }
                  : {}),
                ...(patch.mascotAlertData !== undefined
                  ? { mascotAlertData: patch.mascotAlertData || undefined }
                  : {}),
                ...(patch.mascotActionData !== undefined
                  ? { mascotActionData: patch.mascotActionData || undefined }
                  : {}),
                ...(patch.mascotCelebrationData !== undefined
                  ? { mascotCelebrationData: patch.mascotCelebrationData || undefined }
                  : {}),
              }
            : prev.business,
        }));
      }
    } catch (err) {
      console.error(err);
      throw err;
    }
  };

  const handleChangeTheme = async (nextId: AppThemeId) => {
    const clean = normalizeAppThemeId(nextId);
    if (isSandbox) {
      await commitLocalOrSandbox((prev) => ({
        ...prev,
        business: prev.business ? { ...prev.business, themeId: clean } : prev.business,
      }));
      applyThemeToDocument(clean);
      pushToast('info', 'Tema visual probado en Modo Capacitación');
      return;
    }
    setLocalThemePref(clean);
    saveThemeId(clean);
    applyThemeToDocument(clean);
    try {
      if (isBusinessOwner) {
        if (isCloud && firebaseUser) {
          await updateBusinessAppearance(activeOwnerUid, { themeId: clean });
        } else if (mode === 'local') {
          await commitLocal((prev) => ({
            ...prev,
            business: prev.business ? { ...prev.business, themeId: clean } : prev.business,
          }));
        }
      }
      pushToast('success', 'Tema visual aplicado');
    } catch (err) {
      console.error(err);
      pushToast('warning', 'Tema aplicado en este dispositivo');
    }
  };

  const handleToggleHolidayAuto = async (enabled: boolean) => {
    if (isSandbox) {
      await commitLocalOrSandbox((prev) => ({
        ...prev,
        business: prev.business
          ? { ...prev.business, holidayEffectsEnabled: enabled }
          : prev.business,
      }));
      pushToast(
        'info',
        enabled
          ? 'Festividades activadas (simulación)'
          : 'Festividades desactivadas (simulación)'
      );
      return;
    }
    setHolidayAuto(enabled);
    saveHolidayAuto(enabled);
    try {
      if (isBusinessOwner) {
        if (isCloud && firebaseUser) {
          await updateBusinessAppearance(activeOwnerUid, { holidayEffectsEnabled: enabled });
        } else if (mode === 'local') {
          await commitLocal((prev) => ({
            ...prev,
            business: prev.business
              ? { ...prev.business, holidayEffectsEnabled: enabled }
              : prev.business,
          }));
        }
      }
      pushToast('info', enabled ? 'Festividades automáticas activadas' : 'Festividades desactivadas');
    } catch (err) {
      console.error(err);
    }
  };

  const handleChangeHolidayPreview = (id: HolidayId) => {
    setHolidayPreview(id);
    saveHolidayPreview(id);
  };

  const handleTogglePrivacy = () => {
    setPrivacyMode((prev) => {
      const next = !prev;
      savePrivacyMode(next);
      pushToast(
        'info',
        next
          ? 'Modo Mostrador activo: ganancias y correo ocultos'
          : 'Modo Mostrador desactivado'
      );
      return next;
    });
  };

  const handleUpsertCustomer = async (
    params: {
      existingId?: string;
      name: string;
      rif?: string;
      phone?: string;
      address?: string;
      notes?: string;
    },
    quiet = false
  ) => {
    try {
      const normName = params.name.trim().toLowerCase();
      const matched = customers.find(
        (c) =>
          (params.existingId && c.id === params.existingId) ||
          (normName && c.name.trim().toLowerCase() === normName)
      );
      const targetId = params.existingId || matched?.id;
      const cleanName = truncate(params.name.trim() || 'Cliente', 80);
      const cleanRif =
        params.rif !== undefined ? truncate(params.rif.trim(), 32) : matched?.rif || '';
      const cleanPhone =
        params.phone !== undefined ? truncate(params.phone.trim(), 32) : matched?.phone || '';
      const cleanAddress =
        params.address !== undefined ? truncate(params.address.trim(), 240) : matched?.address || '';
      const cleanNotes =
        params.notes !== undefined ? truncate(params.notes.trim(), 300) : matched?.notes || '';

      if (!isSandbox && isCloud && firebaseUser) {
        await upsertCustomerRecord({
          uid: activeOwnerUid,
          existingId: targetId,
          name: cleanName,
          rif: cleanRif,
          phone: cleanPhone,
          address: cleanAddress,
          notes: cleanNotes,
        });
      } else {
        const now = Date.now();
        await commitLocalOrSandbox((prev) => {
          const list = [...(prev.customers || [])];
          const idx = list.findIndex(
            (c) => (targetId && c.id === targetId) || c.name.trim().toLowerCase() === normName
          );
          const rec: CustomerRecord = {
            id: idx > -1 ? list[idx].id : makeDocId('cu'),
            ownerId: 'local_device',
            name: cleanName,
            ...(cleanRif ? { rif: cleanRif } : {}),
            ...(cleanPhone ? { phone: cleanPhone } : {}),
            ...(cleanAddress ? { address: cleanAddress } : {}),
            ...(cleanNotes ? { notes: cleanNotes } : {}),
            updatedAtTs: now,
          };
          if (idx > -1) list[idx] = rec;
          else list.push(rec);
          list.sort((a, b) => a.name.localeCompare(b.name));
          return { ...prev, customers: list };
        });
      }
      if (!quiet) {
        pushToast('success', targetId ? `Cliente actualizado: ${cleanName}` : `Cliente guardado: ${cleanName}`);
      }
    } catch (err) {
      console.error(err);
      if (!quiet) pushToast('error', 'No se pudo guardar el cliente');
      throw err;
    }
  };

  const handleDeleteCustomer = async (id: string) => {
    try {
      if (!isSandbox && isCloud && firebaseUser) {
        await deleteCustomerRecord(activeOwnerUid, id);
      } else {
        await commitLocalOrSandbox((prev) => ({
          ...prev,
          customers: (prev.customers || []).filter((c) => c.id !== id),
        }));
      }
      pushToast('info', 'Cliente eliminado del directorio');
    } catch (err) {
      console.error(err);
      pushToast('error', 'No se pudo eliminar el cliente');
    }
  };

  const handleCreatePayable = async (params: {
    kind?: PayableKind;
    supplierName: string;
    invoiceNo?: string;
    description: string;
    amountUsd: number;
    paidUsd?: number;
    dueDate?: string;
    notes?: string;
  }) => {
    try {
      if (!isSandbox && isCloud && firebaseUser) {
        await createSupplierPayable({
          uid: activeOwnerUid,
          ...params,
        });
      } else {
        const ns = nowStr();
        const cleanAmt = +Math.max(0, params.amountUsd).toFixed(2);
        const cleanPaid = +Math.min(cleanAmt, Math.max(0, params.paidUsd || 0)).toFixed(2);
        const status: PayableStatus =
          cleanPaid >= cleanAmt && cleanAmt > 0 ? 'paid' : cleanPaid > 0 ? 'partial' : 'pending';
        const rec: SupplierPayable = {
          id: makeDocId('pb'),
          ownerId: 'local_device',
          kind: params.kind === 'fixed_expense' ? 'fixed_expense' : 'supplier',
          supplierName: truncate(params.supplierName.trim() || 'Proveedor', 80),
          ...(params.invoiceNo?.trim() ? { invoiceNo: truncate(params.invoiceNo.trim(), 32) } : {}),
          description: truncate(params.description.trim() || 'Mercancía / Factura', 300),
          amountUsd: cleanAmt,
          paidUsd: cleanPaid,
          ...(params.dueDate?.trim() ? { dueDate: truncate(params.dueDate.trim(), 16) } : {}),
          status,
          ...(params.notes?.trim() ? { notes: truncate(params.notes.trim(), 300) } : {}),
          createdDateStr: ns.dt,
        };
        await commitLocalOrSandbox((prev) => ({
          ...prev,
          payables: [rec, ...(prev.payables || [])],
        }));
      }
      pushToast('success', 'Cuenta por pagar registrada');
    } catch (err) {
      console.error(err);
      pushToast('error', 'No se pudo registrar la cuenta por pagar');
      throw err;
    }
  };

  const handlePayPayable = async (payable: SupplierPayable, paymentUsd: number) => {
    try {
      if (!isSandbox && isCloud && firebaseUser) {
        await recordPayablePayment({
          uid: activeOwnerUid,
          payable,
          paymentUsd,
        });
      } else {
        const nextPaid = +Math.min(payable.amountUsd, Math.max(0, payable.paidUsd + paymentUsd)).toFixed(2);
        const nextStatus: PayableStatus =
          nextPaid >= payable.amountUsd - 0.01 ? 'paid' : nextPaid > 0 ? 'partial' : 'pending';
        await commitLocalOrSandbox((prev) => ({
          ...prev,
          payables: (prev.payables || []).map((p) =>
            p.id === payable.id ? { ...p, paidUsd: nextPaid, status: nextStatus } : p
          ),
        }));
      }
      pushToast('success', `Abono de ${formatUsd(paymentUsd)} a ${payable.supplierName} registrado`);
    } catch (err) {
      console.error(err);
      pushToast('error', 'No se pudo registrar el pago al proveedor');
      throw err;
    }
  };

  const handleDeletePayable = async (id: string) => {
    try {
      if (!isSandbox && isCloud && firebaseUser) {
        await deleteSupplierPayable(activeOwnerUid, id);
      } else {
        await commitLocalOrSandbox((prev) => ({
          ...prev,
          payables: (prev.payables || []).filter((p) => p.id !== id),
        }));
      }
      pushToast('info', 'Cuenta por pagar eliminada');
    } catch (err) {
      console.error(err);
      pushToast('error', 'No se pudo eliminar la cuenta');
    }
  };

  const handleUpdateItemDetails = async (
    item: InventoryItem,
    patch: {
      salePrice?: number;
      imageData?: string;
      imageUrl?: string;
      wholesalePrice?: number;
      bulkUnitName?: string;
      unitsPerBulk?: number;
      bulkCost?: number;
      // BLOCK: MICRO_RETAIL_PACK_ENGINE
      quickCode?: string;
      microRetailEnabled?: boolean;
      packPrice?: number;
      openPackUnits?: number;
      brazoName?: string;
      packsPerBrazo?: number;
      brazoPrice?: number;
      brazosPerBulto?: number;
      bulkSalePrice?: number;
      expirationDate?: string;
      qualityTier?: QualityTier;
      pinnedBestSeller?: boolean;
      // BLOCK: SMART_ADMIN_PROMO_ACTIONS
      promoActive?: boolean;
      originalSalePrice?: number;
      restockPaused?: boolean;
      restockPausedAtTs?: number;
    }
  ) => {
    try {
      if (!isSandbox && isCloud && firebaseUser) {
        await updateInventoryItemDetails(activeOwnerUid, item.id, patch);
      } else {
        await commitLocalOrSandbox((prev) => ({
          ...prev,
          inventory: prev.inventory.map((x) => {
            if (x.id !== item.id) return x;
            const next = { ...x };
            if (patch.salePrice !== undefined && patch.salePrice > 0) {
              next.salePrice = +patch.salePrice.toFixed(4);
            }
            if (patch.imageData !== undefined) {
              if (patch.imageData) next.imageData = patch.imageData.slice(0, 139500);
              else delete next.imageData;
            }
            if (patch.imageUrl !== undefined) {
              if (patch.imageUrl.trim()) next.imageUrl = truncate(patch.imageUrl.trim(), 500);
              else delete next.imageUrl;
            }
            if (patch.wholesalePrice !== undefined) {
              if (patch.wholesalePrice > 0) next.wholesalePrice = +patch.wholesalePrice.toFixed(4);
              else delete next.wholesalePrice;
            }
            // BLOCK: INVENTORY_BULK_CONFIG
            if (patch.bulkUnitName !== undefined) {
              if (patch.bulkUnitName.trim()) next.bulkUnitName = truncate(patch.bulkUnitName.trim(), 24);
              else delete next.bulkUnitName;
            }
            if (patch.unitsPerBulk !== undefined) {
              if (patch.unitsPerBulk > 1) next.unitsPerBulk = Math.min(10000, +patch.unitsPerBulk.toFixed(2));
              else delete next.unitsPerBulk;
            }
            if (patch.bulkCost !== undefined) {
              if (patch.bulkCost > 0) next.bulkCost = +patch.bulkCost.toFixed(4);
              else delete next.bulkCost;
            }
            // BLOCK: MICRO_RETAIL_PACK_ENGINE
            if (patch.quickCode !== undefined) {
              const cleanQc = normalizeQuickCode(patch.quickCode);
              if (cleanQc) next.quickCode = cleanQc;
              else delete next.quickCode;
            }
            if (patch.microRetailEnabled !== undefined) {
              if (patch.microRetailEnabled) next.microRetailEnabled = true;
              else {
                delete next.microRetailEnabled;
                delete next.openPackUnits;
              }
            }
            if (patch.packPrice !== undefined) {
              if (patch.packPrice > 0) next.packPrice = +patch.packPrice.toFixed(4);
              else delete next.packPrice;
            }
            if (patch.openPackUnits !== undefined) {
              if (patch.openPackUnits > 0 && next.quantity > 0) {
                next.openPackUnits = Math.min(next.quantity, +patch.openPackUnits.toFixed(3));
              } else {
                delete next.openPackUnits;
              }
            }
            if (patch.brazoName !== undefined) {
              if (patch.brazoName.trim()) next.brazoName = truncate(patch.brazoName.trim(), 24);
              else delete next.brazoName;
            }
            if (patch.packsPerBrazo !== undefined) {
              if (patch.packsPerBrazo > 1) next.packsPerBrazo = Math.min(10000, Math.round(patch.packsPerBrazo));
              else delete next.packsPerBrazo;
            }
            if (patch.brazoPrice !== undefined) {
              if (patch.brazoPrice > 0) next.brazoPrice = +patch.brazoPrice.toFixed(4);
              else delete next.brazoPrice;
            }
            if (patch.brazosPerBulto !== undefined) {
              if (patch.brazosPerBulto > 1) next.brazosPerBulto = Math.min(10000, Math.round(patch.brazosPerBulto));
              else delete next.brazosPerBulto;
            }
            if (patch.bulkSalePrice !== undefined) {
              if (patch.bulkSalePrice > 0) next.bulkSalePrice = +patch.bulkSalePrice.toFixed(4);
              else delete next.bulkSalePrice;
            }
            if (patch.expirationDate !== undefined) {
              if (patch.expirationDate.trim()) next.expirationDate = truncate(patch.expirationDate.trim(), 16);
              else delete next.expirationDate;
            }
            if (patch.qualityTier !== undefined) {
              const t = normalizeQualityTier(patch.qualityTier);
              if (t) next.qualityTier = t;
              else delete next.qualityTier;
            }
            if (patch.pinnedBestSeller !== undefined) {
              if (patch.pinnedBestSeller) next.pinnedBestSeller = true;
              else delete next.pinnedBestSeller;
            }
            // BLOCK: SMART_ADMIN_PROMO_ACTIONS
            if (patch.promoActive !== undefined) {
              if (patch.promoActive) next.promoActive = true;
              else {
                delete next.promoActive;
                delete next.originalSalePrice;
              }
            }
            if (patch.originalSalePrice !== undefined) {
              if (patch.originalSalePrice > 0) next.originalSalePrice = +patch.originalSalePrice.toFixed(4);
              else delete next.originalSalePrice;
            }
            if (patch.restockPaused !== undefined) {
              if (patch.restockPaused) next.restockPaused = true;
              else {
                delete next.restockPaused;
                delete next.restockPausedAtTs;
              }
            }
            if (patch.restockPausedAtTs !== undefined) {
              if (patch.restockPausedAtTs > 0) next.restockPausedAtTs = Math.round(patch.restockPausedAtTs);
              else delete next.restockPausedAtTs;
            }
            return next;
          }),
        }));
      }
      pushToast('success', `Ficha de ${item.name} actualizada`);
    } catch (err) {
      console.error(err);
      pushToast('error', 'No se pudo actualizar la ficha del producto');
      throw err;
    }
  };

  const handleAdjustItemQuantity = async (item: InventoryItem, delta: number) => {
    try {
      if (!isSandbox && isCloud && firebaseUser) {
        await adjustInventoryQuantity(activeOwnerUid, item, delta);
      } else {
        await commitLocalOrSandbox((prev) => ({
          ...prev,
          inventory: prev.inventory.map((x) => {
            if (x.id !== item.id) return x;
            if (x.microRetailEnabled && x.unitsPerPack && x.unitsPerPack > 1 && delta < 0) {
              const ded = deductMicroRetailStock({
                totalUnits: x.quantity,
                openPackUnits: x.openPackUnits,
                unitsPerPack: x.unitsPerPack,
                deductUnits: Math.abs(delta),
                preferSealed: false,
              });
              const nextInv = { ...x, quantity: ded.nextTotalUnits };
              if (ded.nextOpenPackUnits > 0) nextInv.openPackUnits = ded.nextOpenPackUnits;
              else delete nextInv.openPackUnits;
              return nextInv;
            }
            const nextQty = +(x.quantity + delta).toFixed(3);
            const nextInv = { ...x, quantity: nextQty };
            if (nextInv.openPackUnits !== undefined) {
              if (nextQty <= 0) delete nextInv.openPackUnits;
              else nextInv.openPackUnits = Math.min(nextQty, nextInv.openPackUnits);
            }
            return nextInv;
          }),
        }));
      }
    } catch (err) {
      console.error(err);
      pushToast('error', 'No se pudo ajustar el inventario');
      throw err;
    }
  };

  const handleRecordShrinkage = async (params: {
    item?: InventoryItem;
    productName: string;
    quantity: number;
    unit: UnitType;
    costUsd: number;
    reason: ShrinkageReason;
    notes?: string;
  }) => {
    if (!currentStaff) return;
    try {
      if (!isSandbox && isCloud && firebaseUser) {
        await recordShrinkageLog({
          uid: activeOwnerUid,
          ...params,
          staffName: currentStaff.name,
          staffShift: currentStaff.shift,
        });
      } else {
        const ns = nowStr();
        const ts = Date.now();
        const cleanQty = +Math.max(0.001, params.quantity).toFixed(3);
        const logRec: ShrinkageLog = {
          id: makeDocId('shk'),
          ownerId: 'local_device',
          ts,
          dateStr: ns.dt,
          timeStr: ns.tm,
          ...(params.item ? { productId: params.item.id } : {}),
          productName: truncate(params.productName.trim() || 'Producto', 100),
          quantity: cleanQty,
          unit: normalizeUnitType(params.unit),
          costUsd: +Math.max(0, params.costUsd).toFixed(2),
          reason: params.reason,
          ...(params.notes?.trim() ? { notes: truncate(params.notes.trim(), 300) } : {}),
          staffName: currentStaff.name,
          ...(currentStaff.shift ? { staffShift: currentStaff.shift } : {}),
        };
        await commitLocalOrSandbox((prev) => ({
          ...prev,
          inventory: params.item
            ? prev.inventory.map((x) => {
                if (x.id !== params.item!.id) return x;
                const fifo =
                  x.lots && x.lots.length > 0 ? deductFifoLots(x.lots, cleanQty) : null;
                const ded =
                  x.microRetailEnabled && x.unitsPerPack && x.unitsPerPack > 1
                    ? deductMicroRetailStock({
                        totalUnits: x.quantity,
                        openPackUnits: x.openPackUnits,
                        unitsPerPack: x.unitsPerPack,
                        deductUnits: cleanQty,
                        preferSealed: false,
                      })
                    : null;
                const nextQty = ded ? ded.nextTotalUnits : +(x.quantity - cleanQty).toFixed(3);
                const nextInvItem: InventoryItem = {
                  ...x,
                  quantity: nextQty,
                  ...(fifo ? { lots: fifo.nextLots } : {}),
                  ...(fifo
                    ? { expirationDate: fifo.earliestExpirationDate || undefined }
                    : {}),
                };
                if (ded) {
                  if (ded.nextOpenPackUnits > 0) nextInvItem.openPackUnits = ded.nextOpenPackUnits;
                  else delete nextInvItem.openPackUnits;
                }
                return nextInvItem;
              })
            : prev.inventory,
          shrinkageLogs: [logRec, ...(prev.shrinkageLogs || [])],
        }));
      }
      pushToast('warning', `Merma registrada: ${params.productName}`);
    } catch (err) {
      console.error(err);
      pushToast('error', 'No se pudo registrar la merma');
      throw err;
    }
  };

  const handleDeleteShrinkage = async (log: ShrinkageLog) => {
    try {
      if (!isSandbox && isCloud && firebaseUser) {
        await deleteShrinkageLog(activeOwnerUid, log.id);
      } else {
        await commitLocalOrSandbox((prev) => ({
          ...prev,
          shrinkageLogs: (prev.shrinkageLogs || []).filter((s) => s.id !== log.id),
        }));
      }
      pushToast('info', 'Registro de merma eliminado');
    } catch (err) {
      console.error(err);
      pushToast('error', 'No se pudo eliminar el registro de merma');
    }
  };

  // Block 4 Returnables handlers
  const handleCreateReturnable = async (params: {
    partyType: ReturnablePartyType;
    partyName: string;
    phone?: string;
    itemType: string;
    qtyLoaned: number;
    depositUsd?: number;
    notes?: string;
  }) => {
    try {
      if (!isSandbox && isCloud && firebaseUser) {
        await createReturnableLoan({
          uid: activeOwnerUid,
          ...params,
        });
      } else {
        const ns = nowStr();
        const rec: ReturnableLoan = {
          id: makeDocId('ret'),
          ownerId: 'local_device',
          partyType: params.partyType,
          partyName: truncate(params.partyName.trim() || 'Cliente', 80),
          ...(params.phone?.trim() ? { phone: truncate(params.phone.trim(), 32) } : {}),
          itemType: truncate(params.itemType.trim() || 'Envase / Cesta', 80),
          qtyLoaned: Math.max(1, Math.round(params.qtyLoaned)),
          qtyReturned: 0,
          ...(params.depositUsd && params.depositUsd > 0
            ? { depositUsd: +params.depositUsd.toFixed(2) }
            : {}),
          dateStr: ns.dt,
          ...(params.notes?.trim() ? { notes: truncate(params.notes.trim(), 240) } : {}),
          status: 'pending',
          ts: Date.now(),
        };
        await commitLocalOrSandbox((prev) => ({
          ...prev,
          returnables: [rec, ...(prev.returnables || [])],
        }));
      }
      pushToast('success', 'Préstamo de envases/cestas registrado');
    } catch (err) {
      console.error(err);
      pushToast('error', 'No se pudo registrar el préstamo retornable');
      throw err;
    }
  };

  const handleRecordReturnableReturn = async (loan: ReturnableLoan, addReturnedQty: number) => {
    try {
      if (!isSandbox && isCloud && firebaseUser) {
        await recordReturnableReturn(activeOwnerUid, loan, addReturnedQty);
      } else {
        const nextReturned = Math.min(
          loan.qtyLoaned,
          Math.max(0, loan.qtyReturned + Math.max(1, Math.round(addReturnedQty)))
        );
        const status: 'pending' | 'returned' =
          nextReturned >= loan.qtyLoaned ? 'returned' : 'pending';
        await commitLocalOrSandbox((prev) => ({
          ...prev,
          returnables: (prev.returnables || []).map((r) =>
            r.id === loan.id ? { ...r, qtyReturned: nextReturned, status } : r
          ),
        }));
      }
      pushToast('success', `Devolución registrada para ${loan.partyName}`);
    } catch (err) {
      console.error(err);
      pushToast('error', 'No se pudo registrar la devolución');
      throw err;
    }
  };

  const handleDeleteReturnable = async (id: string) => {
    try {
      if (!isSandbox && isCloud && firebaseUser) {
        await deleteReturnableLoan(activeOwnerUid, id);
      } else {
        await commitLocalOrSandbox((prev) => ({
          ...prev,
          returnables: (prev.returnables || []).filter((r) => r.id !== id),
        }));
      }
      pushToast('info', 'Registro de retornables eliminado');
    } catch (err) {
      console.error(err);
      pushToast('error', 'No se pudo eliminar el registro');
    }
  };

  // Block 5 Storefront, QR Orders, Couriers & Satisfaction Rating handlers
  const handleRateTransaction = async (txId: string, rating: number) => {
    const cleanRating = Math.min(5, Math.max(1, Math.round(rating)));
    try {
      if (!isSandbox && isCloud && firebaseUser) {
        await updateTransactionRating(activeOwnerUid, txId, cleanRating);
      } else {
        await commitLocalOrSandbox((prev) => ({
          ...prev,
          transactions: prev.transactions.map((t) =>
            t.id === txId ? { ...t, satisfactionRating: cleanRating } : t
          ),
        }));
      }
    } catch (err) {
      console.error(err);
      throw err;
    }
  };

  const handleSaveStorefrontSettings = async (nextSettings: StorefrontSettings) => {
    const encoded = encodeStorefrontSettings(nextSettings);
    try {
      if (!isSandbox && isCloud && firebaseUser) {
        await updateBusinessStorefrontData(activeOwnerUid, encoded);
      } else {
        await commitLocalOrSandbox((prev) => ({
          ...prev,
          business: prev.business
            ? { ...prev.business, storefrontData: encoded }
            : prev.business,
        }));
      }
    } catch (err) {
      console.error(err);
      pushToast('error', 'No se pudo guardar la configuración del catálogo público');
      throw err;
    }
  };

  const handleUpdateOrderStatus = async (
    order: StorefrontOrder,
    status: StorefrontOrderStatus,
    extra?: Partial<StorefrontOrder>
  ) => {
    try {
      if (!isSandbox && isCloud && firebaseUser) {
        await updateStorefrontOrder(activeOwnerUid, order.id, {
          status,
          ...(extra?.paymentStatus !== undefined ? { paymentStatus: extra.paymentStatus } : {}),
          ...(extra?.qrLocked !== undefined ? { qrLocked: extra.qrLocked } : {}),
          ...(extra?.courierId !== undefined ? { courierId: extra.courierId } : {}),
          ...(extra?.courierName !== undefined ? { courierName: extra.courierName } : {}),
          ...(extra?.courierPhone !== undefined ? { courierPhone: extra.courierPhone } : {}),
          ...(extra?.courierReconciled !== undefined
            ? { courierReconciled: extra.courierReconciled }
            : {}),
          ...(extra?.deliveredAtTs !== undefined ? { deliveredAtTs: extra.deliveredAtTs } : {}),
          ...(extra?.deliveredBy !== undefined ? { deliveredBy: extra.deliveredBy } : {}),
        });
      } else {
        await commitLocalOrSandbox((prev) => ({
          ...prev,
          orders: (prev.orders || []).map((o) =>
            o.id === order.id ? { ...o, ...extra, status } : o
          ),
        }));
      }
      pushToast('success', `Pedido ${order.orderCode} actualizado`);
    } catch (err) {
      console.error(err);
      pushToast('error', 'No se pudo actualizar el pedido');
      throw err;
    }
  };

  const handleConfirmQrPickup = async (order: StorefrontOrder, recordSaleInCaja: boolean) => {
    if (!currentStaff) return;
    const deliveredAtTs = Date.now();
    const deliveredBy = currentStaff.name;

    if (order.qrLocked || order.status === 'entregado') {
      pushToast('error', `QR ${order.orderCode} ya está bloqueado como entregado.`);
      return;
    }

    try {
      if (recordSaleInCaja) {
        const lines: CartLine[] = order.items.map((it) => {
          const inv = inventory.find((x) => x.id === it.productId);
          const unit: UnitType = inv?.unit || it.unit || 'Unid.';
          const qFmt = formatNum(it.qty, unitDecimalPlaces(it.qty, unit));
          return {
            productId: inv ? inv.id : 'unk',
            customName: inv ? '' : it.name,
            description: inv
              ? `${inv.name} (${qFmt} ${unit} x ${formatUsd(it.unitPrice)})`
              : `❓ ${it.name} (${qFmt} x ${formatUsd(it.unitPrice)})`,
            quantity: it.qty,
            unitPrice: it.unitPrice,
            subtotal: it.subtotal,
            unit,
            category: inv?.category,
          };
        });
        if (order.deliveryFeeUsd > 0) {
          lines.push({
            productId: 'c',
            customName: `Delivery (${order.deliveryZoneName || 'Zona'})`,
            description: `Delivery (${order.deliveryZoneName || 'Zona'})`,
            quantity: 1,
            unitPrice: order.deliveryFeeUsd,
            subtotal: order.deliveryFeeUsd,
            unit: 'Unid.',
          });
        }

        const invNo = generateInvoiceNo(deliveredAtTs);
        const effRate = activeRate > 0 ? activeRate : order.rateSnapshot || 1;
        const payments: PaymentEntry[] = [
          {
            method: 'Divisas ($)',
            currency: 'USD',
            enteredAmount: order.totalUsd,
            amountUsd: order.totalUsd,
            reference: order.orderCode,
          },
        ];
        const paySummary = formatPaymentSummary(payments);
        const fiscalProf = parseFiscalProfile(business?.fiscalData);
        const meta: InvoiceMetadata = {
          invoiceNo: invNo,
          controlNo: `${fiscalProf.controlPrefix || '00-'}${invNo}`,
          condition: 'Contado',
          ivaPercent: 0,
          subtotalUsd: order.totalUsd,
          ivaUsd: 0,
          receivedUsd: order.totalUsd,
          changeUsd: 0,
          clientPhone: order.customerPhone,
          clientAddress: order.deliveryAddress,
          lines: lines.map((l) => ({
            name: l.customName || l.description,
            category: l.category || 'Pedido QR',
            qty: l.quantity,
            unit: l.unit,
            unitPrice: l.unitPrice,
            subtotal: l.subtotal,
          })),
          payments,
        };
        const invData = encodeInvoiceMetadata(meta);

        if (!isSandbox && isCloud && firebaseUser) {
          await commitInvoice({
            uid: activeOwnerUid,
            lines,
            inventory,
            type: 'income',
            clientName: order.customerName,
            rate: effRate,
            staffName: currentStaff.name,
            staffShift: currentStaff.shift,
            ivaPercent: 0,
            invoiceNo: invNo,
            paymentSummary: paySummary,
            invoiceData: invData,
          });
        } else {
          const ns = nowStr();
          await commitLocalOrSandbox((prev) => {
            const res = applyLocalCartLines({
              snapshot: prev,
              lines,
              isSale: true,
              motivo: 'caja',
              staffName: currentStaff.name,
            });
            const newTx: Transaction = {
              id: makeDocId('tx'),
              ownerId: 'local_device',
              ts: deliveredAtTs,
              dateStr: ns.dt,
              timeStr: ns.tm,
              description: truncate(
                `👤 ${order.customerName} (${order.orderCode}): ${res.descriptions.join(', ')}`,
                1000
              ),
              amountUsd: order.totalUsd,
              amountBs: +(order.totalUsd * effRate).toFixed(2),
              profitUsd: res.totalProfit,
              rate: +effRate.toFixed(2),
              type: 'income',
              staffName: currentStaff.name,
              ...(currentStaff.shift ? { staffShift: currentStaff.shift } : {}),
              clientName: truncate(order.customerName, 80),
              invoiceNo: invNo,
              paymentSummary: truncate(paySummary, 300),
              invoiceData: truncate(invData, 8000),
            };
            return {
              ...prev,
              inventory: res.nextInventory,
              tasks: [...res.newTasks, ...prev.tasks],
              audits: [...res.newAudits, ...prev.audits],
              transactions: [newTx, ...prev.transactions],
            };
          });
        }
      }

      await handleUpdateOrderStatus(order, 'entregado', {
        paymentStatus: 'pagado',
        qrLocked: true,
        deliveredAtTs,
        deliveredBy,
      });
    } catch (err) {
      console.error(err);
      pushToast('error', 'No se pudo completar la entrega del pedido QR');
      throw err;
    }
  };

  const handleReconcileCourier = async (_courierId: string, orderIds: string[]) => {
    const idSet = new Set(orderIds);
    try {
      if (!isSandbox && isCloud && firebaseUser) {
        await Promise.all(
          orderIds.map((oid) =>
            updateStorefrontOrder(activeOwnerUid, oid, {
              courierReconciled: true,
              status: 'entregado',
              paymentStatus: 'pagado',
              qrLocked: true,
            })
          )
        );
      } else {
        await commitLocalOrSandbox((prev) => ({
          ...prev,
          orders: (prev.orders || []).map((o) =>
            idSet.has(o.id)
              ? {
                  ...o,
                  courierReconciled: true,
                  status: 'entregado',
                  paymentStatus: 'pagado',
                  qrLocked: true,
                }
              : o
          ),
        }));
      }
      pushToast('success', `Liquidación de motorizado completada (${orderIds.length} entregas)`);
    } catch (err) {
      console.error(err);
      pushToast('error', 'No se pudo liquidar la jornada del motorizado');
      throw err;
    }
  };

  const handleAddItemsToFiado = async (fiado: FiadoAccount, lines: CartLine[]) => {
    if (!currentStaff) return;
    try {
      if (!isSandbox && isCloud && firebaseUser) {
        const res = await addItemsToExistingFiado({
          uid: activeOwnerUid,
          fiadoId: fiado.id,
          lines,
          inventory,
          staffName: currentStaff.name,
        });
        pushToast(
          res.auditCount > 0 ? 'warning' : 'success',
          res.auditCount > 0
            ? `Artículos agregados a ${fiado.clientName} con alerta de stock`
            : `Artículos sumados a la cuenta de ${fiado.clientName}`
        );
      } else {
        let auditCount = 0;
        await commitLocalOrSandbox((prev) => {
          const res = applyLocalCartLines({
            snapshot: prev,
            lines,
            isSale: true,
            motivo: 'fiado',
            staffName: currentStaff.name,
          });
          auditCount = res.newAudits.length;
          return {
            ...prev,
            inventory: res.nextInventory,
            tasks: [...res.newTasks, ...prev.tasks],
            audits: [...res.newAudits, ...prev.audits],
            fiados: prev.fiados.map((f) =>
              f.id === fiado.id
                ? {
                    ...f,
                    description: truncate(
                      f.description
                        ? `${f.description}, ${res.descriptions.join(', ')}`
                        : res.descriptions.join(', '),
                      1000
                    ),
                    amountUsd: +(f.amountUsd + res.totalUsd).toFixed(2),
                    initialAmountUsd: +(
                      (f.initialAmountUsd || f.amountUsd + (f.paidUsd || 0)) + res.totalUsd
                    ).toFixed(2),
                    profitUsd: +(f.profitUsd + res.totalProfit).toFixed(2),
                  }
                : f
            ),
          };
        });
        pushToast(
          auditCount > 0 ? 'warning' : 'success',
          auditCount > 0
            ? `Artículos agregados a ${fiado.clientName} con alerta de stock`
            : `Artículos sumados a la cuenta de ${fiado.clientName}`
        );
      }
    } catch (err) {
      console.error(err);
      pushToast('error', 'No se pudieron sumar los artículos a la cuenta');
      throw err;
    }
  };

  const handlePayFiadoFromCaja = async (params: {
    fiado: FiadoAccount;
    amountUsd: number;
    paymentSummary: string;
    invoiceData: string;
    invoiceNo: string;
    receiptPhotoData?: string;
  }) => {
    if (!currentStaff || !business) return;
    const { fiado, amountUsd, paymentSummary, invoiceData, invoiceNo, receiptPhotoData } = params;
    try {
      if (!isSandbox && isCloud && firebaseUser) {
        await payFiado({
          uid: activeOwnerUid,
          fiado,
          amountPaidUsd: amountUsd,
          registerInCaja: true,
          rate: activeRate,
          staffName: currentStaff.name,
          staffShift: currentStaff.shift,
          invoiceNo,
          paymentSummary,
          invoiceData,
          receiptPhotoData,
        });
      } else {
        const remaining = +(fiado.amountUsd - amountUsd).toFixed(2);
        const ns = nowStr();
        const now = Date.now();
        await commitLocalOrSandbox((prev) => {
          const nextFiados =
            remaining <= 0
              ? prev.fiados.filter((x) => x.id !== fiado.id)
              : prev.fiados.map((x) =>
                  x.id === fiado.id
                    ? {
                        ...x,
                        amountUsd: remaining,
                        initialAmountUsd:
                          x.initialAmountUsd || +(x.amountUsd + (x.paidUsd || 0)).toFixed(2),
                        paidUsd: +((x.paidUsd || 0) + amountUsd).toFixed(2),
                      }
                    : x
                );
          const newTx: Transaction = {
            id: makeDocId('tx'),
            ownerId: 'local_device',
            ts: now,
            dateStr: ns.dt,
            timeStr: ns.tm,
            description: truncate(`Abono fiado: ${fiado.clientName}`, 1000),
            amountUsd: +amountUsd.toFixed(2),
            amountBs: +(amountUsd * activeRate).toFixed(2),
            profitUsd: 0,
            rate: +activeRate.toFixed(2),
            type: 'income',
            staffName: currentStaff.name,
            ...(currentStaff.shift ? { staffShift: currentStaff.shift } : {}),
            clientName: fiado.clientName,
            ...(invoiceNo ? { invoiceNo: truncate(invoiceNo, 32) } : {}),
            ...(paymentSummary ? { paymentSummary: truncate(paymentSummary, 300) } : {}),
            ...(invoiceData ? { invoiceData: truncate(invoiceData, 8000) } : {}),
            ...(receiptPhotoData ? { receiptPhotoData: receiptPhotoData.slice(0, 139500) } : {}),
          };
          return { ...prev, fiados: nextFiados, transactions: [newTx, ...prev.transactions] };
        });
      }
      pushToast('success', `Abono de ${formatUsd(amountUsd)} a ${fiado.clientName} cobrado en Caja`);
    } catch (err) {
      console.error(err);
      const msg = err instanceof Error && err.message ? err.message : 'No se pudo cobrar el abono';
      pushToast('error', msg);
      throw err;
    }
  };

  const handleCreateRouteLoadout = async (params: {
    routeLabel: string;
    items: RouteLoadoutItem[];
    notes?: string;
  }) => {
    if (!currentStaff) return;
    try {
      if (!isSandbox && isCloud && firebaseUser) {
        await createRouteLoadout({
          uid: activeOwnerUid,
          staff: currentStaff,
          routeLabel: params.routeLabel,
          items: params.items,
          notes: params.notes,
        });
      } else {
        const ns = nowStr();
        const totalLoadedUsd = +params.items
          .reduce((s, it) => s + it.loadedQty * it.salePrice, 0)
          .toFixed(2);
        const rec: RouteLoadout = {
          id: makeDocId('rlout'),
          ownerId: 'local_device',
          status: 'active',
          staffId: currentStaff.id,
          staffName: currentStaff.name,
          ...(currentStaff.shift ? { staffShift: currentStaff.shift } : {}),
          routeLabel: truncate(params.routeLabel.trim() || 'Ruta / Puesto del Día', 80),
          openedAtTs: Date.now(),
          openedDateStr: ns.dt,
          openedTimeStr: ns.tm,
          items: params.items,
          totalLoadedUsd,
          ...(params.notes ? { notes: truncate(params.notes.trim(), 300) } : {}),
        };
        await commitLocalOrSandbox((prev) => ({
          ...prev,
          routeLoadouts: [rec, ...(prev.routeLoadouts || [])],
        }));
      }
      pushToast('success', 'Carga del día iniciada');
    } catch (err) {
      console.error(err);
      pushToast('error', 'No se pudo iniciar la carga del día');
      throw err;
    }
  };

  const handleCloseRouteLoadout = async (params: {
    loadoutId: string;
    items: RouteLoadoutItem[];
    totalSoldUsd: number;
    totalReturnedUsd: number;
    cashCollectedUsd: number;
    notes?: string;
  }) => {
    try {
      if (!isSandbox && isCloud && firebaseUser) {
        await closeRouteLoadout({
          uid: activeOwnerUid,
          ...params,
        });
      } else {
        const ns = nowStr();
        const closedAtTs = Date.now();
        await commitLocalOrSandbox((prev) => ({
          ...prev,
          routeLoadouts: (prev.routeLoadouts || []).map((r) =>
            r.id === params.loadoutId
              ? {
                  ...r,
                  status: 'closed',
                  items: params.items,
                  closedAtTs,
                  closedDateStr: ns.dt,
                  closedTimeStr: ns.tm,
                  totalSoldUsd: +Math.max(0, params.totalSoldUsd).toFixed(2),
                  totalReturnedUsd: +Math.max(0, params.totalReturnedUsd).toFixed(2),
                  cashCollectedUsd: +Math.max(0, params.cashCollectedUsd).toFixed(2),
                  notes: truncate((params.notes || '').trim(), 300),
                }
              : r
          ),
        }));
      }
      pushToast('success', 'Liquidación de ruta guardada');
    } catch (err) {
      console.error(err);
      pushToast('error', 'No se pudo liquidar la ruta');
      throw err;
    }
  };

  const handleDeleteRouteLoadout = async (loadoutId: string) => {
    try {
      if (!isSandbox && isCloud && firebaseUser) {
        await deleteRouteLoadout(activeOwnerUid, loadoutId);
      } else {
        await commitLocalOrSandbox((prev) => ({
          ...prev,
          routeLoadouts: (prev.routeLoadouts || []).filter((r) => r.id !== loadoutId),
        }));
      }
      pushToast('info', 'Registro de ruta eliminado');
    } catch (err) {
      console.error(err);
      pushToast('error', 'No se pudo eliminar el registro');
    }
  };

  const handleConfirmRateUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentStaff) return;
    const nr = parseNum(newRateStr);
    if (!nr || nr <= 0) {
      pushToast('error', 'Ingresa una tasa válida mayor a 0');
      return;
    }
    const roundedNr = +nr.toFixed(2);
    if (Math.abs(roundedNr - activeRate) < 0.005) {
      setRateModalOpen(false);
      pushToast('info', 'La tasa ingresada es igual a la tasa actual');
      return;
    }

    try {
      if (!isSandbox && isCloud && firebaseUser) {
        await updateBusinessRate(activeOwnerUid, roundedNr);
        await logRateChange(
          activeOwnerUid,
          currentStaff.name,
          currentStaff.role === 'admin' ? 'Admin' : 'Cajero',
          roundedNr,
          'Actualización en turno',
          currentStaff.shift
        );
      } else {
        const ns = nowStr();
        const newLog: RateLog = {
          id: makeDocId('rl'),
          ownerId: 'local_device',
          dateStr: ns.dt,
          timeStr: ns.tm,
          staffName: currentStaff.name,
          staffRole: currentStaff.role === 'admin' ? 'Admin' : 'Cajero',
          ...(currentStaff.shift ? { staffShift: currentStaff.shift } : {}),
          rate: roundedNr,
          reason: 'Actualización en turno',
        };
        await commitLocalOrSandbox((prev) => ({
          ...prev,
          business: prev.business ? { ...prev.business, rate: roundedNr } : prev.business,
          rateLogs: [newLog, ...prev.rateLogs],
        }));
      }

      setRateModalOpen(false);
      pushToast('success', `Tasa actualizada a ${formatNum(roundedNr, 2)} Bs`);
    } catch (err) {
      console.error(err);
      pushToast('error', 'No se pudo actualizar la tasa');
    }
  };

  const handleConfirmDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingDelete || !business) return;
    if (pinInput !== business.masterPin) {
      pushToast('error', 'Clave maestra incorrecta');
      return;
    }

    try {
      if (!isSandbox && isCloud && firebaseUser) {
        if (pendingDelete.kind === 'tx') {
          await deleteTransaction(activeOwnerUid, pendingDelete.item.id);
        } else if (pendingDelete.kind === 'inv') {
          await deleteInventoryItem(activeOwnerUid, pendingDelete.item.id);
        } else if (pendingDelete.kind === 'fia') {
          await deleteFiado(activeOwnerUid, pendingDelete.item.id);
        }
      } else {
        await commitLocalOrSandbox((prev) => ({
          ...prev,
          transactions:
            pendingDelete.kind === 'tx'
              ? prev.transactions.filter((x) => x.id !== pendingDelete.item.id)
              : prev.transactions,
          inventory:
            pendingDelete.kind === 'inv'
              ? prev.inventory.filter((x) => x.id !== pendingDelete.item.id)
              : prev.inventory,
          fiados:
            pendingDelete.kind === 'fia'
              ? prev.fiados.filter((x) => x.id !== pendingDelete.item.id)
              : prev.fiados,
        }));
      }

      pushToast(
        'success',
        pendingDelete.kind === 'tx'
          ? 'Movimiento eliminado'
          : pendingDelete.kind === 'inv'
          ? 'Producto eliminado'
          : 'Cuenta fiada eliminada'
      );
      setPendingDelete(null);
      setPinInput('');
    } catch (err) {
      console.error(err);
      pushToast('error', 'No se pudo eliminar el registro');
    }
  };

  const handleConfirmAbono = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingFiado || !currentStaff || !business) return;
    const ab = parseMathQty(abonoStr);
    if (!ab || ab <= 0) {
      pushToast('error', 'Ingresa un monto válido en $');
      return;
    }
    if (ab > payingFiado.amountUsd + 0.01) {
      pushToast('error', 'El abono no puede superar la deuda pendiente');
      return;
    }

    const pmMeta = PAYMENT_METHODS.find((m) => m.id === abonoPayMethod) || PAYMENT_METHODS[0];
    const abonoPayments: PaymentEntry[] = abonoToCaja
      ? [
          {
            method: abonoPayMethod,
            currency: pmMeta.defaultCurrency,
            enteredAmount:
              pmMeta.defaultCurrency === 'VES'
                ? +(ab * activeRate).toFixed(2)
                : +ab.toFixed(2),
            amountUsd: +ab.toFixed(2),
            ...(abonoPayRef.trim() ? { reference: truncate(abonoPayRef.trim(), 24) } : {}),
          },
        ]
      : [];
    const abonoInvNo = abonoToCaja ? generateInvoiceNo(Date.now()) : '';
    const fiscalProf = parseFiscalProfile(business.fiscalData);
    const abonoMeta: InvoiceMetadata | null = abonoToCaja
      ? {
          invoiceNo: abonoInvNo,
          controlNo: `${fiscalProf.controlPrefix || '00-'}${abonoInvNo}`,
          condition: 'Contado',
          ivaPercent: 0,
          subtotalUsd: +ab.toFixed(2),
          ivaUsd: 0,
          receivedUsd: +ab.toFixed(2),
          changeUsd: 0,
          abonoFiadoId: payingFiado.id,
          lines: [
            {
              name: `Abono Fiado — ${payingFiado.clientName}`,
              category: 'Cobranza Fiados',
              qty: 1,
              unit: 'Unid.',
              unitPrice: +ab.toFixed(2),
              subtotal: +ab.toFixed(2),
            },
          ],
          payments: abonoPayments,
        }
      : null;
    const abonoPaySummary = abonoToCaja ? formatPaymentSummary(abonoPayments) : undefined;
    const abonoInvData = abonoMeta ? encodeInvoiceMetadata(abonoMeta) : undefined;

    try {
      if (!isSandbox && isCloud && firebaseUser) {
        await payFiado({
          uid: activeOwnerUid,
          fiado: payingFiado,
          amountPaidUsd: ab,
          registerInCaja: abonoToCaja,
          rate: activeRate,
          staffName: currentStaff.name,
          staffShift: currentStaff.shift,
          ...(abonoInvNo ? { invoiceNo: abonoInvNo } : {}),
          ...(abonoPaySummary ? { paymentSummary: abonoPaySummary } : {}),
          ...(abonoInvData ? { invoiceData: abonoInvData } : {}),
        });
      } else {
        const remaining = +(payingFiado.amountUsd - ab).toFixed(2);
        const ns = nowStr();
        const now = Date.now();
        await commitLocalOrSandbox((prev) => {
          const nextFiados =
            remaining <= 0
              ? prev.fiados.filter((x) => x.id !== payingFiado.id)
              : prev.fiados.map((x) =>
                  x.id === payingFiado.id
                    ? {
                        ...x,
                        amountUsd: remaining,
                        initialAmountUsd:
                          x.initialAmountUsd || +(x.amountUsd + (x.paidUsd || 0)).toFixed(2),
                        paidUsd: +((x.paidUsd || 0) + ab).toFixed(2),
                      }
                    : x
                );
          const nextTx = abonoToCaja
            ? [
                {
                  id: makeDocId('tx'),
                  ownerId: 'local_device',
                  ts: now,
                  dateStr: ns.dt,
                  timeStr: ns.tm,
                  description: truncate(`Abono fiado: ${payingFiado.clientName}`, 1000),
                  amountUsd: +ab.toFixed(2),
                  amountBs: +(ab * activeRate).toFixed(2),
                  profitUsd: 0,
                  rate: +activeRate.toFixed(2),
                  type: 'income' as TransactionType,
                  staffName: currentStaff.name,
                  ...(currentStaff.shift ? { staffShift: currentStaff.shift } : {}),
                  clientName: payingFiado.clientName,
                  ...(abonoInvNo ? { invoiceNo: truncate(abonoInvNo, 32) } : {}),
                  ...(abonoPaySummary ? { paymentSummary: truncate(abonoPaySummary, 300) } : {}),
                  ...(abonoInvData ? { invoiceData: truncate(abonoInvData, 8000) } : {}),
                },
                ...prev.transactions,
              ]
            : prev.transactions;
          return { ...prev, fiados: nextFiados, transactions: nextTx };
        });
      }

      setPayingFiado(null);
      setAbonoStr('');
      setAbonoPayRef('');
      pushToast('success', `Abono de ${formatUsd(ab)} registrado`);
    } catch (err) {
      console.error(err);
      const msg = err instanceof Error && err.message ? err.message : 'No se pudo registrar el abono';
      pushToast('error', msg);
    }
  };

  const isBooting = !authReady || !localLoaded;

  if (publicPreviewOpen || publicTiendaId) {
    const isLocalPublic =
      publicPreviewOpen || publicTiendaId === 'local' || (!isCloud && Boolean(publicTiendaId));
    const exitPublicView = () => {
      setPublicPreviewOpen(false);
      if (publicTiendaId) {
        setPublicTiendaId(null);
        try {
          window.history.replaceState({}, '', window.location.pathname);
        } catch {
          // ignore
        }
      }
    };

    if (isLocalPublic) {
      if (!localLoaded && publicTiendaId === 'local') {
        return (
          <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-600">
            Cargando catálogo…
          </div>
        );
      }
      const targetBiz = business || localSnapshot.business;
      const targetInv = inventory.length > 0 ? inventory : localSnapshot.inventory;
      const targetSf = parseStorefrontSettings(targetBiz?.storefrontData);
      const targetRate = targetBiz?.rate || activeRate || 1;
      return (
        <>
          <PublicStorefrontView
            businessName={targetBiz?.name || 'Mi Negocio Móvil'}
            logoData={targetBiz?.logoData}
            mascotName={targetBiz?.mascotName}
            mascotData={targetBiz?.mascotData}
            rate={targetRate}
            inventory={targetInv}
            settings={targetSf}
            onBackToApp={currentStaff || publicPreviewOpen ? exitPublicView : undefined}
            onSubmitOrder={async (params) => {
              const orderId = makeDocId('ped');
              const ns = nowStr();
              const createdAtTs = Date.now();
              const seq = Math.max(targetSf.nextOrderSeq || 101, 101 + ((orders.length || 0) % 8900));
              const orderCode = buildOrderCode(seq);
              const qrToken = buildOrderQrToken(orderCode, orderId);
              const subtotalUsd = +params.items.reduce((s, it) => s + it.subtotal, 0).toFixed(2);
              const zone =
                params.fulfillmentType === 'delivery' && params.deliveryZoneId
                  ? targetSf.deliveryZones.find((z) => z.id === params.deliveryZoneId)
                  : undefined;
              const deliveryFeeUsd =
                params.fulfillmentType === 'delivery' ? +(zone?.feeUsd || 0).toFixed(2) : 0;
              const totalUsd = +(subtotalUsd + deliveryFeeUsd).toFixed(2);
              const newOrder: StorefrontOrder = {
                id: orderId,
                ownerId: 'local_device',
                orderCode,
                qrToken,
                qrLocked: false,
                status: 'recibido',
                paymentStatus: 'pago_al_retirar',
                fulfillmentType: params.fulfillmentType,
                customerName: truncate(params.customerName.trim(), 80),
                customerPhone: truncate(params.customerPhone.trim(), 32),
                ...(params.fulfillmentType === 'delivery' && params.deliveryAddress?.trim()
                  ? { deliveryAddress: truncate(params.deliveryAddress.trim(), 240) }
                  : {}),
                ...(zone ? { deliveryZoneName: truncate(zone.name, 60) } : {}),
                deliveryFeeUsd,
                items: params.items,
                subtotalUsd,
                totalUsd,
                rateSnapshot: +targetRate.toFixed(2),
                createdAtTs,
                dateStr: ns.dt,
                timeStr: ns.tm,
                ...(params.notes?.trim() ? { notes: truncate(params.notes.trim(), 300) } : {}),
              };
              const nextSettingsEncoded = encodeStorefrontSettings({
                ...targetSf,
                nextOrderSeq: seq + 1,
              });
              await commitLocalOrSandbox((prev) => ({
                ...prev,
                business: prev.business
                  ? { ...prev.business, storefrontData: nextSettingsEncoded }
                  : prev.business,
                orders: [newOrder, ...(prev.orders || [])],
              }));
              pushToast('success', `Pedido ${orderCode} enviado a Caja`);
              return newOrder;
            }}
          />
          <ToastStack toasts={toasts} />
        </>
      );
    }

    if (publicStorefrontLoading) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-600">
          Cargando catálogo en línea…
        </div>
      );
    }
    if (publicStorefrontError || !publicStorefrontData) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
          <div className="max-w-sm w-full bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-3 shadow-sm">
            <h1 className="text-base font-bold text-slate-900">Catálogo no disponible</h1>
            <p className="text-xs text-slate-500">
              No pudimos encontrar el catálogo público solicitado o aún no ha sido sincronizado.
            </p>
            <button
              type="button"
              onClick={exitPublicView}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold"
            >
              Ir al sistema
            </button>
          </div>
        </div>
      );
    }

    return (
      <>
        <PublicStorefrontView
          businessName={publicStorefrontData.businessName}
          logoData={publicStorefrontData.logoData}
          mascotName={publicStorefrontData.mascotName}
          mascotData={publicStorefrontData.mascotData}
          rate={publicStorefrontData.rate}
          inventory={publicStorefrontData.inventory}
          settings={publicStorefrontData.settings}
          onBackToApp={currentStaff ? exitPublicView : undefined}
          onSubmitOrder={async (params) => {
            const created = await submitPublicStorefrontOrder({
              businessId: publicStorefrontData.businessId,
              ...params,
              rate: publicStorefrontData.rate,
              settings: publicStorefrontData.settings,
            });
            pushToast('success', `Pedido ${created.orderCode} registrado`);
            return created;
          }}
        />
        <ToastStack toasts={toasts} />
      </>
    );
  }

  if (!isBooting && (licenseBlocked || showVoluntaryActivation) && effectiveLicense) {
    return (
      <>
        <LicenseLockScreen
          mode={isCloud ? 'cloud' : 'local'}
          status={effectiveLicense.status}
          deviceCode={effectiveLicense.deviceCode}
          email={firebaseUser?.email}
          businessName={business?.name}
          remainingDays={remainingTrialDays}
          voluntary={!licenseBlocked && showVoluntaryActivation}
          paymentSettings={paymentSettings}
          myMessages={myDeveloperMessages}
          onDismissVoluntary={() => setShowVoluntaryActivation(false)}
          onLocalActivated={(nextState) => {
            setLocalLicense(nextState);
            setShowVoluntaryActivation(false);
          }}
          onRequestCloudActivation={
            isCloud && firebaseUser
              ? async (note, attachment?: MessageAttachmentPayload | null) => {
                  try {
                    const devCode = effectiveLicense.deviceCode || getOrCreateDeviceCode();
                    await sendDeveloperMessage({
                      senderUid: firebaseUser.uid,
                      senderEmail: firebaseUser.email || '',
                      businessName: business?.name || cloudLicense?.businessName || 'Mi Negocio Móvil',
                      senderName: currentStaff?.name || business?.name || 'Cliente',
                      deviceCode: devCode,
                      category: 'activacion',
                      message: note
                        ? `Solicito activación de licencia ($${licensePricing.currentPriceUsd}). Referencia / nota: ${note}`
                        : `Solicito activación de licencia completa ($${licensePricing.currentPriceUsd}). Código: ${devCode}`,
                      attachment,
                    });
                    pushToast('success', 'Solicitud enviada al desarrollador');
                  } catch (err) {
                    console.error(err);
                    pushToast('error', 'No se pudo enviar la solicitud. Revisa tu conexión.');
                    throw err;
                  }
                }
              : undefined
          }
          onOpenLegal={openLegal}
          onExitAccount={handleExitMode}
          onToast={pushToast}
        />
        <LegalModal
          open={legalOpen}
          initialTab={legalTab}
          onClose={() => setLegalOpen(false)}
        />
        <OfflineIndicator />
        <ToastStack toasts={toasts} />
      </>
    );
  }

  const showLogin =
    isBooting ||
    mode === 'none' ||
    (mode === 'cloud' && !firebaseUser) ||
    (mode === 'cloud' && cloudError) ||
    needsAdminSetup ||
    !currentStaff;

  if (showLogin) {
    return (
      <>
        <LoginView
          mode={mode}
          firebaseUser={firebaseUser}
          authLoading={isBooting}
          dataLoading={dataLoading}
          cloudError={cloudError}
          authErrorDetail={authErrorDetail}
          firebaseProjectId={firebaseProjectId}
          needsAdminSetup={needsAdminSetup}
          hasLocalWorkspace={hasLocalWorkspace}
          localCounts={{
            inv: localSnapshot.inventory.length,
            tx: localSnapshot.transactions.length,
            fi: localSnapshot.fiados.length,
            cust: (localSnapshot.customers || []).length,
          }}
          localMergeOffer={localMergeOffer}
          uploadingLocal={uploadingLocal}
          linkedBusinesses={linkedBusinesses}
          activeBusinessUid={activeBusinessUid}
          preferredStaffId={preferredStaffId}
          staff={staffList}
          businessName={business?.name || 'Mi Negocio Móvil'}
          logoData={business?.logoData}
          mascotData={business?.mascotData}
          savedRate={activeRate}
          drawerHandoffInfo={drawerHandoffInfo}
          recoveryData={business?.recoveryData}
          deviceCode={effectiveLicense?.deviceCode || getOrCreateDeviceCode()}
          onSelectCloudMode={handleSelectCloudMode}
          onSelectLocalMode={handleSelectLocalMode}
          onRetryCloudCheck={handleRetryCloudCheck}
          onSelectLinkedBusiness={handleSelectLinkedBusiness}
          onSwitchToOwnBusiness={handleSwitchToOwnBusiness}
          onUploadOrMergeLocal={handleUploadOrMergeLocal}
          onDismissLocalMerge={handleDismissLocalMerge}
          onExitMode={handleExitMode}
          onCreateAdminWorkspace={handleCreateAdminWorkspace}
          onStartShift={handleStartShift}
          onResetStaffPin={handleResetStaffPin}
          onOpenGuide={() => setGuideOpen(true)}
          onOpenLegal={openLegal}
          appUpdateStatus={appUpdateStatus}
          onCheckUpdate={handleManualCheckUpdate}
          onApplyUpdate={applyAppUpdate}
          onOpenUpdateGuide={() => {
            setUnseenBuildNotes(false);
            setUpdateGuideOpen(true);
          }}
          onError={(msg) => pushToast('error', msg)}
          onSuccess={(msg) => pushToast('success', msg)}
        />
        <GuideModal
          open={guideOpen}
          onClose={() => setGuideOpen(false)}
          canNavigateTabs={false}
          isAdmin={false}
          isCreator={false}
          onOpenUpdateGuide={() => {
            setUnseenBuildNotes(false);
            setUpdateGuideOpen(true);
          }}
        />
        <BlockAppUpdateGuideModal
          open={updateGuideOpen}
          onClose={() => setUpdateGuideOpen(false)}
          appUpdateStatus={appUpdateStatus}
          onCheckUpdate={handleManualCheckUpdate}
          onApplyUpdate={applyAppUpdate}
          canNavigateTabs={false}
        />
        <LegalModal
          open={legalOpen}
          initialTab={legalTab}
          onClose={() => setLegalOpen(false)}
        />
        <OfflineIndicator />
        <ToastStack toasts={toasts} />
      </>
    );
  }

  // Strictly enforce RBAC: Creator panel is visible only when signed in as Creator AND active role is admin
  const showCreatorTab = isCreatorUser && currentStaff.role === 'admin';
  const mobileTabCount =
    3 + (currentStaff.role === 'admin' ? 1 : 0) + (showCreatorTab ? 1 : 0);
  const mobileGridClass =
    mobileTabCount === 5
      ? 'grid-cols-5'
      : mobileTabCount === 4
      ? 'grid-cols-4'
      : 'grid-cols-3';

  return (
    /* // BLOCK: RESPONSIVE_VIEWPORT_SCALE */
    <div className={`${opMode === 'street' ? 'street-mode ' : ''}min-h-screen w-full max-w-full overflow-x-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)] pb-16 sm:pb-20 md:pb-8`}>
      {/* Top Bar Contract: Brand | Nav Links | Primary Actions (zero horizontal overflow on mobile) */}
      <header className="sticky top-0 z-30 theme-header backdrop-blur-md border-b border-[var(--border-subtle)]">
        <HolidayAccentStrip holidayId={effectiveHoliday} />
        <div className="max-w-6xl mx-auto px-2.5 sm:px-4 h-12 sm:h-14 flex items-center justify-between gap-1.5 sm:gap-4 min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1 sm:flex-initial">
            <BrandLogoBadge
              logoData={business?.logoData}
              businessName={business?.name || 'Mi Negocio Móvil'}
              sizeClass="w-7 h-7 sm:w-8 sm:h-8"
            />
            <h1 className="font-display text-sm sm:text-base font-extrabold tracking-tight text-[var(--text-primary)] whitespace-nowrap truncate max-w-[125px] min-[390px]:max-w-[155px] sm:max-w-[185px]">
              {business?.name || 'Mi Negocio Móvil'}
            </h1>
            <HolidayHeaderBadge holidayId={effectiveHoliday} />
          </div>

          <nav className="hidden md:flex items-center gap-5 text-sm font-medium">
            <button
              type="button"
              onClick={() => handleSelectTab('caja')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === 'caja'
                  ? 'border-[var(--accent-primary)] text-[var(--accent-text)] font-semibold'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Caja
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab('inv')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === 'inv'
                  ? 'border-[var(--accent-primary)] text-[var(--accent-text)] font-semibold'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Inventarios
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab('fia')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === 'fia'
                  ? 'border-[var(--accent-primary)] text-[var(--accent-text)] font-semibold'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Fiados
            </button>
            {currentStaff.role === 'admin' && (
              <button
                type="button"
                onClick={() => handleSelectTab('set')}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  activeTab === 'set'
                    ? 'border-[var(--accent-primary)] text-[var(--accent-text)] font-semibold'
                    : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Ajustes
              </button>
            )}
            {showCreatorTab && (
              <button
                type="button"
                onClick={() => handleSelectTab('creator')}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors inline-flex items-center gap-1.5 ${
                  activeTab === 'creator'
                    ? 'border-[var(--accent-primary)] text-[var(--accent-text)] font-semibold'
                    : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span>Licencias</span>
                {unreadCreatorMessages.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-md bg-amber-500 text-white text-[10px] font-bold leading-none">
                    {unreadCreatorMessages.length}
                  </span>
                )}
              </button>
            )}
          </nav>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0 relative">
            <button
              type="button"
              onClick={() => {
                setSupportInitialTab('message');
                setSupportModalOpen(true);
              }}
              title="Mensajes al desarrollador y referidos"
              className={`relative inline-flex items-center justify-center gap-1.5 min-h-[40px] min-w-[40px] sm:min-h-[38px] sm:min-w-0 px-2 sm:px-2.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                unreadClientMessages.length > 0
                  ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                  : 'theme-btn-outline'
              }`}
            >
              <MessageSquare className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-[var(--accent-text)]" />
              <span className="hidden sm:inline">Soporte</span>
              {unreadClientMessages.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-md bg-amber-500 text-white text-[10px] font-bold leading-none">
                  {unreadClientMessages.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setOwnCurrPin('');
                setOwnNextPin('');
                setOwnConfirmPin('');
                setChangePinModalOpen(true);
              }}
              title="Cambiar mi contraseña de acceso"
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[38px] px-2.5 py-1.5 rounded-lg border theme-btn-outline text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              <KeyRound className="w-3.5 h-3.5 text-emerald-500" />
              <span>Mi Clave</span>
            </button>

            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              title="Guía paso a paso"
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[38px] px-2.5 py-1.5 rounded-lg border theme-btn-outline text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5 text-[var(--accent-text)]" />
              <span>Guía</span>
            </button>

            <div className="hidden sm:block">
              <PWAInstallButton />
            </div>

            <PrivacyModeToggleButton privacyMode={privacyMode} onToggle={handleTogglePrivacy} />

            <button
              type="button"
              onClick={() => setRateConverterOpen(true)}
              title="Conversor rápido $ ↔ Bs y Tasa"
              aria-label="Abrir conversor de tasa y calculadora dólares a bolívares"
              className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[38px] px-2 sm:px-2.5 py-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-muted)] hover:bg-[var(--bg-hover)] text-right whitespace-nowrap shrink-0 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0 hidden min-[380px]:inline" />
              <span className="leading-tight">
                <span className="block text-[9px] uppercase font-bold tracking-wide text-[var(--text-muted)]">
                  Tasa BCV
                </span>
                <span className="block text-[11px] sm:text-xs font-extrabold font-mono-num text-emerald-600 dark:text-emerald-400">
                  {formatNum(activeRate, 2)} Bs/$
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={handleCloseShift}
              aria-label="Cerrar turno"
              title="Cerrar turno"
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-semibold text-red-600 hover:bg-red-50 whitespace-nowrap shrink-0 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Salir</span>
            </button>

            {/* Mobile compact menu (prevents horizontal overflow on narrow phones) */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Más opciones"
              className="sm:hidden inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-lg border theme-btn-outline transition-colors"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {mobileMenuOpen && (
              <>
                <div
                  className="sm:hidden fixed inset-0 z-40"
                  onClick={() => setMobileMenuOpen(false)}
                />
                {/* // BLOCK: MODE_SWITCHER & // BLOCK: MODE_LABEL_PUESTO_COMERCIAL */}
                <div className="sm:hidden absolute right-0 top-12 z-50 w-72 max-w-[calc(100vw-1.5rem)] theme-modal border rounded-xl shadow-lg p-1.5 space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      void handleChangeOpMode(opMode === 'street' ? 'store' : 'street');
                    }}
                    className="w-full min-h-[44px] px-3 rounded-lg flex items-center gap-2.5 text-left text-xs font-semibold text-[var(--accent-text)] hover:bg-[var(--bg-hover)]"
                  >
                    <Truck className="w-4 h-4 shrink-0" />
                    <span className="leading-snug">
                      {opMode === 'street'
                        ? 'Cambiar a Local / Negocio / Abasto'
                        : 'Cambiar a Ambulante / Ruta / Puesto Comercial'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setRateConverterOpen(true);
                    }}
                    className="w-full min-h-[44px] px-3 rounded-lg flex items-center gap-2.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  >
                    <ArrowLeftRight className="w-4 h-4 text-[var(--accent-text)]" />
                    <span>Conversor Rápido $ ↔ Bs</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setOwnCurrPin('');
                      setOwnNextPin('');
                      setOwnConfirmPin('');
                      setChangePinModalOpen(true);
                    }}
                    className="w-full min-h-[44px] px-3 rounded-lg flex items-center gap-2.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  >
                    <KeyRound className="w-4 h-4 text-emerald-500" />
                    <span>Cambiar Mi Clave</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setGuideOpen(true);
                    }}
                    className="w-full min-h-[44px] px-3 rounded-lg flex items-center gap-2.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  >
                    <BookOpen className="w-4 h-4 text-[var(--accent-text)]" />
                    <span>Abrir Guía</span>
                  </button>
                  <div className="px-1 py-0.5">
                    <PWAInstallButton />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setUnseenBuildNotes(false);
                      setUpdateGuideOpen(true);
                    }}
                    className="w-full min-h-[44px] px-3 rounded-lg flex items-center gap-2.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  >
                    <Download className="w-4 h-4 text-[var(--accent-text)]" />
                    <span>
                      {appUpdateStatus.updateAvailable
                        ? 'Guía: Actualizar App Ahora'
                        : 'Guía de Actualización y Novedades'}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={appUpdateStatus.checking || appUpdateStatus.applying}
                    onClick={() => {
                      setMobileMenuOpen(false);
                      void handleManualCheckUpdate();
                    }}
                    className="w-full min-h-[44px] px-3 rounded-lg flex items-center gap-2.5 text-xs font-semibold text-[var(--accent-text)] hover:bg-[var(--bg-hover)] disabled:opacity-50"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>
                      {appUpdateStatus.updateAvailable
                        ? 'Aplicar Actualización Directo'
                        : appUpdateStatus.checking
                        ? 'Buscando actualización…'
                        : 'Buscar Actualización'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCloseShift}
                    className="w-full min-h-[44px] px-3 rounded-lg flex items-center gap-2.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Cerrar Turno (Salir)</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {isSandbox && (
        <div className="bg-amber-500 text-slate-950 border-b border-amber-600/40">
          <div className="max-w-6xl mx-auto px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold flex items-center gap-1.5">
              <GraduationCap className="w-4 h-4 shrink-0" />
              <span>
                MODO CAPACITACIÓN / PRUEBA ACTIVO — Ventas y movimientos simulados (no modifican tu caja ni inventario real).
              </span>
            </span>
            <button
              type="button"
              onClick={() => handleToggleTrainingMode(false)}
              className="min-h-[34px] px-3 py-1 rounded-lg bg-slate-950 text-white font-bold hover:bg-slate-800 shrink-0 transition-colors"
            >
              Salir de Capacitación
            </button>
          </div>
        </div>
      )}

      {appUpdateStatus.updateAvailable && (
        <div className="bg-blue-600 text-white">
          <div className="max-w-6xl mx-auto px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium">
              Hay una nueva actualización lista para aplicar paso a paso (sin perder inventario ni ventas).
            </span>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setUnseenBuildNotes(false);
                  setUpdateGuideOpen(true);
                }}
                className="min-h-[34px] px-2.5 py-1 rounded-lg bg-blue-700/80 text-white border border-white/30 font-semibold hover:bg-blue-800 inline-flex items-center gap-1 shrink-0"
              >
                <span>Ver cambios y paso a paso</span>
              </button>
              <button
                type="button"
                disabled={appUpdateStatus.applying}
                onClick={() => void applyAppUpdate()}
                className="min-h-[34px] px-3 py-1 rounded-lg bg-white text-blue-700 font-bold hover:bg-blue-50 disabled:opacity-60 inline-flex items-center gap-1.5 shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{appUpdateStatus.applying ? 'Actualizando…' : 'Actualizar Ahora'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {!appUpdateStatus.updateAvailable && unseenBuildNotes && (
        <div className="bg-emerald-600 text-white">
          <div className="max-w-6xl mx-auto px-3 sm:px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium">
              Tu app se actualizó con nuevas mejoras (Guía de Ajustes, Tutor y Corrector de Datos).
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  markCurrentBuildNotesSeen(appUpdateStatus.currentBuildId);
                  setUnseenBuildNotes(false);
                  setUpdateGuideOpen(true);
                }}
                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-white text-emerald-800 font-bold hover:bg-emerald-50 shrink-0"
              >
                Ver qué cambió
              </button>
              <button
                type="button"
                onClick={() => {
                  markCurrentBuildNotesSeen(appUpdateStatus.currentBuildId);
                  setUnseenBuildNotes(false);
                }}
                className="min-h-[32px] px-2 py-1 rounded-lg text-white/90 hover:bg-emerald-700 text-[11px] font-semibold"
              >
                Ocultar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Contextual shift + [BLOCK 2: Mode Switcher] + trial info strip below header (// BLOCK: RESPONSIVE_VIEWPORT_SCALE) */}
      <div className="max-w-6xl mx-auto px-2.5 sm:px-4 pt-2 sm:pt-3 pb-1.5 sm:pb-2 flex flex-wrap items-center justify-between gap-2 sm:gap-2.5 text-xs text-slate-500 min-w-0">
        <div className="flex flex-wrap items-center gap-2 min-w-0 w-full sm:w-auto">
          <span className="min-w-0 break-words">
            Turno: <strong className="text-slate-800">{currentStaff.name}</strong> ·{' '}
            {currentStaff.role === 'admin' ? 'Administrador' : 'Cajero'} ·{' '}
            <span className="font-semibold text-blue-700">
              {getShiftShortLabel(currentStaff.shift)}
            </span>
            {isCloud && !isBusinessOwner ? ' · Portal Equipo Sincronizado' : ''}
          </span>
          <QuickModeToggle opMode={opMode} onChangeMode={(m) => void handleChangeOpMode(m)} />
          {(opMode === 'street' || activeRouteLoadout) && (
            <button
              type="button"
              onClick={() => setRouteModalOpen(true)}
              className={`inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 tap-feedback ${
                activeRouteLoadout
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-blue-50 border border-blue-200 text-blue-700 hover:bg-blue-100'
              }`}
            >
              <Truck className="w-3.5 h-3.5" />
              <span>{activeRouteLoadout ? 'Ruta Activa' : 'Carga del Día'}</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0 max-w-full">
          <button
            type="button"
            onClick={() => {
              setSupportInitialTab('referral');
              setSupportModalOpen(true);
            }}
            className="inline-flex items-center gap-1 text-blue-700 hover:underline font-semibold"
          >
            <Gift className="w-3.5 h-3.5" />
            <span>Recomendar App</span>
          </button>
          {!isCreatorUser && effectiveLicense && effectiveLicense.status === 'trial' && (
            <button
              type="button"
              onClick={() => setShowVoluntaryActivation(true)}
              className="inline-flex items-center gap-1 text-amber-700 hover:underline font-semibold"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>
                Prueba: {remainingTrialDays} {remainingTrialDays === 1 ? 'día' : 'días'} · Activar ($
                {licensePricing.currentPriceUsd}
                {licensePricing.isPromoActive ? ' Todo Incluido' : ''})
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setUnseenBuildNotes(false);
              setUpdateGuideOpen(true);
            }}
            className="hidden sm:inline-flex items-center gap-1 text-slate-600 hover:text-blue-700 hover:underline font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>
              {appUpdateStatus.updateAvailable ? 'Guía y Actualizar' : 'Novedades / Actualizar'}
            </span>
          </button>
          <span className="truncate max-w-full">
            {isCloud && firebaseUser
              ? privacyMode
                ? maskEmailForPrivacy(firebaseUser.email)
                : firebaseUser.email
              : 'Modo Sin Conexión (Este dispositivo)'}
          </span>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-2.5 sm:px-4 py-2 sm:py-3 min-w-0">
        <PWAInstallBanner />
        {/* // BLOCK: SMART_ADMIN_UI & // BLOCK: SMART_ADMIN_UPSELL_CARD & // BLOCK: TOWER_AI_BRANDING */}
        {(activeTab === 'caja' || activeTab === 'inv') &&
          (isSmartAdminUnlocked ? (
            <BlockSmartAdminCard
              businessName={business?.name || 'Mi Negocio Móvil'}
              rate={activeRate}
              isAdmin={currentStaff.role === 'admin'}
              privacyMode={privacyMode}
              collapsed={smartAdminHabits.assistantCollapsed}
              slowWindowDays={smartAdminHabits.slowWindowDays}
              hasDismissedInsights={Object.keys(smartAdminHabits.dismissedIds).length > 0}
              hasHabitEvents={smartAdminHabits.events.length > 0}
              report={smartAdminReport}
              inventory={inventory}
              combos={combos}
              onToggleCollapsed={handleToggleSmartAdminCollapsed}
              onChangeSlowWindowDays={handleChangeSmartAdminSlowDays}
              onDismissInsight={handleDismissSmartAdminInsight}
              onResetDismissed={handleResetSmartAdminDismissed}
              onResetHabits={handleResetSmartAdminHabits}
              onCreateComboFromSuggestion={(prefill) => {
                if (currentStaff.role !== 'admin') {
                  pushToast('warning', 'Solo un administrador puede crear o editar combos.');
                  return;
                }
                trackSmartAdminHabit('action', 'combos');
                setSmartComboModalState({ open: true, prefill });
              }}
              onSwitchMode={(nextMode) => void handleChangeOpMode(nextMode)}
              onGoToTab={handleSelectTab}
              onGoToInventarios={() => handleSelectTab('inv')}
              onOpenCombos={() => {
                if (currentStaff.role !== 'admin') {
                  pushToast('warning', 'Solo un administrador puede crear o editar combos.');
                  return;
                }
                trackSmartAdminHabit('action', 'combos');
                setSmartComboModalState({ open: true, prefill: null });
              }}
              onOpenRouteLoadout={() => {
                trackSmartAdminHabit('action', 'route_loadout');
                setRouteModalOpen(true);
              }}
              onTrackAction={(actionKey) => trackSmartAdminHabit('action', actionKey)}
              onApplyPromoDiscount={async (item, newSalePriceUsd, promoMeta) => {
                await handleUpdateItemDetails(item, {
                  salePrice: newSalePriceUsd,
                  promoActive: promoMeta?.promoActive ?? true,
                  originalSalePrice:
                    promoMeta?.promoActive === false
                      ? 0
                      : promoMeta?.originalSalePrice ?? item.originalSalePrice ?? item.salePrice,
                });
              }}
              onTogglePauseRestock={async (item, paused) => {
                await handleUpdateItemDetails(item, {
                  restockPaused: paused,
                  restockPausedAtTs: paused ? Date.now() : 0,
                });
              }}
              onUpdateItemDetails={handleUpdateItemDetails}
              onAdjustItemQuantity={handleAdjustItemQuantity}
              onOpenUpdateGuide={() => {
                setUnseenBuildNotes(false);
                setUpdateGuideOpen(true);
              }}
              openAuditorSignal={openAuditorSignal}
              onToast={pushToast}
            />
          ) : (
            <BlockSmartAdminUpsellCard
              businessName={business?.name || 'Mi Negocio Móvil'}
              deviceCode={effectiveLicense?.deviceCode || getOrCreateDeviceCode()}
              isLocalMode={!isCloud}
              isAdmin={currentStaff.role === 'admin'}
              collapsed={smartAdminHabits.assistantCollapsed}
              hasPendingRequest={hasPendingSmartAdminRequest}
              pricing={licensePricing}
              licenseStatus={effectiveLicense?.status}
              onToggleCollapsed={handleToggleSmartAdminCollapsed}
              onRequestViaMessages={() => {
                const devCode = effectiveLicense?.deviceCode || getOrCreateDeviceCode();
                const bizName = business?.name || 'Mi Negocio Móvil';
                const userIdent = firebaseUser?.email
                  ? `${currentStaff.name} (${firebaseUser.email})`
                  : currentStaff.name;
                setSupportPrefillDraft({
                  nonce: Date.now(),
                  category: 'activacion',
                  showPayments: true,
                  message: licensePricing.isPromoActive
                    ? `[${SMART_ADMIN_REQUEST_TAG}] Solicito activar TORRE IA dentro de la Oferta Primeras ${licensePricing.promoLimit} Cuentas ($${licensePricing.promoPriceUsd} USD TODO INCLUIDO: App + TORRE IA · quedan ${licensePricing.promoRemaining} cupos).\nNegocio: ${bizName}\nUsuario: ${userIdent}\nCódigo de cliente: ${devCode}\n\nRef / Comprobante de pago: `
                    : `[${SMART_ADMIN_REQUEST_TAG}] Solicito activar TORRE IA (Tu Administradora Inteligente) por $${SMART_ADMIN_PRICE_USD} USD adicionales (App $${licensePricing.regularPriceUsd} + TORRE IA $${SMART_ADMIN_PRICE_USD}).\nNegocio: ${bizName}\nUsuario: ${userIdent}\nCódigo de cliente: ${devCode}\n\nRef / Comprobante de pago: `,
                });
                setSupportInitialTab('message');
                setSupportModalOpen(true);
              }}
              onLocalSmartAdminActivated={(nextState) => setLocalLicense(nextState)}
              onToast={pushToast}
            />
          ))}
        {activeTab === 'caja' && (
          <CajaTab
            uid={activeOwnerUid}
            businessName={business?.name || 'Mi Negocio Móvil'}
            logoData={business?.logoData}
            mascotName={business?.mascotName}
            mascotData={business?.mascotData}
            mascotAlertData={business?.mascotAlertData}
            mascotActionData={business?.mascotActionData}
            mascotCelebrationData={business?.mascotCelebrationData}
            opMode={opMode}
            fiscalProfile={parseFiscalProfile(business?.fiscalData)}
            currentStaff={currentStaff}
            staffList={staffList}
            rate={activeRate}
            inventory={inventory}
            combos={combos}
            comboPerformanceById={
              isSmartAdminUnlocked ? smartAdminReport.comboPerformanceById : undefined
            }
            transactions={transactions}
            fiados={fiados}
            customers={customers}
            tasks={tasks}
            audits={audits}
            activeDrawerSession={activeDrawerSession}
            activeRouteLoadout={activeRouteLoadout}
            pendingPayablesCount={pendingPayablesCount}
            counterfeitBills={counterfeitBills}
            privacyMode={privacyMode}
            onOpenRouteLoadout={() => {
              trackSmartAdminHabit('action', 'route_loadout');
              setRouteModalOpen(true);
            }}
            onGoToInventarios={() => handleSelectTab('inv')}
            onGoToFiados={() => handleSelectTab('fia')}
            onSaveArqueo={handleSaveArqueo}
            onPayFiado={handlePayFiadoFromCaja}
            onAddCounterfeitBill={async ({ denomination, serial, notes }) => {
              try {
                if (!isSandbox && isCloud && firebaseUser) {
                  await createCounterfeitBill({
                    uid: activeOwnerUid,
                    denomination,
                    serial,
                    notes,
                    reportedBy: currentStaff.name,
                  });
                } else {
                  const ns = nowStr();
                  const rec: CounterfeitBillRecord = {
                    id: makeDocId('cb'),
                    ownerId: 'local_device',
                    denomination,
                    serial: truncate(serial.trim().toUpperCase(), 40),
                    ...(notes?.trim() ? { notes: truncate(notes.trim(), 240) } : {}),
                    reportedBy: truncate(currentStaff.name, 60),
                    ts: Date.now(),
                    dateStr: truncate(ns.dt, 24),
                  };
                  await commitLocalOrSandbox((prev) => ({
                    ...prev,
                    counterfeitBills: [rec, ...(prev.counterfeitBills || [])],
                  }));
                }
                pushToast('warning', `Serial sospechoso ${serial} ($${denomination}) guardado`);
              } catch (err) {
                console.error(err);
                pushToast('error', 'No se pudo registrar el billete sospechoso');
                throw err;
              }
            }}
            onDeleteCounterfeitBill={async (billId) => {
              if (currentStaff.role !== 'admin') {
                pushToast('error', 'Solo un administrador puede eliminar reportes de billetes.');
                return;
              }
              try {
                if (!isSandbox && isCloud && firebaseUser) {
                  await deleteCounterfeitBill(activeOwnerUid, billId);
                } else {
                  await commitLocalOrSandbox((prev) => ({
                    ...prev,
                    counterfeitBills: (prev.counterfeitBills || []).filter((b) => b.id !== billId),
                  }));
                }
                pushToast('info', 'Reporte de billete eliminado');
              } catch (err) {
                console.error(err);
                pushToast('error', 'No se pudo eliminar el reporte de billete');
              }
            }}
            onTriggerPanicAlert={async (note) => {
              try {
                if (!isSandbox && isCloud && firebaseUser) {
                  await recordSecurityPanicAudit({
                    uid: activeOwnerUid,
                    staffName: currentStaff.name,
                    note,
                  });
                } else {
                  const ns = nowStr();
                  const detail = note?.trim() ? ` — Detalle: ${note.trim()}` : '';
                  const au: InventoryAudit = {
                    id: makeDocId('au'),
                    ownerId: 'local_device',
                    dateTimeStr: truncate(`${ns.dt} ${ns.tm}`, 40),
                    message: truncate(
                      `[ALERTA SILENCIOSA DE MOSTRADOR] Activada por ${currentStaff.name}${detail}. Verificar caja y cámaras.`,
                      500
                    ),
                  };
                  await commitLocalOrSandbox((prev) => ({
                    ...prev,
                    audits: [au, ...prev.audits],
                  }));
                }
              } catch (err) {
                console.error(err);
                pushToast('error', 'No se pudo registrar el aviso silencioso');
                throw err;
              }
            }}
            onUpsertCustomer={async (params) => {
              await handleUpsertCustomer(params, true);
            }}
            onCommitInvoice={async ({
              lines,
              type,
              clientName,
              ivaPercent = 0,
              invoiceNo,
              paymentSummary,
              invoiceData,
              receiptPhotoData,
            }) => {
              try {
                if (!isSandbox && isCloud && firebaseUser) {
                  const res = await commitInvoice({
                    uid: activeOwnerUid,
                    lines,
                    inventory,
                    type,
                    clientName,
                    rate: activeRate,
                    staffName: currentStaff.name,
                    staffShift: currentStaff.shift,
                    ivaPercent,
                    invoiceNo,
                    paymentSummary,
                    invoiceData,
                    receiptPhotoData,
                  });
                  pushToast(
                    res.auditCount > 0 ? 'warning' : 'success',
                    res.auditCount > 0
                      ? 'Movimiento guardado con alerta de auditoría de stock'
                      : 'Movimiento registrado en Caja'
                  );
                  return res.transaction;
                } else {
                  let auditCount = 0;
                  let createdLocalTx: Transaction | null = null;
                  const now = Date.now();
                  const ns = nowStr();
                  const cleanClient = truncate(clientName.trim(), 80);
                  await commitLocalOrSandbox((prev) => {
                    const res = applyLocalCartLines({
                      snapshot: prev,
                      lines,
                      isSale: type === 'income',
                      motivo: 'caja',
                      staffName: currentStaff.name,
                    });
                    auditCount = res.newAudits.length;
                    const ivaUsd =
                      type === 'income' && ivaPercent > 0
                        ? +((res.totalUsd * ivaPercent) / 100).toFixed(2)
                        : 0;
                    const grandTotalUsd = +(res.totalUsd + ivaUsd).toFixed(2);
                    const newTx: Transaction = {
                      id: makeDocId('tx'),
                      ownerId: 'local_device',
                      ts: now,
                      dateStr: ns.dt,
                      timeStr: ns.tm,
                      description: truncate(
                        (cleanClient ? `👤 ${cleanClient}: ` : '') + res.descriptions.join(', '),
                        1000
                      ),
                      amountUsd: grandTotalUsd,
                      amountBs: +(grandTotalUsd * activeRate).toFixed(2),
                      profitUsd: res.totalProfit,
                      rate: +activeRate.toFixed(2),
                      type,
                      staffName: currentStaff.name,
                      ...(currentStaff.shift ? { staffShift: currentStaff.shift } : {}),
                      clientName: cleanClient,
                      ...(invoiceNo ? { invoiceNo: truncate(invoiceNo, 32) } : {}),
                      ...(paymentSummary ? { paymentSummary: truncate(paymentSummary, 300) } : {}),
                      ...(invoiceData ? { invoiceData: truncate(invoiceData, 8000) } : {}),
                      ...(receiptPhotoData
                        ? { receiptPhotoData: receiptPhotoData.slice(0, 139500) }
                        : {}),
                    };
                    createdLocalTx = newTx;
                    return {
                      ...prev,
                      inventory: res.nextInventory,
                      tasks: [...res.newTasks, ...prev.tasks],
                      audits: [...res.newAudits, ...prev.audits],
                      transactions: [newTx, ...prev.transactions],
                    };
                  });
                  pushToast(
                    auditCount > 0 ? 'warning' : 'success',
                    auditCount > 0
                      ? 'Movimiento guardado con alerta de auditoría de stock'
                      : 'Movimiento registrado en Caja'
                  );
                  return createdLocalTx;
                }
              } catch (err) {
                console.error(err);
                const msg =
                  err instanceof Error && err.message.startsWith('Stock insuficiente')
                    ? err.message
                    : 'No se pudo registrar el movimiento en Caja';
                pushToast('error', msg);
                throw err;
              }
            }}
            onRequestDeleteTx={(item) => {
              setPinInput('');
              setPendingDelete({ kind: 'tx', item });
            }}
            onAddTask={async (text) => {
              try {
                if (!isSandbox && isCloud && firebaseUser) {
                  await addTask(activeOwnerUid, text);
                } else {
                  const tk: RestockTask = {
                    id: makeDocId('tk'),
                    ownerId: 'local_device',
                    text: truncate(text.trim(), 300),
                    done: false,
                  };
                  await commitLocalOrSandbox((prev) => ({ ...prev, tasks: [tk, ...prev.tasks] }));
                }
                pushToast('success', 'Pendiente agregado');
              } catch (err) {
                console.error(err);
                pushToast('error', 'No se pudo agregar la tarea');
              }
            }}
            onToggleTask={async (task) => {
              try {
                if (!isSandbox && isCloud && firebaseUser) {
                  await toggleTask(activeOwnerUid, task);
                } else {
                  await commitLocalOrSandbox((prev) => ({
                    ...prev,
                    tasks: prev.tasks.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t)),
                  }));
                }
              } catch (err) {
                console.error(err);
                pushToast('error', 'No se pudo actualizar la tarea');
              }
            }}
            onDeleteTask={async (id) => {
              try {
                if (!isSandbox && isCloud && firebaseUser) {
                  await deleteTask(activeOwnerUid, id);
                } else {
                  await commitLocalOrSandbox((prev) => ({
                    ...prev,
                    tasks: prev.tasks.filter((t) => t.id !== id),
                  }));
                }
              } catch (err) {
                console.error(err);
                pushToast('error', 'No se pudo eliminar la tarea');
              }
            }}
            onResolveAudit={async (id, reason) => {
              try {
                if (!isSandbox && isCloud && firebaseUser) {
                  await resolveAudit(activeOwnerUid, id);
                } else {
                  await commitLocalOrSandbox((prev) => ({
                    ...prev,
                    audits: prev.audits.filter((a) => a.id !== id),
                  }));
                }
                pushToast('success', `Auditoría cerrada: ${reason}`);
              } catch (err) {
                console.error(err);
                pushToast('error', 'No se pudo cerrar la auditoría');
              }
            }}
            orders={orders}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onConfirmQrPickup={handleConfirmQrPickup}
            onRateTransaction={handleRateTransaction}
            onToast={pushToast}
          />
        )}

        {activeTab === 'inv' && (
          <InventariosTab
            currentStaff={currentStaff}
            isBusinessOwner={isBusinessOwner}
            businessName={business?.name || 'Mi Negocio Móvil'}
            mascotName={business?.mascotName}
            mascotData={business?.mascotData}
            mascotAlertData={business?.mascotAlertData}
            mascotActionData={business?.mascotActionData}
            mascotCelebrationData={business?.mascotCelebrationData}
            rate={activeRate}
            inventory={inventory}
            combos={combos}
            transactions={transactions}
            returnables={returnables}
            shrinkageLogs={shrinkageLogs}
            customCategories={customCategories}
            activeRouteLoadout={activeRouteLoadout}
            privacyMode={privacyMode}
            onOpenRouteLoadout={() => setRouteModalOpen(true)}
            onSaveCombo={handleSaveCombo}
            onToggleComboActive={handleToggleComboActive}
            onDeleteCombo={handleDeleteCombo}
            onSaveCustomCategories={async (next) => {
              const encoded = encodeCustomCategories(next);
              try {
                if (!isSandbox && isCloud && firebaseUser) {
                  await updateBusinessCustomCategories(activeOwnerUid, encoded);
                } else {
                  await commitLocalOrSandbox((prev) => ({
                    ...prev,
                    business: prev.business
                      ? { ...prev.business, customCategoriesData: encoded }
                      : prev.business,
                  }));
                }
                pushToast('success', 'Categorías actualizadas');
              } catch (err) {
                console.error(err);
                pushToast('error', 'No se pudieron actualizar las categorías');
                throw err;
              }
            }}
            onSaveInventory={async (params: {
              selectedId: string;
              category: CategoryType;
              newName: string;
              barcode?: string;
              quantityToAdd: number;
              unit: UnitType;
              salePrice: number;
              wholesalePrice?: number;
              unitCost: number;
              packName?: string;
              unitsPerPack?: number;
              packPrice?: number;
              // BLOCK: INVENTORY_BULK_CONFIG
              bulkUnitName?: string;
              unitsPerBulk?: number;
              bulkCost?: number;
              // BLOCK: MICRO_RETAIL_PACK_ENGINE
              quickCode?: string;
              microRetailEnabled?: boolean;
              openPackUnits?: number;
              brazoName?: string;
              packsPerBrazo?: number;
              brazoPrice?: number;
              brazosPerBulto?: number;
              bulkSalePrice?: number;
              imageData?: string;
              imageUrl?: string;
              expirationDate?: string;
              qualityTier?: QualityTier;
              pinnedBestSeller?: boolean;
              totalInvestment: number;
              recordAsExpense: boolean;
            }) => {
              try {
                if (!isSandbox && isCloud && firebaseUser) {
                  const res = await upsertInventoryItem({
                    uid: activeOwnerUid,
                    inventory,
                    ...params,
                    rate: activeRate,
                    staffName: currentStaff.name,
                    staffShift: currentStaff.shift,
                  });
                  if (res.prevQuantity !== null && res.prevQuantity < 0) {
                    const dec = unitDecimalPlaces(params.quantityToAdd, params.unit);
                    pushToast(
                      'info',
                      `Ajuste automático en ${res.productName}: Entraron ${formatNum(
                        params.quantityToAdd,
                        dec
                      )}, ya se habían vendido ${formatNum(
                        Math.abs(res.prevQuantity),
                        dec
                      )}. Stock actual: ${formatNum(res.newQuantity, dec)} ${params.unit}`
                    );
                  } else {
                    pushToast('success', `Inventario actualizado: ${res.productName}`);
                  }
                } else {
                  let prodName = '';
                  let prevQty: number | null = null;
                  let finalQty = +params.quantityToAdd.toFixed(3);
                  const cleanBarcode =
                    params.barcode !== undefined
                      ? truncate(params.barcode.trim(), 64)
                      : undefined;
                  const cleanQuickCode =
                    params.quickCode !== undefined ? normalizeQuickCode(params.quickCode) : undefined;
                  const cleanWholesale =
                    params.wholesalePrice !== undefined
                      ? Math.max(0, +params.wholesalePrice.toFixed(4))
                      : undefined;
                  const cleanPackName =
                    params.packName !== undefined ? truncate(params.packName.trim(), 24) : undefined;
                  const cleanUnitsPerPack =
                    params.unitsPerPack !== undefined
                      ? Math.max(0, Math.min(10000, +params.unitsPerPack.toFixed(2)))
                      : undefined;
                  const cleanPackPrice =
                    params.packPrice !== undefined ? Math.max(0, +params.packPrice.toFixed(4)) : undefined;
                  // BLOCK: INVENTORY_BULK_CONFIG
                  const cleanBulkUnitName =
                    params.bulkUnitName !== undefined ? truncate(params.bulkUnitName.trim(), 24) : undefined;
                  const cleanUnitsPerBulk =
                    params.unitsPerBulk !== undefined
                      ? Math.max(0, Math.min(10000, +params.unitsPerBulk.toFixed(2)))
                      : undefined;
                  const cleanBulkCost =
                    params.bulkCost !== undefined ? Math.max(0, +params.bulkCost.toFixed(4)) : undefined;
                  // BLOCK: MICRO_RETAIL_PACK_ENGINE
                  const cleanOpenPackUnits =
                    params.openPackUnits !== undefined
                      ? Math.max(0, Math.min(10000, +params.openPackUnits.toFixed(3)))
                      : undefined;
                  const cleanBrazoName =
                    params.brazoName !== undefined ? truncate(params.brazoName.trim(), 24) : undefined;
                  const cleanPacksPerBrazo =
                    params.packsPerBrazo !== undefined
                      ? Math.max(0, Math.min(10000, Math.round(params.packsPerBrazo)))
                      : undefined;
                  const cleanBrazoPrice =
                    params.brazoPrice !== undefined ? Math.max(0, +params.brazoPrice.toFixed(4)) : undefined;
                  const cleanBrazosPerBulto =
                    params.brazosPerBulto !== undefined
                      ? Math.max(0, Math.min(10000, Math.round(params.brazosPerBulto)))
                      : undefined;
                  const cleanBulkSalePrice =
                    params.bulkSalePrice !== undefined ? Math.max(0, +params.bulkSalePrice.toFixed(4)) : undefined;
                  const cleanImageData =
                    params.imageData !== undefined
                      ? params.imageData
                        ? params.imageData.slice(0, 139500)
                        : ''
                      : undefined;
                  const cleanImageUrl =
                    params.imageUrl !== undefined
                      ? params.imageUrl.trim()
                        ? truncate(params.imageUrl.trim(), 500)
                        : ''
                      : undefined;
                  const cleanExpDate =
                    params.expirationDate !== undefined
                      ? truncate(params.expirationDate.trim(), 16)
                      : undefined;
                  const cleanTier = normalizeQualityTier(params.qualityTier);
                  const nsNow = nowStr();
                  const nowTs = Date.now();

                  await commitLocalOrSandbox((prev) => {
                    const nextInv = [...prev.inventory];
                    let idx = -1;
                    if (params.selectedId !== 'new') {
                      idx = nextInv.findIndex((x) => x.id === params.selectedId);
                    } else {
                      const trimmed = params.newName.trim();
                      idx = nextInv.findIndex(
                        (x) =>
                          (cleanBarcode && x.barcode && x.barcode.toLowerCase() === cleanBarcode.toLowerCase()) ||
                          (cleanQuickCode && x.quickCode && x.quickCode.toLowerCase() === cleanQuickCode.toLowerCase()) ||
                          (x.name.toLowerCase() === trimmed.toLowerCase() &&
                            x.category === params.category &&
                            (cleanTier || '') === (x.qualityTier || ''))
                      );
                    }

                    if (idx > -1) {
                      const existingItem = nextInv[idx];
                      prodName = existingItem.name;
                      prevQty = existingItem.quantity;
                      finalQty = +(existingItem.quantity + params.quantityToAdd).toFixed(3);
                      const {
                        barcode: prevBc,
                        quickCode: prevQc,
                        wholesalePrice: prevWp,
                        packName: prevPk,
                        unitsPerPack: prevUpp,
                        packPrice: prevPkp,
                        bulkUnitName: prevBun,
                        unitsPerBulk: prevUpb,
                        bulkCost: prevBcst,
                        microRetailEnabled: prevMre,
                        openPackUnits: prevOpu,
                        brazoName: prevBn,
                        packsPerBrazo: prevPpb,
                        brazoPrice: prevBp,
                        brazosPerBulto: prevBpb,
                        bulkSalePrice: prevBsp,
                        imageData: prevImg,
                        imageUrl: prevImgu,
                        expirationDate: prevExp,
                        lots: prevLots,
                        qualityTier: prevTier,
                        pinnedBestSeller: prevPin,
                        ...restExisting
                      } = existingItem;
                      const nextBc = cleanBarcode !== undefined ? cleanBarcode : prevBc;
                      const nextQc = cleanQuickCode !== undefined ? cleanQuickCode : prevQc;
                      const nextWp = cleanWholesale !== undefined ? cleanWholesale : prevWp;
                      const nextPk = cleanPackName !== undefined ? cleanPackName : prevPk;
                      const nextUpp = cleanUnitsPerPack !== undefined ? cleanUnitsPerPack : prevUpp;
                      const nextPkp = cleanPackPrice !== undefined ? cleanPackPrice : prevPkp;
                      const nextBun = cleanBulkUnitName !== undefined ? cleanBulkUnitName : prevBun;
                      const nextUpb = cleanUnitsPerBulk !== undefined ? cleanUnitsPerBulk : prevUpb;
                      const nextBcst = cleanBulkCost !== undefined ? cleanBulkCost : prevBcst;
                      const nextMre =
                        params.microRetailEnabled !== undefined ? params.microRetailEnabled : prevMre;
                      const rawNextOpu =
                        cleanOpenPackUnits !== undefined ? cleanOpenPackUnits : prevOpu;
                      const nextOpu =
                        nextMre && rawNextOpu && rawNextOpu > 0 && finalQty > 0
                          ? Math.min(finalQty, rawNextOpu)
                          : undefined;
                      const nextBn = cleanBrazoName !== undefined ? cleanBrazoName : prevBn;
                      const nextPpb = cleanPacksPerBrazo !== undefined ? cleanPacksPerBrazo : prevPpb;
                      const nextBp = cleanBrazoPrice !== undefined ? cleanBrazoPrice : prevBp;
                      const nextBpb = cleanBrazosPerBulto !== undefined ? cleanBrazosPerBulto : prevBpb;
                      const nextBsp = cleanBulkSalePrice !== undefined ? cleanBulkSalePrice : prevBsp;
                      const nextImg = cleanImageData !== undefined ? cleanImageData : prevImg;
                      const nextImgu = cleanImageUrl !== undefined ? cleanImageUrl : prevImgu;
                      const nextTier = cleanTier !== undefined ? cleanTier : prevTier;
                      const nextPin =
                        params.pinnedBestSeller !== undefined ? params.pinnedBestSeller : prevPin;

                      let baseLots = prevLots || [];
                      if (baseLots.length === 0 && prevExp && existingItem.quantity > 0) {
                        baseLots = [
                          {
                            id: makeDocId('lot'),
                            qty: existingItem.quantity,
                            expirationDate: prevExp,
                            addedDateStr: nsNow.dt,
                          },
                        ];
                      }
                      let nextLots = baseLots;
                      let nextExp = cleanExpDate !== undefined ? cleanExpDate : prevExp;
                      if (params.quantityToAdd > 0 && (cleanExpDate || baseLots.length > 0)) {
                        const added = addFifoLot(baseLots, {
                          id: makeDocId('lot'),
                          qty: params.quantityToAdd,
                          expirationDate: cleanExpDate || '',
                          addedDateStr: nsNow.dt,
                          ...(params.unitCost > 0 ? { costUsd: +params.unitCost.toFixed(4) } : {}),
                        });
                        nextLots = added.nextLots;
                        if (added.earliestExpirationDate) nextExp = added.earliestExpirationDate;
                      }

                      nextInv[idx] = {
                        ...restExisting,
                        ...(nextBc ? { barcode: nextBc } : {}),
                        ...(nextQc ? { quickCode: nextQc } : {}),
                        ...(nextWp && nextWp > 0 ? { wholesalePrice: nextWp } : {}),
                        ...(nextPk && nextUpp && nextUpp > 1 ? { packName: nextPk } : {}),
                        ...(nextUpp && nextUpp > 1 ? { unitsPerPack: nextUpp } : {}),
                        ...(nextPkp && nextPkp > 0 && nextUpp && nextUpp > 1
                          ? { packPrice: nextPkp }
                          : {}),
                        ...(nextBun && nextUpb && nextUpb > 1 ? { bulkUnitName: nextBun } : {}),
                        ...(nextUpb && nextUpb > 1 ? { unitsPerBulk: nextUpb } : {}),
                        ...(nextBcst && nextBcst > 0 && nextUpb && nextUpb > 1
                          ? { bulkCost: nextBcst }
                          : {}),
                        ...(nextMre && nextUpp && nextUpp > 1 ? { microRetailEnabled: true } : {}),
                        ...(nextOpu && nextOpu > 0 ? { openPackUnits: nextOpu } : {}),
                        ...(nextBn && nextPpb && nextPpb > 1 ? { brazoName: nextBn } : {}),
                        ...(nextPpb && nextPpb > 1 ? { packsPerBrazo: nextPpb } : {}),
                        ...(nextBp && nextBp > 0 && nextPpb && nextPpb > 1 ? { brazoPrice: nextBp } : {}),
                        ...(nextBpb && nextBpb > 1 ? { brazosPerBulto: nextBpb } : {}),
                        ...(nextBsp && nextBsp > 0 ? { bulkSalePrice: nextBsp } : {}),
                        ...(nextImg ? { imageData: nextImg } : {}),
                        ...(nextImgu ? { imageUrl: nextImgu } : {}),
                        ...(nextExp ? { expirationDate: nextExp } : {}),
                        ...(nextLots.length > 0 ? { lots: nextLots } : {}),
                        ...(nextTier ? { qualityTier: nextTier } : {}),
                        ...(nextPin ? { pinnedBestSeller: true } : {}),
                        quantity: finalQty,
                        unit: params.unit,
                        salePrice:
                          params.salePrice > 0 ? +params.salePrice.toFixed(4) : existingItem.salePrice,
                        costPrice:
                          params.unitCost > 0 ? +params.unitCost.toFixed(4) : existingItem.costPrice,
                      };
                    } else {
                      const trimmed = params.newName.trim();
                      prodName = truncate(
                        trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase(),
                        100
                      );
                      const initialLots =
                        cleanExpDate && finalQty > 0
                          ? addFifoLot([], {
                              id: makeDocId('lot'),
                              qty: finalQty,
                              expirationDate: cleanExpDate,
                              addedDateStr: nsNow.dt,
                              ...(params.unitCost > 0 ? { costUsd: +params.unitCost.toFixed(4) } : {}),
                            }).nextLots
                          : [];
                      const isMre = Boolean(params.microRetailEnabled && cleanUnitsPerPack && cleanUnitsPerPack > 1);
                      nextInv.push({
                        id: makeDocId('inv'),
                        ownerId: 'local_device',
                        category: params.category,
                        name: prodName,
                        ...(cleanBarcode ? { barcode: cleanBarcode } : {}),
                        ...(cleanQuickCode ? { quickCode: cleanQuickCode } : {}),
                        ...(cleanWholesale && cleanWholesale > 0
                          ? { wholesalePrice: cleanWholesale }
                          : {}),
                        ...(cleanPackName && cleanUnitsPerPack && cleanUnitsPerPack > 1
                          ? { packName: cleanPackName }
                          : {}),
                        ...(cleanUnitsPerPack && cleanUnitsPerPack > 1
                          ? { unitsPerPack: cleanUnitsPerPack }
                          : {}),
                        ...(cleanPackPrice && cleanPackPrice > 0 && cleanUnitsPerPack && cleanUnitsPerPack > 1
                          ? { packPrice: cleanPackPrice }
                          : {}),
                        ...(cleanBulkUnitName && cleanUnitsPerBulk && cleanUnitsPerBulk > 1
                          ? { bulkUnitName: cleanBulkUnitName }
                          : {}),
                        ...(cleanUnitsPerBulk && cleanUnitsPerBulk > 1
                          ? { unitsPerBulk: cleanUnitsPerBulk }
                          : {}),
                        ...(cleanBulkCost && cleanBulkCost > 0 && cleanUnitsPerBulk && cleanUnitsPerBulk > 1
                          ? { bulkCost: cleanBulkCost }
                          : {}),
                        ...(isMre ? { microRetailEnabled: true } : {}),
                        ...(isMre && cleanOpenPackUnits && cleanOpenPackUnits > 0 && finalQty > 0
                          ? { openPackUnits: Math.min(finalQty, cleanOpenPackUnits) }
                          : {}),
                        ...(cleanBrazoName && cleanPacksPerBrazo && cleanPacksPerBrazo > 1
                          ? { brazoName: cleanBrazoName }
                          : {}),
                        ...(cleanPacksPerBrazo && cleanPacksPerBrazo > 1
                          ? { packsPerBrazo: cleanPacksPerBrazo }
                          : {}),
                        ...(cleanBrazoPrice && cleanBrazoPrice > 0 && cleanPacksPerBrazo && cleanPacksPerBrazo > 1
                          ? { brazoPrice: cleanBrazoPrice }
                          : {}),
                        ...(cleanBrazosPerBulto && cleanBrazosPerBulto > 1
                          ? { brazosPerBulto: cleanBrazosPerBulto }
                          : {}),
                        ...(cleanBulkSalePrice && cleanBulkSalePrice > 0
                          ? { bulkSalePrice: cleanBulkSalePrice }
                          : {}),
                        ...(cleanImageData ? { imageData: cleanImageData } : {}),
                        ...(cleanImageUrl ? { imageUrl: cleanImageUrl } : {}),
                        ...(cleanExpDate ? { expirationDate: cleanExpDate } : {}),
                        ...(initialLots.length > 0 ? { lots: initialLots } : {}),
                        ...(cleanTier ? { qualityTier: cleanTier } : {}),
                        createdAtTs: nowTs,
                        ...(params.pinnedBestSeller ? { pinnedBestSeller: true } : {}),
                        quantity: finalQty,
                        unit: params.unit,
                        salePrice: +params.salePrice.toFixed(4),
                        costPrice: +params.unitCost.toFixed(4),
                      });
                    }

                    let nextTx = prev.transactions;
                    if (params.recordAsExpense && params.totalInvestment > 0) {
                      const now = Date.now();
                      const ns = nowStr();
                      const dec = unitDecimalPlaces(params.quantityToAdd, params.unit);
                      nextTx = [
                        {
                          id: makeDocId('tx'),
                          ownerId: 'local_device',
                          ts: now,
                          dateStr: ns.dt,
                          timeStr: ns.tm,
                          description: truncate(
                            `Compra mercancía: ${prodName} (${formatNum(
                              params.quantityToAdd,
                              dec
                            )} ${params.unit})`,
                            1000
                          ),
                          amountUsd: +params.totalInvestment.toFixed(2),
                          amountBs: +(params.totalInvestment * activeRate).toFixed(2),
                          profitUsd: 0,
                          rate: +activeRate.toFixed(2),
                          type: 'expense',
                          staffName: currentStaff.name,
                          ...(currentStaff.shift ? { staffShift: currentStaff.shift } : {}),
                          clientName: '',
                        },
                        ...prev.transactions,
                      ];
                    }

                    return {
                      ...prev,
                      inventory: sortInventoryByCategoryAndName(nextInv),
                      transactions: nextTx,
                    };
                  });

                  if (prevQty !== null && prevQty < 0) {
                    const dec = unitDecimalPlaces(params.quantityToAdd, params.unit);
                    pushToast(
                      'info',
                      `Ajuste automático en ${prodName}: Entraron ${formatNum(
                        params.quantityToAdd,
                        dec
                      )}, ya se habían vendido ${formatNum(
                        Math.abs(prevQty),
                        dec
                      )}. Stock actual: ${formatNum(finalQty, dec)} ${params.unit}`
                    );
                  } else {
                    pushToast('success', `Inventario actualizado: ${prodName}`);
                  }
                }
              } catch (err) {
                console.error(err);
                pushToast('error', 'No se pudo guardar el producto en inventario');
                throw err;
              }
            }}
            onUpdateItemDetails={handleUpdateItemDetails}
            onRecordShrinkage={handleRecordShrinkage}
            onDeleteShrinkage={isBusinessOwner ? handleDeleteShrinkage : undefined}
            onCreateReturnable={handleCreateReturnable}
            onRecordReturnableReturn={handleRecordReturnableReturn}
            onDeleteReturnable={isBusinessOwner ? handleDeleteReturnable : undefined}
            onAdjustQuantity={handleAdjustItemQuantity}
            onRequestDeleteProduct={(item) => {
              setPinInput('');
              setPendingDelete({ kind: 'inv', item });
            }}
            onToast={pushToast}
          />
        )}

        {activeTab === 'fia' && (
          <FiadosTab
            businessName={business?.name || 'Mi Negocio Móvil'}
            logoData={business?.logoData}
            mascotName={business?.mascotName}
            mascotData={business?.mascotData}
            mascotAlertData={business?.mascotAlertData}
            mascotActionData={business?.mascotActionData}
            mascotCelebrationData={business?.mascotCelebrationData}
            currentStaff={currentStaff}
            rate={activeRate}
            inventory={inventory}
            fiados={fiados}
            customers={customers}
            payables={payables}
            orders={orders}
            transactions={transactions}
            storefrontSettings={storefrontSettings}
            storefrontUrl={storefrontUrl}
            onSaveStorefrontSettings={handleSaveStorefrontSettings}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onConfirmQrPickup={handleConfirmQrPickup}
            onReconcileCourier={handleReconcileCourier}
            onPayPayable={handlePayPayable}
            onCreatePayable={handleCreatePayable}
            onOpenPublicPreview={() => setPublicPreviewOpen(true)}
            onCommitFiado={async ({ lines, clientName, customerPhone, dueDate }) => {
              try {
                const cleanPhone = customerPhone?.trim() ? truncate(customerPhone.trim(), 32) : '';
                const cleanDue = dueDate?.trim() ? truncate(dueDate.trim(), 16) : '';
                if (!isSandbox && isCloud && firebaseUser) {
                  const res = await commitFiado({
                    uid: activeOwnerUid,
                    lines,
                    inventory,
                    clientName,
                    customerPhone: cleanPhone || undefined,
                    dueDate: cleanDue || undefined,
                    staffName: currentStaff.name,
                  });
                  pushToast(
                    res.auditCount > 0 ? 'warning' : 'success',
                    res.auditCount > 0
                      ? 'Fiado guardado con alerta de auditoría de stock'
                      : 'Cuenta fiada guardada'
                  );
                } else {
                  let auditCount = 0;
                  const ns = nowStr();
                  await commitLocalOrSandbox((prev) => {
                    const res = applyLocalCartLines({
                      snapshot: prev,
                      lines,
                      isSale: true,
                      motivo: 'fiado',
                      staffName: currentStaff.name,
                    });
                    auditCount = res.newAudits.length;
                    const newFiado: FiadoAccount = {
                      id: makeDocId('fi'),
                      ownerId: 'local_device',
                      dateStr: ns.dt,
                      ...(cleanDue ? { dueDate: cleanDue } : {}),
                      clientName: truncate(clientName.trim(), 80),
                      ...(cleanPhone ? { customerPhone: cleanPhone } : {}),
                      description: truncate(res.descriptions.join(', '), 1000),
                      amountUsd: res.totalUsd,
                      initialAmountUsd: res.totalUsd,
                      paidUsd: 0,
                      profitUsd: res.totalProfit,
                    };
                    return {
                      ...prev,
                      inventory: res.nextInventory,
                      tasks: [...res.newTasks, ...prev.tasks],
                      audits: [...res.newAudits, ...prev.audits],
                      fiados: [newFiado, ...prev.fiados],
                    };
                  });
                  pushToast(
                    auditCount > 0 ? 'warning' : 'success',
                    auditCount > 0
                      ? 'Fiado guardado con alerta de auditoría de stock'
                      : 'Cuenta fiada guardada'
                  );
                }
                if (cleanPhone && clientName.trim()) {
                  void handleUpsertCustomer({ name: clientName.trim(), phone: cleanPhone }, true).catch(() => {});
                }
              } catch (err) {
                console.error(err);
                pushToast('error', 'No se pudo guardar la cuenta fiada');
                throw err;
              }
            }}
            onAddItemsToFiado={handleAddItemsToFiado}
            onRequestPayFiado={(fiado) => {
              setPayingFiado(fiado);
              setAbonoStr(formatNum(fiado.amountUsd, 2));
              setAbonoToCaja(true);
              setAbonoPayRef('');
            }}
            onRequestDeleteFiado={(item) => {
              setPinInput('');
              setPendingDelete({ kind: 'fia', item });
            }}
            onToast={pushToast}
          />
        )}

        {activeTab === 'set' && currentStaff.role === 'admin' && business && (
          <AjustesTab
            businessName={business.name}
            logoData={business.logoData}
            mascotName={business.mascotName}
            mascotData={business.mascotData}
            mascotAlertData={business.mascotAlertData}
            mascotActionData={business.mascotActionData}
            mascotCelebrationData={business.mascotCelebrationData}
            opMode={opMode}
            onChangeOpMode={handleChangeOpMode}
            onSaveBranding={handleSaveBranding}
            themeId={effectiveThemeId}
            onChangeTheme={handleChangeTheme}
            holidayAuto={effectiveHolidayAuto}
            onToggleHolidayAuto={handleToggleHolidayAuto}
            holidayPreview={holidayPreview}
            onChangeHolidayPreview={handleChangeHolidayPreview}
            effectiveHoliday={effectiveHoliday}
            rate={activeRate}
            currentStaff={currentStaff}
            isLocalMode={!isCloud}
            isBusinessOwner={isBusinessOwner}
            firebaseEmail={firebaseUser?.email}
            deviceCode={effectiveLicense?.deviceCode || getOrCreateDeviceCode()}
            activatedCount={paymentSettings.activatedCount}
            masterPin={business.masterPin}
            recoveryData={business.recoveryData}
            fiscalData={business.fiscalData}
            rateLogs={rateLogs}
            staff={staffList}
            customers={customers}
            onUpsertCustomer={(params) => handleUpsertCustomer(params, false)}
            onDeleteCustomer={handleDeleteCustomer}
            payables={payables}
            onCreatePayable={handleCreatePayable}
            onPayPayable={handlePayPayable}
            onDeletePayable={handleDeletePayable}
            keepSessionOpen={keepSessionOpen}
            onToggleKeepSession={handleToggleKeepSession}
            appUpdateStatus={appUpdateStatus}
            onCheckUpdate={handleManualCheckUpdate}
            onApplyUpdate={applyAppUpdate}
            onOpenUpdateGuide={() => {
              setUnseenBuildNotes(false);
              setUpdateGuideOpen(true);
            }}
            onClearRateLogs={async (scope) => {
              const todayDt = nowStr().dt;
              const targetLogs =
                scope === 'all'
                  ? rateLogs
                  : rateLogs.filter((l) => l.dateStr !== todayDt);
              if (targetLogs.length === 0) {
                pushToast(
                  'info',
                  scope === 'all'
                    ? 'El historial ya está vacío.'
                    : 'No hay registros anteriores a hoy para limpiar.'
                );
                return 0;
              }
              try {
                if (!isSandbox && isCloud && firebaseUser) {
                  await deleteRateLogsByIds(
                    activeOwnerUid,
                    targetLogs.map((l) => l.id)
                  );
                } else {
                  await commitLocalOrSandbox((prev) => ({
                    ...prev,
                    rateLogs:
                      scope === 'all'
                        ? []
                        : prev.rateLogs.filter((l) => l.dateStr === todayDt),
                  }));
                }
                pushToast(
                  'success',
                  scope === 'all'
                    ? `Historial vaciado (${targetLogs.length} registros eliminados)`
                    : `Limpiados ${targetLogs.length} registros anteriores a hoy`
                );
                return targetLogs.length;
              } catch (err) {
                console.error(err);
                pushToast('error', 'No se pudo limpiar el historial');
                throw err;
              }
            }}
            onLinkLocalToCloud={async () => {
              if (isSandbox) {
                pushToast('warning', 'Sal del Modo Capacitación para vincular tu cuenta real.');
                return;
              }
              await handleLinkLocalWorkspaceFromAjustes();
            }}
            onChangeMasterPin={async (newPin) => {
              try {
                if (!isSandbox && isCloud && firebaseUser) {
                  await updateBusinessMasterPin(activeOwnerUid, newPin);
                } else {
                  await commitLocalOrSandbox((prev) => ({
                    ...prev,
                    business: prev.business
                      ? { ...prev.business, masterPin: truncate(newPin.trim(), 32) }
                      : prev.business,
                  }));
                }
                pushToast('success', 'Clave maestra actualizada');
              } catch (err) {
                console.error(err);
                pushToast('error', 'No se pudo actualizar la clave maestra');
              }
            }}
            onChangeStaffPin={async (staffId, newPin) => {
              await handleResetStaffPin({
                staffId,
                newPin,
                alsoResetMasterPin: false,
              });
              if (!isSandbox) pushToast('success', 'Contraseña de usuario actualizada');
            }}
            onUpdateRecoveryData={async (encoded) => {
              try {
                if (!isSandbox && isCloud && firebaseUser) {
                  await updateBusinessRecoveryData(activeOwnerUid, encoded);
                } else {
                  await commitLocalOrSandbox((prev) => ({
                    ...prev,
                    business: prev.business
                      ? { ...prev.business, recoveryData: truncate(encoded.trim(), 600) }
                      : prev.business,
                  }));
                }
                pushToast('success', 'Preguntas de seguridad actualizadas');
              } catch (err) {
                console.error(err);
                pushToast('error', 'No se pudieron actualizar las preguntas');
              }
            }}
            onUpdateFiscalData={async (encoded) => {
              try {
                if (!isSandbox && isCloud && firebaseUser) {
                  await updateBusinessFiscalData(activeOwnerUid, encoded);
                } else {
                  await commitLocalOrSandbox((prev) => ({
                    ...prev,
                    business: prev.business
                      ? { ...prev.business, fiscalData: truncate(encoded.trim(), 900) }
                      : prev.business,
                  }));
                }
                pushToast('success', 'Datos fiscales del negocio actualizados');
              } catch (err) {
                console.error(err);
                pushToast('error', 'No se pudieron actualizar los datos fiscales');
              }
            }}
            onCreateStaff={async (
              name: string,
              pin: string,
              role: StaffRole,
              linkedEmail?: string,
              shift: StaffShift = 'completo'
            ) => {
              if (isSandbox) {
                pushToast('warning', 'Sal del Modo Capacitación para crear usuarios reales.');
                return;
              }
              try {
                const cleanEmail = normalizeEmail(linkedEmail);
                const cleanShift = normalizeStaffShift(shift);
                if (isCloud && firebaseUser) {
                  await createStaffMember(
                    activeOwnerUid,
                    name,
                    pin,
                    role,
                    cleanEmail,
                    business.name,
                    cleanShift
                  );
                } else {
                  const newMember: StaffMember = {
                    id: makeDocId('st'),
                    ownerId: 'local_device',
                    name: truncate(name.trim(), 60),
                    pin: truncate(pin.trim(), 32),
                    role,
                    shift: cleanShift,
                    isOwner: false,
                    ...(cleanEmail ? { linkedEmail: cleanEmail } : {}),
                  };
                  await commitLocal((prev) => ({
                    ...prev,
                    staff: [...prev.staff, newMember],
                  }));
                }
                pushToast('success', `Usuario ${name} creado (${getShiftShortLabel(cleanShift)})`);
              } catch (err) {
                console.error(err);
                pushToast('error', 'No se pudo crear el usuario');
                throw err;
              }
            }}
            onUpdateStaff={async (
              staffMember: StaffMember,
              patch: { linkedEmail?: string; shift?: StaffShift; role?: StaffRole }
            ) => {
              if (isSandbox) {
                pushToast('warning', 'Sal del Modo Capacitación para editar usuarios reales.');
                return;
              }
              try {
                const cleanEmail =
                  patch.linkedEmail !== undefined ? normalizeEmail(patch.linkedEmail) : undefined;
                const nextShift = patch.shift ? normalizeStaffShift(patch.shift) : undefined;
                if (isCloud && firebaseUser) {
                  await updateStaffMember({
                    uid: activeOwnerUid,
                    businessName: business.name,
                    staff: staffMember,
                    ...(cleanEmail !== undefined ? { linkedEmail: cleanEmail } : {}),
                    ...(nextShift ? { shift: nextShift } : {}),
                    ...(patch.role ? { role: patch.role } : {}),
                  });
                } else {
                  await commitLocal((prev) => ({
                    ...prev,
                    staff: prev.staff.map((s) =>
                      s.id === staffMember.id
                        ? {
                            ...s,
                            ...(cleanEmail !== undefined ? { linkedEmail: cleanEmail } : {}),
                            ...(nextShift ? { shift: nextShift } : {}),
                            ...(patch.role ? { role: patch.role } : {}),
                          }
                        : s
                    ),
                  }));
                }
                if (nextShift) {
                  pushToast(
                    'success',
                    `${staffMember.name} asignado a ${getShiftShortLabel(nextShift)}`
                  );
                } else if (cleanEmail !== undefined) {
                  pushToast(
                    'success',
                    cleanEmail
                      ? `Correo ${cleanEmail} autorizado para ${staffMember.name}`
                      : `Acceso por correo quitado a ${staffMember.name}`
                  );
                } else {
                  pushToast('success', `Usuario ${staffMember.name} actualizado`);
                }
              } catch (err) {
                console.error(err);
                pushToast('error', 'No se pudo actualizar el usuario');
              }
            }}
            onDeleteStaff={async (staffId) => {
              if (isSandbox) {
                pushToast('warning', 'Sal del Modo Capacitación para eliminar usuarios reales.');
                return;
              }
              try {
                if (isCloud && firebaseUser) {
                  await deleteStaffMember(activeOwnerUid, staffId);
                } else {
                  await commitLocal((prev) => ({
                    ...prev,
                    staff: prev.staff.filter((s) => s.id !== staffId || s.isOwner),
                  }));
                }
                pushToast('success', 'Usuario eliminado');
              } catch (err) {
                console.error(err);
                pushToast('error', 'No se pudo eliminar el usuario');
              }
            }}
            onBuildBackup={() =>
              buildLegacyBackupPayload({
                transactions,
                tasks,
                inventory,
                audits,
                fiados,
                rateLogs,
                drawerSessions,
                routeLoadouts,
                customers,
                payables,
                shrinkageLogs,
                counterfeitBills,
                combos,
                rate: activeRate,
                masterPin: business.masterPin,
                staff: staffList,
                customCategoriesData: business.customCategoriesData,
                fiscalData: business.fiscalData,
              })
            }
            onBuildCsv={() => {
              const esc = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;
              const lines: string[] = [];
              lines.push(`"REPORTE COMERCIAL - ${business.name.replace(/"/g, '""')}","Tasa Actual: ${activeRate} Bs"`);
              lines.push('');
              lines.push('"=== MOVIMIENTOS DE CAJA ==="');
              lines.push('"Fecha","Hora","Tipo","Factura","Cliente","Monto USD","Monto Bs","Tasa","Ganancia USD","Pago","Responsable","Descripción"');
              for (const t of transactions) {
                lines.push(
                  [
                    esc(t.dateStr),
                    esc(t.timeStr),
                    esc(t.type === 'income' ? 'Ingreso' : 'Egreso'),
                    esc(t.invoiceNo || ''),
                    esc(t.clientName || ''),
                    t.amountUsd.toFixed(2),
                    t.amountBs.toFixed(2),
                    t.rate.toFixed(2),
                    t.profitUsd.toFixed(2),
                    esc(t.paymentSummary || ''),
                    esc(t.staffName),
                    esc(t.description),
                  ].join(',')
                );
              }
              lines.push('');
              lines.push('"=== INVENTARIO ACTUAL ==="');
              lines.push('"Categoría","Producto","Código de Barras","Existencia","Unidad","Costo USD","Precio Detal USD","Precio Mayor USD","Vencimiento"');
              for (const item of inventory) {
                lines.push(
                  [
                    esc(item.category),
                    esc(item.name),
                    esc(item.barcode || ''),
                    item.quantity,
                    esc(item.unit),
                    item.costPrice.toFixed(2),
                    item.salePrice.toFixed(2),
                    (item.wholesalePrice || 0).toFixed(2),
                    esc(item.expirationDate || ''),
                  ].join(',')
                );
              }
              lines.push('');
              lines.push('"=== CUENTAS POR COBRAR (FIADOS) ==="');
              lines.push('"Fecha","Cliente","Teléfono","Saldo USD","Ganancia Est. USD","Detalle"');
              for (const f of fiados) {
                lines.push(
                  [
                    esc(f.dateStr),
                    esc(f.clientName),
                    esc(f.customerPhone || ''),
                    f.amountUsd.toFixed(2),
                    f.profitUsd.toFixed(2),
                    esc(f.description),
                  ].join(',')
                );
              }
              if (payables.length > 0) {
                lines.push('');
                lines.push('"=== CUENTAS POR PAGAR ==="');
                lines.push('"Fecha","Proveedor","Factura","Total USD","Pagado USD","Vencimiento","Estado","Detalle"');
                for (const p of payables) {
                  lines.push(
                    [
                      esc(p.createdDateStr),
                      esc(p.supplierName),
                      esc(p.invoiceNo || ''),
                      p.amountUsd.toFixed(2),
                      p.paidUsd.toFixed(2),
                      esc(p.dueDate || ''),
                      esc(p.status),
                      esc(p.description),
                    ].join(',')
                  );
                }
              }
              return '\uFEFF' + lines.join('\n');
            }}
            onImportBackup={async (raw) => {
              if (isSandbox) {
                pushToast('warning', 'Sal del Modo Capacitación para restaurar un respaldo real.');
                return;
              }
              try {
                if (isCloud && firebaseUser) {
                  const count = await importBackupJson(activeOwnerUid, raw);
                  pushToast(
                    'success',
                    count > 0
                      ? `${count} registros nuevos importados a la nube`
                      : 'Sin registros nuevos (los datos ya existían)'
                  );
                } else {
                  let count = 0;
                  await commitLocal((prev) => {
                    const res = importLegacyBackupToLocal(prev, raw);
                    count = res.count;
                    return res.snapshot;
                  });
                  pushToast(
                    'success',
                    count > 0
                      ? `${count} registros nuevos restaurados en este dispositivo`
                      : 'Sin registros nuevos (los datos ya existían)'
                  );
                }
              } catch {
                pushToast('error', 'Código de respaldo inválido');
              }
            }}
            trainingMode={isSandbox}
            onToggleTrainingMode={handleToggleTrainingMode}
            onOpenLegal={openLegal}
            onToast={pushToast}
          />
        )}

        {activeTab === 'creator' && showCreatorTab && firebaseUser && (
          <CreatorPanelTab
            creatorUid={firebaseUser.uid}
            creatorEmail={firebaseUser.email}
            licenses={allLicenses}
            soldAccounts={soldAccounts}
            developerMessages={allDeveloperMessages}
            paymentSettings={paymentSettings}
            onPaymentSettingsSaved={setPaymentSettings}
            subView={creatorSubView}
            onChangeSubView={setCreatorSubView}
            smartAdminDevPreview={creatorSmartAdminPreview}
            onToggleSmartAdminDevPreview={handleToggleCreatorSmartAdminPreview}
            onOpenMarketingKit={onOpenMarketingKit}
            onToast={pushToast}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar (// BLOCK: RESPONSIVE_VIEWPORT_SCALE) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 theme-nav-bar backdrop-blur-md border-t border-[var(--border-subtle)] shadow-[0_-4px_20px_rgba(15,23,42,0.08)]">
        <div className={`grid ${mobileGridClass} h-14 sm:h-16 items-center`}>
          <button
            type="button"
            onClick={() => handleSelectTab('caja')}
            className={`relative flex flex-col items-center justify-center h-full min-w-0 px-0.5 text-[10px] font-semibold transition-colors ${
              activeTab === 'caja' ? 'text-[var(--accent-text)]' : 'text-[var(--text-secondary)]'
            }`}
          >
            {activeTab === 'caja' && (
              <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-[var(--accent-primary)]" />
            )}
            <CircleDollarSign className="w-[18px] h-[18px] sm:w-5 sm:h-5 mb-0.5 shrink-0" />
            <span className="truncate max-w-full leading-none">Caja</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectTab('inv')}
            className={`relative flex flex-col items-center justify-center h-full min-w-0 px-0.5 text-[10px] font-semibold transition-colors ${
              activeTab === 'inv' ? 'text-[var(--accent-text)]' : 'text-[var(--text-secondary)]'
            }`}
          >
            {activeTab === 'inv' && (
              <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-[var(--accent-primary)]" />
            )}
            <Package className="w-[18px] h-[18px] sm:w-5 sm:h-5 mb-0.5 shrink-0" />
            <span className="truncate max-w-full leading-none">Inventarios</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectTab('fia')}
            className={`relative flex flex-col items-center justify-center h-full min-w-0 px-0.5 text-[10px] font-semibold transition-colors ${
              activeTab === 'fia' ? 'text-[var(--accent-text)]' : 'text-[var(--text-secondary)]'
            }`}
          >
            {activeTab === 'fia' && (
              <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-[var(--accent-primary)]" />
            )}
            <Handshake className="w-[18px] h-[18px] sm:w-5 sm:h-5 mb-0.5 shrink-0" />
            <span className="truncate max-w-full leading-none">Fiados</span>
          </button>

          {currentStaff.role === 'admin' && (
            <button
              type="button"
              onClick={() => handleSelectTab('set')}
              className={`relative flex flex-col items-center justify-center h-full min-w-0 px-0.5 text-[10px] font-semibold transition-colors ${
                activeTab === 'set' ? 'text-[var(--accent-text)]' : 'text-[var(--text-secondary)]'
              }`}
            >
              {activeTab === 'set' && (
                <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-[var(--accent-primary)]" />
              )}
              <Settings className="w-[18px] h-[18px] sm:w-5 sm:h-5 mb-0.5 shrink-0" />
              <span className="truncate max-w-full leading-none">Ajustes</span>
            </button>
          )}

          {showCreatorTab && (
            <button
              type="button"
              onClick={() => handleSelectTab('creator')}
              className={`relative flex flex-col items-center justify-center h-full min-w-0 px-0.5 text-[10px] font-semibold transition-colors ${
                activeTab === 'creator' ? 'text-[var(--accent-text)]' : 'text-[var(--text-secondary)]'
              }`}
            >
              {activeTab === 'creator' && (
                <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-[var(--accent-primary)]" />
              )}
              <ShieldCheck className="w-[18px] h-[18px] sm:w-5 sm:h-5 mb-0.5 shrink-0" />
              <span className="truncate max-w-full leading-none">Licencias</span>
              {unreadCreatorMessages.length > 0 && (
                <span className="absolute top-1 right-1.5 sm:top-1.5 sm:right-3 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-white text-[9px] font-bold flex items-center justify-center">
                  {unreadCreatorMessages.length}
                </span>
              )}
            </button>
          )}
        </div>
      </nav>

      {/* Guide Modal */}
      <GuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        canNavigateTabs={true}
        isAdmin={currentStaff.role === 'admin'}
        isCreator={showCreatorTab}
        onNavigateTab={(tab) => setActiveTab(tab)}
        onOpenUpdateGuide={() => {
          setUnseenBuildNotes(false);
          setUpdateGuideOpen(true);
        }}
      />

      {/* // BLOCK: APP_UPDATE_GUIDE */}
      <BlockAppUpdateGuideModal
        open={updateGuideOpen}
        onClose={() => setUpdateGuideOpen(false)}
        appUpdateStatus={appUpdateStatus}
        onCheckUpdate={handleManualCheckUpdate}
        onApplyUpdate={applyAppUpdate}
        canNavigateTabs={true}
        onNavigateTab={(tab) => handleSelectTab(tab)}
        onOpenDataAuditor={
          isSmartAdminUnlocked
            ? () => {
                handleSelectTab('caja');
                setOpenAuditorSignal((n) => n + 1);
              }
            : undefined
        }
        dataIssuesCount={isSmartAdminUnlocked ? smartAdminReport.dataIssues.length : 0}
      />

      {/* Support & Referral Modal */}
      <SupportModal
        open={supportModalOpen}
        onClose={() => setSupportModalOpen(false)}
        initialTab={supportInitialTab}
        prefillDraft={supportPrefillDraft}
        mode={isCloud ? 'cloud' : 'local'}
        deviceCode={effectiveLicense?.deviceCode || getOrCreateDeviceCode()}
        businessName={business?.name || 'Mi Negocio Móvil'}
        senderName={currentStaff.name}
        senderEmail={firebaseUser?.email}
        paymentSettings={paymentSettings}
        myMessages={myDeveloperMessages}
        onSendMessage={async (cat, msg, attachment?: MessageAttachmentPayload | null) => {
          if (!firebaseUser) return;
          try {
            await sendDeveloperMessage({
              senderUid: firebaseUser.uid,
              senderEmail: firebaseUser.email || '',
              businessName: business?.name || 'Mi Negocio Móvil',
              senderName: currentStaff.name,
              deviceCode: effectiveLicense?.deviceCode || getOrCreateDeviceCode(),
              category: cat,
              message: msg,
              attachment,
            });
            pushToast('success', 'Mensaje enviado al desarrollador');
          } catch (err) {
            console.error(err);
            pushToast('error', 'No se pudo enviar el mensaje. Intenta de nuevo.');
            throw err;
          }
        }}
        onClientReplyOrRead={
          isCloud && firebaseUser
            ? async (msgId, nextStatus, replyText) => {
                try {
                  await clientUpdateCreatorMessage(msgId, {
                    status: nextStatus,
                    reply: replyText,
                  });
                } catch (err) {
                  console.error(err);
                  pushToast('error', 'No se pudo actualizar el mensaje');
                  throw err;
                }
              }
            : undefined
        }
        onToast={pushToast}
      />

      {/* Instant Unread Messages Notification Modal for Creator */}
      <Modal
        open={showCreatorTab && creatorAlertModalOpen && unreadCreatorMessages.length > 0}
        onClose={() => setCreatorAlertModalOpen(false)}
        title={`Mensajes Nuevos (${unreadCreatorMessages.length})`}
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl bg-amber-50 border border-amber-200 p-3.5">
            <BellRing className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <p className="text-xs text-amber-950 leading-relaxed">
              Tienes <strong>{unreadCreatorMessages.length}</strong>{' '}
              {unreadCreatorMessages.length === 1
                ? 'mensaje nuevo sin leer'
                : 'mensajes nuevos sin leer'}{' '}
              de clientes (solicitudes de licencia, consultas o sugerencias).
            </p>
          </div>

          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {unreadCreatorMessages.slice(0, 5).map((m) => (
              <div
                key={m.id}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-slate-900 truncate">{m.businessName}</strong>
                  <span className="text-[11px] font-semibold text-blue-700 shrink-0">
                    {m.category === 'activacion'
                      ? 'Activación'
                      : m.category === 'queja'
                      ? 'Queja'
                      : m.category === 'sugerencia'
                      ? 'Sugerencia'
                      : 'Consulta'}
                  </span>
                </div>
                <p className="text-slate-700 line-clamp-2">{m.message}</p>
                <p className="text-[10px] text-slate-400">
                  {m.senderName} · {m.dateTimeStr}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setCreatorAlertModalOpen(false)}
              className="min-h-[42px] rounded-xl border theme-btn-outline text-xs font-semibold transition-colors"
            >
              Ver después
            </button>
            <button
              type="button"
              onClick={() => {
                setCreatorAlertModalOpen(false);
                setActiveTab('creator');
                setCreatorSubView('messages');
              }}
              className="min-h-[42px] rounded-xl theme-btn-primary text-xs font-semibold transition-colors"
            >
              Abrir Mensajes Ahora
            </button>
          </div>
        </div>
      </Modal>

      {/* Modal: Cambiar Tasa */}
      <Modal
        open={rateModalOpen}
        onClose={() => setRateModalOpen(false)}
        title="Actualizar Tasa del Dólar"
      >
        <form onSubmit={handleConfirmRateUpdate} className="space-y-4">
          <p className="text-xs text-[var(--text-secondary)]">
            Tasa actual: <strong className="font-mono-num text-[var(--text-primary)]">{formatNum(activeRate, 2)} Bs</strong>
          </p>
          <input
            type="text"
            inputMode="decimal"
            value={newRateStr}
            onChange={(e) => setNewRateStr(e.target.value)}
            placeholder="Nueva tasa en Bs"
            autoFocus
            className="w-full min-h-[44px] px-3 py-2 rounded-xl border theme-input text-sm font-mono-num"
          />
          <button
            type="submit"
            className="w-full min-h-[44px] rounded-xl theme-btn-primary text-sm font-semibold transition-colors"
          >
            Guardar Nueva Tasa
          </button>
        </form>
      </Modal>

      {/* Modal: Clave Maestra para Eliminar */}
      <Modal
        open={!!pendingDelete}
        onClose={() => setPendingDelete(null)}
        title="Confirmar Eliminación"
      >
        <form onSubmit={handleConfirmDelete} className="space-y-4">
          <p className="text-xs text-[var(--text-secondary)]">
            Ingresa la clave maestra para eliminar este registro permanentemente.
          </p>
          <input
            type="password"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            placeholder="Clave maestra"
            autoFocus
            className="w-full min-h-[44px] px-3 py-2 rounded-xl border theme-input text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setPendingDelete(null)}
              className="min-h-[44px] rounded-xl border theme-btn-outline text-sm font-semibold transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 transition-colors"
            >
              Eliminar
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Abonar Fiado */}
      <Modal
        open={!!payingFiado}
        onClose={() => setPayingFiado(null)}
        title={`Abonar a ${payingFiado?.clientName || ''}`}
      >
        <form onSubmit={handleConfirmAbono} className="space-y-4">
          <p className="text-xs text-[var(--text-secondary)]">
            Saldo pendiente:{' '}
            <strong className="font-mono-num text-[var(--text-primary)]">
              {formatUsd(payingFiado?.amountUsd || 0)}
            </strong>
          </p>
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Monto que abonó el cliente ($)
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={abonoStr}
              onChange={(e) => setAbonoStr(e.target.value)}
              autoFocus
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border theme-input text-sm font-mono-num"
            />
          </div>
          <label className="flex items-center gap-2.5 text-xs font-medium text-[var(--text-primary)] cursor-pointer">
            <input
              type="checkbox"
              checked={abonoToCaja}
              onChange={(e) => setAbonoToCaja(e.target.checked)}
              className="w-4 h-4 rounded border-[var(--border-input)] accent-[var(--accent-primary)]"
            />
            <span>Registrar este abono como ingreso en la Caja de hoy</span>
          </label>
          {abonoToCaja && (() => {
            const dupAbonoRef = findDuplicateReference(transactions, abonoPayRef);
            return (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-muted)] p-3 space-y-2">
                <p className="text-[11px] font-bold text-[var(--text-primary)]">Método de pago</p>
                <div className="flex flex-wrap gap-1.5">
                  {PAYMENT_METHODS.map((pm) => (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setAbonoPayMethod(pm.id)}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                        abonoPayMethod === pm.id
                          ? 'theme-pill-active border-[var(--accent-primary)]'
                          : 'theme-btn-outline'
                      }`}
                    >
                      {pm.shortLabel}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={abonoPayRef}
                  onChange={(e) => setAbonoPayRef(e.target.value)}
                  maxLength={24}
                  placeholder="N° Referencia (opcional)"
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border theme-input text-xs"
                />
                {dupAbonoRef && (
                  <p className="rounded-lg bg-amber-100 border border-amber-300 px-2.5 py-1.5 text-[11px] text-amber-900">
                    Referencia repetida ({abonoPayRef.trim()}): ya usada el {dupAbonoRef.dateStr} (
                    {formatUsd(dupAbonoRef.amountUsd)}).
                  </p>
                )}
              </div>
            );
          })()}
          <button
            type="submit"
            className="w-full min-h-[44px] rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors"
          >
            Confirmar Abono
          </button>
        </form>
      </Modal>

      {/* Modal: Cambiar Mi Contraseña de Acceso */}
      <Modal
        open={changePinModalOpen}
        onClose={() => setChangePinModalOpen(false)}
        title={`Cambiar Clave (${currentStaff.name})`}
      >
        <form onSubmit={handleConfirmChangeOwnPin} className="space-y-3.5">
          <p className="text-xs text-[var(--text-secondary)]">
            Cambia tu contraseña de inicio de turno en cualquier momento.
          </p>
          <input
            type="password"
            value={ownCurrPin}
            onChange={(e) => setOwnCurrPin(e.target.value)}
            placeholder="Contraseña actual"
            autoFocus
            className="w-full min-h-[44px] px-3 py-2 rounded-xl border theme-input text-sm"
          />
          <input
            type="password"
            value={ownNextPin}
            onChange={(e) => setOwnNextPin(e.target.value)}
            placeholder="Nueva contraseña"
            className="w-full min-h-[44px] px-3 py-2 rounded-xl border theme-input text-sm"
          />
          <input
            type="password"
            value={ownConfirmPin}
            onChange={(e) => setOwnConfirmPin(e.target.value)}
            placeholder="Confirmar nueva contraseña"
            className="w-full min-h-[44px] px-3 py-2 rounded-xl border theme-input text-sm"
          />
          <button
            type="submit"
            className="w-full min-h-[44px] rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors"
          >
            Guardar Nueva Contraseña
          </button>
        </form>
      </Modal>

      <Block4RouteLoadoutModal
        open={routeModalOpen}
        onClose={() => setRouteModalOpen(false)}
        inventory={inventory}
        transactions={transactions}
        rate={activeRate}
        currentStaff={currentStaff}
        routeLoadouts={routeLoadouts}
        onCreateLoadout={handleCreateRouteLoadout}
        onCloseLoadout={handleCloseRouteLoadout}
        onDeleteLoadout={isBusinessOwner ? handleDeleteRouteLoadout : undefined}
        onToast={pushToast}
      />

      <CurrencyRateConverterModal
        open={rateConverterOpen}
        rate={activeRate}
        isAdmin={currentStaff.role === 'admin'}
        onClose={() => setRateConverterOpen(false)}
        onOpenUpdateRate={() => {
          setNewRateStr(activeRate > 0 ? formatNum(activeRate, 2) : '');
          setRateModalOpen(true);
        }}
      />

      {/* // BLOCK: SMART_ADMIN_UI — quick prefilled Combo creator from suggestions */}
      {smartComboModalState.open && (
        <Block4CombosPanel
          open={smartComboModalState.open}
          rate={activeRate}
          isAdmin={currentStaff.role === 'admin'}
          inventory={inventory}
          combos={combos}
          initialDraft={smartComboModalState.prefill}
          onSaveCombo={async (params) => {
            await handleSaveCombo(params);
            setSmartComboModalState({ open: false, prefill: null });
          }}
          onToggleComboActive={handleToggleComboActive}
          onDeleteCombo={handleDeleteCombo}
          onClose={() => setSmartComboModalState({ open: false, prefill: null })}
          onToast={pushToast}
        />
      )}

      <LegalModal
        open={legalOpen}
        initialTab={legalTab}
        onClose={() => setLegalOpen(false)}
      />

      <OfflineIndicator />
      <ToastStack toasts={toasts} />
    </div>
  );
}

const ToastStack: React.FC<{ toasts: ToastMessage[] }> = ({ toasts }) => {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed top-16 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] sm:w-auto pointer-events-none">
      {toasts.map((t) => {
        const tone =
          t.type === 'error'
            ? 'bg-red-600 text-white'
            : t.type === 'warning'
            ? 'bg-amber-600 text-white'
            : t.type === 'info'
            ? 'bg-slate-900 text-white'
            : 'bg-emerald-600 text-white';
        return (
          <div
            key={t.id}
            className={`px-4 py-2.5 rounded-xl text-xs font-semibold shadow-lg pointer-events-auto ${tone}`}
          >
            {t.text}
          </div>
        );
      })}
    </div>
  );
};

export default function App() {
  const [marketingKitOpen, setMarketingKitOpen] = useState<boolean>(() => {
    try {
      return new URLSearchParams(window.location.search).get('kit') === 'video';
    } catch {
      return false;
    }
  });

  const handleOpenMarketingKit = useCallback(() => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('kit', 'video');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
    setMarketingKitOpen(true);
  }, []);

  const handleExitMarketingKit = useCallback(() => {
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('kit')) {
        url.searchParams.delete('kit');
        window.history.replaceState({}, '', url.toString());
      }
    } catch {
      // ignore
    }
    setMarketingKitOpen(false);
  }, []);

  if (marketingKitOpen) {
    return <MarketingKitView onExit={handleExitMarketingKit} />;
  }

  return <MainApp onOpenMarketingKit={handleOpenMarketingKit} />;
}
