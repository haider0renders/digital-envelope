import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import type { ParticleConfig, ParticleShape } from '@/themes';
import { useQuality } from '@/lib/perf';
import { subscribeRaf } from '@/lib/raf';

export interface ParticleSystemHandle {
  burst: (clientX: number, clientY: number, count?: number) => void;
  setIntensity: (v: number) => void;
}

interface Props {
  config: ParticleConfig;
  /** 0..1 ambient density multiplier (used by press-and-hold) */
  intensity?: number;
  ambient?: boolean;
  className?: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vr: number;
  alpha: number;
  alphaBase: number;
  shape: ParticleShape;
  color: string;
  phase: number;
  phaseSpeed: number;
  sway: number;
  burst: boolean;
  life: number;
  maxLife: number;
  gravity: number;
  drag: number;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

function drawHeart(ctx: CanvasRenderingContext2D, s: number) {
  ctx.beginPath();
  ctx.moveTo(0, s * 0.3);
  ctx.bezierCurveTo(-s * 0.55, -s * 0.35, -s * 1.15, s * 0.35, 0, s * 1.0);
  ctx.bezierCurveTo(s * 1.15, s * 0.35, s * 0.55, -s * 0.35, 0, s * 0.3);
  ctx.closePath();
  ctx.fill();
}

function drawStar(ctx: CanvasRenderingContext2D, s: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? s : s * 0.44;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function drawSparkle(ctx: CanvasRenderingContext2D, s: number) {
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.quadraticCurveTo(s * 0.12, -s * 0.12, s, 0);
  ctx.quadraticCurveTo(s * 0.12, s * 0.12, 0, s);
  ctx.quadraticCurveTo(-s * 0.12, s * 0.12, -s, 0);
  ctx.quadraticCurveTo(-s * 0.12, -s * 0.12, 0, -s);
  ctx.closePath();
  ctx.fill();
}

function drawGold(ctx: CanvasRenderingContext2D, s: number) {
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.lineTo(s * 0.55, 0);
  ctx.lineTo(0, s);
  ctx.lineTo(-s * 0.55, 0);
  ctx.closePath();
  ctx.fill();
}

function drawFlower(ctx: CanvasRenderingContext2D, s: number) {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * s * 0.55, Math.sin(a) * s * 0.55, s * 0.42, s * 0.3, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha *= 0.9;
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.26, 0, Math.PI * 2);
  ctx.fillStyle = '#fff7d6';
  ctx.fill();
}

function drawShape(ctx: CanvasRenderingContext2D, p: Particle, color: string) {
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  switch (p.shape) {
    case 'heart':
      drawHeart(ctx, p.size);
      break;
    case 'star':
      drawStar(ctx, p.size);
      break;
    case 'sparkle':
      drawSparkle(ctx, p.size);
      break;
    case 'petal':
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size * 0.5, p.size, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'confetti': {
      ctx.beginPath();
      const w = p.size * 1.5;
      const h = p.size * 0.7;
      ctx.roundRect(-w / 2, -h / 2, w, h, 1.5);
      ctx.fill();
      break;
    }
    case 'bubble':
      ctx.globalAlpha *= 0.55;
      ctx.lineWidth = Math.max(1, p.size * 0.14);
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha *= 0.3;
      ctx.beginPath();
      ctx.arc(-p.size * 0.3, -p.size * 0.35, p.size * 0.25, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'rain':
      ctx.globalAlpha *= 0.55;
      ctx.lineWidth = Math.max(1, p.size * 0.18);
      ctx.beginPath();
      ctx.moveTo(0, -p.size * 1.6);
      ctx.lineTo(0, p.size * 1.6);
      ctx.stroke();
      break;
    case 'gold':
      drawGold(ctx, p.size);
      break;
    case 'flower':
      drawFlower(ctx, p.size);
      break;
  }
}

function blankParticle(): Particle {
  return {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    size: 6,
    rot: 0,
    vr: 0,
    alpha: 0,
    alphaBase: 1,
    shape: 'sparkle',
    color: '#fff',
    phase: 0,
    phaseSpeed: 1,
    sway: 0,
    burst: false,
    life: 0,
    maxLife: Infinity,
    gravity: 0,
    drag: 1,
  };
}

export const ParticleSystem = forwardRef<ParticleSystemHandle, Props>(function ParticleSystem(
  { config, intensity = 1, ambient = true, className = '' },
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particles = useRef<Particle[]>([]);
  const pool = useRef<Particle[]>([]);
  const sizeRef = useRef({ w: 0, h: 0, dpr: 1 });
  const intensityRef = useRef(intensity);
  const configRef = useRef(config);
  const reduced = useReducedMotion();
  const reducedRef = useRef(reduced);
  const spawnAcc = useRef(0);
  const visibleRef = useRef(true);
  const { budget } = useQuality();
  const budgetRef = useRef(budget);
  budgetRef.current = budget;

  intensityRef.current = intensity;
  configRef.current = config;
  reducedRef.current = reduced;

  const acquire = (): Particle => pool.current.pop() ?? blankParticle();
  const release = (p: Particle) => {
    if (pool.current.length < 96) pool.current.push(p);
  };

  const makeParticle = (w: number, h: number, burst = false): Particle => {
    const c = configRef.current;
    const shape = pick(c.shapes);
    const isRain = shape === 'rain';
    const dir = c.direction;
    const mobileScale = w < 640 ? 0.72 : 1;
    const size = rand(c.size[0], c.size[1]) * (isRain ? 1.1 : 1) * mobileScale;
    const p = acquire();

    if (burst) {
      const angle = rand(0, Math.PI * 2);
      const speed = rand(c.burst.speed * 0.35, c.burst.speed);
      Object.assign(p, {
        x: w / 2,
        y: h / 2,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        size,
        rot: rand(0, Math.PI * 2),
        vr: rand(-4, 4),
        alpha: 1,
        alphaBase: 1,
        shape,
        color: pick(c.colors),
        phase: rand(0, Math.PI * 2),
        phaseSpeed: rand(0.6, 1.8),
        sway: 0,
        burst: true,
        life: 0,
        maxLife: rand(0.9, 1.7),
        gravity: c.burst.gravity,
        drag: 0.88,
      });
      return p;
    }

    const startY = dir === 'up' ? h + rand(10, 60) : dir === 'down' ? rand(-80, -10) : rand(0, h);
    const speed = c.speed * rand(0.55, 1.25);
    Object.assign(p, {
      x: rand(0, w),
      y: startY,
      vx: rand(-6, 6),
      vy: dir === 'up' ? -speed : dir === 'down' ? speed : rand(-speed * 0.25, speed * 0.25),
      size,
      rot: rand(0, Math.PI * 2),
      vr: rand(-1.1, 1.1),
      alpha: 0,
      alphaBase: rand(0.35, 0.95),
      shape,
      color: pick(c.colors),
      phase: rand(0, Math.PI * 2),
      phaseSpeed: rand(0.5, 1.6),
      sway: rand(c.sway * 0.4, c.sway),
      burst: false,
      life: 0,
      maxLife: Infinity,
      gravity: 0,
      drag: 1,
    });
    return p;
  };

  const ambientTarget = (w: number) => {
    const c = configRef.current;
    if (!ambient) return 0;
    const tierCap = budgetRef.current.particles;
    const mobileScale = w < 640 ? 0.72 : 1;
    return Math.round(Math.min(tierCap, c.count) * mobileScale * (0.55 + 0.45 * intensityRef.current));
  };

  const resize = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement;
    const rect = parent
      ? parent.getBoundingClientRect()
      : { width: window.innerWidth, height: window.innerHeight };
    const dpr = Math.min(budgetRef.current.dpr, window.devicePixelRatio || 1);
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    sizeRef.current = { w, h, dpr };
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // rebuild ambient field, keep live bursts
    const existingBursts = particles.current.filter((p) => p.burst);
    const target = ambientTarget(w);
    const ambientParticles: Particle[] = [];
    for (let i = 0; i < target; i++) {
      const p = makeParticle(w, h);
      p.y = rand(0, h);
      p.alpha = p.alphaBase * rand(0.4, 1);
      ambientParticles.push(p);
    }
    particles.current = [...ambientParticles, ...existingBursts];
  };

  useEffect(() => {
    resize();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement;
    const ro = new ResizeObserver(() => resize());
    if (parent) ro.observe(parent);
    window.addEventListener('resize', resize);

    const io = new IntersectionObserver(
      (entries) => {
        visibleRef.current = entries.some((e) => e.isIntersecting);
      },
      { rootMargin: '120px' },
    );
    io.observe(canvas);

    return () => {
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('resize', resize);
      particles.current = [];
      pool.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // config / tier change: rebuild field (never upgrade mid-animation)
  useEffect(() => {
    resize();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config, budget.tier]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (reducedRef.current) {
      // one calm, static field — no motion at all
      const { w, h, dpr } = sizeRef.current;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const count = Math.min(14, budgetRef.current.particles + 6);
      for (let i = 0; i < count; i++) {
        const p = makeParticle(w, h);
        p.x = rand(0, w);
        p.y = rand(0, h);
        p.alpha = p.alphaBase * 0.6;
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        drawShape(ctx, p, p.color);
        ctx.restore();
        release(p);
      }
      return;
    }

    let last = performance.now();

    const unsubscribe = subscribeRaf((dt, now) => {
      if (!visibleRef.current) {
        last = now;
        return;
      }
      last = now;

      const { w, h, dpr } = sizeRef.current;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';

      const c = configRef.current;
      const target = ambientTarget(w);

      const keep: Particle[] = [];
      let ambientCount = 0;
      for (const p of particles.current) {
        p.life += dt;
        p.phase += p.phaseSpeed * dt;
        p.rot += p.vr * dt;

        if (!p.burst) {
          ambientCount++;
          p.y += p.vy * dt;
          p.x += p.vx * dt;
          const edge = c.direction === 'down' ? h * 0.25 : h * 0.2;
          const fadeIn = Math.min(1, p.life / 1.4);
          const beforeExit =
            c.direction === 'up'
              ? Math.min(1, p.y / edge)
              : c.direction === 'down'
                ? Math.min(1, (h - p.y) / edge)
                : 1;
          p.alpha = p.alphaBase * fadeIn * Math.max(0, Math.min(1, beforeExit));

          const out =
            c.direction === 'up'
              ? p.y < -80
              : c.direction === 'down'
                ? p.y > h + 80
                : p.x < -80 || p.x > w + 80;
          if (out) {
            if (ambientCount > target) {
              release(p);
              continue;
            }
            const np = makeParticle(w, h);
            np.alpha = 0;
            keep.push(np);
            release(p);
            continue;
          }
          keep.push(p);
        } else {
          p.vy += p.gravity * dt;
          p.vx *= p.drag;
          p.vy *= p.drag;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          const t = p.life / p.maxLife;
          p.alpha = Math.max(0, 1 - t) * p.alphaBase;
          if (t < 1 && p.alpha > 0.01) keep.push(p);
          else release(p);
        }
      }
      particles.current = keep;

      // gently grow ambient population toward the target
      if (ambient && keep.length < target + 40) {
        spawnAcc.current += dt * Math.min(14, Math.max(1, (target - ambientCount) * 2.2));
        while (spawnAcc.current >= 1) {
          spawnAcc.current -= 1;
          const p = makeParticle(w, h);
          p.y = c.direction === 'up' ? h + rand(0, 60) : c.direction === 'down' ? rand(-60, 0) : rand(0, h);
          particles.current.push(p);
        }
      }

      const glow = budgetRef.current.shadows && c.glow;
      for (const p of particles.current) {
        if (p.alpha <= 0.01) continue;
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x + Math.sin(p.phase) * p.sway, p.y);
        ctx.rotate(p.rot);
        if (glow && p.burst) {
          ctx.shadowBlur = p.size * 1.6;
          ctx.shadowColor = p.color;
        }
        drawShape(ctx, p, p.color);
        ctx.restore();
      }
    });

    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config, ambient, budget.tier]);

  useImperativeHandle(
    ref,
    () => ({
      burst(clientX: number, clientY: number, count?: number) {
        if (reducedRef.current) return;
        const rect = canvasRef.current?.getBoundingClientRect();
        if (!rect) return;
        const { w, h } = sizeRef.current;
        const n = count ?? configRef.current.burst.count;
        const bursts = particles.current.filter((p) => p.burst).length;
        const room = Math.max(0, (budgetRef.current.tier === 'low' ? 80 : 240) - bursts);
        const total = Math.min(n, room);
        for (let i = 0; i < total; i++) {
          const p = makeParticle(w, h, true);
          p.x = clientX - rect.left;
          p.y = clientY - rect.top;
          particles.current.push(p);
        }
      },
      setIntensity(v: number) {
        intensityRef.current = v;
      },
    }),
    [],
  );

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
});
