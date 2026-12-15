import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { getFps, subscribeRaf } from './raf';

export type QualityTier = 'high' | 'medium' | 'low';

export interface QualityBudget {
  tier: QualityTier;
  /** ambient particle target */
  particles: number;
  /** hard canvas DPR cap */
  dpr: number;
  /** backdrop-filter / heavy blur allowed */
  blur: boolean;
  /** large soft shadows allowed */
  shadows: boolean;
  /** real AnalyserNode waveform vs CSS fake waveform */
  waveform: 'analyser' | 'css';
  /** 3D flap opening vs simple 2D flap */
  flap3d: boolean;
  /** extra parallax layers */
  parallax: boolean;
}

export const BUDGETS: Record<QualityTier, QualityBudget> = {
  high: {
    tier: 'high',
    particles: 40,
    dpr: 1.5,
    blur: true,
    shadows: true,
    waveform: 'analyser',
    flap3d: true,
    parallax: true,
  },
  medium: {
    tier: 'medium',
    particles: 20,
    dpr: 1.25,
    blur: false,
    shadows: false,
    waveform: 'analyser',
    flap3d: true,
    parallax: false,
  },
  low: {
    tier: 'low',
    particles: 8,
    dpr: 1,
    blur: false,
    shadows: false,
    waveform: 'css',
    flap3d: false,
    parallax: false,
  },
};

function queryOverride(): QualityTier | null {
  if (typeof window === 'undefined') return null;
  const q = new URLSearchParams(window.location.search).get('quality');
  return q === 'low' || q === 'medium' || q === 'high' ? q : null;
}

/** Heuristic first guess. The FPS monitor can only ever lower this. */
export function detectTier(): QualityTier {
  const override = queryOverride();
  if (override) return override;
  if (typeof window === 'undefined') return 'high';

  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reduced) return 'low';

  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  const conn = nav.connection;
  if (conn?.saveData) return 'low';

  const cores = nav.hardwareConcurrency ?? 4;
  const memory = nav.deviceMemory ?? 4;
  const slowNet = conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g';

  if (cores <= 2 || memory <= 2 || slowNet) return 'low';
  if (cores <= 4 || memory <= 4) return 'medium';
  return 'high';
}

const TIER_ORDER: QualityTier[] = ['low', 'medium', 'high'];

interface PerfValue {
  tier: QualityTier;
  budget: QualityBudget;
  /** measured frames per second (rolling) */
  fps: number;
  /** true when the FPS monitor forced a downgrade */
  downgraded: boolean;
  override: QualityTier | null;
  setTier: (t: QualityTier) => void;
}

const PerfContext = createContext<PerfValue | null>(null);

export function PerfProvider({ children }: { children: ReactNode }) {
  const override = useMemo(queryOverride, []);
  const [tier, setTierState] = useState<QualityTier>(() => detectTier());
  const [fps, setFps] = useState(60);
  const [downgraded, setDowngraded] = useState(false);

  const tierRef = useRef(tier);
  tierRef.current = tier;
  const downgradedRef = useRef(false);
  const sampleStart = useRef(0);
  const lastCheck = useRef(0);
  const lastFpsSet = useRef(0);

  const setTier = (t: QualityTier) => {
    setTierState(t);
    tierRef.current = t;
  };

  useEffect(() => {
    document.documentElement.dataset.tier = tier;
  }, [tier]);

  // Runtime FPS monitor: sample for ~2s, then keep watching for sustained drops.
  useEffect(() => {
    sampleStart.current = performance.now();
    lastCheck.current = sampleStart.current;

    const unsubscribe = subscribeRaf((_dt, now) => {
      if (now - lastFpsSet.current > 700) {
        lastFpsSet.current = now;
        setFps(getFps());
      }

      // never upgrade mid-animation; explicit ?quality wins
      if (override || downgradedRef.current) return;
      const elapsed = now - sampleStart.current;
      if (elapsed < 2000) return;
      if (now - lastCheck.current < 1500) return;
      lastCheck.current = now;

      const current = getFps();
      const idx = TIER_ORDER.indexOf(tierRef.current);
      if (current < 30 && idx > 0) {
        const next = TIER_ORDER[idx - 1];
        downgradedRef.current = true;
        setDowngraded(true);
        setTier(next);
      } else if (current < 44 && idx > 1) {
        downgradedRef.current = true;
        setDowngraded(true);
        setTier('medium');
      }
    });

    return unsubscribe;
  }, [override]);

  const value = useMemo<PerfValue>(
    () => ({
      tier,
      budget: BUDGETS[tier],
      fps,
      downgraded,
      override,
      setTier,
    }),
    [tier, fps, downgraded, override],
  );

  return <PerfContext.Provider value={value}>{children}</PerfContext.Provider>;
}

export function useQuality(): PerfValue {
  const ctx = useContext(PerfContext);
  if (!ctx) {
    // Sensible fallback so isolated components (tests/storybook) still work.
    return {
      tier: 'high',
      budget: BUDGETS.high,
      fps: 60,
      downgraded: false,
      override: null,
      setTier: () => {},
    };
  }
  return ctx;
}

/** Tiny dev overlay enabled with ?perf=1 */
export function PerfOverlay() {
  const { tier, budget, fps, downgraded } = useQuality();
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setEnabled(new URLSearchParams(window.location.search).get('perf') === '1');
  }, []);

  if (!enabled || !visible) return null;

  return (
    <button
      type="button"
      onClick={() => setVisible(false)}
      aria-label="Hide performance overlay"
      className="fixed bottom-3 left-3 z-[200] rounded-xl border border-white/20 bg-black/75 px-2.5 py-1.5 text-left font-mono text-[10px] leading-tight text-white shadow-lg backdrop-blur"
    >
      <span className="block font-bold uppercase tracking-wider text-emerald-300">{fps} fps</span>
      <span className="block opacity-80">
        tier {tier} · {budget.particles}p · dpr {budget.dpr}
      </span>
      {downgraded && <span className="block text-amber-300">auto-downgraded</span>}
    </button>
  );
}
