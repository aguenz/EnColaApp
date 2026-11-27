export type UserRole = 'passenger' | 'driver' | 'gov';

export type TransportType = 'camioneta' | 'metro' | 'metrobus';

export type OccupancyStatus = 'libre' | 'de_pie' | 'full';

export type MetroStatus = 'fluido' | 'retraso' | 'cerrado';

export type MerchantCategory = 'all' | 'cafe' | 'comida' | 'saldo';

export type PassengerTab = 'route' | 'merchants' | 'profile';

export type RoadAlertType =
  | 'traffic'
  | 'full'
  | 'detour'
  | 'checkpoint'
  | 'mechanical'
  | 'accident';

export type FleetIncidentType =
  | 'falla_mecanica'
  | 'accidentada'
  | 'fuera_de_servicio'
  | 'incidencia_vial';

export type FleetIncidentStatus =
  | 'fuera_de_operacion'
  | 'critico'
  | 'en_revision'
  | 'atendido';

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  avatarInitials: string;
  avatarUrl?: string;
  role: UserRole;
  unitCode: string | null;
  confirmedPoints: number;
  pendingPoints: number;
  isDemo: boolean;
}

export type TransitRouteId =
  | 'metro-l1'
  | 'surface-miranda'
  | 'surface-metrobus-221';

export type MapTransportFilter = 'all' | 'metro' | 'superficial';

export type MapRouteFilter = 'all' | TransitRouteId;

export interface TransitStop {
  id: string;
  slug: string;
  name: string;
  zone: string;
  lat: number;
  lng: number;
  transportTypes: TransportType[];
  routeIds: TransitRouteId[];
  directionLabel: string;
  waitingCount: number;
  metroStatus: MetroStatus;
  routeIndex: number; // Position along Av. Francisco de Miranda route
  metroRouteIndex?: number; // Position along Metro Línea 1 route
}

export interface ActiveUnit {
  id: string;
  unitCode: string;
  plate: string;
  driverName: string;
  routeId: TransitRouteId;
  routeName: string;
  transportType: TransportType;
  lat: number;
  lng: number;
  speedKmh: number;
  baseSpeedKmh?: number;
  headingDeg?: number;
  occupancy: OccupancyStatus;
  isActive: boolean;
  outOfServiceReason?: string | null;
  direction: 1 | -1;
  routeProgress: number; // 0..1 along route polyline for fluid telemetry simulation
  dwellTicksRemaining?: number; // Brief station/stop dwell ticks when arriving at a stop
  stoppedAtStopName?: string | null;
  lastVisitedStopId?: string | null;
  isUserDriverUnit?: boolean;
  pagoMovil: {
    bank: string;
    phone: string;
    idNumber: string;
    fareBs: number;
  };
}

export interface UnitArrivalEstimate {
  unit: ActiveUnit;
  distanceMeters: number;
  etaSeconds: number;
  etaMinutes: number;
  isArrivingNow: boolean;
  isStoppedAtThisStop: boolean;
  directionText: string;
}

export interface RoadAlert {
  id: string;
  type: RoadAlertType;
  label: string;
  stopName: string;
  timeAgo: string;
  reporter: string;
}

export interface FleetIncident {
  id: string;
  unitCode: string;
  plate: string;
  transportType: TransportType;
  lineName: string;
  driverName: string;
  incidentType: FleetIncidentType;
  detail: string;
  stopName: string;
  recurrenceCount: number;
  status: FleetIncidentStatus;
  reportedAt: string;
  isLiveDriverReport?: boolean;
}

export interface HourlyCorridorSlot {
  hourLabel: string;
  rangeLabel: string;
  demandPct: number; // 0..100
  activeUnits: number;
  recommendedUnits: number;
  period: 'pico' | 'valle' | 'normal';
  energyAction: string;
}

export interface PendingQueueReport {
  id: string;
  stopId: string;
  stopName: string;
  stopLat: number;
  stopLng: number;
  pointsAwarded: number;
  reportedAt: number;
  status: 'pending' | 'confirmed';
}

export interface Merchant {
  id: string;
  name: string;
  category: Exclude<MerchantCategory, 'all'>;
  emoji: string;
  stopId: string;
  lat: number;
  lng: number;
  referenceStop: string;
  offerTitle: string;
  offerDescription: string;
  pointsCost: number;
  imageUrl: string;
}

export interface RedemptionTicket {
  id: string;
  merchantId: string;
  merchantName: string;
  merchantEmoji: string;
  referenceStop: string;
  offerTitle: string;
  code: string;
  pointsSpent: number;
  createdAt: number;
  expiresAt: number; // timestamp in ms (createdAt + 3 * 60 * 1000)
}

export interface TransitNotification {
  id: string;
  tone: 'emerald' | 'amber' | 'blue' | 'red';
  title: string;
  message: string;
}
