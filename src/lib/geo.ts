import type {
  ActiveUnit,
  Coordinates,
  MapRouteFilter,
  MapTransportFilter,
  TransitRouteId,
  TransitStop,
  UnitArrivalEstimate,
} from '../types';

const EARTH_RADIUS_METERS = 6371000;

/**
 * Haversine distance in meters between two WGS84 coordinates.
 */
export function haversineDistanceMeters(a: Coordinates, b: Coordinates): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);

  const h =
    sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;

  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Computes total Haversine length of a polyline in meters.
 */
export function computePolylineLengthMeters(
  polyline: [number, number][]
): number {
  let total = 0;
  for (let i = 0; i < polyline.length - 1; i++) {
    const a = polyline[i];
    const b = polyline[i + 1];
    if (!a || !b) continue;
    total += haversineDistanceMeters(
      {lat: a[0], lng: a[1]},
      {lat: b[0], lng: b[1]}
    );
  }
  return total;
}

/**
 * Calculates initial compass bearing in degrees [0..360) from point A to B.
 */
export function computeBearingDegrees(a: Coordinates, b: Coordinates): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const dLng = toRad(b.lng - a.lng);

  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/**
 * Interpolates a coordinate along a polyline given progress t in [0, 1].
 */
export function interpolateAlongRoute(
  polyline: [number, number][],
  progress: number
): Coordinates {
  const first = polyline[0];
  if (!first) return {lat: 10.4932, lng: -66.8548};
  if (polyline.length === 1) return {lat: first[0], lng: first[1]};

  const clamped = Math.max(0, Math.min(1, progress));
  const totalSegments = polyline.length - 1;
  const scaled = clamped * totalSegments;
  const idx = Math.min(Math.floor(scaled), totalSegments - 1);
  const localT = scaled - idx;

  const p1 = polyline[idx] ?? first;
  const p2 = polyline[idx + 1] ?? p1;
  const [lat1, lng1] = p1;
  const [lat2, lng2] = p2;

  return {
    lat: lat1 + (lat2 - lat1) * localT,
    lng: lng1 + (lng2 - lng1) * localT,
  };
}

/**
 * Interpolates both coordinates and local travel bearing along a polyline.
 */
export function interpolateAlongRouteWithHeading(
  polyline: [number, number][],
  progress: number,
  direction: 1 | -1
): {lat: number; lng: number; headingDeg: number} {
  const pos = interpolateAlongRoute(polyline, progress);
  const delta = 0.012 * direction;
  const aheadProgress = Math.max(0, Math.min(1, progress + delta));
  const aheadPos = interpolateAlongRoute(polyline, aheadProgress);
  const headingDeg =
    aheadProgress === progress
      ? direction === 1
        ? 95
        : 275
      : computeBearingDegrees(pos, aheadPos);

  return {lat: pos.lat, lng: pos.lng, headingDeg};
}

/**
 * Finds the normalized progress [0..1] along a polyline closest to a given coordinate.
 */
export function getStopProgressOnPolyline(
  stop: TransitStop,
  polyline: [number, number][]
): number {
  if (polyline.length <= 1) return 0;
  let bestIdx = 0;
  let bestDist = Number.POSITIVE_INFINITY;
  for (let i = 0; i < polyline.length; i++) {
    const point = polyline[i];
    if (!point) continue;
    const d = haversineDistanceMeters(
      {lat: stop.lat, lng: stop.lng},
      {lat: point[0], lng: point[1]}
    );
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return bestIdx / (polyline.length - 1);
}

/**
 * Calculates directional remaining route distance (meters) and dynamic ETA for a unit
 * approaching a target stop, taking into account travel direction, turnaround,
 * current simulated speed, and station dwell time.
 */
export function calculateUnitArrivalEstimate(
  unit: ActiveUnit,
  stop: TransitStop,
  routePolylines: Record<TransitRouteId, [number, number][]>
): UnitArrivalEstimate {
  const polyline = routePolylines[unit.routeId];
  const totalRouteLengthM = Math.max(1200, computePolylineLengthMeters(polyline));
  const stopProgress = getStopProgressOnPolyline(stop, polyline);
  const unitProgress = Math.max(0, Math.min(1, unit.routeProgress));

  const isStoppedAtThisStop =
    Boolean(unit.dwellTicksRemaining && unit.dwellTicksRemaining > 0) &&
    unit.stoppedAtStopName === stop.name;

  // Directional distance along the out-and-back corridor (in normalized progress units)
  let deltaProgress = 0;
  if (unit.direction === 1) {
    if (stopProgress >= unitProgress) {
      deltaProgress = stopProgress - unitProgress;
    } else {
      // Goes to East terminal (1.0) and turns back West to stop
      deltaProgress = 1 - unitProgress + (1 - stopProgress);
    }
  } else {
    if (stopProgress <= unitProgress) {
      deltaProgress = unitProgress - stopProgress;
    } else {
      // Goes to West terminal (0.0) and turns back East to stop
      deltaProgress = unitProgress + stopProgress;
    }
  }

  const remainingMeters = isStoppedAtThisStop
    ? 0
    : Math.round(deltaProgress * totalRouteLengthM);

  // Use real current speed when moving, or realistic cruise speed when briefly dwelling at another stop
  const effectiveSpeedKmh = Math.max(
    14,
    unit.speedKmh > 4
      ? unit.speedKmh
      : unit.baseSpeedKmh ??
          (unit.transportType === 'metro'
            ? 42
            : unit.transportType === 'metrobus'
              ? 22
              : 25)
  );
  const speedMps = (effectiveSpeedKmh * 1000) / 3600;

  // Add realistic brief dwell overhead for intermediate stops (~12s per intermediate stop)
  const approxIntermediateStops = Math.floor(deltaProgress * 7);
  const dwellBufferSec = isStoppedAtThisStop
    ? 0
    : approxIntermediateStops * 10 + (unit.dwellTicksRemaining ?? 0) * 1.2;

  const etaSeconds = isStoppedAtThisStop
    ? 0
    : Math.max(15, Math.round(remainingMeters / speedMps + dwellBufferSec));

  const etaMinutes = isStoppedAtThisStop
    ? 0
    : Math.max(1, Math.round(etaSeconds / 60));

  const isArrivingNow = isStoppedAtThisStop || remainingMeters <= 95;

  const directionText =
    unit.routeId === 'metro-l1'
      ? unit.direction === 1
        ? 'Sentido Este · Palo Verde'
        : 'Sentido Oeste · Propatria'
      : unit.routeId === 'surface-metrobus-221'
        ? unit.direction === 1
          ? 'Sentido Este · La California'
          : 'Sentido Oeste · Plz. Venezuela'
        : unit.direction === 1
          ? 'Sentido Este · Petare'
          : 'Sentido Oeste · Plz. Venezuela';

  return {
    unit,
    distanceMeters: remainingMeters,
    etaSeconds,
    etaMinutes,
    isArrivingNow,
    isStoppedAtThisStop,
    directionText,
  };
}

/**
 * Returns the next N (default 3) active units approaching a target stop,
 * filtered by active transport/route filters and sorted by real-time ETA.
 */
export function getNextApproachingUnitsForStop(
  units: ActiveUnit[],
  stop: TransitStop,
  routePolylines: Record<TransitRouteId, [number, number][]>,
  options?: {
    limit?: number;
    transportFilter?: MapTransportFilter;
    routeFilter?: MapRouteFilter;
  }
): UnitArrivalEstimate[] {
  const limit = options?.limit ?? 3;
  const transportFilter = options?.transportFilter ?? 'all';
  const routeFilter = options?.routeFilter ?? 'all';

  const matchingUnits = units.filter((u) => {
    if (!u.isActive) return false;
    if (transportFilter === 'metro' && u.transportType !== 'metro') return false;
    if (transportFilter === 'superficial' && u.transportType === 'metro') {
      return false;
    }
    if (routeFilter !== 'all' && u.routeId !== routeFilter) return false;
    return stop.routeIds.includes(u.routeId);
  });

  // Fallback: if strict route intersection yields < 3 units under 'all' filter, include other active units on matching category
  const candidatePool =
    matchingUnits.length > 0
      ? matchingUnits
      : units.filter((u) => {
          if (!u.isActive) return false;
          if (transportFilter === 'metro') return u.transportType === 'metro';
          if (transportFilter === 'superficial')
            return u.transportType !== 'metro';
          return true;
        });

  return candidatePool
    .map((unit) => calculateUnitArrivalEstimate(unit, stop, routePolylines))
    .sort((a, b) => a.etaSeconds - b.etaSeconds)
    .slice(0, limit);
}

/**
 * Formats distance in meters or kilometers for crisp Spanish UI display.
 */
export function formatDistanceMeters(meters: number): string {
  const rounded = Math.max(0, Math.round(meters));
  if (rounded >= 1000) {
    return `${(rounded / 1000).toFixed(1)} km`;
  }
  return `${rounded} m`;
}

/**
 * Generates a unique 6-character alphanumeric voucher code (no ambiguous 0/O/1/I).
 */
export function generateVoucherCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

/**
 * Formats remaining milliseconds as MM:SS for countdown displays.
 */
export function formatCountdown(msRemaining: number): string {
  const safeSeconds = Math.max(0, Math.ceil(msRemaining / 1000));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}
