import type { Position } from '../../api/types';

export const DEFAULT_RADIUS_M = 5_000;
export const RADIUS_ERROR = 'Saisissez un rayon compris entre 0,1 et 200 km.';
export const MIN_MOVEMENT_M = 10;
export const MIN_RENDER_INTERVAL_MS = 1_000;
export const STATIONARY_REFRESH_MS = 10_000;
const EARTH_RADIUS_M = 6_371_008.8;
const radians = (degrees: number) => degrees * Math.PI / 180;
const degrees = (angle: number) => angle * 180 / Math.PI;

export function parseRadiusMeters(input: string): number | null {
  const value = input.trim();
  if (!/^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(value)) return null;
  const km = Number(value.replace(',', '.'));
  return Number.isFinite(km) && km >= 0.1 && km <= 200 ? km * 1_000 : null;
}

export function isValidPosition({ latitude, longitude }: Position): boolean {
  return Number.isFinite(latitude) && Math.abs(latitude) <= 90
    && Number.isFinite(longitude) && Math.abs(longitude) <= 180;
}

/** Spherical bounds of a padded circle. The native map fits the bounds to its viewport. */
export function getBufferRegion(center: Position, radiusM: number) {
  if (!isValidPosition(center) || !Number.isFinite(radiusM) || radiusM < 100 || radiusM > 200_000) return null;
  const angle = radiusM * 1.2 / EARTH_RADIUS_M;
  const latitude = radians(center.latitude);
  const north = Math.min(Math.PI / 2, latitude + angle);
  const south = Math.max(-Math.PI / 2, latitude - angle);
  const reachesPole = north === Math.PI / 2 || south === -Math.PI / 2;
  const longitudeDelta = reachesPole ? 359.99 : degrees(2 * Math.asin(Math.min(1, Math.sin(angle) / Math.cos(latitude))));
  return {
    latitude: degrees((north + south) / 2), longitude: center.longitude,
    latitudeDelta: degrees(north - south), longitudeDelta,
  };
}

export function distanceMeters(a: Position, b: Position): number {
  const lat = radians(b.latitude - a.latitude);
  const lon = radians(b.longitude - a.longitude);
  const h = Math.sin(lat / 2) ** 2
    + Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(lon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))));
}

export function shouldDisplayFix(previous: Position, next: Position, elapsedMs: number): boolean {
  return elapsedMs >= MIN_RENDER_INTERVAL_MS
    && (elapsedMs >= STATIONARY_REFRESH_MS || distanceMeters(previous, next) >= MIN_MOVEMENT_M);
}
