import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ParticleSystem, type ParticleSystemHandle } from './ParticleSystem';
import type { ParticleConfig } from '@/themes';
import { sound } from '@/lib/sound';

interface Ripple {
  id: number;
  x: number;
  y: number;
}

/**
 * Global touch feedback: a soft ripple + a few theme particles at the exact
 * point of contact, on every screen. Rendered in a portal above the app.
 */
export function TapFeedback({
  config,
  color,
  bgGlow,
}: {
  config: ParticleConfig;
  color: string;
  bgGlow?: string;
}) {
  const ref = useRef<ParticleSystemHandle>(null);
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const counter = useRef(0);

  useEffect(() => {
    let lastSound = 0;
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-no-ripple]')) return;

      sound.unlock();
      const id = ++counter.current;
      setRipples((r) => [...r.slice(-5), { id, x: e.clientX, y: e.clientY }]);
      ref.current?.burst(e.clientX, e.clientY, 5);
      window.setTimeout(() => {
        setRipples((r) => r.filter((x) => x.id !== id));
      }, 650);

      const now = performance.now();
      if (now - lastSound > 90) {
        lastSound = now;
        sound.sfx('pop');
      }
    };
    window.addEventListener('pointerdown', onDown, { passive: true });
    return () => window.removeEventListener('pointerdown', onDown);
  }, []);

  return createPortal(
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[90] overflow-hidden">
      {ripples.map((r) => (
        <span
          key={r.id}
          className="tap-ripple absolute h-14 w-14 rounded-full"
          style={{
            left: r.x - 28,
            top: r.y - 28,
            border: `2px solid ${color}`,
            background: `radial-gradient(circle, ${bgGlow || color}55 0%, transparent 70%)`,
            opacity: 0.5,
          }}
        />
      ))}
      <ParticleSystem ref={ref} config={config} ambient={false} />
    </div>,
    document.body,
  );
}
