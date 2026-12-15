/**
 * One shared requestAnimationFrame loop for every canvas / continuous animation.
 *
 * Subscribers get (dt seconds, now ms). The loop stops entirely while the tab is
 * hidden, so nothing keeps burning CPU in the background.
 */

export type RafCallback = (dt: number, now: number) => void;

const subscribers = new Set<RafCallback>();
let rafId: number | null = null;
let lastFrame = 0;
let running = false;

/** rolling frame timestamps (ms) used by the FPS monitor */
const frameTimes: number[] = [];
const FPS_WINDOW = 1000;

function tick(now: number) {
  if (!running) return;
  const dt = lastFrame ? Math.min(0.05, (now - lastFrame) / 1000) : 1 / 60;
  lastFrame = now;

  frameTimes.push(now);
  while (frameTimes.length && now - frameTimes[0] > FPS_WINDOW) frameTimes.shift();

  for (const cb of subscribers) {
    try {
      cb(dt, now);
    } catch (err) {
      // A broken animation must never take down the whole loop.
      console.error('[raf] subscriber failed', err);
    }
  }
  rafId = requestAnimationFrame(tick);
}

function start() {
  if (running || typeof window === 'undefined') return;
  running = true;
  lastFrame = 0;
  rafId = requestAnimationFrame(tick);
}

function stop() {
  running = false;
  if (rafId !== null) cancelAnimationFrame(rafId);
  rafId = null;
  frameTimes.length = 0;
}

function onVisibility() {
  if (document.visibilityState === 'hidden') stop();
  else if (subscribers.size) start();
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', onVisibility);
}

export function subscribeRaf(cb: RafCallback): () => void {
  subscribers.add(cb);
  if (document.visibilityState !== 'hidden') start();
  return () => {
    subscribers.delete(cb);
    if (!subscribers.size) stop();
  };
}

/** Current measured FPS, or 60 when we have not sampled enough yet. */
export function getFps(): number {
  if (frameTimes.length < 2) return 60;
  const span = frameTimes[frameTimes.length - 1] - frameTimes[0];
  if (span <= 0) return 60;
  return Math.round(((frameTimes.length - 1) / span) * 1000);
}

export function rafSubscriberCount(): number {
  return subscribers.size;
}
