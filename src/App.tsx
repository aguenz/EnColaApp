import {useCallback, useEffect, useMemo, useState} from 'react';
import {APIProvider} from '@vis.gl/react-google-maps';
import {AnimatePresence, motion} from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Bus,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Coins,
  Landmark,
  LogOut,
  MapPin,
  Navigation,
  QrCode,
  Radio,
  ShoppingBag,
  TrainFront,
  User,
  Users,
} from 'lucide-react';
import {CaracasTransitMap} from './components/map/CaracasTransitMap';
import {AnimatedTransitBackground} from './components/ui/AnimatedTransitBackground';
import {EnColaLogo} from './components/ui/EnColaLogo';
import {OfflineIndicator} from './components/ui/OfflineIndicator';
import {SplashIntro} from './components/ui/SplashIntro';
import {ThemeToggleButton} from './components/ui/ThemeToggleButton';
import {GovDashboardView} from './features/admin/GovDashboardView';
import {AuthScreen} from './features/auth/AuthScreen';
import {DriverControlsSheet} from './features/driver/DriverControlsSheet';
import {DriverQrModal} from './features/driver/DriverQrModal';
import {AnimatedTicketModal} from './features/merchants/AnimatedTicketModal';
import {MerchantsSheet} from './features/merchants/MerchantsSheet';
import {FareCalculatorModal} from './features/passenger/FareCalculatorModal';
import {
  getTop3Arrivals,
  PassengerRouteSheet,
} from './features/passenger/PassengerRouteSheet';
import {UnitQrScannerModal} from './features/passenger/UnitQrScannerModal';
import {ProfileSheet} from './features/profile/ProfileSheet';
import {useProofOfTransit} from './hooks/useProofOfTransit';
import {
  AV_FRANCISCO_DE_MIRANDA_ROUTE,
  INITIAL_FLEET_INCIDENTS,
  INITIAL_MERCHANTS,
  INITIAL_ROAD_ALERTS,
  INITIAL_STOPS,
  INITIAL_UNITS,
  METRO_LINE_1_ROUTE,
  METROBUS_221_ROUTE,
  TRANSIT_ROUTE_POLYLINES,
} from './lib/caracasData';
import {
  formatDistanceMeters,
  generateVoucherCode,
  getStopProgressOnPolyline,
  interpolateAlongRouteWithHeading,
} from './lib/geo';
import {supabase} from './lib/supabase';
import type {
  ActiveUnit,
  Coordinates,
  FleetIncident,
  FleetIncidentType,
  MapRouteFilter,
  MapTransportFilter,
  Merchant,
  OccupancyStatus,
  PassengerTab,
  RedemptionTicket,
  RoadAlert,
  RoadAlertType,
  TransitNotification,
  TransitRouteId,
  TransitStop,
  UserProfile,
  UserRole,
} from './types';

import camilaAvatar from './assets/images/avatar_camila_pasajero_1795725030121.jpg';
import robertoAvatar from './assets/images/avatar_roberto_conductor_1795725029462.jpg';

const ROUTE_MAX_INDEX = AV_FRANCISCO_DE_MIRANDA_ROUTE.length - 1;
const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const CAMILA_AVATAR_URL = camilaAvatar;
const ROBERTO_AVATAR_URL = robertoAvatar;

const DEFAULT_ORIGIN_STOP: TransitStop =
  INITIAL_STOPS.find((s) => s.id === 'stop-chacaito') ?? INITIAL_STOPS[0]!;
const DEFAULT_DEST_STOP: TransitStop =
  INITIAL_STOPS.find((s) => s.id === 'stop-los-cortijos') ??
  INITIAL_STOPS[INITIAL_STOPS.length - 1]!;
const DEFAULT_DRIVER_UNIT: ActiveUnit =
  INITIAL_UNITS.find((u) => u.transportType !== 'metro') ?? INITIAL_UNITS[0]!;

// Precompute normalized route progress of each stop on every transit route
// so the live GPS telemetry simulator triggers accurate dwell pauses at stations/stops.
const ROUTE_STOP_PROGRESS_MAP: Record<
  TransitRouteId,
  Array<{id: string; name: string; progress: number}>
> = (Object.keys(TRANSIT_ROUTE_POLYLINES) as TransitRouteId[]).reduce(
  (acc, routeId) => {
    const polyline = TRANSIT_ROUTE_POLYLINES[routeId];
    acc[routeId] = INITIAL_STOPS.filter((s) => s.routeIds.includes(routeId))
      .map((stop) => ({
        id: stop.id,
        name: stop.name,
        progress: getStopProgressOnPolyline(stop, polyline),
      }))
      .sort((a, b) => a.progress - b.progress);
    return acc;
  },
  {} as Record<
    TransitRouteId,
    Array<{id: string; name: string; progress: number}>
  >
);

const GOOGLE_MAPS_API_KEY =
  (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) ?? '';

function getCompactOccupancyMeta(occ: ActiveUnit['occupancy']) {
  if (occ === 'libre') {
    return {
      label: 'Asientos libres',
      colorClass: 'text-emerald-600 dark:text-emerald-400',
    };
  }
  if (occ === 'de_pie') {
    return {label: 'De pie', colorClass: 'text-amber-600 dark:text-amber-400'};
  }
  return {label: 'Full', colorClass: 'text-red-600 dark:text-red-400'};
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = window.localStorage.getItem('encola-theme');
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const [showSplash, setShowSplash] = useState<boolean>(true);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [activeTab, setActiveTab] = useState<PassengerTab>('route');
  const [sheetExpanded, setSheetExpanded] = useState<boolean>(false);
  const [isStopMenuOpen, setIsStopMenuOpen] = useState<boolean>(false);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState<boolean>(false);

  // Sync Tailwind v4 class-based dark mode + browser theme-color meta
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem('encola-theme', theme);
    } catch {
      // Ignore storage errors in private frames
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        theme === 'dark' ? '#0F172A' : '#F4F7FB'
      );
    }
  }, [theme]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  // Listen for Google Maps Platform quota exhaustion events (Demo Key defense)
  useEffect(() => {
    const handleQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    };
  }, []);

  // Core Caracas real-time transit state
  const [stops, setStops] = useState<TransitStop[]>(INITIAL_STOPS);
  const [units, setUnits] = useState<ActiveUnit[]>(INITIAL_UNITS);
  const [merchants] = useState<Merchant[]>(INITIAL_MERCHANTS);
  const [roadAlerts, setRoadAlerts] =
    useState<RoadAlert[]>(INITIAL_ROAD_ALERTS);
  const [fleetIncidents, setFleetIncidents] = useState<FleetIncident[]>(
    INITIAL_FLEET_INCIDENTS
  );
  const [energySchemeActive, setEnergySchemeActive] = useState<boolean>(false);
  const [appliedMeasures, setAppliedMeasures] = useState<string[]>([]);
  const [dispatchedReliefCount, setDispatchedReliefCount] = useState<number>(0);
  const [shiftValidatedPassengers, setShiftValidatedPassengers] =
    useState<number>(28);

  // Journey Selection State
  const [originStopId, setOriginStopId] = useState<string>(
    DEFAULT_ORIGIN_STOP.id
  );
  const [destinationStopId, setDestinationStopId] = useState<string>(
    DEFAULT_DEST_STOP.id
  );
  const [driverDirection, setDriverDirection] = useState<1 | -1>(1);

  // Quick Map Filters, Manual Pin Simulation & Live GPS Telemetry Controls
  const [transportFilter, setTransportFilter] =
    useState<MapTransportFilter>('all');
  const [routeFilter, setRouteFilter] = useState<MapRouteFilter>('all');
  const [isMapPinMode, setIsMapPinMode] = useState<boolean>(false);
  const [telemetryPaused, setTelemetryPaused] = useState<boolean>(false);
  const [telemetrySpeed, setTelemetrySpeed] = useState<1 | 2 | 4>(1);

  const [focusTarget, setFocusTarget] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
    ts: number;
  } | null>(null);

  // Modals & Tickets
  const [isFareCalcOpen, setIsFareCalcOpen] = useState(false);
  const [isQrScannerOpen, setIsQrScannerOpen] = useState(false);
  const [isDriverQrOpen, setIsDriverQrOpen] = useState(false);
  const [redemptions, setRedemptions] = useState<RedemptionTicket[]>([]);
  const [openTicket, setOpenTicket] = useState<RedemptionTicket | null>(null);
  const [toast, setToast] = useState<TransitNotification | null>(null);

  const showToast = useCallback(
    (tone: TransitNotification['tone'], title: string, message: string) => {
      const id = `toast-${Date.now()}`;
      setToast({id, tone, title, message});
      window.setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, 3600);
    },
    []
  );

  // Optional Supabase OAuth Session Hydration
  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let mounted = true;

    const loadSession = async () => {
      try {
        const {data} = await client.auth.getSession();
        const user = data.session?.user;
        if (!user || !mounted) return;

        const {data: dbProfile} = await client
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .maybeSingle();

        if (!mounted) return;
        const name =
          dbProfile?.full_name ||
          (user.user_metadata?.full_name as string | undefined) ||
          'Viajero Caracas';

        setProfile({
          id: user.id,
          email: user.email ?? 'usuario@encola.ve',
          fullName: name,
          avatarInitials: name
            .split(' ')
            .slice(0, 2)
            .map((w: string) => w[0]?.toUpperCase() ?? '')
            .join(''),
          role: dbProfile?.role === 'driver' ? 'driver' : 'passenger',
          unitCode: dbProfile?.unit_code ?? null,
          confirmedPoints: dbProfile?.confirmed_points ?? 0,
          pendingPoints: dbProfile?.pending_points ?? 0,
          isDemo: false,
        });
        setActiveTab('route');
        setSheetExpanded(false);
      } catch {
        // Silently degrade to local Demo Mode if Supabase is unreachable
      }
    };

    void loadSession();
    return () => {
      mounted = false;
    };
  }, []);

  // Active Live GPS Telemetry Emulator: Metro L1 Trains + Surface Camionetas & Metrobús
  // Includes variable speeds per route, heading bearings, and realistic station/stop dwell pauses.
  useEffect(() => {
    if (!profile || telemetryPaused) return;

    const intervalMs = Math.max(260, Math.round(1100 / telemetrySpeed));
    const timer = window.setInterval(() => {
      setUnits((prevUnits) =>
        prevUnits.map((unit, unitIndex) => {
          if (!unit.isActive) return unit;

          const polyline = TRANSIT_ROUTE_POLYLINES[unit.routeId];
          const routeStops = ROUTE_STOP_PROGRESS_MAP[unit.routeId] ?? [];

          // Dwell pause at station/stop before resuming route
          if ((unit.dwellTicksRemaining ?? 0) > 0) {
            const nextDwell = (unit.dwellTicksRemaining ?? 1) - 1;
            if (nextDwell > 0) {
              return {
                ...unit,
                speedKmh: 0,
                dwellTicksRemaining: nextDwell,
              };
            }
            const resumeSpeed =
              unit.baseSpeedKmh ??
              (unit.transportType === 'metro'
                ? 44
                : unit.transportType === 'metrobus'
                  ? 22
                  : 26);
            return {
              ...unit,
              speedKmh: resumeSpeed,
              dwellTicksRemaining: 0,
              stoppedAtStopName: null,
            };
          }

          // Variable movement step & realistic speed modulation per vehicle type
          const wave = Math.sin(unit.routeProgress * 14 + unitIndex * 1.7);
          const baseStep =
            unit.transportType === 'metro'
              ? 0.0155
              : unit.transportType === 'metrobus'
                ? 0.0095
                : 0.0118;
          const step = baseStep * (1 + wave * 0.14);

          const prevProgress = unit.routeProgress;
          let nextProgress = prevProgress + step * unit.direction;
          let nextDirection = unit.direction;
          let nextLastVisited = unit.lastVisitedStopId ?? null;

          if (nextProgress >= 1) {
            nextProgress = 1;
            nextDirection = -1;
            nextLastVisited = null;
          } else if (nextProgress <= 0) {
            nextProgress = 0;
            nextDirection = 1;
            nextLastVisited = null;
          }

          // Detect arrival at a station/stop along this route to trigger a brief dwell pause
          const reachedStop = routeStops.find((st) => {
            if (st.id === nextLastVisited) return false;
            if (unit.direction === 1) {
              return (
                st.progress >= prevProgress - 0.002 &&
                st.progress <= nextProgress + 0.004
              );
            }
            return (
              st.progress <= prevProgress + 0.002 &&
              st.progress >= nextProgress - 0.004
            );
          });

          if (reachedStop) {
            const snapped = interpolateAlongRouteWithHeading(
              polyline,
              reachedStop.progress,
              nextDirection
            );
            return {
              ...unit,
              lat: snapped.lat,
              lng: snapped.lng,
              headingDeg: snapped.headingDeg,
              direction: nextDirection,
              routeProgress: reachedStop.progress,
              speedKmh: 0,
              dwellTicksRemaining: unit.transportType === 'metro' ? 3 : 2,
              stoppedAtStopName: reachedStop.name,
              lastVisitedStopId: reachedStop.id,
            };
          }

          const {lat, lng, headingDeg} = interpolateAlongRouteWithHeading(
            polyline,
            nextProgress,
            nextDirection
          );

          const baseSpeed =
            unit.baseSpeedKmh ??
            (unit.transportType === 'metro'
              ? 45
              : unit.transportType === 'metrobus'
                ? 22
                : 25);
          const speedJitter =
            unit.transportType === 'metro'
              ? Math.round(wave * 6)
              : Math.round(wave * 5);
          const minSpeed = unit.transportType === 'metro' ? 34 : 15;

          return {
            ...unit,
            lat,
            lng,
            headingDeg,
            direction: nextDirection,
            routeProgress: nextProgress,
            speedKmh: Math.max(minSpeed, baseSpeed + speedJitter),
            dwellTicksRemaining: 0,
            stoppedAtStopName: null,
            lastVisitedStopId: nextLastVisited,
          };
        })
      );
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [profile, telemetryPaused, telemetrySpeed]);

  // Proof of Transit callbacks
  const handlePointsPendingAdded = useCallback(
    (points: number, stopId: string) => {
      setProfile((prev) =>
        prev ? {...prev, pendingPoints: prev.pendingPoints + points} : prev
      );
      setStops((prev) =>
        prev.map((s) =>
          s.id === stopId ? {...s, waitingCount: s.waitingCount + 1} : s
        )
      );
    },
    []
  );

  const handlePointsConfirmed = useCallback(
    (
      points: number,
      stopId: string,
      _method: 'gps_velocity' | 'qr_scan',
      detail: string
    ) => {
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              confirmedPoints: prev.confirmedPoints + points,
              pendingPoints: Math.max(0, prev.pendingPoints - points),
            }
          : prev
      );
      setStops((prev) =>
        prev.map((s) =>
          s.id === stopId
            ? {...s, waitingCount: Math.max(0, s.waitingCount - 1)}
            : s
        )
      );
      showToast('emerald', `+${points} pts confirmados`, detail);
    },
    [showToast]
  );

  const proof = useProofOfTransit({
    stops,
    activeUnits: units,
    isDemo: profile?.isDemo ?? true,
    onPointsPendingAdded: handlePointsPendingAdded,
    onPointsConfirmed: handlePointsConfirmed,
  });

  // Resolve origin, destination & driver next stop
  const originStop = useMemo(
    () => stops.find((s) => s.id === originStopId) ?? DEFAULT_ORIGIN_STOP,
    [stops, originStopId]
  );

  const destinationStop = useMemo<TransitStop>(() => {
    const found = stops.find((s) => s.id === destinationStopId);
    if (found && found.id !== originStop.id) return found;
    return (
      stops.find((s) => s.id !== originStop.id) ??
      stops[stops.length - 1] ??
      DEFAULT_DEST_STOP
    );
  }, [stops, destinationStopId, originStop.id]);

  const driverNextStop = useMemo<TransitStop>(() => {
    const idx = stops.findIndex((s) => s.id === originStop.id);
    if (driverDirection === 1) {
      return (
        stops[Math.min(stops.length - 1, idx + 1)] ??
        stops[stops.length - 1] ??
        DEFAULT_DEST_STOP
      );
    }
    return stops[Math.max(0, idx - 1)] ?? stops[0] ?? DEFAULT_ORIGIN_STOP;
  }, [stops, originStop.id, driverDirection]);

  // Dynamic Next 3 Approaching Units (recalculated live on every telemetry tick)
  const nextThreeArrivals = useMemo(
    () => getTop3Arrivals(units, originStop, transportFilter, routeFilter),
    [units, originStop, transportFilter, routeFilter]
  );

  const closestArrival = nextThreeArrivals[0] ?? null;
  const closestUnit = closestArrival?.unit ?? null;

  // Highlighted route segment on Google Maps
  const highlightedSegment = useMemo<[number, number][] | undefined>(() => {
    if (!profile) return undefined;
    const targetEndStop =
      profile.role === 'driver' ? driverNextStop : destinationStop;

    if (transportFilter === 'metro' || routeFilter === 'metro-l1') {
      const startIdx = Math.min(
        originStop.metroRouteIndex ?? originStop.routeIndex,
        targetEndStop.metroRouteIndex ?? targetEndStop.routeIndex
      );
      const endIdx = Math.max(
        originStop.metroRouteIndex ?? originStop.routeIndex,
        targetEndStop.metroRouteIndex ?? targetEndStop.routeIndex
      );
      if (startIdx === endIdx) return undefined;
      return METRO_LINE_1_ROUTE.slice(
        Math.max(0, startIdx),
        Math.min(METRO_LINE_1_ROUTE.length, endIdx + 1)
      );
    }

    if (routeFilter === 'surface-metrobus-221') {
      const maxIdx = METROBUS_221_ROUTE.length - 1;
      const startIdx = Math.min(
        maxIdx,
        Math.min(originStop.routeIndex, targetEndStop.routeIndex)
      );
      const endIdx = Math.min(
        maxIdx,
        Math.max(originStop.routeIndex, targetEndStop.routeIndex)
      );
      if (startIdx === endIdx) return undefined;
      return METROBUS_221_ROUTE.slice(startIdx, endIdx + 1);
    }

    const startIdx = Math.min(originStop.routeIndex, targetEndStop.routeIndex);
    const endIdx = Math.max(originStop.routeIndex, targetEndStop.routeIndex);
    if (startIdx === endIdx) return undefined;
    return AV_FRANCISCO_DE_MIRANDA_ROUTE.slice(startIdx, endIdx + 1);
  }, [
    profile,
    originStop,
    destinationStop,
    driverNextStop,
    transportFilter,
    routeFilter,
  ]);

  // Simulate user location by clicking anywhere on the map + Haversine nearest stop
  const handleMapClickSimulateLocation = useCallback(
    (coords: Coordinates) => {
      const result = proof.setManualUserCoords(coords);
      setOriginStopId(result.nearestStop.id);
      setIsMapPinMode(false);
      showToast(
        'emerald',
        `Más cercana: ${result.nearestStop.name}`,
        `Distancia Haversine: ${formatDistanceMeters(result.distanceMeters)} · ETAs actualizados.`
      );
    },
    [proof, showToast]
  );

  const handleEnableLiveGps = useCallback(() => {
    proof.enableLiveGps();
    setIsMapPinMode(false);
    showToast(
      'blue',
      'GPS en vivo solicitado',
      'Buscando tu ubicación real para calcular la parada más cercana.'
    );
  }, [proof, showToast]);

  const handleCycleTelemetrySpeed = useCallback(() => {
    setTelemetrySpeed((prev) => (prev === 1 ? 2 : prev === 2 ? 4 : 1));
  }, []);

  // 1-Tap Auth Handlers -> Enter Live Full-Height Map Immediately
  const handleStartDemoPassenger = () => {
    setProfile({
      id: 'demo-passenger-ccs',
      email: 'pasajero.demo@encola.ve',
      fullName: 'Camila Mendoza',
      avatarInitials: 'CM',
      avatarUrl: CAMILA_AVATAR_URL,
      role: 'passenger',
      unitCode: null,
      confirmedPoints: 45,
      pendingPoints: 0,
      isDemo: true,
    });
    const startStop: TransitStop =
      stops.find((s) => s.id === DEFAULT_ORIGIN_STOP.id) ??
      stops[0] ??
      DEFAULT_ORIGIN_STOP;
    const destStop: TransitStop =
      stops.find((s) => s.id === DEFAULT_DEST_STOP.id) ??
      stops[stops.length - 1] ??
      DEFAULT_DEST_STOP;
    setOriginStopId(startStop.id);
    setDestinationStopId(destStop.id);
    proof.simulateAtStop(startStop);
    setActiveTab('route');
    setSheetExpanded(false);
    setIsStopMenuOpen(false);
    setFocusTarget({
      lat: startStop.lat,
      lng: startStop.lng,
      zoom: 15,
      ts: Date.now(),
    });
  };

  const handleStartDemoDriver = () => {
    setProfile({
      id: 'demo-driver-ccs',
      email: 'roberto.herrera@encola.ve',
      fullName: 'Roberto Herrera',
      avatarInitials: 'RH',
      avatarUrl: ROBERTO_AVATAR_URL,
      role: 'driver',
      unitCode: 'UNIDAD-01',
      confirmedPoints: 45,
      pendingPoints: 0,
      isDemo: true,
    });
    const startStop: TransitStop =
      stops.find((s) => s.id === DEFAULT_ORIGIN_STOP.id) ??
      stops[0] ??
      DEFAULT_ORIGIN_STOP;
    setOriginStopId(startStop.id);
    setDriverDirection(1);
    setUnits((prev) =>
      prev.map((u) => ({
        ...u,
        isUserDriverUnit: u.unitCode === 'UNIDAD-01',
      }))
    );
    setActiveTab('route');
    setSheetExpanded(false);
    setIsStopMenuOpen(false);
    setFocusTarget({
      lat: startStop.lat,
      lng: startStop.lng,
      zoom: 15,
      ts: Date.now(),
    });
  };

  const handleStartDemoGov = () => {
    setProfile({
      id: 'demo-gov-ccs',
      email: 'gestion.vial@encola.ve',
      fullName: 'Centro de Control Vial',
      avatarInitials: 'CC',
      role: 'gov',
      unitCode: null,
      confirmedPoints: 0,
      pendingPoints: 0,
      isDemo: true,
    });
    setActiveTab('route');
    setSheetExpanded(false);
    setIsStopMenuOpen(false);
  };

  const handleDirectLogin = ({
    role,
    identifier,
    fullName,
  }: {
    role: UserRole;
    identifier: string;
    fullName?: string;
  }) => {
    const resolvedName =
      fullName || (role === 'driver' ? 'Roberto Herrera' : 'Camila Mendoza');
    const initials = resolvedName
      .split(' ')
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('');
    const startStop: TransitStop =
      stops.find((s) => s.id === DEFAULT_ORIGIN_STOP.id) ??
      stops[0] ??
      DEFAULT_ORIGIN_STOP;
    const destStop: TransitStop =
      stops.find((s) => s.id === DEFAULT_DEST_STOP.id) ??
      stops[stops.length - 1] ??
      DEFAULT_DEST_STOP;
    setProfile({
      id: `direct-${Date.now()}`,
      email: identifier,
      fullName: resolvedName,
      avatarInitials: initials || 'RC',
      avatarUrl: role === 'driver' ? ROBERTO_AVATAR_URL : CAMILA_AVATAR_URL,
      role,
      unitCode: role === 'driver' ? 'UNIDAD-01' : null,
      confirmedPoints: 45,
      pendingPoints: 0,
      isDemo: true,
    });
    setOriginStopId(startStop.id);
    if (role === 'passenger') {
      setDestinationStopId(destStop.id);
      proof.simulateAtStop(startStop);
    } else {
      setDriverDirection(1);
      setUnits((prev) =>
        prev.map((u) => ({
          ...u,
          isUserDriverUnit: u.unitCode === 'UNIDAD-01',
        }))
      );
    }
    setActiveTab('route');
    setSheetExpanded(false);
    setIsStopMenuOpen(false);
    setFocusTarget({
      lat: startStop.lat,
      lng: startStop.lng,
      zoom: 15,
      ts: Date.now(),
    });
  };

  // Instant Role Switching from Top Bar or Profile
  const handleSwitchToDriver = (unitCode: string) => {
    const normalized = unitCode.trim().toUpperCase() || 'UNIDAD-01';
    setUnits((prev) => {
      const exists = prev.some((u) => u.unitCode.toUpperCase() === normalized);
      if (exists) {
        return prev.map((u) => ({
          ...u,
          isUserDriverUnit: u.unitCode.toUpperCase() === normalized,
        }));
      }
      const newUnit: ActiveUnit = {
        id: `unit-${Date.now()}`,
        unitCode: normalized,
        plate: 'VE-204-CCS',
        driverName: profile?.fullName ?? 'Conductor EnCola',
        routeId: 'surface-miranda',
        routeName: 'Corredor Av. Francisco de Miranda',
        transportType: 'camioneta',
        lat: originStop.lat,
        lng: originStop.lng,
        speedKmh: 24,
        baseSpeedKmh: 24,
        headingDeg: driverDirection === 1 ? 90 : 270,
        dwellTicksRemaining: 0,
        stoppedAtStopName: null,
        lastVisitedStopId: null,
        occupancy: 'libre',
        isActive: true,
        direction: driverDirection,
        routeProgress: originStop.routeIndex / ROUTE_MAX_INDEX,
        isUserDriverUnit: true,
        pagoMovil: {
          bank: 'Banesco (0134)',
          phone: '0412-555-0194',
          idNumber: 'V-19.482.310',
          fareBs: 300,
        },
      };
      return [
        ...prev.map((u) => ({...u, isUserDriverUnit: false})),
        newUnit,
      ];
    });

    setProfile((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        role: 'driver',
        unitCode: normalized,
        ...(prev.isDemo
          ? {
              fullName: 'Roberto Herrera',
              avatarInitials: 'RH',
              avatarUrl: ROBERTO_AVATAR_URL,
              email: 'roberto.herrera@encola.ve',
            }
          : {}),
      };
    });
    setActiveTab((prev) => (prev === 'merchants' ? 'route' : prev));
    setIsStopMenuOpen(false);
    setFocusTarget({
      lat: originStop.lat,
      lng: originStop.lng,
      zoom: 15,
      ts: Date.now(),
    });
  };

  const handleSwitchToPassenger = () => {
    setProfile((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        role: 'passenger',
        ...(prev.isDemo
          ? {
              fullName: 'Camila Mendoza',
              avatarInitials: 'CM',
              avatarUrl: CAMILA_AVATAR_URL,
              email: 'pasajero.demo@encola.ve',
            }
          : {}),
      };
    });
    setIsStopMenuOpen(false);
    setFocusTarget({
      lat: originStop.lat,
      lng: originStop.lng,
      zoom: 15,
      ts: Date.now(),
    });
  };

  const handleSwitchToGov = () => {
    setProfile((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        role: 'gov',
        ...(prev.isDemo
          ? {
              fullName: 'Centro de Control Vial',
              avatarInitials: 'CC',
              avatarUrl: undefined,
              email: 'gestion.vial@encola.ve',
            }
          : {}),
      };
    });
    setActiveTab('route');
    setSheetExpanded(false);
    setIsStopMenuOpen(false);
  };

  // Driver Unit & Controls (always prefers surface vehicle)
  const driverUnit = useMemo<ActiveUnit>(() => {
    const code = profile?.unitCode ?? 'UNIDAD-01';
    return (
      units.find((u) => u.isUserDriverUnit && u.transportType !== 'metro') ??
      units.find(
        (u) =>
          u.unitCode.toUpperCase() === code.toUpperCase() &&
          u.transportType !== 'metro'
      ) ??
      units.find((u) => u.transportType !== 'metro') ??
      units[0] ??
      DEFAULT_DRIVER_UNIT
    );
  }, [units, profile?.unitCode]);

  const handleSelectCurrentStop = (stop: TransitStop) => {
    setOriginStopId(stop.id);
    setIsStopMenuOpen(false);
    proof.simulateAtStop(stop);
    setFocusTarget({lat: stop.lat, lng: stop.lng, zoom: 15, ts: Date.now()});
    if (profile?.role === 'driver') {
      setUnits((prev) =>
        prev.map((u) =>
          u.id === driverUnit.id
            ? {
                ...u,
                lat: stop.lat,
                lng: stop.lng,
                routeProgress: stop.routeIndex / ROUTE_MAX_INDEX,
              }
            : u
        )
      );
    }
  };

  const handleAdvanceDriverStop = () => {
    const next = driverNextStop;
    const nextIdx = stops.findIndex((s) => s.id === next.id);
    let nextDir = driverDirection;
    if (nextIdx >= stops.length - 1) nextDir = -1;
    if (nextIdx <= 0) nextDir = 1;

    const boarded = Math.min(next.waitingCount, 5);
    setShiftValidatedPassengers((prev) => prev + boarded);
    setStops((prev) =>
      prev.map((s) =>
        s.id === next.id
          ? {...s, waitingCount: Math.max(2, s.waitingCount - boarded)}
          : s
      )
    );

    setOriginStopId(next.id);
    setDriverDirection(nextDir);
    setUnits((prev) =>
      prev.map((u) =>
        u.id === driverUnit.id
          ? {
              ...u,
              lat: next.lat,
              lng: next.lng,
              direction: nextDir,
              routeProgress: next.routeIndex / ROUTE_MAX_INDEX,
            }
          : u
      )
    );
    setFocusTarget({lat: next.lat, lng: next.lng, zoom: 15, ts: Date.now()});
    showToast(
      'blue',
      `Llegaste a ${next.name}`,
      `Subieron +${boarded} pasajeros · quedan ${Math.max(2, next.waitingCount - boarded)} en fila.`
    );
  };

  const handleReportRoadAlert = (type: RoadAlertType, label: string) => {
    const newAlert: RoadAlert = {
      id: `alert-${Date.now()}`,
      type,
      label,
      stopName: originStop.name,
      timeAgo: 'Ahora',
      reporter: driverUnit.plate,
    };
    setRoadAlerts((prev) => [newAlert, ...prev.slice(0, 4)]);

    const mappedIncidentType: FleetIncidentType =
      type === 'mechanical'
        ? 'falla_mecanica'
        : type === 'accident'
          ? 'accidentada'
          : 'incidencia_vial';

    const takesOutOfOperation = type === 'mechanical' || type === 'accident';

    setFleetIncidents((prev) => {
      const priorForUnit = prev.filter(
        (i) => i.unitCode.toUpperCase() === driverUnit.unitCode.toUpperCase()
      ).length;
      const newIncident: FleetIncident = {
        id: `inc-live-${Date.now()}`,
        unitCode: driverUnit.unitCode,
        plate: driverUnit.plate,
        transportType: driverUnit.transportType,
        lineName: driverUnit.routeName,
        driverName: driverUnit.driverName,
        incidentType: mappedIncidentType,
        detail: label,
        stopName: originStop.name,
        recurrenceCount: Math.max(1, priorForUnit + 1),
        status: takesOutOfOperation ? 'fuera_de_operacion' : 'critico',
        reportedAt: 'Ahora mismo',
        isLiveDriverReport: true,
      };
      return [newIncident, ...prev];
    });

    if (takesOutOfOperation) {
      setUnits((prev) =>
        prev.map((u) =>
          u.id === driverUnit.id
            ? {
                ...u,
                isActive: false,
                speedKmh: 0,
                outOfServiceReason: label,
                isUserDriverUnit: true,
              }
            : u
        )
      );
      showToast(
        'red',
        `${driverUnit.unitCode} fuera de operación`,
        'Incidencia enviada al Centro de Control (Gestión Vial).'
      );
      return;
    }

    showToast(
      'amber',
      `Alerta en ${originStop.name}`,
      `${label} · Sincronizado con Centro de Control.`
    );
  };

  const handleDriverOutOfService = (
    reason: string,
    incidentType: FleetIncidentType
  ) => {
    const alreadyOutOfService = Boolean(driverUnit.outOfServiceReason);

    setUnits((prev) =>
      prev.map((u) =>
        u.id === driverUnit.id
          ? {
              ...u,
              isActive: false,
              speedKmh: 0,
              outOfServiceReason: reason,
              isUserDriverUnit: true,
            }
          : u
      )
    );

    setFleetIncidents((prev) => {
      const existingActiveIdx = prev.findIndex(
        (i) =>
          i.unitCode.toUpperCase() === driverUnit.unitCode.toUpperCase() &&
          i.isLiveDriverReport &&
          i.status === 'fuera_de_operacion'
      );

      if (alreadyOutOfService && existingActiveIdx >= 0) {
        return prev.map((inc, idx) =>
          idx === existingActiveIdx
            ? {
                ...inc,
                incidentType,
                detail: reason,
                reportedAt: 'Ahora mismo',
              }
            : inc
        );
      }

      const priorForUnit = prev.filter(
        (i) => i.unitCode.toUpperCase() === driverUnit.unitCode.toUpperCase()
      ).length;
      const newIncident: FleetIncident = {
        id: `inc-oos-${Date.now()}`,
        unitCode: driverUnit.unitCode,
        plate: driverUnit.plate,
        transportType: driverUnit.transportType,
        lineName: driverUnit.routeName,
        driverName: driverUnit.driverName,
        incidentType,
        detail: reason,
        stopName: originStop.name,
        recurrenceCount: Math.max(1, priorForUnit + 1),
        status: 'fuera_de_operacion',
        reportedAt: 'Ahora mismo',
        isLiveDriverReport: true,
      };
      return [newIncident, ...prev];
    });

    showToast(
      'red',
      alreadyOutOfService
        ? `Motivo actualizado (${driverUnit.unitCode})`
        : `${driverUnit.unitCode} fuera de servicio`,
      alreadyOutOfService
        ? `${reason} · sincronizado con Centro de Control.`
        : 'Registrada automáticamente en el Centro de Control (unidades con fallas).'
    );
  };

  const handleDriverResumeOperation = () => {
    setUnits((prev) =>
      prev.map((u) =>
        u.id === driverUnit.id
          ? {
              ...u,
              isActive: true,
              speedKmh: 24,
              outOfServiceReason: null,
              isUserDriverUnit: true,
            }
          : u
      )
    );
    setFleetIncidents((prev) =>
      prev.map((inc) =>
        inc.unitCode.toUpperCase() === driverUnit.unitCode.toUpperCase() &&
        inc.isLiveDriverReport
          ? {...inc, status: 'atendido'}
          : inc
      )
    );
    showToast(
      'emerald',
      `${driverUnit.unitCode} nuevamente en línea`,
      'Tu unidad volvió a operar en el corredor.'
    );
  };

  const handleApplyGovMeasure = (
    measureId: string,
    meta?: {stopId?: string; stopName?: string; incidentId?: string}
  ) => {
    if (appliedMeasures.includes(measureId)) return;
    setAppliedMeasures((prev) => [...prev, measureId]);

    if (measureId === 'energy-valley-scheme') {
      setEnergySchemeActive(true);
      showToast(
        'emerald',
        'Ahorro energético activado',
        'Despacho reducido 25% en horas de baja demanda (10:00 AM – 2:30 PM).'
      );
      return;
    }

    if (measureId === 'dispatch-top-stop') {
      setDispatchedReliefCount((prev) => prev + 2);
      setStops((prev) =>
        prev.map((st) =>
          st.id === meta?.stopId
            ? {...st, waitingCount: Math.max(5, Math.round(st.waitingCount * 0.65))}
            : st
        )
      );
      showToast(
        'emerald',
        `+2 unidades hacia ${meta?.stopName ?? 'parada crítica'}`,
        'Saturación en fila aliviada y tiempo de espera optimizado.'
      );
      return;
    }

    if (measureId === 'metro-metrobus-sync') {
      setDispatchedReliefCount((prev) => prev + 2);
      setStops((prev) =>
        prev.map((st) =>
          st.metroStatus === 'retraso'
            ? {
                ...st,
                metroStatus: 'fluido',
                waitingCount: Math.max(6, Math.round(st.waitingCount * 0.72)),
              }
            : st
        )
      );
      setFleetIncidents((prev) =>
        prev.map((inc) =>
          inc.transportType === 'metro' && inc.status === 'critico'
            ? {...inc, status: 'en_revision'}
            : inc
        )
      );
      showToast(
        'emerald',
        'Contingencia Metro + Metrobús activa',
        'Estaciones con retraso normalizadas y enlace superficial reforzado.'
      );
      return;
    }

    if (measureId === 'urgent-maintenance-audit') {
      setFleetIncidents((prev) =>
        prev.map((inc) =>
          inc.recurrenceCount >= 3 && inc.status !== 'atendido'
            ? {...inc, status: 'en_revision'}
            : inc
        )
      );
      showToast(
        'blue',
        'Revisión preventiva ordenada',
        'Unidades reincidentes pasaron a revisión mecánica controlada.'
      );
      return;
    }

    if (measureId.startsWith('live-relief-')) {
      setDispatchedReliefCount((prev) => prev + 1);
      if (meta?.incidentId) {
        setFleetIncidents((prev) =>
          prev.map((inc) =>
            inc.id === meta.incidentId ? {...inc, status: 'en_revision'} : inc
          )
        );
      }
      showToast(
        'emerald',
        'Unidad de relevo despachada',
        'Novedad atendida y cobertura del corredor restablecida.'
      );
    }
  };

  const handleResolveGovIncident = (incidentId: string) => {
    setFleetIncidents((prev) =>
      prev.map((inc) =>
        inc.id === incidentId ? {...inc, status: 'atendido'} : inc
      )
    );
    showToast(
      'emerald',
      'Incidencia marcada como atendida',
      'El estado de salud de flota fue actualizado.'
    );
  };

  const handleToggleDriverRoute = () => {
    const nextActive = !driverUnit.isActive;
    setUnits((prev) =>
      prev.map((u) =>
        u.id === driverUnit.id
          ? {
              ...u,
              isActive: nextActive,
              speedKmh: nextActive ? 25 : 0,
              outOfServiceReason: nextActive ? null : u.outOfServiceReason,
              isUserDriverUnit: true,
            }
          : u
      )
    );
    showToast(
      nextActive ? 'emerald' : 'amber',
      nextActive ? 'Ruta iniciada' : 'Ruta finalizada',
      nextActive
        ? `${driverUnit.unitCode} visible en tiempo real.`
        : 'Transmisión GPS pausada.'
    );
  };

  const handleChangeDriverOccupancy = (occupancy: OccupancyStatus) => {
    setUnits((prev) =>
      prev.map((u) =>
        u.id === driverUnit.id ? {...u, occupancy, isUserDriverUnit: true} : u
      )
    );
  };

  // Merchant Redemption Action
  const handleRedeemMerchant = async (merchant: Merchant) => {
    if (!profile) return;
    if (profile.confirmedPoints < merchant.pointsCost) {
      showToast(
        'amber',
        'Puntos insuficientes',
        `Necesitas ${merchant.pointsCost} pts confirmados.`
      );
      return;
    }

    let code = generateVoucherCode();
    let expiresAt = Date.now() + 3 * 60 * 1000;

    if (!profile.isDemo && supabase) {
      try {
        const {data, error} = await supabase.rpc('redeem_merchant_offer', {
          p_merchant_id: merchant.id,
        });
        if (error) {
          showToast('red', 'No se pudo canjear', error.message);
          return;
        }
        if (data && typeof data === 'object') {
          const payload = data as {code?: string; expires_at?: string};
          if (payload.code) code = payload.code;
          if (payload.expires_at)
            expiresAt = new Date(payload.expires_at).getTime();
        }
      } catch {
        // Continue with local ticket generation if Supabase RPC is unreachable
      }
    }

    const newTicket: RedemptionTicket = {
      id: `tkt-${Date.now()}`,
      merchantId: merchant.id,
      merchantName: merchant.name,
      merchantEmoji: merchant.emoji,
      referenceStop: merchant.referenceStop,
      offerTitle: merchant.offerTitle,
      code,
      pointsSpent: merchant.pointsCost,
      createdAt: Date.now(),
      expiresAt,
    };

    setProfile((prev) =>
      prev
        ? {
            ...prev,
            confirmedPoints: Math.max(
              0,
              prev.confirmedPoints - merchant.pointsCost
            ),
          }
        : prev
    );
    setRedemptions((prev) => [newTicket, ...prev]);
    setOpenTicket(newTicket);
  };

  const handleCheckInClick = async () => {
    const res = await proof.submitQueueCheckIn(originStop);
    showToast(
      res.ok ? 'amber' : 'red',
      res.ok ? '+10 pts pendientes' : 'Acércate a la parada',
      res.message
    );
  };

  const handleSignOut = async () => {
    if (supabase && !profile?.isDemo) {
      try {
        await supabase.auth.signOut();
      } catch {
        // Ignore network errors during sign-out so user always returns cleanly
      }
    }
    setProfile(null);
    setActiveTab('route');
    setSheetExpanded(false);
    setIsStopMenuOpen(false);
    setOpenTicket(null);
    setRedemptions([]);
  };

  const quotaBanner = mapsQuotaExceeded ? (
    <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2 text-xs text-center sticky top-0 z-[1300]">
      <span>
        Google Maps Platform quota reached. If you are the app owner, visit{' '}
        <a
          href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
          target="_blank"
          rel="noopener noreferrer"
          className="underline font-semibold text-amber-950"
        >
          maps developer site
        </a>{' '}
        for instructions to update your account.
      </span>
    </div>
  ) : null;

  const splashOverlay = (
    <AnimatePresence>
      {showSplash && (
        <SplashIntro
          key="encola-splash"
          onComplete={() => setShowSplash(false)}
        />
      )}
    </AnimatePresence>
  );

  // LOGIN SCREEN (1-tap Demo Pasajero / Demo Conductor or Phone/Email login)
  if (!profile) {
    return (
      <APIProvider
        apiKey={GOOGLE_MAPS_API_KEY}
        language="es"
        region="VE"
        libraries={['marker', 'maps']}
      >
        {splashOverlay}
        {quotaBanner}
        <OfflineIndicator />
        <AuthScreen
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onDemoPassenger={handleStartDemoPassenger}
          onDemoDriver={handleStartDemoDriver}
          onDemoGov={handleStartDemoGov}
          onDirectLogin={handleDirectLogin}
        />
      </APIProvider>
    );
  }

  const isDriver = profile.role === 'driver';
  const isGov = profile.role === 'gov';
  const latestActiveTicket =
    redemptions.find((t) => t.expiresAt > Date.now()) ?? null;

  const closestEta = closestArrival ? closestArrival.etaMinutes : 5;
  const closestOcc = closestUnit
    ? getCompactOccupancyMeta(closestUnit.occupancy)
    : null;

  const driverCapacity = driverUnit.transportType === 'metrobus' ? 40 : 24;
  const driverOnboard =
    driverUnit.occupancy === 'libre'
      ? 11
      : driverUnit.occupancy === 'de_pie'
        ? 21
        : driverCapacity;

  const orderedDriverStops =
    driverDirection === 1 ? stops : [...stops].reverse();
  const curDriverStopIdx = orderedDriverStops.findIndex(
    (s) => s.id === originStop.id
  );
  const nextThreeDriverStops = orderedDriverStops.slice(
    curDriverStopIdx + 1,
    curDriverStopIdx + 4
  );
  const driverUpcoming3Demand =
    nextThreeDriverStops.length > 0
      ? nextThreeDriverStops.reduce((sum, st) => sum + st.waitingCount, 0)
      : driverNextStop.waitingCount;

  return (
    <APIProvider
      apiKey={GOOGLE_MAPS_API_KEY}
      language="es"
      region="VE"
      libraries={['marker', 'maps']}
    >
      <div className="h-screen w-screen flex flex-col bg-[#F4F7FB] dark:bg-[#0C1017] text-slate-900 dark:text-slate-100 overflow-hidden transition-colors">
        {splashOverlay}
        {quotaBanner}
        <OfflineIndicator />

        {/* TOP BAR: Official EnCola Logo + Pasajero/Conductor/Control Toggle + Theme + Status */}
        <header className="h-14 px-2.5 sm:px-5 bg-white/95 dark:bg-[#0C1017] border-b border-slate-200 dark:border-white/[0.06] flex items-center justify-between gap-2 sm:gap-3 shrink-0 z-50 transition-colors">
          <div className="flex items-center gap-2 shrink-0">
            <EnColaLogo size={28} />
            <span className="font-display text-base font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap hidden md:inline">
              En<span className="text-emerald-500 dark:text-emerald-400">Cola</span>
            </span>
          </div>

          {/* Clean 3-Role Segmented Switch: Pasajero | Conductor | Control */}
          <div
            role="group"
            aria-label="Cambiar rol"
            className="grid grid-cols-3 p-0.5 rounded-xl bg-slate-100 dark:bg-[#131924] border border-slate-200 dark:border-white/[0.07] shrink-0"
          >
            <button
              type="button"
              onClick={() => {
                if (profile.role !== 'passenger') handleSwitchToPassenger();
              }}
              className={`relative px-2 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                profile.role === 'passenger'
                  ? 'text-slate-950'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {profile.role === 'passenger' && (
                <motion.span
                  layoutId="headerRoleThumb"
                  transition={{type: 'spring', stiffness: 460, damping: 34}}
                  className="absolute inset-0 rounded-lg bg-emerald-400"
                />
              )}
              <Users className="relative z-10 w-3.5 h-3.5 hidden sm:inline-block" />
              <span className="relative z-10">Pasajero</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (profile.role !== 'driver') {
                  handleSwitchToDriver(profile.unitCode ?? 'UNIDAD-01');
                }
              }}
              className={`relative px-2 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                profile.role === 'driver'
                  ? 'text-slate-950'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {profile.role === 'driver' && (
                <motion.span
                  layoutId="headerRoleThumb"
                  transition={{type: 'spring', stiffness: 460, damping: 34}}
                  className="absolute inset-0 rounded-lg bg-amber-400"
                />
              )}
              <Bus className="relative z-10 w-3.5 h-3.5 hidden sm:inline-block" />
              <span className="relative z-10">Conductor</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (profile.role !== 'gov') handleSwitchToGov();
              }}
              className={`relative px-2 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                profile.role === 'gov'
                  ? 'text-slate-950'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {profile.role === 'gov' && (
                <motion.span
                  layoutId="headerRoleThumb"
                  transition={{type: 'spring', stiffness: 460, damping: 34}}
                  className="absolute inset-0 rounded-lg bg-cyan-400"
                />
              )}
              <Landmark className="relative z-10 w-3.5 h-3.5 hidden sm:inline-block" />
              <span className="relative z-10">Control</span>
            </button>
          </div>

          {/* Right Action: Status + Theme Toggle + Quick Sign Out */}
          <div className="flex items-center justify-end gap-1 sm:gap-1.5 shrink-0">
            {isGov ? (
              <span className="hidden md:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 dark:border-cyan-400/30 text-[11px] font-bold text-cyan-700 dark:text-cyan-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                Gestión Vial
              </span>
            ) : !isDriver ? (
              <button
                type="button"
                onClick={() => {
                  setSheetExpanded(false);
                  setActiveTab('merchants');
                }}
                aria-label="Ver comercios y puntos"
                className="h-8 px-2 sm:px-2.5 rounded-full bg-amber-500/10 hover:bg-amber-500/15 border border-amber-500/30 dark:border-amber-400/25 flex items-center gap-1 sm:gap-1.5 text-xs font-mono-tabular transition-colors"
              >
                <Coins className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 shrink-0" />
                <motion.span
                  key={profile.confirmedPoints}
                  initial={{scale: 1.15}}
                  animate={{scale: 1}}
                  className="font-bold text-amber-700 dark:text-amber-300"
                >
                  {profile.confirmedPoints}
                </motion.span>
                <span className="text-amber-700/80 dark:text-amber-300/80 hidden sm:inline">
                  pts
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleToggleDriverRoute}
                aria-label={
                  driverUnit.outOfServiceReason
                    ? 'Fuera de operación'
                    : driverUnit.isActive
                      ? 'En línea'
                      : 'Pausado'
                }
                className={`h-8 px-2 sm:px-2.5 rounded-full border flex items-center gap-1.5 text-[11px] font-bold transition-colors ${
                  driverUnit.outOfServiceReason
                    ? 'bg-red-500/15 border-red-500/40 text-red-700 dark:text-red-300'
                    : driverUnit.isActive
                      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                      : 'bg-slate-100 dark:bg-white/[0.04] border-slate-200 dark:border-white/[0.1] text-slate-600 dark:text-slate-400'
                }`}
              >
                <Radio className="w-3 h-3 shrink-0" />
                <span className="hidden sm:inline">
                  {driverUnit.outOfServiceReason
                    ? 'Fuera op.'
                    : driverUnit.isActive
                      ? 'En Línea'
                      : 'Pausado'}
                </span>
              </button>
            )}

            <ThemeToggleButton theme={theme} onToggle={handleToggleTheme} />

            <button
              type="button"
              onClick={() => void handleSignOut()}
              aria-label="Salir a pantalla de inicio"
              title="Salir"
              className="w-8 h-8 rounded-full text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] flex items-center justify-center transition-colors shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {/* Subtle Top Toast Notification */}
        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.id}
              role="status"
              initial={{opacity: 0, y: -12}}
              animate={{opacity: 1, y: 0}}
              exit={{opacity: 0, y: -8}}
              transition={{duration: 0.2, ease: EASE}}
              className="fixed top-16 left-1/2 -translate-x-1/2 z-[700] w-[calc(100%-2rem)] max-w-sm pointer-events-none"
            >
              <div
                className={`rounded-2xl px-4 py-2.5 bg-white/95 dark:bg-[#131924]/95 backdrop-blur-xl border shadow-2xl flex items-center gap-2.5 ${
                  toast.tone === 'emerald'
                    ? 'border-emerald-500/40 text-emerald-900 dark:text-emerald-100'
                    : toast.tone === 'amber'
                      ? 'border-amber-500/40 text-amber-900 dark:text-amber-100'
                      : toast.tone === 'red'
                        ? 'border-red-500/40 text-red-900 dark:text-red-100'
                        : 'border-sky-500/40 text-sky-900 dark:text-sky-100'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold leading-tight truncate">
                    {toast.title}
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                    {toast.message}
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* FULL-HEIGHT MAIN VIEWPORT */}
        <main className="flex-1 relative min-h-0 overflow-hidden">
          {isGov ? (
            <GovDashboardView
              stops={stops}
              units={units}
              fleetIncidents={fleetIncidents}
              energySchemeActive={energySchemeActive}
              appliedMeasures={appliedMeasures}
              dispatchedReliefCount={dispatchedReliefCount}
              onApplyMeasure={handleApplyGovMeasure}
              onResolveIncident={handleResolveGovIncident}
            />
          ) : (
            <>
              {/* 100% Height Real Google Maps Canvas */}
              <div className="absolute inset-0">
                <CaracasTransitMap
                  theme={theme}
                  role={profile.role}
                  stops={stops}
                  units={units}
                  merchants={merchants}
                  userCoords={proof.userCoords}
                  nearestStop={proof.nearestStop}
                  distanceToNearestStopM={proof.distanceToNearestStopM}
                  selectedStopId={originStop.id}
                  focusTarget={focusTarget}
                  highlightedSegment={highlightedSegment}
                  showDemandHeatmap={isDriver}
                  confirmedPoints={profile.confirmedPoints}
                  transportFilter={transportFilter}
                  routeFilter={routeFilter}
                  isMapPinMode={isMapPinMode}
                  gpsMode={proof.gpsMode}
                  telemetryPaused={telemetryPaused}
                  telemetrySpeed={telemetrySpeed}
                  onChangeTransportFilter={setTransportFilter}
                  onChangeRouteFilter={setRouteFilter}
                  onToggleMapPinMode={() => setIsMapPinMode((prev) => !prev)}
                  onMapClickSimulateLocation={handleMapClickSimulateLocation}
                  onEnableLiveGps={handleEnableLiveGps}
                  onToggleTelemetryPause={() =>
                    setTelemetryPaused((prev) => !prev)
                  }
                  onCycleTelemetrySpeed={handleCycleTelemetrySpeed}
                  onSelectStop={(stop) => {
                    handleSelectCurrentStop(stop);
                  }}
                  onSimulateAtStop={(stop) => {
                    handleSelectCurrentStop(stop);
                    showToast(
                      'blue',
                      `Parada: ${stop.name}`,
                      'Ubicación actualizada.'
                    );
                  }}
                  onRedeemMerchantFromMap={(merchant) => {
                    void handleRedeemMerchant(merchant);
                  }}
                />
              </div>

          {/* TOP-LEFT FLOATING STOP SELECTOR PILL (Change stop in 1 tap or tap any stop on the map) */}
          {activeTab === 'route' && (
            <div className="absolute top-3.5 left-3.5 z-20">
              <button
                type="button"
                onClick={() => setIsStopMenuOpen((prev) => !prev)}
                aria-expanded={isStopMenuOpen}
                aria-label="Cambiar parada activa"
                className="h-10 pl-3 pr-2.5 rounded-full bg-white/92 dark:bg-[#0C1017]/90 backdrop-blur-xl border border-slate-200 dark:border-white/[0.12] hover:border-slate-300 dark:hover:border-white/[0.22] shadow-lg flex items-center gap-2 transition-colors"
              >
                <MapPin
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isDriver
                      ? 'text-sky-600 dark:text-sky-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                />
                <span className="text-xs font-semibold text-slate-900 dark:text-white max-w-[145px] truncate">
                  {originStop.name}
                </span>
                <span className="font-mono-tabular text-[11px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-500/12 dark:bg-amber-400/10 px-1.5 py-0.5 rounded-full">
                  {originStop.waitingCount}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-500 dark:text-slate-400 transition-transform duration-200 ${
                    isStopMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <AnimatePresence>
                {isStopMenuOpen && (
                  <motion.div
                    key="stop-menu-backdrop"
                    initial={{opacity: 0}}
                    animate={{opacity: 1}}
                    exit={{opacity: 0}}
                    transition={{duration: 0.15}}
                    onClick={() => setIsStopMenuOpen(false)}
                    className="fixed inset-0 z-[-1]"
                    aria-hidden="true"
                  />
                )}
                {isStopMenuOpen && (
                  <motion.div
                    key="stop-menu-panel"
                    initial={{opacity: 0, y: -6, scale: 0.97}}
                    animate={{opacity: 1, y: 0, scale: 1}}
                    exit={{opacity: 0, y: -6, scale: 0.97}}
                    transition={{duration: 0.18, ease: EASE}}
                    className="mt-2 w-64 max-h-72 overflow-y-auto sheet-scroll rounded-2xl bg-white/96 dark:bg-[#0C1017]/95 backdrop-blur-xl border border-slate-200 dark:border-white/[0.1] shadow-2xl p-1.5"
                  >
                    <p className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Estaciones · Av. Fco. de Miranda
                    </p>
                    <div className="space-y-0.5">
                      {stops.map((st) => {
                        const isSelected = st.id === originStop.id;
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => handleSelectCurrentStop(st)}
                            className={`w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-left transition-colors ${
                              isSelected
                                ? isDriver
                                  ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                                  : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold truncate">
                                {st.name}
                              </p>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                                {st.zone}
                              </p>
                            </div>
                            <span
                              className={`font-mono-tabular text-[11px] font-bold shrink-0 ${
                                st.waitingCount >= 14
                                  ? 'text-red-600 dark:text-red-400'
                                  : 'text-amber-600 dark:text-amber-300'
                              }`}
                            >
                              {st.waitingCount} en fila
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* COLLAPSIBLE BOTTOM SHEET (Compact by default so map breathes; expands to full height when opened) */}
          {activeTab === 'route' && (
            <div
              className={`absolute inset-x-0 bottom-0 lg:left-4 lg:right-auto lg:w-[440px] z-30 pointer-events-none flex flex-col justify-end transition-[top,bottom] duration-300 ${
                sheetExpanded
                  ? 'top-0 lg:top-3.5 lg:bottom-3.5'
                  : 'lg:bottom-4'
              }`}
            >
              <motion.section
                layout
                transition={{type: 'spring', stiffness: 360, damping: 34}}
                className={`pointer-events-auto bg-white/98 dark:bg-[#0C1017]/98 backdrop-blur-xl border-slate-200 dark:border-white/[0.1] shadow-[0_-12px_36px_rgba(15,23,42,0.14)] dark:shadow-[0_-12px_40px_rgba(0,0,0,0.55)] overflow-hidden flex flex-col ${
                  sheetExpanded
                    ? 'h-full border-t-0 lg:border rounded-none lg:rounded-3xl'
                    : 'border-t lg:border rounded-t-3xl lg:rounded-3xl'
                }`}
              >
                {/* Compact Header Bar — Always Visible & Clickable to Expand/Collapse */}
                <div className="px-4 pt-2.5 pb-3.5 shrink-0">
                  {/* Grab Handle */}
                  <button
                    type="button"
                    onClick={() => setSheetExpanded((prev) => !prev)}
                    aria-label={
                      sheetExpanded
                        ? 'Contraer tarjeta inferior'
                        : 'Expandir tarjeta inferior'
                    }
                    className="w-full pb-2.5 flex items-center justify-center group focus:outline-none"
                  >
                    <span className="w-9 h-1 rounded-full bg-slate-300 dark:bg-white/20 group-hover:bg-slate-400 dark:group-hover:bg-white/40 transition-colors" />
                  </button>

                  <div className="flex items-center justify-between gap-2.5">
                    {!isDriver ? (
                      <div className="w-full space-y-2.5">
                        <div className="flex items-center justify-between gap-2.5">
                          <button
                            type="button"
                            onClick={() => setSheetExpanded((prev) => !prev)}
                            className="flex-1 min-w-0 text-left"
                          >
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                                {originStop.name}
                              </span>
                              {originStop.metroStatus !== 'cerrado' && (
                                <span className="px-1.5 py-0.5 rounded-full bg-orange-500/15 text-orange-700 dark:text-orange-300 text-[10px] font-bold shrink-0">
                                  Metro L1
                                </span>
                              )}
                              {proof.nearestStop?.id === originStop.id && (
                                <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-mono-tabular text-[10px] font-bold shrink-0">
                                  {formatDistanceMeters(
                                    proof.distanceToNearestStopM
                                  )}
                                </span>
                              )}
                            </div>
                            {closestUnit && closestOcc ? (
                              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                <span className="font-mono-tabular text-amber-600 dark:text-amber-300 font-semibold">
                                  {originStop.waitingCount} en cola
                                </span>{' '}
                                ·{' '}
                                {closestUnit.transportType === 'metro'
                                  ? 'Metro L1'
                                  : closestUnit.transportType === 'metrobus'
                                    ? 'Metrobús'
                                    : 'Camionetica'}{' '}
                                <span className={closestOcc.colorClass}>
                                  {closestOcc.label}
                                </span>
                              </p>
                            ) : (
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                {originStop.waitingCount} en cola · Toca para
                                ver unidades
                              </p>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => setSheetExpanded((prev) => !prev)}
                            aria-expanded={sheetExpanded}
                            aria-label={
                              sheetExpanded
                                ? 'Contraer tarjeta inferior'
                                : 'Expandir tarjeta inferior'
                            }
                            className="flex items-center gap-2.5 shrink-0"
                          >
                            <div className="text-right">
                              <span className="font-mono-tabular text-lg font-bold text-emerald-600 dark:text-emerald-400 leading-none block">
                                {closestArrival?.isStoppedAtThisStop
                                  ? 'En parada'
                                  : closestArrival?.isArrivingNow
                                    ? 'Llegando'
                                    : `${closestEta} min`}
                              </span>
                              <span className="text-[10px] text-slate-500 dark:text-slate-400">
                                próxima unidad
                              </span>
                            </div>
                            <span className="w-8 h-8 rounded-full bg-slate-100 dark:bg-white/[0.07] border border-slate-200 dark:border-white/[0.08] flex items-center justify-center text-slate-700 dark:text-slate-200">
                              {sheetExpanded ? (
                                <ChevronDown className="w-4 h-4" />
                              ) : (
                                <ChevronUp className="w-4 h-4" />
                              )}
                            </span>
                          </button>
                        </div>

                        {/* Live Next 3 Approaching Units ETA Strip (Always Visible in Compact Sheet) */}
                        {nextThreeArrivals.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setSheetExpanded((prev) => !prev)}
                            className="w-full grid grid-cols-3 gap-1.5 text-left"
                          >
                            {nextThreeArrivals.map((arr, idx) => {
                              const isMetro =
                                arr.unit.transportType === 'metro';
                              const isMetrobus =
                                arr.unit.transportType === 'metrobus';
                              return (
                                <div
                                  key={arr.unit.id}
                                  className={`rounded-xl px-2 py-1.5 border flex items-center justify-between gap-1 transition-colors ${
                                    idx === 0
                                      ? isMetro
                                        ? 'bg-orange-500/10 border-orange-500/30'
                                        : isMetrobus
                                          ? 'bg-sky-500/10 border-sky-500/30'
                                          : 'bg-emerald-500/10 border-emerald-500/30'
                                      : 'bg-slate-50 dark:bg-white/[0.03] border-slate-200 dark:border-white/[0.07]'
                                  }`}
                                >
                                  <div className="min-w-0 flex items-center gap-1">
                                    {isMetro ? (
                                      <TrainFront className="w-3 h-3 text-orange-500 shrink-0" />
                                    ) : (
                                      <Bus
                                        className={`w-3 h-3 shrink-0 ${
                                          isMetrobus
                                            ? 'text-sky-500'
                                            : 'text-emerald-500'
                                        }`}
                                      />
                                    )}
                                    <div className="min-w-0">
                                      <p className="text-[10px] font-bold text-slate-800 dark:text-slate-100 truncate leading-tight">
                                        {arr.unit.unitCode}
                                      </p>
                                      <p className="text-[9px] text-slate-500 dark:text-slate-400 flex items-center gap-0.5 leading-tight">
                                        {arr.unit.direction === 1 ? (
                                          <ArrowRight className="w-2.5 h-2.5 shrink-0" />
                                        ) : (
                                          <ArrowLeft className="w-2.5 h-2.5 shrink-0" />
                                        )}
                                        <span className="truncate">
                                          {arr.isStoppedAtThisStop
                                            ? 'Parada'
                                            : formatDistanceMeters(
                                                arr.distanceMeters
                                              )}
                                        </span>
                                      </p>
                                    </div>
                                  </div>
                                  <span
                                    className={`font-mono-tabular text-[11px] font-extrabold shrink-0 ${
                                      isMetro
                                        ? 'text-orange-600 dark:text-orange-400'
                                        : isMetrobus
                                          ? 'text-sky-600 dark:text-sky-400'
                                          : 'text-emerald-600 dark:text-emerald-400'
                                    }`}
                                  >
                                    {arr.isStoppedAtThisStop
                                      ? 'Aquí'
                                      : arr.isArrivingNow
                                        ? '<1m'
                                        : `${arr.etaMinutes}m`}
                                  </span>
                                </div>
                              );
                            })}
                          </button>
                        )}
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setSheetExpanded((prev) => !prev)}
                          className="flex-1 min-w-0 text-left"
                        >
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                            <span className="truncate">
                              {originStop.name}
                            </span>
                            <ArrowRight className="w-3 h-3 shrink-0" />
                            <span className="truncate">
                              {driverNextStop.name}
                            </span>
                          </div>
                          <p className="font-display text-sm font-extrabold text-slate-900 dark:text-white mt-0.5 truncate">
                            <span className="font-mono-tabular text-amber-600 dark:text-amber-300">
                              {driverUpcoming3Demand}
                            </span>{' '}
                            en cola{' '}
                            <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                              · {driverOnboard}/{driverCapacity} a bordo
                            </span>
                          </p>
                        </button>

                        <div className="flex items-center gap-2 shrink-0">
                          <motion.button
                            type="button"
                            whileTap={{scale: 0.95}}
                            onClick={handleAdvanceDriverStop}
                            className="h-9 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 transition-colors"
                          >
                            <Navigation className="w-3.5 h-3.5 shrink-0" />
                            <span>Siguiente</span>
                          </motion.button>
                          <button
                            type="button"
                            onClick={() => setSheetExpanded((prev) => !prev)}
                            aria-expanded={sheetExpanded}
                            aria-label={
                              sheetExpanded
                                ? 'Contraer tarjeta inferior'
                                : 'Expandir tarjeta inferior'
                            }
                            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-white/[0.07] border border-slate-200 dark:border-white/[0.08] flex items-center justify-center text-slate-700 dark:text-slate-200"
                          >
                            {sheetExpanded ? (
                              <ChevronDown className="w-4 h-4" />
                            ) : (
                              <ChevronUp className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Expandable Full Content Area */}
                <AnimatePresence initial={false}>
                  {sheetExpanded && (
                    <motion.div
                      key="sheet-expanded-body"
                      initial={{opacity: 0, y: 12}}
                      animate={{opacity: 1, y: 0}}
                      exit={{opacity: 0, y: 8}}
                      transition={{duration: 0.24, ease: EASE}}
                      className="flex-1 min-h-0 flex flex-col overflow-hidden border-t border-slate-200 dark:border-white/[0.06]"
                    >
                      <div className="sheet-scroll flex-1 min-h-0 overflow-y-auto px-4 py-4 pb-8 overscroll-contain">
                        {isDriver ? (
                          <DriverControlsSheet
                            driverUnit={driverUnit}
                            stops={stops}
                            currentStop={originStop}
                            nextStop={driverNextStop}
                            driverDirection={driverDirection}
                            shiftValidatedPassengers={shiftValidatedPassengers}
                            onAdvanceToNextStop={handleAdvanceDriverStop}
                            onToggleDriverDirection={(dir) =>
                              setDriverDirection(dir)
                            }
                            onToggleRouteActive={handleToggleDriverRoute}
                            onChangeOccupancy={handleChangeDriverOccupancy}
                            onFocusStop={(stop) => {
                              setSheetExpanded(false);
                              setFocusTarget({
                                lat: stop.lat,
                                lng: stop.lng,
                                zoom: 16,
                                ts: Date.now(),
                              });
                            }}
                            onReportAlert={handleReportRoadAlert}
                            onOpenQrModal={() => setIsDriverQrOpen(true)}
                          />
                        ) : (
                          <PassengerRouteSheet
                            stops={stops}
                            units={units}
                            originStop={originStop}
                            destinationStop={destinationStop}
                            proof={proof}
                            roadAlerts={roadAlerts}
                            nearbyMerchant={
                              merchants.find(
                                (m) => m.stopId === originStop.id
                              ) ?? null
                            }
                            transportFilter={transportFilter}
                            routeFilter={routeFilter}
                            isMapPinMode={isMapPinMode}
                            onToggleMapPinMode={() => {
                              setSheetExpanded(false);
                              setIsMapPinMode((prev) => !prev);
                            }}
                            onEnableLiveGps={handleEnableLiveGps}
                            onSelectDestinationStop={(stop) => {
                              setDestinationStopId(stop.id);
                              setFocusTarget({
                                lat: (originStop.lat + stop.lat) / 2,
                                lng: (originStop.lng + stop.lng) / 2,
                                zoom: 14,
                                ts: Date.now(),
                              });
                            }}
                            onSelectStop={(stop) => {
                              handleSelectCurrentStop(stop);
                            }}
                            onCheckInClick={() => void handleCheckInClick()}
                            onOpenQrScanner={() => setIsQrScannerOpen(true)}
                            onOpenFareCalculator={() => setIsFareCalcOpen(true)}
                            onOpenMerchantsTab={() => {
                              setSheetExpanded(false);
                              setActiveTab('merchants');
                            }}
                          />
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.section>
            </div>
          )}

          {/* DEDICATED FULL-HEIGHT OVERLAY FOR COMERCIOS & PERFIL (Zero map/content clash!) */}
          <AnimatePresence>
            {activeTab !== 'route' && (
              <motion.div
                key={`overlay-${activeTab}`}
                initial={{opacity: 0, y: 12}}
                animate={{opacity: 1, y: 0}}
                exit={{opacity: 0, y: 12}}
                transition={{duration: 0.22, ease: EASE}}
                className="absolute inset-0 z-40 bg-[#F4F7FB] dark:bg-[#0C1017] overflow-hidden transition-colors"
              >
                <AnimatedTransitBackground variant="surface" />
                <div className="relative z-10 h-full overflow-y-auto sheet-scroll">
                  <div className="max-w-xl mx-auto px-4 sm:px-6 py-5">
                  {activeTab === 'merchants' && !isDriver ? (
                    <MerchantsSheet
                      merchants={merchants}
                      confirmedPoints={profile.confirmedPoints}
                      activeTicket={latestActiveTicket}
                      onFocusMerchantOnMap={(merchant) => {
                        setActiveTab('route');
                        setSheetExpanded(false);
                        setFocusTarget({
                          lat: merchant.lat,
                          lng: merchant.lng,
                          zoom: 16,
                          ts: Date.now(),
                        });
                      }}
                      onRedeemMerchant={(merchant) =>
                        void handleRedeemMerchant(merchant)
                      }
                      onReopenActiveTicket={() => {
                        if (latestActiveTicket)
                          setOpenTicket(latestActiveTicket);
                      }}
                    />
                  ) : (
                    <ProfileSheet
                      profile={profile}
                      driverUnit={driverUnit}
                      shiftValidatedPassengers={shiftValidatedPassengers}
                      stops={stops}
                      redemptions={redemptions}
                      onSwitchToDriver={handleSwitchToDriver}
                      onSwitchToPassenger={handleSwitchToPassenger}
                      onToggleDriverRoute={handleToggleDriverRoute}
                      onOpenDriverQr={() => setIsDriverQrOpen(true)}
                      onReportDriverOutOfService={handleDriverOutOfService}
                      onResumeDriverOperation={handleDriverResumeOperation}
                      onOpenControlCenter={handleSwitchToGov}
                      onOpenMerchants={() => {
                        setSheetExpanded(false);
                        setActiveTab('merchants');
                      }}
                      onOpenQrScanner={() => setIsQrScannerOpen(true)}
                      onOpenFareCalc={() => setIsFareCalcOpen(true)}
                      onSelectFavoriteStop={(stop) => {
                        handleSelectCurrentStop(stop);
                        setActiveTab('route');
                        setSheetExpanded(false);
                      }}
                      onOpenTicket={(ticket) => setOpenTicket(ticket)}
                      onSignOut={() => void handleSignOut()}
                    />
                  )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
            </>
          )}
        </main>

        {/* CLEAN DOCKED BOTTOM NAVIGATION BAR (Passenger & Driver only) */}
        {!isGov && (
        <nav
          aria-label="Navegación principal"
          className="h-16 grid grid-cols-3 border-t border-slate-200 dark:border-white/[0.06] bg-white dark:bg-[#0C1017] shrink-0 px-2 z-50 transition-colors"
        >
          {!isDriver ? (
            (
              [
                {
                  id: 'route' as const,
                  label: 'Mapa',
                  Icon: MapPin,
                  activeText: 'text-emerald-600 dark:text-emerald-400',
                  indicatorBg: 'bg-emerald-500 dark:bg-emerald-400',
                },
                {
                  id: 'merchants' as const,
                  label: 'Comercios',
                  Icon: ShoppingBag,
                  activeText: 'text-amber-600 dark:text-amber-400',
                  indicatorBg: 'bg-amber-500 dark:bg-amber-400',
                },
                {
                  id: 'profile' as const,
                  label: 'Perfil',
                  Icon: User,
                  activeText: 'text-sky-600 dark:text-sky-400',
                  indicatorBg: 'bg-sky-500 dark:bg-sky-400',
                },
              ] as const
            ).map(({id, label, Icon, activeText, indicatorBg}) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setActiveTab(id);
                    setIsStopMenuOpen(false);
                  }}
                  className={`relative flex flex-col items-center justify-center gap-1 transition-colors ${
                    isActive
                      ? activeText
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="bottomTabBarIndicator"
                      transition={{
                        type: 'spring',
                        stiffness: 460,
                        damping: 34,
                      }}
                      className={`absolute top-0 left-8 right-8 h-[2px] rounded-full ${indicatorBg}`}
                    />
                  )}
                  <Icon className="w-5 h-5" />
                  <span className="text-[11px] font-semibold leading-none">
                    {label}
                  </span>
                </button>
              );
            })
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('route');
                  setIsStopMenuOpen(false);
                }}
                className={`relative flex flex-col items-center justify-center gap-1 transition-colors ${
                  activeTab === 'route'
                    ? 'text-sky-600 dark:text-sky-400'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {activeTab === 'route' && (
                  <motion.span
                    layoutId="bottomTabBarIndicator"
                    transition={{type: 'spring', stiffness: 460, damping: 34}}
                    className="absolute top-0 left-8 right-8 h-[2px] rounded-full bg-sky-500 dark:bg-sky-400"
                  />
                )}
                <MapPin className="w-5 h-5" />
                <span className="text-[11px] font-semibold leading-none">
                  Mapa y Cola
                </span>
              </button>

              <button
                type="button"
                onClick={() => setIsDriverQrOpen(true)}
                className="relative flex flex-col items-center justify-center gap-1 text-amber-600 dark:text-amber-400 hover:text-amber-500 dark:hover:text-amber-300 transition-colors"
              >
                <QrCode className="w-5 h-5" />
                <span className="text-[11px] font-semibold leading-none">
                  QR Cobro
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('profile');
                  setIsStopMenuOpen(false);
                }}
                className={`relative flex flex-col items-center justify-center gap-1 transition-colors ${
                  activeTab === 'profile'
                    ? 'text-sky-600 dark:text-sky-400'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {activeTab === 'profile' && (
                  <motion.span
                    layoutId="bottomTabBarIndicator"
                    transition={{type: 'spring', stiffness: 460, damping: 34}}
                    className="absolute top-0 left-8 right-8 h-[2px] rounded-full bg-sky-500 dark:bg-sky-400"
                  />
                )}
                <User className="w-5 h-5" />
                <span className="text-[11px] font-semibold leading-none">
                  Perfil
                </span>
              </button>
            </>
          )}
        </nav>
        )}

        {/* Modals */}
        <FareCalculatorModal
          isOpen={isFareCalcOpen}
          onClose={() => setIsFareCalcOpen(false)}
        />

        <UnitQrScannerModal
          isOpen={isQrScannerOpen}
          units={units}
          onClose={() => setIsQrScannerOpen(false)}
          onValidateCode={proof.validateWithUnitQr}
        />

        <AnimatedTicketModal
          ticket={openTicket}
          onClose={() => setOpenTicket(null)}
        />

        <DriverQrModal
          isOpen={isDriverQrOpen}
          unit={driverUnit}
          onClose={() => setIsDriverQrOpen(false)}
        />
      </div>
    </APIProvider>
  );
}
