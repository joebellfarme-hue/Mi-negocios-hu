import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BellRing,
  Bot,
  Calculator,
  Check,
  CheckCircle2,
  Cigarette,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Maximize2,
  MessageCircle,
  Minimize2,
  Moon,
  Package,
  Scale,
  Send,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Sun,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';

interface MarketingKitViewProps {
  onExit: () => void;
}

type KitScreenId = 1 | 2 | 3 | 4 | 5;
type KitTheme = 'claro' | 'oscuro';

interface ScreenMeta {
  id: KitScreenId;
  shortTitle: string;
  sceneTime: string;
  subtitle: string;
}

const SCREENS: ScreenMeta[] = [
  {
    id: 1,
    shortTitle: '1. Caja · Detal + Balanza',
    sceneTime: '0:06 – 0:18',
    subtitle: 'Cigarro suelto (descuento de cajetilla abierta) + Queso al peso / por monto',
  },
  {
    id: 2,
    shortTitle: '2. Cobro Mixto + Ticket',
    sceneTime: '0:18 – 0:30',
    subtitle: 'Pago mixto Efectivo + Pago Móvil, vuelto cuadrado y Ticket POS',
  },
  {
    id: 3,
    shortTitle: '3. Fiados WhatsApp',
    sceneTime: '0:18 – 0:30',
    subtitle: 'Semáforo de deudores en $ y Bs + botón Cobrar por WhatsApp',
  },
  {
    id: 4,
    shortTitle: '4. TORRE IA Offline',
    sceneTime: '0:30 – 0:46',
    subtitle: 'Pulso Diario, pregunta "¿qué compro hoy?" y lista para WhatsApp',
  },
  {
    id: 5,
    shortTitle: '5. Instalar + Promo $20',
    sceneTime: '0:46 – 1:00',
    subtitle: '7 días gratis, instalación rápida y oferta $20 Todo Incluido',
  },
];

const LIGHT_VARS: React.CSSProperties = {
  '--bg-canvas': '#f8fafc',
  '--bg-card': '#ffffff',
  '--bg-card-muted': '#f1f5f9',
  '--bg-input': '#ffffff',
  '--bg-selected': '#eff6ff',
  '--border-subtle': '#e2e8f0',
  '--border-input': '#cbd5e1',
  '--text-primary': '#0f172a',
  '--text-secondary': '#475569',
  '--text-muted': '#64748b',
  '--accent-primary': '#2563eb',
  '--accent-text': '#1d4ed8',
  '--header-bg': '#ffffff',
  '--nav-bg': '#ffffff',
} as React.CSSProperties;

const DARK_VARS: React.CSSProperties = {
  '--bg-canvas': '#0b1120',
  '--bg-card': '#111827',
  '--bg-card-muted': '#1e293b',
  '--bg-input': '#0f172a',
  '--bg-selected': 'rgba(56, 189, 248, 0.14)',
  '--border-subtle': '#283548',
  '--border-input': '#334155',
  '--text-primary': '#f1f5f9',
  '--text-secondary': '#cbd5e1',
  '--text-muted': '#94a3b8',
  '--accent-primary': '#2563eb',
  '--accent-text': '#38bdf8',
  '--header-bg': '#0f172a',
  '--nav-bg': '#0f172a',
} as React.CSSProperties;

const SAMPLE_WHATSAPP_RESTOCK = `*LISTA DE REPOSICIÓN · BODEGA EL PROGRESO*
Fecha: Hoy · Caja disponible: $210,00

1. Harina PAN (1 kg) -> 25 bultos (se agotó en 5 días)
2. Cigarros Belmont -> 2 brazos (quedan 2 cajetillas + 6 sueltos)
3. Aceite Vegetal 1 L -> 1 caja / 12 unds (quedan 4 unds)

Costo estimado: $148,00 (cubre con Caja actual)`;

/**
 * Isolated, read-only marketing capture kit (`/?kit=video`).
 * Renders 5 realistic 390x693 (9:16) frames using strictly static demo data,
 * without reading or mutating any customer localStorage, IndexedDB, or Firestore state.
 */
export const MarketingKitView: React.FC<MarketingKitViewProps> = ({ onExit }) => {
  const [activeScreen, setActiveScreen] = useState<KitScreenId>(1);
  const [fullscreen, setFullscreen] = useState<boolean>(false);
  const [previewTheme, setPreviewTheme] = useState<KitTheme>('claro');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Local interactive sub-states inside the demo frames (never persisted)
  const [screen2Tab, setScreen2Tab] = useState<'cobro' | 'ticket'>('cobro');
  const [screen3Tab, setScreen3Tab] = useState<'lista' | 'whatsapp'>('lista');
  const [screen4Tab, setScreen4Tab] = useState<'guia' | 'rescate'>('guia');
  const [screen5Tab, setScreen5Tab] = useState<'promo' | 'instalar'>('promo');
  const [cheeseMode, setCheeseMode] = useState<'monto' | 'peso'>('monto');
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'ArrowRight') {
        setActiveScreen((prev) => (prev < 5 ? ((prev + 1) as KitScreenId) : 1));
      } else if (e.key === 'ArrowLeft') {
        setActiveScreen((prev) => (prev > 1 ? ((prev - 1) as KitScreenId) : 5));
      } else if (e.key === 'Escape' && fullscreen) {
        setFullscreen(false);
      } else if (['1', '2', '3', '4', '5'].includes(e.key)) {
        setActiveScreen(Number(e.key) as KitScreenId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fullscreen]);

  const handleCopyText = (key: string, text: string) => {
    try {
      navigator.clipboard?.writeText(text);
    } catch {
      // ignore clipboard permission errors
    }
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    setCopiedKey(key);
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedKey((curr) => (curr === key ? null : curr));
      copyTimerRef.current = null;
    }, 2000);
  };

  const handleCopyKitUrl = () => {
    const url = `${window.location.origin}/?kit=video`;
    handleCopyText('kit-url', url);
  };

  const activeMeta = SCREENS.find((s) => s.id === activeScreen) || SCREENS[0];

  const renderScreenContent = (id: KitScreenId) => {
    switch (id) {
      case 1:
        return (
          <FrameCajaDetal
            cheeseMode={cheeseMode}
            onToggleCheeseMode={setCheeseMode}
            dark={previewTheme === 'oscuro'}
          />
        );
      case 2:
        return (
          <FrameCobroMixtoYTicket
            subTab={screen2Tab}
            onChangeSubTab={setScreen2Tab}
            dark={previewTheme === 'oscuro'}
          />
        );
      case 3:
        return (
          <FrameFiadosWhatsApp
            subTab={screen3Tab}
            onChangeSubTab={setScreen3Tab}
            dark={previewTheme === 'oscuro'}
          />
        );
      case 4:
        return (
          <FrameTorreIA
            subTab={screen4Tab}
            onChangeSubTab={setScreen4Tab}
            copied={copiedKey === 'restock'}
            onCopyRestock={() => handleCopyText('restock', SAMPLE_WHATSAPP_RESTOCK)}
            dark={previewTheme === 'oscuro'}
          />
        );
      case 5:
        return (
          <FrameInstallAndPromo
            subTab={screen5Tab}
            onChangeSubTab={setScreen5Tab}
            dark={previewTheme === 'oscuro'}
          />
        );
    }
  };

  const themeVars = previewTheme === 'oscuro' ? DARK_VARS : LIGHT_VARS;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Studio Control Toolbar (outside the 390x693 capture frames) */}
      <header className="sticky top-0 z-30 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 px-3 sm:px-5 py-2.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Salir del Kit</span>
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs sm:text-sm font-extrabold text-white truncate">
                  Kit Visual Comercial 9:16
                </span>
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">
                  390×693 · Datos Demo Aislados
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                Ruta oculta /?kit=video — No lee ni modifica tus datos reales
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Theme preview toggle */}
            <div className="inline-flex items-center bg-slate-800 rounded-xl p-1 border border-slate-700">
              <button
                type="button"
                onClick={() => setPreviewTheme('claro')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                  previewTheme === 'claro'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Sun className="w-3 h-3" />
                <span>Claro</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewTheme('oscuro')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                  previewTheme === 'oscuro'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Moon className="w-3 h-3" />
                <span>Oscuro</span>
              </button>
            </div>

            {/* Mode toggle: 5 frames vs Fullscreen single */}
            <button
              type="button"
              onClick={() => setFullscreen((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                fullscreen
                  ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                  : 'bg-blue-600 text-white hover:bg-blue-500'
              }`}
            >
              {fullscreen ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span>Ver las 5 Pantallas</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Pantalla Completa 1:1</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleCopyKitUrl}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition-colors"
            >
              {copiedKey === 'kit-url' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-300">Enlace copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar /?kit=video</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Quick Screen Switcher Pills */}
        <div className="max-w-7xl mx-auto mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-1">
          {SCREENS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setActiveScreen(s.id);
              }}
              className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors border ${
                activeScreen === s.id
                  ? 'bg-emerald-600 text-white border-emerald-500 shadow-sm'
                  : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:bg-slate-800'
              }`}
            >
              {s.shortTitle}
            </button>
          ))}
        </div>
      </header>

      {/* Main Workspace */}
      {fullscreen ? (
        <main className="flex-1 flex flex-col items-center justify-center px-4 py-6 gap-4">
          {/* Sub-controls above frame */}
          <div className="flex flex-wrap items-center justify-center gap-2 max-w-xl">
            <button
              type="button"
              onClick={() =>
                setActiveScreen((prev) => (prev > 1 ? ((prev - 1) as KitScreenId) : 5))
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-slate-700"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Anterior</span>
            </button>

            <div className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-center">
              <p className="text-xs font-bold text-white">
                {activeMeta.shortTitle}{' '}
                <span className="text-emerald-400 font-mono">({activeMeta.sceneTime})</span>
              </p>
              <p className="text-[11px] text-slate-400">{activeMeta.subtitle}</p>
            </div>

            <button
              type="button"
              onClick={() =>
                setActiveScreen((prev) => (prev < 5 ? ((prev + 1) as KitScreenId) : 1))
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-slate-700"
            >
              <span>Siguiente</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Exact 390x693 Capture Frame */}
          <div
            style={{ ...themeVars, width: 390, height: 693 }}
            className={`${
              previewTheme === 'oscuro' ? 'dark' : ''
            } w-[390px] h-[693px] shrink-0 rounded-[24px] overflow-hidden shadow-[0_25px_70px_rgba(0,0,0,0.65)] ring-1 ring-white/15 bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col`}
          >
            {renderScreenContent(activeScreen)}
          </div>

          <p className="text-[11px] text-slate-400 text-center">
            Tip: Toma captura exacta del marco central (390×693 · proporción 9:16). Usa teclas ← → o
            1-5 para cambiar, Esc para salir de pantalla completa.
          </p>
        </main>
      ) : (
        <main className="flex-1 max-w-[1720px] w-full mx-auto px-4 py-6">
          <div className="flex flex-wrap justify-center gap-6">
            {SCREENS.map((meta) => {
              const isSelected = activeScreen === meta.id;
              return (
                <section
                  key={meta.id}
                  className="flex flex-col items-center gap-2.5"
                >
                  {/* External caption & Fullscreen trigger */}
                  <div className="w-[390px] flex items-center justify-between gap-2 px-1">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-xs font-extrabold ${
                            isSelected ? 'text-emerald-400' : 'text-white'
                          }`}
                        >
                          {meta.shortTitle}
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                          {meta.sceneTime}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 truncate">{meta.subtitle}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveScreen(meta.id);
                        setFullscreen(true);
                      }}
                      className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold transition-colors"
                    >
                      <Maximize2 className="w-3 h-3" />
                      <span>Completa</span>
                    </button>
                  </div>

                  {/* Exact 390x693 Frame */}
                  <div
                    onClick={() => setActiveScreen(meta.id)}
                    style={{ ...themeVars, width: 390, height: 693 }}
                    className={`${
                      previewTheme === 'oscuro' ? 'dark' : ''
                    } w-[390px] h-[693px] shrink-0 rounded-[24px] overflow-hidden shadow-2xl bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col transition-all ${
                      isSelected
                        ? 'ring-2 ring-emerald-400'
                        : 'ring-1 ring-white/15 hover:ring-white/35'
                    }`}
                  >
                    {renderScreenContent(meta.id)}
                  </div>
                </section>
              );
            })}
          </div>
        </main>
      )}
    </div>
  );
};

/* ============================================================================
 * Shared Authentic App Chrome (Header + Mobile Bottom Tabs)
 * ========================================================================== */

const DemoAppHeader: React.FC<{ dark: boolean; activeBadge?: string }> = ({
  dark,
  activeBadge,
}) => (
  <div
    className={`px-3.5 pt-2.5 pb-2 border-b flex items-center justify-between gap-2 shrink-0 ${
      dark ? 'bg-[#0f172a] border-slate-800' : 'bg-white border-slate-200'
    }`}
  >
    <div className="flex items-center gap-2 min-w-0">
      <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-emerald-500 flex items-center justify-center text-white font-black text-xs shadow-sm shrink-0">
        MN
      </div>
      <div className="min-w-0">
        <p className="text-[13px] font-extrabold leading-tight truncate">Bodega El Progreso</p>
        <p className={`text-[10px] truncate ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
          Caja Principal · Turno Mañana
        </p>
      </div>
    </div>

    <div className="flex items-center gap-1.5 shrink-0">
      {activeBadge && (
        <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">
          {activeBadge}
        </span>
      )}
      <div
        className={`px-2 py-1 rounded-lg border text-right ${
          dark ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
        }`}
      >
        <p className={`text-[9px] uppercase font-bold ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
          Tasa BCV
        </p>
        <p className="text-[11px] font-extrabold font-mono text-emerald-600 leading-none">
          78,50 Bs/$
        </p>
      </div>
    </div>
  </div>
);

const DemoBottomTabs: React.FC<{
  active: 'caja' | 'inventarios' | 'fiados' | 'ajustes';
  dark: boolean;
}> = ({ active, dark }) => {
  const items: { id: 'caja' | 'inventarios' | 'fiados' | 'ajustes'; label: string }[] = [
    { id: 'caja', label: 'Caja' },
    { id: 'inventarios', label: 'Inventarios' },
    { id: 'fiados', label: 'Fiados' },
    { id: 'ajustes', label: 'Ajustes' },
  ];
  return (
    <div
      className={`h-[52px] border-t grid grid-cols-4 items-center shrink-0 px-1 ${
        dark ? 'bg-[#0f172a] border-slate-800' : 'bg-white border-slate-200'
      }`}
    >
      {items.map((item) => {
        const isOn = item.id === active;
        return (
          <div
            key={item.id}
            className={`relative flex flex-col items-center justify-center h-full text-[10px] font-bold ${
              isOn
                ? dark
                  ? 'text-sky-400'
                  : 'text-blue-600'
                : dark
                ? 'text-slate-400'
                : 'text-slate-500'
            }`}
          >
            {isOn && (
              <span className="absolute top-0 w-8 h-0.5 rounded-full bg-blue-600" />
            )}
            {item.id === 'caja' && <ShoppingBag className="w-4 h-4 mb-0.5" />}
            {item.id === 'inventarios' && <Package className="w-4 h-4 mb-0.5" />}
            {item.id === 'fiados' && <Users className="w-4 h-4 mb-0.5" />}
            {item.id === 'ajustes' && <Bot className="w-4 h-4 mb-0.5" />}
            <span>{item.label}</span>
          </div>
        );
      })}
    </div>
  );
};

/* ============================================================================
 * PANTALLA 1: Caja / Ventas al detal (Cigarro suelto + Queso por peso/monto)
 * ========================================================================== */

const FrameCajaDetal: React.FC<{
  cheeseMode: 'monto' | 'peso';
  onToggleCheeseMode: (mode: 'monto' | 'peso') => void;
  dark: boolean;
}> = ({ cheeseMode, onToggleCheeseMode, dark }) => {
  const cardBg = dark ? 'bg-[#111827] border-slate-800' : 'bg-white border-slate-200';
  const mutedBg = dark ? 'bg-slate-800/80 border-slate-700' : 'bg-slate-50 border-slate-200';

  return (
    <>
      <DemoAppHeader dark={dark} activeBadge="Caja Detal" />

      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {/* Search Bar + Quick Pills */}
        <div className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 ${cardBg}`}>
          <span className={`text-xs truncate ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
            Buscar producto, código o suelto...
          </span>
          <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white text-[10px] font-bold shrink-0">
            Sin código ✓
          </span>
        </div>

        {/* 1) Cigarro Belmont Suelto — Venta Fraccionada */}
        <div className={`rounded-2xl border p-3 space-y-2 shadow-sm ${cardBg}`}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Cigarette className="w-4 h-4 text-amber-500 shrink-0" />
                <p className="text-xs font-extrabold truncate">Cigarro Belmont (Al Detal)</p>
              </div>
              <p className={`text-[10px] mt-0.5 ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                Stock: <strong className="text-emerald-600">1 brazo · 2 cajetillas cerradas</strong>
              </p>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 border border-amber-500/30 text-[10px] font-bold shrink-0">
              Fraccionado
            </span>
          </div>

          {/* Alerta Cajetilla Abierta */}
          <div className="rounded-xl px-2.5 py-1.5 bg-amber-500/15 border border-amber-500/35 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span className="text-[11px] font-bold text-amber-600 dark:text-amber-300 truncate">
                Cajetilla abierta: quedan 6 cigarros
              </span>
            </div>
            <span className="text-[10px] font-mono font-bold text-amber-600 dark:text-amber-300 shrink-0">
              -2 und
            </span>
          </div>

          {/* Unit buttons */}
          <div className="grid grid-cols-3 gap-1.5">
            <div className="rounded-xl p-2 bg-blue-600 text-white text-center shadow-sm">
              <p className="text-[10px] font-bold">1 Unidad</p>
              <p className="text-xs font-extrabold font-mono">$0,25</p>
              <p className="text-[9px] opacity-90 font-mono">Bs 19,63</p>
            </div>
            <div className={`rounded-xl p-2 border text-center ${mutedBg}`}>
              <p className="text-[10px] font-bold">1/2 Cajetilla</p>
              <p className="text-xs font-extrabold font-mono">$2,25</p>
              <p className="text-[9px] opacity-75 font-mono">10 cigarros</p>
            </div>
            <div className={`rounded-xl p-2 border text-center ${mutedBg}`}>
              <p className="text-[10px] font-bold">Cajetilla</p>
              <p className="text-xs font-extrabold font-mono">$4,20</p>
              <p className="text-[9px] opacity-75 font-mono">20 cigarros</p>
            </div>
          </div>

          <p className={`text-[10px] leading-snug ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
            Auto-apertura activa: si se acaba la cajetilla abierta, abre la siguiente automáticamente.
          </p>
        </div>

        {/* 2) Queso Blanco Duro — Balanza / Venta al Peso o Por Monto */}
        <div className={`rounded-2xl border p-3 space-y-2 shadow-sm ${cardBg}`}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Scale className="w-4 h-4 text-emerald-500 shrink-0" />
                <p className="text-xs font-extrabold truncate">Queso Blanco Duro · Balanza</p>
              </div>
              <p className={`text-[10px] mt-0.5 ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                Precio base: <strong className="font-mono">$6,50 / kg</strong> ·{' '}
                <strong className="font-mono">Bs 510,25 / kg</strong>
              </p>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 border border-emerald-500/30 text-[10px] font-bold shrink-0">
              Al Peso
            </span>
          </div>

          {/* Toggle Por Monto vs Por Peso */}
          <div className={`grid grid-cols-2 gap-1 p-1 rounded-xl border ${mutedBg}`}>
            <button
              type="button"
              onClick={() => onToggleCheeseMode('monto')}
              className={`py-1 rounded-lg text-[10px] font-bold transition-colors ${
                cheeseMode === 'monto'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : dark
                  ? 'text-slate-300'
                  : 'text-slate-600'
              }`}
            >
              Por Monto ($ / Bs)
            </button>
            <button
              type="button"
              onClick={() => onToggleCheeseMode('peso')}
              className={`py-1 rounded-lg text-[10px] font-bold transition-colors ${
                cheeseMode === 'peso'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : dark
                  ? 'text-slate-300'
                  : 'text-slate-600'
              }`}
            >
              Por Peso (kg / g)
            </button>
          </div>

          <div className={`rounded-xl border px-3 py-2 flex items-center justify-between ${mutedBg}`}>
            <div>
              <p className={`text-[10px] font-semibold ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                {cheeseMode === 'monto' ? 'Cliente pide por monto:' : 'Peso en balanza:'}
              </p>
              <p className="text-sm font-extrabold font-mono text-emerald-600">
                {cheeseMode === 'monto' ? '$2,50 · Bs 196,25' : '0,385 kg (385 g)'}
              </p>
            </div>
            <div className="text-right">
              <p className={`text-[10px] font-semibold ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                Equivalente exacto
              </p>
              <p className="text-xs font-extrabold font-mono">
                {cheeseMode === 'monto' ? '0,385 kg (385 g)' : '$2,50 · Bs 196,25'}
              </p>
            </div>
          </div>
        </div>

        {/* 3) Carrito Resumen */}
        <div className="rounded-2xl bg-gradient-to-r from-blue-600 to-emerald-600 text-white p-3 shadow-md">
          <div className="flex items-center justify-between text-[11px] opacity-90 mb-1">
            <span>2× Cigarro Belmont + 0,385 kg Queso Blanco</span>
            <span className="font-bold">3 ítems</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-lg font-black font-mono leading-none">$3,00</p>
              <p className="text-[11px] font-mono opacity-95">Bs 235,50</p>
            </div>
            <div className="px-4 py-2 rounded-xl bg-white text-blue-700 text-xs font-extrabold shadow-sm">
              Cobrar Venta →
            </div>
          </div>
        </div>
      </div>

      <DemoBottomTabs active="caja" dark={dark} />
    </>
  );
};

/* ============================================================================
 * PANTALLA 2: Cobro, Pagos Mixtos, Vuelto y Ticket POS
 * ========================================================================== */

const FrameCobroMixtoYTicket: React.FC<{
  subTab: 'cobro' | 'ticket';
  onChangeSubTab: (t: 'cobro' | 'ticket') => void;
  dark: boolean;
}> = ({ subTab, onChangeSubTab, dark }) => {
  const cardBg = dark ? 'bg-[#111827] border-slate-800' : 'bg-white border-slate-200';
  const mutedBg = dark ? 'bg-slate-800/80 border-slate-700' : 'bg-slate-50 border-slate-200';

  return (
    <>
      <DemoAppHeader dark={dark} activeBadge="Cobro Rápido" />

      {/* Sub-view Switcher inside frame for easy capture */}
      <div
        className={`px-3 py-2 border-b grid grid-cols-2 gap-1.5 shrink-0 ${
          dark ? 'bg-slate-900 border-slate-800' : 'bg-slate-100 border-slate-200'
        }`}
      >
        <button
          type="button"
          onClick={() => onChangeSubTab('cobro')}
          className={`py-1.5 rounded-xl text-[11px] font-bold transition-colors ${
            subTab === 'cobro'
              ? 'bg-blue-600 text-white shadow-sm'
              : dark
              ? 'text-slate-300'
              : 'text-slate-600'
          }`}
        >
          1. Pago Mixto y Vuelto
        </button>
        <button
          type="button"
          onClick={() => onChangeSubTab('ticket')}
          className={`py-1.5 rounded-xl text-[11px] font-bold transition-colors ${
            subTab === 'ticket'
              ? 'bg-emerald-600 text-white shadow-sm'
              : dark
              ? 'text-slate-300'
              : 'text-slate-600'
          }`}
        >
          2. Vista Ticket POS
        </button>
      </div>

      {subTab === 'cobro' ? (
        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          {/* Total Venta */}
          <div className="rounded-2xl bg-slate-900 text-white p-3 flex items-center justify-between">
            <div>
              <p className="text-[10px] uppercase tracking-wide text-slate-400 font-bold">
                Total a Cobrar
              </p>
              <p className="text-2xl font-black font-mono leading-tight">$15,00</p>
            </div>
            <div className="text-right">
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                Contado
              </span>
              <p className="text-sm font-extrabold font-mono text-emerald-400 mt-1">
                Bs 1.177,50
              </p>
            </div>
          </div>

          {/* División de Pago Mixto */}
          <div className={`rounded-2xl border p-3 space-y-2 ${cardBg}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <CreditCard className="w-4 h-4 text-blue-500" />
                <p className="text-xs font-extrabold">Pago Mixto (2 métodos)</p>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-500 text-[10px] font-bold">
                Activo ✓
              </span>
            </div>

            <div className={`rounded-xl border px-3 py-2 flex items-center justify-between ${mutedBg}`}>
              <div>
                <p className="text-[10px] font-bold text-emerald-600">Tramo 1 · Efectivo ($)</p>
                <p className={`text-[10px] ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                  Entrega billete de $20,00
                </p>
              </div>
              <p className="text-sm font-extrabold font-mono">$10,00</p>
            </div>

            <div className={`rounded-xl border px-3 py-2 flex items-center justify-between ${mutedBg}`}>
              <div>
                <p className="text-[10px] font-bold text-blue-600">Tramo 2 · Pago Móvil (Bs)</p>
                <p className={`text-[10px] ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                  Ref. 8492 · Equivale a $5,00
                </p>
              </div>
              <p className="text-sm font-extrabold font-mono">Bs 392,50</p>
            </div>
          </div>

          {/* Cálculo de Vuelto Exacto */}
          <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Calculator className="w-4 h-4 text-emerald-600" />
                <p className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                  Cambio / Vuelto Exacto
                </p>
              </div>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                <CheckCircle2 className="w-3 h-3" />
                Vuelto cuadrado ✓
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className={`rounded-xl border p-2 ${cardBg}`}>
                <p className={`text-[10px] ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                  Vuelto en Efectivo
                </p>
                <p className="text-sm font-black font-mono text-emerald-600">$2,00</p>
              </div>
              <div className={`rounded-xl border p-2 ${cardBg}`}>
                <p className={`text-[10px] ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                  Resto Pago Móvil
                </p>
                <p className="text-sm font-black font-mono text-blue-600">Bs 235,50</p>
              </div>
            </div>
            <p className={`text-[10px] ${dark ? 'text-emerald-300' : 'text-emerald-800'}`}>
              Total vuelto entregado: <strong>$5,00</strong> (calculado a tasa 78,50 Bs/$ sin perder sencillo).
            </p>
          </div>

          <div className="w-full py-3 rounded-2xl bg-emerald-600 text-white text-center text-xs font-extrabold shadow-md">
            Confirmar Cobro y Emitir Ticket
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-3 flex flex-col items-center justify-between gap-2.5">
          {/* Authentic 58mm Thermal POS Ticket */}
          <div className="w-full max-w-[330px] rounded-2xl bg-white text-slate-900 border border-slate-300 shadow-lg p-4 font-mono text-[11px] space-y-2">
            <div className="text-center border-b border-dashed border-slate-300 pb-2">
              <p className="text-xs font-black tracking-tight">BODEGA EL PROGRESO</p>
              <p className="text-[10px] text-slate-600">Ticket POS #00428 · Tasa 78,50 Bs/$</p>
              <p className="text-[10px] text-slate-500">Hoy · 10:42 a. m. · Caja Principal</p>
            </div>

            <div className="space-y-1 border-b border-dashed border-slate-300 pb-2">
              <div className="flex justify-between">
                <span>1x Café Molido 250g</span>
                <span className="font-bold">$10,50</span>
              </div>
              <div className="flex justify-between">
                <span>0,385kg Queso Blanco</span>
                <span className="font-bold">$2,50</span>
              </div>
              <div className="flex justify-between">
                <span>1x Harina PAN 1kg</span>
                <span className="font-bold">$1,50</span>
              </div>
              <div className="flex justify-between">
                <span>2x Cigarro Belmont (suelto)</span>
                <span className="font-bold">$0,50</span>
              </div>
            </div>

            <div className="space-y-0.5 border-b border-dashed border-slate-300 pb-2">
              <div className="flex justify-between text-xs font-black">
                <span>TOTAL</span>
                <span>$15,00</span>
              </div>
              <div className="flex justify-between text-[11px] font-bold text-slate-700">
                <span>TOTAL BS</span>
                <span>Bs 1.177,50</span>
              </div>
            </div>

            <div className="space-y-0.5 text-[10px] text-slate-700">
              <div className="flex justify-between">
                <span>Pago Efectivo ($):</span>
                <span>$10,00</span>
              </div>
              <div className="flex justify-between">
                <span>Pago Móvil (Bs):</span>
                <span>Bs 392,50</span>
              </div>
              <div className="flex justify-between font-bold text-emerald-700 pt-0.5">
                <span>Vuelto ($2 + Bs 235,50):</span>
                <span>Cuadrado ✓</span>
              </div>
            </div>

            <div className="text-center pt-1 text-[10px] text-slate-500">
              ¡Gracias por su compra! · Mi Negocio Móvil
            </div>
          </div>

          <div className="w-full max-w-[330px] grid grid-cols-2 gap-2">
            <div className="py-2.5 rounded-xl bg-emerald-600 text-white text-center text-xs font-bold shadow-sm">
              Enviar WhatsApp
            </div>
            <div className="py-2.5 rounded-xl bg-blue-600 text-white text-center text-xs font-bold shadow-sm">
              Imprimir 58mm
            </div>
          </div>
        </div>
      )}
    </>
  );
};

/* ============================================================================
 * PANTALLA 3: Módulo de Fiados y Cobro por WhatsApp
 * ========================================================================== */

const FrameFiadosWhatsApp: React.FC<{
  subTab: 'lista' | 'whatsapp';
  onChangeSubTab: (t: 'lista' | 'whatsapp') => void;
  dark: boolean;
}> = ({ subTab, onChangeSubTab, dark }) => {
  const cardBg = dark ? 'bg-[#111827] border-slate-800' : 'bg-white border-slate-200';

  return (
    <>
      <DemoAppHeader dark={dark} activeBadge="Cuentas Fiadas" />

      <div
        className={`px-3 py-2 border-b grid grid-cols-2 gap-1.5 shrink-0 ${
          dark ? 'bg-slate-900 border-slate-800' : 'bg-slate-100 border-slate-200'
        }`}
      >
        <button
          type="button"
          onClick={() => onChangeSubTab('lista')}
          className={`py-1.5 rounded-xl text-[11px] font-bold transition-colors ${
            subTab === 'lista'
              ? 'bg-blue-600 text-white shadow-sm'
              : dark
              ? 'text-slate-300'
              : 'text-slate-600'
          }`}
        >
          Lista de Deudores
        </button>
        <button
          type="button"
          onClick={() => onChangeSubTab('whatsapp')}
          className={`py-1.5 rounded-xl text-[11px] font-bold transition-colors ${
            subTab === 'whatsapp'
              ? 'bg-emerald-600 text-white shadow-sm'
              : dark
              ? 'text-slate-300'
              : 'text-slate-600'
          }`}
        >
          Mensaje WhatsApp
        </button>
      </div>

      {subTab === 'lista' ? (
        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          {/* Summary Banner */}
          <div className="rounded-2xl bg-gradient-to-r from-slate-900 to-blue-950 text-white p-3 flex items-center justify-between">
            <div>
              <p className="text-[10px] uppercase text-slate-300 font-bold">
                Total por Cobrar (Fiados)
              </p>
              <p className="text-xl font-black font-mono">$84,50</p>
              <p className="text-[11px] font-mono text-emerald-300">Bs 6.633,25</p>
            </div>
            <div className="text-right">
              <span className="px-2 py-1 rounded-xl bg-red-500/20 text-red-200 border border-red-400/30 text-[10px] font-bold">
                1 vencido hoy
              </span>
              <p className="text-[10px] text-slate-300 mt-1">3 clientes activos</p>
            </div>
          </div>

          {/* Debtor 1 (Red / Overdue) */}
          <div className={`rounded-2xl border-2 border-red-500/50 p-3 space-y-2 shadow-sm ${cardBg}`}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500 shrink-0" />
                  <p className="text-xs font-extrabold truncate">María Rodríguez</p>
                </div>
                <p className="text-[10px] text-red-500 font-bold mt-0.5">
                  Vencido hace 3 días · 0414-555-0192
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-sm font-black font-mono text-red-500">$32,00</p>
                <p className="text-[10px] font-mono text-slate-400">Bs 2.512,00</p>
              </div>
            </div>

            <p className={`text-[10px] ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
              Detalle: 2× Harina PAN, 1× Queso Blanco, 1× Aceite 1L
            </p>

            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => onChangeSubTab('whatsapp')}
                className="col-span-2 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Cobrar por WhatsApp</span>
              </button>
              <div className="py-2 rounded-xl bg-blue-600 text-white text-center text-[11px] font-bold">
                Abonar
              </div>
            </div>
          </div>

          {/* Debtor 2 (Amber / Due Today) */}
          <div className={`rounded-2xl border p-3 space-y-2 ${cardBg}`}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" />
                  <p className="text-xs font-extrabold truncate">Carlos Mendoza</p>
                </div>
                <p className="text-[10px] text-amber-600 font-bold mt-0.5">
                  Vence hoy · 0412-555-0841
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-sm font-black font-mono">$18,50</p>
                <p className="text-[10px] font-mono text-slate-400">Bs 1.452,25</p>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className={`text-[10px] ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                Café 250g + Cigarros Belmont
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-emerald-600/15 text-emerald-600 text-[10px] font-bold">
                WhatsApp →
              </span>
            </div>
          </div>

          {/* Debtor 3 (Green / Safe) */}
          <div className={`rounded-2xl border p-2.5 flex items-center justify-between gap-2 ${cardBg}`}>
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">Elena Gómez</p>
                <p className="text-[10px] text-emerald-600 font-semibold">Vence en 4 días</p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="text-xs font-black font-mono">$34,00</p>
              <p className="text-[10px] font-mono text-slate-400">Bs 2.669,00</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-3 flex flex-col justify-between gap-3">
          <div className="rounded-2xl bg-[#0b141a] text-slate-100 p-3.5 border border-emerald-500/30 space-y-2.5 shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center text-white text-xs font-bold">
                  MR
                </div>
                <div>
                  <p className="text-xs font-bold">María Rodríguez</p>
                  <p className="text-[10px] text-emerald-400">WhatsApp · 0414-555-0192</p>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                Listo para enviar
              </span>
            </div>

            <div className="rounded-xl bg-[#005c4b] text-white p-3 text-[11px] leading-relaxed space-y-1.5">
              <p className="font-bold">¡Hola María! Saludos de Bodega El Progreso.</p>
              <p>
                Te recordamos tu cuenta pendiente por <strong>$32,00</strong> (equivale a{' '}
                <strong>Bs 2.512,00</strong> a tasa 78,50 Bs/$):
              </p>
              <p className="text-[10px] opacity-90">
                • 2× Harina PAN 1kg ($3,00)
                <br />• 1× Queso Blanco 1kg ($6,50)
                <br />• 1× Aceite + víveres ($22,50)
              </p>
              <p className="pt-1 border-t border-white/20 text-[10px]">
                <strong>Pago Móvil:</strong> Banco Venezuela · 0414-000-1234 · CI V-18.450.210
              </p>
            </div>
          </div>

          <div className="py-3 rounded-2xl bg-emerald-600 text-white text-center text-xs font-extrabold flex items-center justify-center gap-2 shadow-md">
            <Send className="w-4 h-4" />
            <span>Abrir en WhatsApp y Cobrar</span>
          </div>
        </div>
      )}

      <DemoBottomTabs active="fiados" dark={dark} />
    </>
  );
};

/* ============================================================================
 * PANTALLA 4: TORRE IA (Offline) — Pulso Diario + ¿qué compro hoy? + Lista
 * ========================================================================== */

const FrameTorreIA: React.FC<{
  subTab: 'guia' | 'rescate';
  onChangeSubTab: (t: 'guia' | 'rescate') => void;
  copied: boolean;
  onCopyRestock: () => void;
  dark: boolean;
}> = ({ subTab, onChangeSubTab, copied, onCopyRestock, dark }) => {
  const cardBg = dark ? 'bg-[#111827] border-slate-800' : 'bg-white border-slate-200';
  const mutedBg = dark ? 'bg-slate-800/80 border-slate-700' : 'bg-slate-50 border-slate-200';

  return (
    <>
      <DemoAppHeader dark={dark} activeBadge="TORRE IA" />

      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {/* Hero Banner TORRE IA */}
        <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-blue-950 to-emerald-950 text-white p-3 space-y-2 shadow-md">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center">
                <Bot className="w-4 h-4 text-emerald-300" />
              </div>
              <div>
                <p className="text-xs font-black leading-none">TORRE IA · Tu Administradora</p>
                <p className="text-[10px] text-emerald-300 mt-0.5">
                  100% Offline · Sin internet ni APIs
                </p>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-black">
              ACTIVA
            </span>
          </div>

          {/* Pulso Diario */}
          <div className="grid grid-cols-3 gap-1.5 pt-1">
            <div className="rounded-xl bg-white/10 p-2">
              <p className="text-[9px] text-slate-300 font-semibold">Ventas Hoy</p>
              <p className="text-xs font-black font-mono text-white">$186,40</p>
            </div>
            <div className="rounded-xl bg-white/10 p-2">
              <p className="text-[9px] text-slate-300 font-semibold">Caja Libre</p>
              <p className="text-xs font-black font-mono text-emerald-300">$210,00</p>
            </div>
            <div className="rounded-xl bg-amber-500/20 border border-amber-400/30 p-2">
              <p className="text-[9px] text-amber-200 font-semibold">Alertas Stock</p>
              <p className="text-xs font-black font-mono text-amber-300">3 críticas</p>
            </div>
          </div>
        </div>

        {/* Sub-tab toggle */}
        <div className={`grid grid-cols-2 gap-1 p-1 rounded-xl border ${mutedBg}`}>
          <button
            type="button"
            onClick={() => onChangeSubTab('guia')}
            className={`py-1 rounded-lg text-[10px] font-bold transition-colors ${
              subTab === 'guia'
                ? 'bg-blue-600 text-white shadow-sm'
                : dark
                ? 'text-slate-300'
                : 'text-slate-600'
            }`}
          >
            Guía: ¿qué compro hoy?
          </button>
          <button
            type="button"
            onClick={() => onChangeSubTab('rescate')}
            className={`py-1 rounded-lg text-[10px] font-bold transition-colors ${
              subTab === 'rescate'
                ? 'bg-emerald-600 text-white shadow-sm'
                : dark
                ? 'text-slate-300'
                : 'text-slate-600'
            }`}
          >
            Combos y Sencillo
          </button>
        </div>

        {subTab === 'guia' ? (
          <div className={`rounded-2xl border p-3 space-y-2 shadow-sm ${cardBg}`}>
            {/* User query bubble */}
            <div className="flex justify-end">
              <div className="px-3 py-1.5 rounded-2xl rounded-br-sm bg-blue-600 text-white text-[11px] font-bold shadow-sm">
                ¿qué compro hoy?
              </div>
            </div>

            {/* TORRE IA answer */}
            <div className={`rounded-2xl rounded-tl-sm border p-2.5 space-y-2 ${mutedBg}`}>
              <p className="text-[11px] font-extrabold text-emerald-600 flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5" />
                Lista prioritaria según tu velocidad real:
              </p>

              <div className="space-y-1.5 text-[10px]">
                <div className={`rounded-xl border p-2 flex items-center justify-between ${cardBg}`}>
                  <div>
                    <p className="font-extrabold">1. Harina PAN 1kg · 25 bultos</p>
                    <p className="text-amber-600 font-semibold">
                      Se vendieron 20 bultos en 5 días → sube pedido
                    </p>
                  </div>
                  <span className="font-mono font-bold">$95,00</span>
                </div>

                <div className={`rounded-xl border p-2 flex items-center justify-between ${cardBg}`}>
                  <div>
                    <p className="font-extrabold">2. Cigarro Belmont · 2 brazos</p>
                    <p className="text-red-500 font-semibold">
                      Quedan 2 cajetillas + 6 sueltos
                    </p>
                  </div>
                  <span className="font-mono font-bold">$35,00</span>
                </div>

                <div className={`rounded-xl border p-2 flex items-center justify-between ${cardBg}`}>
                  <div>
                    <p className="font-extrabold">3. Aceite Vegetal 1L · 1 caja</p>
                    <p className="text-slate-500">Quedan 4 unds (~2 días)</p>
                  </div>
                  <span className="font-mono font-bold">$18,00</span>
                </div>
              </div>

              <div className="flex items-center justify-between text-[10px] pt-1">
                <span>Costo total estimado:</span>
                <span className="font-black text-emerald-600 font-mono">
                  $148,00 (cabe en tu Caja de $210)
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onCopyRestock}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>¡Lista copiada para WhatsApp!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar lista para WhatsApp</span>
                </>
              )}
            </button>
          </div>
        ) : (
          <div className={`rounded-2xl border p-3 space-y-2.5 ${cardBg}`}>
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-2.5 space-y-1">
              <p className="text-[11px] font-extrabold text-amber-600 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                Idea para mover capital atrapado ($46,00)
              </p>
              <p className="text-[11px] font-bold">
                Crear: &ldquo;Combo para el Desayuno&rdquo;
              </p>
              <p className={`text-[10px] ${dark ? 'text-slate-300' : 'text-slate-600'}`}>
                Une <strong>Galleta Soda (lento movimiento)</strong> +{' '}
                <strong>Café Molido (producto ancla)</strong> con 10% dto.
              </p>
              <div className="pt-1">
                <span className="inline-block px-2.5 py-1 rounded-lg bg-amber-600 text-white text-[10px] font-bold">
                  Crear Combo en 1 toque →
                </span>
              </div>
            </div>

            <div className={`rounded-xl border p-2.5 space-y-1 ${mutedBg}`}>
              <p className="text-[11px] font-extrabold flex items-center gap-1.5">
                <Wallet className="w-3.5 h-3.5 text-emerald-500" />
                Consejo de Caja y Sencillo
              </p>
              <p className={`text-[10px] leading-relaxed ${dark ? 'text-slate-300' : 'text-slate-600'}`}>
                Asegura al menos <strong>$25 en billetes bajos ($1 y $5)</strong> y sencillo en Pago
                Móvil para no frenar ventas rápidas de cigarros y queso al detal.
              </p>
            </div>
          </div>
        )}
      </div>

      <DemoBottomTabs active="ajustes" dark={dark} />
    </>
  );
};

/* ============================================================================
 * PANTALLA 5: Instalación Rápida + Oferta 7 Días Gratis / $20 Todo Incluido
 * ========================================================================== */

const FrameInstallAndPromo: React.FC<{
  subTab: 'promo' | 'instalar';
  onChangeSubTab: (t: 'promo' | 'instalar') => void;
  dark: boolean;
}> = ({ subTab, onChangeSubTab, dark }) => {
  const cardBg = dark ? 'bg-[#111827] border-slate-800' : 'bg-white border-slate-200';
  const mutedBg = dark ? 'bg-slate-800/80 border-slate-700' : 'bg-slate-50 border-slate-200';

  return (
    <>
      <DemoAppHeader dark={dark} activeBadge="Promo Lanzamiento" />

      <div
        className={`px-3 py-2 border-b grid grid-cols-2 gap-1.5 shrink-0 ${
          dark ? 'bg-slate-900 border-slate-800' : 'bg-slate-100 border-slate-200'
        }`}
      >
        <button
          type="button"
          onClick={() => onChangeSubTab('promo')}
          className={`py-1.5 rounded-xl text-[11px] font-bold transition-colors ${
            subTab === 'promo'
              ? 'bg-emerald-600 text-white shadow-sm'
              : dark
              ? 'text-slate-300'
              : 'text-slate-600'
          }`}
        >
          Oferta 7 Días + $20
        </button>
        <button
          type="button"
          onClick={() => onChangeSubTab('instalar')}
          className={`py-1.5 rounded-xl text-[11px] font-bold transition-colors ${
            subTab === 'instalar'
              ? 'bg-blue-600 text-white shadow-sm'
              : dark
              ? 'text-slate-300'
              : 'text-slate-600'
          }`}
        >
          Instalar App Móvil
        </button>
      </div>

      {subTab === 'promo' ? (
        <div className="flex-1 overflow-y-auto p-3 flex flex-col justify-between gap-2.5">
          {/* Trial + Brand Hero */}
          <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 text-white p-3.5 text-center space-y-1.5 shadow-lg">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-extrabold">
              <BellRing className="w-3 h-3" />
              7 DÍAS GRATIS DE PRUEBA COMPLETA
            </span>
            <h2 className="text-base font-black leading-tight">Mi Negocio Móvil</h2>
            <p className="text-[11px] text-slate-300">
              Tu bodega ordenada en $, Bs, Fiados y Ventas al Detal sin depender de internet.
            </p>
          </div>

          {/* Oferta Primeras 10 Cuentas */}
          <div className="rounded-2xl border-2 border-emerald-500 bg-emerald-500/10 p-3.5 space-y-2.5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="px-2 py-0.5 rounded-lg bg-emerald-600 text-white text-[10px] font-black uppercase">
                Primeras 10 Cuentas
              </span>
              <span className="text-[10px] font-extrabold text-amber-600">
                ¡Quedan 3 cupos! (7/10)
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <div>
                <p className="text-xs font-extrabold">Plan Todo Incluido</p>
                <p className={`text-[10px] ${dark ? 'text-slate-300' : 'text-slate-600'}`}>
                  App Completa + TORRE IA Gratis
                </p>
              </div>
              <div className="text-right">
                <span className="text-xs line-through text-slate-400 mr-1.5 font-mono">$25</span>
                <span className="text-2xl font-black font-mono text-emerald-600">$20</span>
                <p className="text-[9px] font-bold text-emerald-600">Ahorras $5 en TORRE IA</p>
              </div>
            </div>

            <ul className={`text-[10px] space-y-1 border-t border-emerald-500/25 pt-2 ${dark ? 'text-slate-200' : 'text-slate-700'}`}>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Caja multimoneda ($ y Bs), Balanza y Venta Fraccionada</span>
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Fiados con cobro en 1 toque por WhatsApp</span>
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>
                  <strong>TORRE IA Offline incluida sin costo extra</strong>
                </span>
              </li>
            </ul>

            <p className={`text-[9px] text-center ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
              Luego de las primeras 10 cuentas: $20 App + $5 Asistente TORRE IA ($25)
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-center text-xs font-extrabold shadow-md">
              Activar Todo Incluido ($20)
            </div>
            <div className={`w-full py-2 rounded-xl border text-center text-[11px] font-bold ${cardBg}`}>
              Comenzar 7 Días Gratis
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-3 flex flex-col justify-between gap-3">
          <div className={`rounded-2xl border p-4 space-y-3 shadow-sm ${cardBg}`}>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-600 to-emerald-500 flex items-center justify-center text-white font-black text-base shadow-md shrink-0">
                MN
              </div>
              <div>
                <p className="text-sm font-black">Instalar App en tu Teléfono</p>
                <p className={`text-[11px] ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                  Peso ligero · Abre directo sin buscador
                </p>
              </div>
            </div>

            <div className={`rounded-xl border p-3 space-y-2 ${mutedBg}`}>
              <div className="flex items-center gap-2 text-[11px] font-bold">
                <Smartphone className="w-4 h-4 text-blue-500 shrink-0" />
                <span>Paso 1: Toca el botón Instalar App</span>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-bold">
                <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>Paso 2: Trabaja 100% sin internet</span>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-bold">
                <ExternalLink className="w-4 h-4 text-amber-500 shrink-0" />
                <span>Paso 3: Activa tus 7 días gratis al entrar</span>
              </div>
            </div>

            <div className="w-full py-3 rounded-xl bg-blue-600 text-white text-center text-xs font-extrabold inline-flex items-center justify-center gap-2 shadow-md">
              <Download className="w-4 h-4" />
              <span>Instalar en Pantalla de Inicio</span>
            </div>
          </div>

          <div className="rounded-2xl bg-emerald-600 text-white p-3 text-center space-y-1 shadow-md">
            <p className="text-xs font-black">¡Oferta Primeras 10 Cuentas!</p>
            <p className="text-[11px] opacity-95">
              Llévate la App + TORRE IA por solo <strong>$20 Todo Incluido</strong>
            </p>
          </div>
        </div>
      )}
    </>
  );
};
