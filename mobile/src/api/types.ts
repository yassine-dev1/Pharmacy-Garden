/** Formats HTTP communs, alignés sur docs/api-contract.md. */
export type HealthResponse = { status: 'ok' };
export type NearestFilter = 'open' | '24h';
export const DEFAULT_NEAREST_LIMIT = 3;
export const MAX_NEAREST_LIMIT = 10;
export const MAX_RADIUS_RESULTS = 100;

export type Position = Readonly<{ latitude: number; longitude: number }>;

export type DrivingRoute = {
  status: 'ok';
  profile: 'driving';
  distance_m: number;
  duration_s: number;
  geometry: { type: 'LineString'; coordinates: [number, number][] };
};
export type RouteResponse = DrivingRoute | {
  status: 'no_route'; profile: 'driving'; distance_m: null; duration_s: null; geometry: null;
};

export type NearestPharmacy = {
  id: number;
  name: string;
  address: string;
  phone: string | null;
  latitude: number;
  longitude: number;
  distance_m: number;
  has_active_24h_duty: boolean;
  last_status: 'open' | 'closed' | null;
  last_confirmed_at: string | null;
};

export type ConfirmationStatus = 'open' | 'closed';
export type RadiusResult = { pharmacies: NearestPharmacy[]; total: number; truncated: boolean };
export type AcceptedConfirmation = { pharmacy_id: number; event_id: string; status: ConfirmationStatus };

export type OpenPharmacy = {
  id: number;
  name: string;
  address: string;
  phone: string | null;
  last_status: ConfirmationStatus | null;
  minutes_ago: number | null;
};

export type RecentConfirmation = {
  id: number;
  name: string;
  status: ConfirmationStatus;
  confirmed_at?: string;
  minutes_ago: number;
};

export type CoverageGeometry =
  | { type: 'Polygon'; coordinates: number[][][] }
  | { type: 'MultiPolygon'; coordinates: number[][][][] };

export type CoverageResponse = {
  radius_m: number;
  open_count: number;
  covered_pct: number;
  uncovered_pct: number;
  covered: CoverageGeometry | null;
  uncovered: CoverageGeometry | null;
  open_pharmacies: { id: number; name: string; lat: number; lon: number }[];
};
