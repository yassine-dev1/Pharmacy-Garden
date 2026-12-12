import type { Position } from '../../api/types';
import { DEFAULT_RADIUS_M, isValidPosition, parseRadiusMeters, shouldDisplayFix } from './bufferGeometry';

export const FIRST_FIX_TIMEOUT_MS = 15_000;
export const UPDATE_TIMEOUT_MS = 30_000;

type Permission = { granted: boolean; canAskAgain: boolean };
type Subscription = { remove(): void };
export type BufferFix = Position & { accuracyM: number | null; timestamp: number };
export type BufferError = 'permission' | 'blocked' | 'services' | 'unavailable' | 'timeout';
export type BufferSource = {
  getPermission(): Promise<Permission>;
  requestPermission(): Promise<Permission>;
  servicesEnabled(): Promise<boolean>;
  watch(onFix: (fix: BufferFix) => void, onError: () => void): Promise<Subscription>;
};
type Clock = { now(): number; setTimeout(callback: () => void, delay: number): unknown; clearTimeout(handle: unknown): void };
const defaultClock: Clock = {
  now: Date.now,
  setTimeout: (callback, delay) => setTimeout(callback, delay),
  clearTimeout: handle => clearTimeout(handle as ReturnType<typeof setTimeout>),
};
type State = {
  radiusText: string;
  radiusM: number;
  radiusInvalid: boolean;
  status: 'idle' | 'paused' | 'permission' | 'locating' | 'tracking' | 'error';
  fix: BufferFix | null;
  error: BufferError | null;
};

/** Owns one foreground location session. Native promises and timers may outlive a run. */
export function createBufferSession(source: BufferSource, clock: Clock = defaultClock) {
  let state: State = { radiusText: '5', radiusM: DEFAULT_RADIUS_M, radiusInvalid: false,
    status: 'idle', fix: null, error: null };
  let focused = false;
  let foreground = false;
  let requested = false;
  let mayPrompt = false;
  let permissionRequest: Promise<Permission> | null = null;
  let sequence = 0;
  let subscription: Subscription | null = null;
  let deadline: unknown;
  const listeners = new Set<() => void>();

  function publish(next: Partial<State>) {
    state = { ...state, ...next };
    listeners.forEach(listener => listener());
  }

  function clearDeadline() {
    if (deadline !== undefined) clock.clearTimeout(deadline);
    deadline = undefined;
  }

  function invalidate() {
    sequence++;
    clearDeadline();
    subscription?.remove();
    subscription = null;
  }

  function finish(status: 'idle' | 'error', error: BufferError | null = null) {
    requested = false;
    mayPrompt = false;
    invalidate();
    publish({ status, fix: null, error });
  }

  function begin() {
    const attempt = ++sequence;
    const current = () => sequence === attempt && requested && foreground && focused;
    const fail = (error: BufferError) => { if (current()) finish('error', error); };
    const armDeadline = (ms: number) => {
      clearDeadline();
      deadline = clock.setTimeout(() => fail('timeout'), ms);
    };
    publish({ status: 'permission', fix: null, error: null });
    void (async () => {
      try {
        let permission = await (permissionRequest ?? source.getPermission());
        if (!current()) return;
        if (!permission.granted && permission.canAskAgain && mayPrompt) {
          mayPrompt = false;
          permissionRequest = source.requestPermission().finally(() => { permissionRequest = null; });
          permission = await permissionRequest;
          if (!current()) return;
        }
        mayPrompt = false;
        if (!permission.granted) return fail(permission.canAskAgain ? 'permission' : 'blocked');
        const enabled = await source.servicesEnabled();
        if (!current()) return;
        if (!enabled) return fail('services');
        const startedAt = clock.now();
        let lastSeen = -Infinity;
        let lastDisplayedAt = startedAt;
        publish({ status: 'locating' });
        armDeadline(FIRST_FIX_TIMEOUT_MS);
        const handle = await source.watch(fix => {
          if (!current() || !isValidPosition(fix)) return;
          const receivedAt = clock.now();
          // A cached fix from before this run cannot represent the current position.
          if (!Number.isFinite(fix.timestamp) || fix.timestamp < startedAt || fix.timestamp <= lastSeen
            || fix.timestamp > receivedAt || receivedAt - fix.timestamp > FIRST_FIX_TIMEOUT_MS) return;
          lastSeen = fix.timestamp;
          armDeadline(UPDATE_TIMEOUT_MS);
          if (state.fix && !shouldDisplayFix(state.fix, fix, receivedAt - lastDisplayedAt)) return;
          lastDisplayedAt = receivedAt;
          publish({ status: 'tracking', fix: {
            latitude: fix.latitude, longitude: fix.longitude, timestamp: fix.timestamp,
            accuracyM: typeof fix.accuracyM === 'number' && Number.isFinite(fix.accuracyM) && fix.accuracyM >= 0
              ? fix.accuracyM : null,
          } });
        }, () => fail('unavailable'));
        if (current()) subscription = handle;
        else handle.remove();
      } catch { fail('unavailable'); }
    })();
  }

  return {
    getSnapshot: () => state,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    setRadiusText(radiusText: string) {
      const radiusM = parseRadiusMeters(radiusText);
      publish({ radiusText, radiusM: radiusM ?? state.radiusM, radiusInvalid: radiusM === null });
    },
    start() {
      if (!focused || !foreground || requested) return;
      requested = true;
      mayPrompt = true;
      begin();
    },
    stop() { finish('idle'); },
    setFocused(value: boolean) {
      if (focused === value) return;
      focused = value;
      if (!value) finish('idle');
    },
    setForeground(value: boolean) {
      if (foreground === value) return;
      foreground = value;
      if (!requested || !focused) return;
      if (value) begin();
      else {
        invalidate();
        publish({ status: 'paused', fix: null, error: null });
      }
    },
  };
}
