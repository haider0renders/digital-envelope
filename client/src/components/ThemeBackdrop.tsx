import { useMemo } from 'react';
import { motion } from 'framer-motion';
import type { ThemeConfig } from '@/themes';
import { ParticleSystem } from './ParticleSystem';
import { Lantern } from './Lantern';
import { Candle } from './Candle';

function StarField({ count = 26, seed = 1 }: { count?: number; seed?: number }) {
  const stars = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const r = (n: number) => {
          const x = Math.sin(n * 12.9898 + seed * 78.233) * 43758.5453;
          return x - Math.floor(x);
        };
        return {
          left: r(i + 1) * 100,
          top: r(i + 11) * 78,
          size: 1.2 + r(i + 21) * 2.4,
          delay: r(i + 31) * 5,
          duration: 2.4 + r(i + 41) * 3.4,
          bright: 0.4 + r(i + 51) * 0.6,
        };
      }),
    [count, seed],
  );
  return (
    <div className="absolute inset-0">
      {stars.map((s, i) => (
        <span
          key={i}
          className="decor-twinkle absolute rounded-full bg-white"
          style={{
            left: `${s.left}%`,
            top: `${s.top}%`,
            width: s.size,
            height: s.size,
            opacity: s.bright,
            animationDelay: `${s.delay}s`,
            animationDuration: `${s.duration}s`,
            boxShadow: '0 0 6px rgba(255,255,255,0.8)',
          }}
        />
      ))}
    </div>
  );
}

function Balloons({ theme }: { theme: ThemeConfig }) {
  const colors = theme.particles.colors;
  const balloons = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => ({
        left: 4 + ((i * 13.7 + 6) % 88),
        color: colors[i % colors.length],
        size: 34 + ((i * 17) % 30),
        duration: 17 + ((i * 5.3) % 12),
        delay: -((i * 4.1) % 16),
      })),
    [colors],
  );
  return (
    <div className="absolute inset-0 overflow-hidden">
      {balloons.map((b, i) => (
        <div
          key={i}
          className="decor-balloon absolute bottom-[-22vh]"
          style={{
            left: `${b.left}%`,
            animationDuration: `${b.duration}s`,
            animationDelay: `${b.delay}s`,
          }}
        >
          <div
            className="decor-breathe"
            style={{
              width: b.size,
              height: b.size * 1.18,
              borderRadius: '50% 50% 48% 48% / 44% 44% 56% 56%',
              background: `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.75), ${b.color} 46%, ${b.color}bb 100%)`,
              boxShadow: `0 0 24px ${b.color}44`,
            }}
          />
          <div
            className="mx-auto"
            style={{
              width: 0,
              height: 0,
              borderLeft: `${b.size * 0.12}px solid transparent`,
              borderRight: `${b.size * 0.12}px solid transparent`,
              borderTop: `${b.size * 0.18}px solid ${b.color}`,
            }}
          />
          <div
            className="mx-auto w-px opacity-40"
            style={{ height: b.size * 1.6, background: 'rgba(255,255,255,0.75)' }}
          />
        </div>
      ))}
    </div>
  );
}

function Rays({
  color,
  center = '50% 12%',
  opacity = 0.22,
}: {
  color: string;
  center?: string;
  opacity?: number;
}) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute left-1/2 top-1/2"
      style={{
        width: '170vmax',
        height: '170vmax',
        left: center.split(' ')[0],
        top: center.split(' ')[1],
        transform: 'translate(-50%, -50%)',
        opacity,
        background: `repeating-conic-gradient(from 0deg, ${color} 0deg 9deg, transparent 9deg 26deg)`,
        maskImage: 'radial-gradient(circle, black 0%, transparent 68%)',
        WebkitMaskImage: 'radial-gradient(circle, black 0%, transparent 68%)',
      }}
    >
      <div className="decor-rays h-full w-full" />
    </div>
  );
}

function Moon({ size = 150 }: { size?: number }) {
  return (
    <div
      aria-hidden="true"
      className="absolute"
      style={{ width: size, height: size, right: '10%', top: '8%' }}
    >
      <div
        className="absolute inset-0 rounded-full"
        style={{
          background: 'radial-gradient(circle at 35% 32%, #fffbe8, #ffe9ae 55%, #e5bd72 100%)',
          boxShadow: '0 0 80px 24px rgba(255,224,150,0.22), 0 0 30px rgba(255,235,190,0.5)',
        }}
      />
      <div
        className="absolute rounded-full"
        style={{
          width: size * 0.35,
          height: size * 0.35,
          left: size * 0.24,
          top: size * 0.3,
          background: 'rgba(210,170,105,0.18)',
        }}
      />
      <div
        className="absolute rounded-full"
        style={{
          width: size * 0.16,
          height: size * 0.16,
          left: size * 0.58,
          top: size * 0.55,
          background: 'rgba(210,170,105,0.16)',
        }}
      />
    </div>
  );
}

function Crescent({ size = 140 }: { size?: number }) {
  return (
    <div
      aria-hidden="true"
      className="decor-pulse absolute"
      style={{ width: size, height: size, right: '8%', top: '7%' }}
    >
      <div
        className="absolute inset-0 rounded-full"
        style={{
          background: 'radial-gradient(circle at 40% 35%, #fff6d5, #f3d290 60%, #dcae5f 100%)',
          boxShadow: '0 0 90px 24px rgba(255,215,130,0.18)',
        }}
      />
      <div
        className="absolute rounded-full"
        style={{
          width: size * 0.82,
          height: size * 0.82,
          left: size * 0.34,
          top: size * 0.04,
          background: '#101a3a',
          boxShadow: 'inset 0 0 24px rgba(0,0,0,0.35)',
        }}
      />
      <span
        className="absolute rounded-full bg-white"
        style={{ width: 4, height: 4, left: size * 0.18, top: size * 0.36, boxShadow: '0 0 8px #fff' }}
      />
    </div>
  );
}

function Skyline({ color }: { color: string }) {
  return (
    <svg
      aria-hidden="true"
      className="absolute bottom-0 left-0 w-full opacity-40"
      viewBox="0 0 400 110"
      preserveAspectRatio="none"
      style={{ height: 120 }}
    >
      <path
        fill={color}
        d="M0 110 V78 h26 V60 h10 V78 h22 V70 h16 V78 h18 V52 c0-8 8-14 16-14 s16 6 16 14 V78 h20 V64 h14 v14 h14 V48 c14-16 30-24 46-24 14 0 26 6 36 16 8-10 18-16 30-16 12 0 22 6 30 16 12-8 24-12 38-12 22 0 38 12 46 30 V78 h16 V60 h12 v18 h20 V110 Z"
      />
      <path
        fill={color}
        opacity="0.55"
        d="M286 110 V44 c0-7 6-12 12-12 s12 5 12 12 v10 h6 V40 h5 v14 h6 V110 Z"
      />
    </svg>
  );
}

function Cloud({
  className = '',
  width = 220,
  opacity = 0.5,
}: {
  className?: string;
  width?: number;
  opacity?: number;
}) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute blur-2xl ${className}`}
      style={{ width, height: width * 0.4, opacity }}
    >
      <div className="absolute inset-x-0 bottom-0 h-2/3 rounded-full bg-white" />
      <div className="absolute bottom-1/4 left-[12%] h-2/3 w-1/2 rounded-full bg-white" />
      <div className="absolute bottom-1/4 right-[10%] h-3/5 w-1/3 rounded-full bg-white" />
    </div>
  );
}

function ShootingStars() {
  return (
    <>
      {[
        { left: '68%', top: '16%', delay: '2s', duration: '9s' },
        { left: '34%', top: '8%', delay: '7s', duration: '12s' },
        { left: '84%', top: '34%', delay: '11s', duration: '14s' },
      ].map((s, i) => (
        <span
          key={i}
          className="shooting-star absolute"
          style={{ left: s.left, top: s.top, animationDelay: s.delay, animationDuration: s.duration }}
        />
      ))}
    </>
  );
}

function Snowfall() {
  const flakes = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => {
        const r = (n: number) => {
          const x = Math.sin(n * 91.713 + 3.11) * 51743.19;
          return x - Math.floor(x);
        };
        return {
          left: r(i + 1) * 100,
          size: 2 + r(i + 7) * 3.6,
          duration: 9 + r(i + 13) * 10,
          delay: -r(i + 19) * 18,
          drift: r(i + 23) * 6 - 3,
        };
      }),
    [],
  );
  return (
    <div className="absolute inset-0 overflow-hidden">
      {flakes.map((f, i) => (
        <span
          key={i}
          className="decor-snow absolute top-0 rounded-full bg-white"
          style={{
            left: `${f.left}%`,
            width: f.size,
            height: f.size,
            opacity: 0.85,
            animationDuration: `${f.duration}s`,
            animationDelay: `${f.delay}s`,
            boxShadow: '0 0 4px rgba(255,255,255,0.7)',
          }}
        />
      ))}
    </div>
  );
}

function StringLights({ colors }: { colors: string[] }) {
  const bulbs = useMemo(
    () =>
      Array.from({ length: 11 }, (_, i) => ({
        left: 3 + i * 9.4,
        color: colors[i % colors.length],
        delay: -(i * 0.37),
        size: 6 + ((i * 3) % 4),
        top: 4 + Math.sin(i * 0.9) * 2.4,
      })),
    [colors],
  );
  return (
    <div className="absolute inset-x-0 top-0 h-[16vh] overflow-hidden">
      <svg
        className="absolute inset-x-0 top-0 w-full"
        viewBox="0 0 100 20"
        preserveAspectRatio="none"
        style={{ height: 60 }}
      >
        <path d="M0 2 Q 25 16 50 6 T 100 4" fill="none" stroke="rgba(20,50,38,0.65)" strokeWidth="0.6" />
      </svg>
      {bulbs.map((b, i) => (
        <span
          key={i}
          className="decor-bulb absolute rounded-full"
          style={{
            left: `${b.left}%`,
            top: `${b.top}%`,
            width: b.size,
            height: b.size,
            background: b.color,
            animationDelay: `${b.delay}s`,
            boxShadow: `0 0 8px 2px ${b.color}aa`,
          }}
        />
      ))}
    </div>
  );
}

function CandleRow({ theme }: { theme: ThemeConfig }) {
  const heights = [78, 56, 92, 64, 84];
  return (
    <div className="absolute inset-x-0 bottom-[6%] flex items-end justify-center gap-6 opacity-90 sm:gap-10">
      {heights.map((h, i) => (
        <Candle key={i} height={h} body={i % 2 ? '#efe2c4' : '#f6ecd4'} color={theme.palette.glow} />
      ))}
    </div>
  );
}

function Garden() {
  const flowers = useMemo(
    () =>
      Array.from({ length: 9 }, (_, i) => ({
        left: 2 + i * 11 + ((i * 7) % 5),
        height: 22 + ((i * 13) % 46),
        delay: i * 0.35,
        emoji: ['🌼', '🌷', '🌻', '🌸', '🌼', '🌺', '🌷', '🌻', '🌸'][i],
        size: 18 + ((i * 5) % 14),
      })),
    [],
  );
  return (
    <div className="absolute inset-x-0 bottom-0 h-[38vh] overflow-hidden">
      {flowers.map((f, i) => (
        <motion.div
          key={i}
          className="absolute bottom-0 flex flex-col items-center"
          style={{ left: `${f.left}%` }}
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 0.9, y: 0 }}
          transition={{ delay: 0.8 + f.delay, type: 'spring', stiffness: 120, damping: 14 }}
        >
          <span style={{ fontSize: f.size, lineHeight: 1 }}>{f.emoji}</span>
          <span
            className="w-[2px] rounded-full"
            style={{
              height: f.height,
              background: 'linear-gradient(to bottom, #8fb56d, rgba(143,181,109,0.15))',
            }}
          />
        </motion.div>
      ))}
    </div>
  );
}

export function ThemeBackdrop({
  theme,
  intensity = 1,
  sunny = false,
}: {
  theme: ThemeConfig;
  intensity?: number;
  sunny?: boolean;
}) {
  const p = theme.palette;
  const isSorry = theme.id === 'sorry';

  const particleConfig = useMemo(() => {
    if (isSorry && sunny) {
      return {
        ...theme.particles,
        shapes: ['petal', 'sparkle', 'heart'] as ThemeConfig['particles']['shapes'],
        colors: ['#ffd1dc', '#ffe6a7', '#ffffff', '#ffb3c1'],
        direction: 'up' as const,
        count: 26,
        speed: 22,
        glow: true,
      };
    }
    return theme.particles;
  }, [theme, isSorry, sunny]);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 overflow-hidden"
      style={{
        background:
          isSorry && sunny
            ? 'linear-gradient(165deg, #fff2d8 0%, #ffe3c4 38%, #cfe4f6 100%)'
            : `linear-gradient(165deg, ${p.bg[0]} 0%, ${p.bg[1]} 100%)`,
        transition: 'background 1.2s ease',
      }}
    >
      {/* soft light blooms */}
      <div
        className="decor-pulse absolute -left-[15%] top-[-8%] h-[55vh] w-[80vw] rounded-full blur-3xl"
        style={{ background: `${p.glow}44`, opacity: 0.5 }}
      />
      <div
        className="decor-pulse absolute -right-[20%] bottom-[6%] h-[48vh] w-[70vw] rounded-full blur-3xl"
        style={{ background: `${p.accentSoft}55`, animationDelay: '1.6s' }}
      />

      {theme.ambient === 'love' && <StarField count={14} seed={3} />}
      {theme.ambient === 'birthday' && (
        <>
          <Rays color="rgba(255,255,255,0.55)" opacity={0.2} />
          <Balloons theme={theme} />
        </>
      )}
      {theme.ambient === 'eid' && (
        <>
          <StarField count={34} seed={5} />
          <Crescent />
          <Lantern color="#e8c476" delay={0.4} height={150} className="left-[10%]" />
          <Lantern color="#e3b95f" delay={1.8} height={110} className="left-[26%] hidden sm:block" />
          <Lantern color="#f0d28a" delay={1.1} height={130} className="left-[62%]" />
          <Lantern color="#d9ad57" delay={2.4} height={95} className="right-[12%] hidden sm:block" />
          <Skyline color="#0b1226" />
        </>
      )}
      {theme.ambient === 'sorry' && !sunny && (
        <>
          <Cloud className="left-[-12%] top-[6%]" width={340} opacity={0.38} />
          <Cloud className="right-[-18%] top-[20%] decor-cloud" width={280} opacity={0.26} />
          <div
            className="absolute inset-0"
            style={{
              background: 'radial-gradient(ellipse at 50% 40%, transparent 38%, rgba(55,72,92,0.24) 100%)',
            }}
          />
        </>
      )}
      {theme.ambient === 'sorry' && sunny && (
        <>
          <motion.div
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1.2, ease: 'easeOut' }}
            className="absolute right-[12%] top-[9%] h-32 w-32 rounded-full"
            style={{
              background: 'radial-gradient(circle at 40% 38%, #fffdf0, #ffe6a0 60%, #ffd270 100%)',
              boxShadow: '0 0 100px 48px rgba(255,214,120,0.45)',
            }}
          />
          <Cloud className="right-[26%] top-[14%] opacity-80" width={180} opacity={0.6} />
          <Cloud className="right-[-6%] top-[26%]" width={150} opacity={0.4} />
        </>
      )}
      {theme.ambient === 'anniversary' && (
        <>
          <StarField count={12} seed={9} />
          <div className="decor-sway absolute left-[12%] top-[12%]" style={{ animationDuration: '9s' }}>
            <div
              className="h-24 w-24 rounded-full border-[5px]"
              style={{ borderColor: 'rgba(193,132,99,0.5)', boxShadow: '0 0 30px rgba(230,168,136,0.5)' }}
            />
          </div>
          <div
            className="decor-sway absolute right-[14%] top-[22%]"
            style={{ animationDuration: '8s', animationDelay: '1.2s' }}
          >
            <div
              className="h-20 w-20 rounded-full border-[5px]"
              style={{ borderColor: 'rgba(230,180,150,0.55)', boxShadow: '0 0 26px rgba(230,168,136,0.45)' }}
            />
          </div>
        </>
      )}
      {theme.ambient === 'thankyou' && (
        <>
          <Rays color="rgba(255,236,190,0.85)" center="50% 108%" opacity={0.4} />
          {['🌸', '🌼', '🌻', '💛', '🌸', '🌼'].map((f, i) => (
            <span
              key={i}
              className="decor-balloon absolute text-2xl opacity-70"
              style={{
                left: `${8 + i * 16}%`,
                bottom: '-8vh',
                animationDuration: `${22 + i * 3}s`,
                animationDelay: `${-i * 5}s`,
              }}
            >
              {f}
            </span>
          ))}
        </>
      )}
      {theme.ambient === 'missyou' && (
        <>
          <StarField count={40} seed={7} />
          <Moon size={132} />
          <ShootingStars />
          <Skyline color="#070c1c" />
        </>
      )}
      {theme.ambient === 'congrats' && (
        <>
          <Rays color="rgba(255,255,255,0.7)" opacity={0.26} />
          <StarField count={16} seed={11} />
        </>
      )}
      {theme.ambient === 'getwell' && (
        <>
          <div
            className="decor-rays absolute -right-[10%] -top-[10%] h-[46vh] w-[46vh] rounded-full opacity-30 blur-sm"
            style={{
              background:
                'repeating-conic-gradient(from 0deg, rgba(255,246,190,0.95) 0deg 7deg, transparent 7deg 20deg)',
              maskImage: 'radial-gradient(circle, black 30%, transparent 70%)',
              WebkitMaskImage: 'radial-gradient(circle, black 30%, transparent 70%)',
            }}
          />
          <Garden />
        </>
      )}

      {theme.ambient === 'christmas' && (
        <>
          <StarField count={22} seed={13} />
          <StringLights colors={['#ffd98a', '#ff9d7a', '#9fe8c0', '#ffe9b8']} />
          <Snowfall />
          <div
            className="absolute bottom-0 left-0 right-0 h-[22vh]"
            style={{
              background:
                'radial-gradient(ellipse 60% 100% at 50% 100%, rgba(255,248,232,0.16) 0%, transparent 70%)',
            }}
          />
        </>
      )}
      {theme.ambient === 'ramadan' && (
        <>
          <StarField count={32} seed={17} />
          <Crescent />
          <Lantern color="#ecc878" delay={0.3} height={150} className="left-[8%]" />
          <Lantern color="#e6bd63" delay={1.5} height={112} className="left-[24%] hidden sm:block" />
          <Lantern color="#f0d28a" delay={0.9} height={134} className="right-[12%]" />
          <Lantern color="#d9ad57" delay={2.2} height={96} className="right-[28%] hidden sm:block" />
          <CandleRow theme={theme} />
        </>
      )}
      {theme.ambient === 'shabebarat' && (
        <>
          <StarField count={44} seed={23} />
          <Moon size={140} />
          <ShootingStars />
          <div
            className="absolute inset-x-0 bottom-0 h-[36vh]"
            style={{
              background:
                'radial-gradient(ellipse 80% 100% at 50% 100%, rgba(210,222,255,0.14) 0%, transparent 72%)',
            }}
          />
          <CandleRow theme={theme} />
        </>
      )}

      <ParticleSystem
        config={particleConfig}
        intensity={sunny && isSorry ? Math.max(0.5, intensity) : intensity}
      />

      {/* final soft wash to keep text readable */}
      <div
        className="absolute inset-0"
        style={{
          background: p.dark
            ? 'linear-gradient(to bottom, rgba(5,10,25,0.28), rgba(5,10,25,0.04) 30%, rgba(5,10,25,0.4))'
            : 'linear-gradient(to bottom, rgba(255,255,255,0.08), transparent 30%, rgba(80,45,60,0.06))',
        }}
      />
    </div>
  );
}
