import { asApiError, getWithinRadius } from '../../api/client';
import type { NearestFilter, NearestPharmacy, Position, RadiusResult } from '../../api/types';
import { distanceMeters } from './bufferGeometry';

export const RADIUS_DEBOUNCE_MS = 600;
export const BUFFER_MARKER_LIMIT = 50;

export type RadiusArea = { center: Position; radiusM: number };
type Snapshot = RadiusResult & RadiusArea & { filter: NearestFilter; updatedAt: number };
type State = {
  filter: NearestFilter;
  status: 'idle' | 'pending' | 'ready' | 'error';
  result: Snapshot | null;
  selectedId: number | null;
  error: string | null;
};
type Scheduler = { now(): number; setTimeout(callback: () => void, delay: number): unknown; clearTimeout(handle: unknown): void };
const scheduler: Scheduler = {
  now: Date.now,
  setTimeout: (callback, delay) => setTimeout(callback, delay),
  clearTimeout: handle => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

export function hasMovedEnough(anchor: RadiusArea, position: Position): boolean {
  return distanceMeters(anchor.center, position) >= Math.max(100, anchor.radiusM * 0.1);
}

export function visibleRadiusPharmacies(result: Snapshot | null, area: RadiusArea | null, filter: NearestFilter): NearestPharmacy[] {
  if (!result || !area) return [];
  const sameCenter = result.center.latitude === area.center.latitude && result.center.longitude === area.center.longitude;
  return result.pharmacies.flatMap(pharmacy => {
    if (filter === '24h' && !pharmacy.has_active_24h_duty) return [];
    const distance = sameCenter ? pharmacy.distance_m : distanceMeters(area.center, pharmacy);
    return distance <= area.radiusM + 0.001 ? [{ ...pharmacy, distance_m: distance }] : [];
  });
}

/** The GPS session supplies an area only while it has a fresh foreground fix. */
export function createRadiusSearch(fetchRadius = getWithinRadius, timer: Scheduler = scheduler) {
  let state: State = { filter: 'open', status: 'idle', result: null, selectedId: null, error: null };
  let area: RadiusArea | null = null;
  let lastRequest: RadiusArea | null = null;
  let pendingEdit: { handle: unknown } | null = null;
  let request: AbortController | null = null;
  const listeners = new Set<() => void>();

  function publish(patch: Partial<State>) {
    state = { ...state, ...patch };
    listeners.forEach(listener => listener());
  }

  function cancel() {
    if (pendingEdit) timer.clearTimeout(pendingEdit.handle);
    pendingEdit = null;
    const previous = request;
    request = null;
    previous?.abort();
  }

  function refresh() {
    if (!area) return;
    cancel();
    const target = area, filter = state.filter, controller = new AbortController();
    request = controller;
    lastRequest = target;
    publish({ status: 'pending', error: null });
    void (async () => {
      try {
        const data = await fetchRadius(target.center, target.radiusM, filter, BUFFER_MARKER_LIMIT, controller.signal);
        if (request !== controller) return;
        request = null;
        const result = { ...data, ...target, filter, updatedAt: timer.now() };
        const selectedId = visibleRadiusPharmacies(result, area, filter).some(row => row.id === state.selectedId) ? state.selectedId : null;
        publish({ status: 'ready', result, selectedId });
      } catch (error) {
        if (request !== controller) return;
        request = null;
        publish({ status: 'error', error: asApiError(error).message });
      }
    })();
  }

  return {
    getSnapshot: () => state,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    setArea(next: RadiusArea | null) {
      const previous = area;
      area = next;
      if (!next) {
        if (!previous) return;
        cancel();
        lastRequest = null;
        publish({ status: 'idle', result: null, selectedId: null, error: null });
      } else if (!previous) refresh();
      else if (previous.radiusM !== next.radiusM) {
        cancel();
        publish({ status: 'pending', error: null });
        const edit = { handle: undefined as unknown };
        pendingEdit = edit;
        edit.handle = timer.setTimeout(() => { if (pendingEdit === edit) refresh(); }, RADIUS_DEBOUNCE_MS);
      } else if (!pendingEdit && lastRequest && hasMovedEnough(lastRequest, next.center)) refresh();
    },
    setFilter(filter: NearestFilter) {
      if (filter === state.filter) return;
      publish({ filter, selectedId: null });
      if (!pendingEdit) refresh();
    },
    select(id: number | null) {
      if (id === null || visibleRadiusPharmacies(state.result, area, state.filter).some(row => row.id === id)) {
        publish({ selectedId: id });
      }
    },
    refresh,
  };
}
