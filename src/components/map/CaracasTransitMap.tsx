import React, {useEffect, useMemo, useState} from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  useApiIsLoaded,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {AnimatePresence, motion} from 'motion/react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Bus,
  Crosshair,
  FastForward,
  Layers,
  LocateFixed,
  MapPin,
  Pause,
  Play,
  Store,
  TrainFront,
  X,
} from 'lucide-react';
import {
  AV_FRANCISCO_DE_MIRANDA_ROUTE,
  CARACAS_CENTER,
  METRO_LINE_1_ROUTE,
  METROBUS_221_ROUTE,
  TRANSIT_ROUTE_POLYLINES,
} from '../../lib/caracasData';
import {
  formatDistanceMeters,
  getNextApproachingUnitsForStop,
  haversineDistanceMeters,
} from '../../lib/geo';
import type {
  ActiveUnit,
  Coordinates,
  MapRouteFilter,
  MapTransportFilter,
  Merchant,
  OccupancyStatus,
  TransitStop,
  UserRole,
} from '../../types';

// Official Google Maps Platform React integration:
// https://developers.google.com/maps/documentation/javascript/advanced-markers/overview?utm_campaign=gmp_mcp_codeassist_v1_aistudio

type GoogleMapTypeOption = 'roadmap' | 'hybrid' | 'satellite' | 'terrain';

const MAP_TYPES: Record<GoogleMapTypeOption, string> = {
  roadmap: 'Mapa',
  hybrid: 'Híbrido',
  satellite: 'Satélite',
  terrain: 'Relieve',
};

const MAP_TYPE_ORDER: GoogleMapTypeOption[] = [
  'roadmap',
  'hybrid',
  'satellite',
  'terrain',
];

const CARACAS_CENTER_LITERAL = {
  lat: CARACAS_CENTER[0],
  lng: CARACAS_CENTER[1],
};

const SURFACE_MIRANDA_PATH: google.maps.LatLngLiteral[] =
  AV_FRANCISCO_DE_MIRANDA_ROUTE.map(([lat, lng]) => ({lat, lng}));

const METRO_L1_PATH: google.maps.LatLngLiteral[] = METRO_LINE_1_ROUTE.map(
  ([lat, lng]) => ({lat, lng})
);

const METROBUS_221_PATH: google.maps.LatLngLiteral[] = METROBUS_221_ROUTE.map(
  ([lat, lng]) => ({lat, lng})
);

interface CaracasTransitMapProps {
  theme?: 'light' | 'dark';
  role: UserRole;
  stops: TransitStop[];
  units: ActiveUnit[];
  merchants: Merchant[];
  userCoords: Coordinates;
  nearestStop?: TransitStop | null;
  distanceToNearestStopM?: number;
  selectedStopId: string | null;
  focusTarget: {lat: number; lng: number; zoom?: number; ts: number} | null;
  highlightedSegment?: [number, number][];
  showDemandHeatmap: boolean;
  confirmedPoints: number;
  backgroundOnly?: boolean;
  transportFilter?: MapTransportFilter;
  routeFilter?: MapRouteFilter;
  isMapPinMode?: boolean;
  gpsMode?: 'demo' | 'manual' | 'live';
  telemetryPaused?: boolean;
  telemetrySpeed?: 1 | 2 | 4;
  onChangeTransportFilter?: (filter: MapTransportFilter) => void;
  onChangeRouteFilter?: (filter: MapRouteFilter) => void;
  onToggleMapPinMode?: () => void;
  onMapClickSimulateLocation?: (coords: Coordinates) => void;
  onEnableLiveGps?: () => void;
  onToggleTelemetryPause?: () => void;
  onCycleTelemetrySpeed?: () => void;
  onSelectStop: (stop: TransitStop) => void;
  onSimulateAtStop: (stop: TransitStop) => void;
  onRedeemMerchantFromMap: (merchant: Merchant) => void;
}

type ActivePopup =
  | {kind: 'stop'; id: string}
  | {kind: 'unit'; id: string}
  | {kind: 'merchant'; id: string}
  | null;

function getQueueSeverity(count: number): {
  bg: string;
  text: string;
  label: string;
  statusWord: string;
} {
  if (count >= 12) {
    return {
      bg: '#EF4444',
      text: '#FFFFFF',
      label: String(count),
      statusWord: 'Alta demanda',
    };
  }
  if (count >= 7) {
    return {
      bg: '#F59E0B',
      text: '#0C1017',
      label: String(count),
      statusWord: 'Moderada',
    };
  }
  return {
    bg: '#10B981',
    text: '#0C1017',
    label: String(count),
    statusWord: 'Fluido',
  };
}

function getOccupancyInfo(occupancy: OccupancyStatus): {
  label: string;
  color: string;
} {
  switch (occupancy) {
    case 'libre':
      return {label: 'Asientos libres', color: '#10B981'};
    case 'de_pie':
      return {label: 'De pie', color: '#F59E0B'};
    case 'full':
      return {label: 'Full · No se para', color: '#EF4444'};
  }
}

function getTransportTypeListLabel(stop: TransitStop): string {
  const labels: string[] = [];
  if (stop.transportTypes.includes('metro')) labels.push('Metro L1');
  if (stop.transportTypes.includes('camioneta')) labels.push('Camioneticas');
  if (stop.transportTypes.includes('metrobus')) labels.push('Metrobús 221');
  return labels.join(' · ');
}

/** Custom side-profile Venezuelan Camionetica / Encava minibus SVG */
const CamioneticaVehicleIcon: React.FC<{flip?: boolean}> = ({flip = false}) => (
  <svg
    width="24"
    height="15"
    viewBox="0 0 36 22"
    fill="none"
    style={{transform: flip ? 'scaleX(-1)' : undefined}}
    aria-hidden="true"
  >
    <path
      d="M4 15.5V7.5C4 5.3 5.8 3.5 8 3.5H24.5C27.2 3.5 29.6 5 30.8 7.4L32.4 10.5C32.8 11.3 33 12.1 33 13V15.5C33 16.3 32.3 17 31.5 17H5.5C4.7 17 4 16.3 4 15.5Z"
      fill="#10B981"
      stroke="#064E3B"
      strokeWidth="1.2"
    />
    <path
      d="M23.5 5.4H26.4C27.8 5.4 29 6.2 29.6 7.4L30.8 9.8H23.5V5.4Z"
      fill="#CFFAFE"
    />
    <rect x="6.5" y="5.6" width="6.5" height="4.2" rx="1.1" fill="#A7F3D0" />
    <rect x="14.5" y="5.6" width="7.2" height="4.2" rx="1.1" fill="#A7F3D0" />
    <rect
      x="4.5"
      y="11.5"
      width="27.5"
      height="1.8"
      fill="#ECFDF5"
      opacity="0.9"
    />
    <circle cx="31.5" cy="13.5" r="1.4" fill="#FDE047" />
    <circle
      cx="10.5"
      cy="17.2"
      r="3"
      fill="#0C1017"
      stroke="#E2E8F0"
      strokeWidth="1.3"
    />
    <circle
      cx="26.2"
      cy="17.2"
      r="3"
      fill="#0C1017"
      stroke="#E2E8F0"
      strokeWidth="1.3"
    />
  </svg>
);

/** Custom sleek articulated Metrobús city bus SVG */
const MetrobusVehicleIcon: React.FC<{flip?: boolean}> = ({flip = false}) => (
  <svg
    width="26"
    height="15"
    viewBox="0 0 40 22"
    fill="none"
    style={{transform: flip ? 'scaleX(-1)' : undefined}}
    aria-hidden="true"
  >
    <rect
      x="3"
      y="3.5"
      width="33.5"
      height="13.5"
      rx="3.2"
      fill="#0284C7"
      stroke="#0C4A6E"
      strokeWidth="1.2"
    />
    <rect x="12" y="1.8" width="12" height="2" rx="1" fill="#BAE6FD" />
    <rect x="5.4" y="5.5" width="7.5" height="4.8" rx="1.1" fill="#E0F2FE" />
    <rect x="14.2" y="5.5" width="8.5" height="4.8" rx="1.1" fill="#E0F2FE" />
    <rect x="24" y="5.5" width="10.2" height="4.8" rx="1.3" fill="#BAE6FD" />
    <rect x="4" y="12" width="31.5" height="1.7" fill="#38BDF8" />
    <rect x="34.2" y="12.6" width="2.2" height="2.2" rx="0.8" fill="#FEF08A" />
    <circle
      cx="10.5"
      cy="17.2"
      r="2.9"
      fill="#0C1017"
      stroke="#E2E8F0"
      strokeWidth="1.3"
    />
    <circle
      cx="29"
      cy="17.2"
      r="2.9"
      fill="#0C1017"
      stroke="#E2E8F0"
      strokeWidth="1.3"
    />
  </svg>
);

/** Custom sleek Metro Línea 1 aerodynamic train SVG */
const MetroTrainVehicleIcon: React.FC<{flip?: boolean}> = ({flip = false}) => (
  <svg
    width="26"
    height="15"
    viewBox="0 0 38 22"
    fill="none"
    style={{transform: flip ? 'scaleX(-1)' : undefined}}
    aria-hidden="true"
  >
    <path
      d="M3.5 14.5V7.2C3.5 5.1 5.2 3.5 7.3 3.5H27.8C31.2 3.5 34.1 6.1 35 9.5L35.6 12.2C36 14.4 34.4 16.5 32.1 16.5H5.5C4.4 16.5 3.5 15.6 3.5 14.5Z"
      fill="#F97316"
      stroke="#7C2D12"
      strokeWidth="1.2"
    />
    <path
      d="M25.5 5.4H28.3C30.4 5.4 32.2 6.8 32.8 8.8L33.2 10.2H25.5V5.4Z"
      fill="#0F172A"
    />
    <rect x="6" y="5.6" width="7.2" height="4.4" rx="1.2" fill="#FFEDD5" />
    <rect x="14.8" y="5.6" width="8.6" height="4.4" rx="1.2" fill="#FFEDD5" />
    <rect
      x="4"
      y="12"
      width="30.5"
      height="1.8"
      fill="#FFFFFF"
      opacity="0.92"
    />
    <circle cx="33.5" cy="13.8" r="1.4" fill="#FEF08A" />
    <rect x="7.5" y="16.8" width="6.5" height="2" rx="1" fill="#CBD5E1" />
    <rect x="23" y="16.8" width="6.5" height="2" rx="1" fill="#CBD5E1" />
  </svg>
);

/** Crisp directional heading arrow SVG rotated by live GPS bearing */
const DirectionArrowBadge: React.FC<{
  headingDeg: number;
  color: string;
}> = ({headingDeg, color}) => (
  <span
    className="w-4 h-4 rounded-full bg-white/10 flex items-center justify-center shrink-0"
    aria-hidden="true"
  >
    <svg
      width="11"
      height="11"
      viewBox="0 0 16 16"
      fill="none"
      style={{transform: `rotate(${Math.round(headingDeg)}deg)`}}
    >
      <path d="M8 1.5L13 13.5L8 10.8L3 13.5L8 1.5Z" fill={color} />
    </svg>
  </span>
);

const GoogleMapOverlays: React.FC<{
  role: UserRole;
  stops: TransitStop[];
  userCoords: Coordinates;
  nearestStop?: TransitStop | null;
  highlightedSegment?: [number, number][];
  showDemandHeatmap: boolean;
  showTraffic: boolean;
  backgroundOnly: boolean;
  transportFilter: MapTransportFilter;
  routeFilter: MapRouteFilter;
  focusTarget: {lat: number; lng: number; zoom?: number; ts: number} | null;
}> = ({
  role,
  stops,
  userCoords,
  nearestStop,
  highlightedSegment,
  showDemandHeatmap,
  showTraffic,
  backgroundOnly,
  transportFilter,
  routeFilter,
  focusTarget,
}) => {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');

  useEffect(() => {
    if (!map || !focusTarget) return;
    map.panTo({lat: focusTarget.lat, lng: focusTarget.lng});
    if (focusTarget.zoom !== undefined) {
      map.setZoom(focusTarget.zoom);
    }
  }, [map, focusTarget]);

  useEffect(() => {
    if (!map || !mapsLib || !showTraffic) return;
    const trafficLayer = new mapsLib.TrafficLayer();
    trafficLayer.setMap(map);
    return () => {
      trafficLayer.setMap(null);
    };
  }, [map, mapsLib, showTraffic]);

  // Distinct Multimodal Route Polylines (Metro L1 dashed orange vs Surface solid emerald & Metrobús 221 solid sky-blue)
  useEffect(() => {
    if (!map || !mapsLib) return;
    const hasHighlight = Boolean(
      highlightedSegment && highlightedSegment.length >= 2 && !backgroundOnly
    );

    const showSurfaceMiranda =
      (transportFilter === 'all' || transportFilter === 'superficial') &&
      (routeFilter === 'all' || routeFilter === 'surface-miranda');

    const showMetrobus221 =
      (transportFilter === 'all' || transportFilter === 'superficial') &&
      (routeFilter === 'all' || routeFilter === 'surface-metrobus-221');

    const showMetroL1 =
      (transportFilter === 'all' || transportFilter === 'metro') &&
      (routeFilter === 'all' || routeFilter === 'metro-l1');

    const created: google.maps.Polyline[] = [];

    if (showSurfaceMiranda) {
      created.push(
        new mapsLib.Polyline({
          path: SURFACE_MIRANDA_PATH,
          strokeColor: '#0C1017',
          strokeOpacity: hasHighlight ? 0.35 : 0.72,
          strokeWeight: 9,
          zIndex: 10,
          map,
        }),
        new mapsLib.Polyline({
          path: SURFACE_MIRANDA_PATH,
          strokeColor: '#10B981',
          strokeOpacity: hasHighlight ? 0.42 : 0.94,
          strokeWeight: 4.5,
          zIndex: 11,
          map,
        })
      );
    }

    if (showMetrobus221) {
      created.push(
        new mapsLib.Polyline({
          path: METROBUS_221_PATH,
          strokeColor: '#0C4A6E',
          strokeOpacity: 0.45,
          strokeWeight: 6,
          zIndex: 9,
          map,
        }),
        new mapsLib.Polyline({
          path: METROBUS_221_PATH,
          strokeColor: '#0EA5E9',
          strokeOpacity: routeFilter === 'surface-metrobus-221' ? 0.98 : 0.78,
          strokeWeight: routeFilter === 'surface-metrobus-221' ? 4.5 : 3,
          zIndex: 10,
          map,
        })
      );
    }

    if (showMetroL1) {
      // Underground tunnel soft aura + distinct orange dashed subway line
      created.push(
        new mapsLib.Polyline({
          path: METRO_L1_PATH,
          strokeColor: '#F97316',
          strokeOpacity: routeFilter === 'metro-l1' ? 0.28 : 0.18,
          strokeWeight: 10,
          zIndex: 11,
          map,
        }),
        new mapsLib.Polyline({
          path: METRO_L1_PATH,
          strokeColor: '#F97316',
          strokeOpacity: 0,
          strokeWeight: 4,
          icons: [
            {
              icon: {
                path: 'M 0,-1.2 0,1.2',
                strokeColor: '#F97316',
                strokeOpacity: 0.95,
                strokeWeight: 3.2,
                scale: 2.8,
              },
              offset: '0',
              repeat: '14px',
            },
          ],
          zIndex: 12,
          map,
        })
      );
    }

    return () => {
      created.forEach((line) => line.setMap(null));
    };
  }, [
    map,
    mapsLib,
    highlightedSegment,
    backgroundOnly,
    transportFilter,
    routeFilter,
  ]);

  // Active Trayecto Segment Highlight
  useEffect(() => {
    if (
      !map ||
      !mapsLib ||
      backgroundOnly ||
      !highlightedSegment ||
      highlightedSegment.length < 2
    ) {
      return;
    }

    const segmentPath: google.maps.LatLngLiteral[] = highlightedSegment.map(
      ([lat, lng]) => ({lat, lng})
    );

    const segmentCasing = new mapsLib.Polyline({
      path: segmentPath,
      strokeColor: '#0C1017',
      strokeOpacity: 0.85,
      strokeWeight: 10,
      zIndex: 13,
      map,
    });

    const segmentFill = new mapsLib.Polyline({
      path: segmentPath,
      strokeColor: role === 'driver' ? '#FBBF24' : '#38BDF8',
      strokeOpacity: 0.95,
      strokeWeight: 5.5,
      zIndex: 14,
      map,
    });

    return () => {
      segmentCasing.setMap(null);
      segmentFill.setMap(null);
    };
  }, [map, mapsLib, backgroundOnly, highlightedSegment, role]);

  // Passenger 50m Haversine Geofence Circle + Dashed Haversine Connector to Nearest Stop
  useEffect(() => {
    if (!map || !mapsLib || backgroundOnly || role !== 'passenger') return;
    const geofence = new mapsLib.Circle({
      center: {lat: userCoords.lat, lng: userCoords.lng},
      radius: 50,
      strokeColor: '#38BDF8',
      strokeOpacity: 0.78,
      strokeWeight: 1.5,
      fillColor: '#38BDF8',
      fillOpacity: 0.14,
      zIndex: 8,
      map,
    });

    let nearestConnector: google.maps.Polyline | null = null;
    if (nearestStop) {
      nearestConnector = new mapsLib.Polyline({
        path: [
          {lat: userCoords.lat, lng: userCoords.lng},
          {lat: nearestStop.lat, lng: nearestStop.lng},
        ],
        strokeColor: '#38BDF8',
        strokeOpacity: 0,
        icons: [
          {
            icon: {
              path: 'M 0,-1 0,1',
              strokeColor: '#38BDF8',
              strokeOpacity: 0.9,
              strokeWeight: 2.2,
              scale: 2.2,
            },
            offset: '0',
            repeat: '10px',
          },
        ],
        zIndex: 15,
        map,
      });
    }

    return () => {
      geofence.setMap(null);
      if (nearestConnector) nearestConnector.setMap(null);
    };
  }, [
    map,
    mapsLib,
    backgroundOnly,
    role,
    userCoords.lat,
    userCoords.lng,
    nearestStop,
  ]);

  // Driver High-Demand Hotspot Circles (12+ waiting)
  useEffect(() => {
    if (!map || !mapsLib || backgroundOnly || !showDemandHeatmap) return;
    const hotspotCircles = stops
      .filter((s) => s.waitingCount >= 12)
      .map(
        (stop) =>
          new mapsLib.Circle({
            center: {lat: stop.lat, lng: stop.lng},
            radius: 165,
            strokeColor: '#EF4444',
            strokeOpacity: 0.75,
            strokeWeight: 1.5,
            fillColor: '#EF4444',
            fillOpacity: 0.2,
            zIndex: 9,
            map,
          })
      );

    return () => {
      hotspotCircles.forEach((c) => c.setMap(null));
    };
  }, [map, mapsLib, backgroundOnly, showDemandHeatmap, stops]);

  return null;
};

export const CaracasTransitMap: React.FC<CaracasTransitMapProps> = ({
  theme = 'dark',
  role,
  stops,
  units,
  merchants,
  userCoords,
  nearestStop = null,
  distanceToNearestStopM,
  selectedStopId,
  focusTarget,
  highlightedSegment,
  showDemandHeatmap,
  confirmedPoints,
  backgroundOnly = false,
  transportFilter = 'all',
  routeFilter = 'all',
  isMapPinMode = false,
  gpsMode = 'demo',
  telemetryPaused = false,
  telemetrySpeed = 1,
  onChangeTransportFilter,
  onChangeRouteFilter,
  onToggleMapPinMode,
  onMapClickSimulateLocation,
  onEnableLiveGps,
  onToggleTelemetryPause,
  onCycleTelemetrySpeed,
  onSelectStop,
  onSimulateAtStop,
  onRedeemMerchantFromMap,
}) => {
  const isApiLoaded = useApiIsLoaded();
  const [mapTypeId, setMapTypeId] = useState<GoogleMapTypeOption>('roadmap');
  const [layerMenuOpen, setLayerMenuOpen] = useState(false);
  const [showTraffic, setShowTraffic] = useState<boolean>(false);
  const [activePopup, setActivePopup] = useState<ActivePopup>(null);
  const [localFocus, setLocalFocus] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
    ts: number;
  } | null>(null);

  const activeFocus = useMemo(() => {
    if (!focusTarget) return localFocus;
    if (!localFocus) return focusTarget;
    return focusTarget.ts >= localFocus.ts ? focusTarget : localFocus;
  }, [focusTarget, localFocus]);

  // Filter stops and units cleanly according to active quick filters
  const visibleStops = useMemo(() => {
    return stops.filter((stop) => {
      if (transportFilter === 'metro' && !stop.transportTypes.includes('metro'))
        return false;
      if (
        transportFilter === 'superficial' &&
        !stop.transportTypes.includes('camioneta') &&
        !stop.transportTypes.includes('metrobus')
      ) {
        return false;
      }
      if (routeFilter !== 'all' && !stop.routeIds.includes(routeFilter)) {
        return false;
      }
      return true;
    });
  }, [stops, transportFilter, routeFilter]);

  const visibleUnits = useMemo(() => {
    return units.filter((u) => {
      if (!u.isActive) return false;
      if (transportFilter === 'metro' && u.transportType !== 'metro')
        return false;
      if (transportFilter === 'superficial' && u.transportType === 'metro')
        return false;
      if (routeFilter !== 'all' && u.routeId !== routeFilter) return false;
      return true;
    });
  }, [units, transportFilter, routeFilter]);

  const selectedStopPopup =
    activePopup?.kind === 'stop'
      ? stops.find((s) => s.id === activePopup.id) ?? null
      : null;

  const selectedStopArrivals = useMemo(() => {
    if (!selectedStopPopup) return [];
    return getNextApproachingUnitsForStop(
      units,
      selectedStopPopup,
      TRANSIT_ROUTE_POLYLINES,
      {
        limit: 3,
        transportFilter,
        routeFilter,
      }
    );
  }, [selectedStopPopup, units, transportFilter, routeFilter]);

  const selectedUnitPopup =
    activePopup?.kind === 'unit'
      ? units.find((u) => u.id === activePopup.id && u.isActive) ?? null
      : null;

  const selectedMerchantPopup =
    activePopup?.kind === 'merchant'
      ? merchants.find((m) => m.id === activePopup.id) ?? null
      : null;

  const showQuickFilters =
    !backgroundOnly &&
    Boolean(onChangeTransportFilter) &&
    Boolean(onChangeRouteFilter);

  return (
    <div
      className={`relative h-full w-full overflow-hidden bg-[#E8EEF6] dark:bg-[#0C1017] transition-colors ${
        isMapPinMode ? 'cursor-crosshair' : ''
      }`}
    >
      {!isApiLoaded && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#E8EEF6] dark:bg-[#0C1017] text-slate-600 dark:text-slate-400 text-xs font-medium">
          Cargando Google Maps...
        </div>
      )}

      <GoogleMap
        mapId="DEMO_MAP_ID"
        colorScheme={theme === 'dark' ? 'DARK' : 'LIGHT'}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        defaultCenter={CARACAS_CENTER_LITERAL}
        defaultZoom={14}
        mapTypeId={mapTypeId}
        gestureHandling={backgroundOnly ? 'none' : 'greedy'}
        disableDefaultUI
        clickableIcons={!backgroundOnly && !isMapPinMode}
        onClick={(ev) => {
          setLayerMenuOpen(false);
          if (
            !backgroundOnly &&
            isMapPinMode &&
            onMapClickSimulateLocation &&
            ev.detail.latLng
          ) {
            onMapClickSimulateLocation({
              lat: ev.detail.latLng.lat,
              lng: ev.detail.latLng.lng,
            });
            setActivePopup(null);
            return;
          }
          setActivePopup(null);
        }}
        style={{width: '100%', height: '100%'}}
      >
        <GoogleMapOverlays
          role={role}
          stops={visibleStops}
          userCoords={userCoords}
          nearestStop={nearestStop}
          highlightedSegment={highlightedSegment}
          showDemandHeatmap={showDemandHeatmap}
          showTraffic={showTraffic}
          backgroundOnly={backgroundOnly}
          transportFilter={transportFilter}
          routeFilter={routeFilter}
          focusTarget={activeFocus}
        />

        {/* Passenger Live / Simulated GPS Beacon */}
        {!backgroundOnly && role === 'passenger' && (
          <AdvancedMarker
            position={{lat: userCoords.lat, lng: userCoords.lng}}
            title={
              gpsMode === 'live'
                ? 'Tu ubicación GPS real'
                : gpsMode === 'manual'
                  ? 'Ubicación simulada en mapa'
                  : 'Tu ubicación GPS'
            }
            zIndex={45}
          >
            <div className="relative flex flex-col items-center">
              <div className="relative w-8 h-8 flex items-center justify-center">
                <span className="radar-ping-ring absolute inset-0 rounded-full bg-sky-400/35 border border-sky-400" />
                <span className="relative w-4 h-4 rounded-full bg-sky-500 border-2 border-white shadow-md" />
              </div>
              {gpsMode === 'manual' && (
                <span className="mt-0.5 px-1.5 py-[1px] rounded-md bg-[#0C1017]/90 text-[9px] font-bold text-sky-300 border border-sky-400/40 whitespace-nowrap">
                  Tu pin
                </span>
              )}
            </div>
          </AdvancedMarker>
        )}

        {/* Stop & Metro Station Markers */}
        {visibleStops.map((stop) => {
          const sev = getQueueSeverity(stop.waitingCount);
          const isHighDemand =
            !backgroundOnly && showDemandHeatmap && stop.waitingCount >= 12;
          const isSelected = selectedStopId === stop.id;
          const isNearest =
            !backgroundOnly &&
            role === 'passenger' &&
            nearestStop?.id === stop.id;
          const isMetroFocused =
            transportFilter === 'metro' || routeFilter === 'metro-l1';
          const shortName =
            stop.slug === 'plaza-venezuela'
              ? 'Plz. Vzla'
              : stop.slug === 'sabana-grande'
                ? 'Sabana Gde.'
                : stop.slug === 'los-cortijos'
                  ? 'Cortijos'
                  : stop.slug === 'parque-del-este'
                    ? 'Miranda'
                    : stop.slug === 'la-california'
                      ? 'California'
                      : stop.name;

          return (
            <AdvancedMarker
              key={stop.id}
              position={{
                lat: isMetroFocused ? stop.lat - 0.00055 : stop.lat,
                lng: stop.lng,
              }}
              title={`${stop.name} (${stop.waitingCount} en fila)`}
              zIndex={isNearest ? 39 : isSelected ? 35 : 25}
              onClick={() => {
                if (backgroundOnly) return;
                onSelectStop(stop);
                setActivePopup({kind: 'stop', id: stop.id});
              }}
            >
              <div className="relative flex flex-col items-center cursor-pointer select-none">
                {isHighDemand && (
                  <span className="demand-pulse-ring pointer-events-none absolute -inset-2 rounded-full bg-red-500/30 border border-red-400" />
                )}
                {isNearest && (
                  <span className="radar-ping-ring pointer-events-none absolute -inset-1.5 rounded-full bg-emerald-400/25 border border-emerald-400" />
                )}
                <div
                  className={`relative inline-flex items-center gap-1.5 pl-1 pr-2 py-0.5 rounded-full transition-transform ${
                    isNearest
                      ? 'bg-[#0C1017] text-white scale-105 ring-2 ring-emerald-400 shadow-lg'
                      : isSelected
                        ? 'bg-[#0C1017] text-white scale-105 ring-2 ring-sky-400 shadow-lg'
                        : isMetroFocused
                          ? 'bg-[#1E130B]/95 text-orange-100 border border-orange-400/70 shadow-md'
                          : 'bg-[#0C1017]/90 text-slate-200 border border-white/20 shadow-md'
                  }`}
                >
                  {isMetroFocused ? (
                    <span className="w-[18px] h-[18px] rounded-full bg-orange-500 text-slate-950 font-display text-[10px] font-extrabold inline-flex items-center justify-center">
                      M
                    </span>
                  ) : (
                    <span
                      className="min-w-[18px] h-[18px] px-1 rounded-full font-mono-tabular text-[10px] font-bold inline-flex items-center justify-center"
                      style={{backgroundColor: sev.bg, color: sev.text}}
                    >
                      {sev.label}
                    </span>
                  )}
                  <span className="font-display text-[10px] font-semibold whitespace-nowrap">
                    {shortName}
                  </span>
                  {!isMetroFocused && stop.transportTypes.includes('metro') && (
                    <span className="font-mono-tabular text-[9px] font-extrabold text-orange-400">
                      M
                    </span>
                  )}
                </div>

                {isNearest && distanceToNearestStopM !== undefined && (
                  <span className="mt-0.5 px-1.5 py-[1px] rounded-md bg-emerald-500 text-slate-950 font-mono-tabular text-[9px] font-extrabold shadow-md whitespace-nowrap">
                    Más cercana · {formatDistanceMeters(distanceToNearestStopM)}
                  </span>
                )}
              </div>
            </AdvancedMarker>
          );
        })}

        {/* Active Moving Units: Metro L1 Trains + Surface Camionetas & Metrobús with Directional Arrow */}
        {visibleUnits.map((unit) => {
          const isMetro = unit.transportType === 'metro';
          const isMetrobus = unit.transportType === 'metrobus';
          const occ = getOccupancyInfo(unit.occupancy);
          const flipWest = unit.direction === -1;
          const isDwelling = Boolean(
            unit.dwellTicksRemaining && unit.dwellTicksRemaining > 0
          );
          const ringBorder = unit.isUserDriverUnit
            ? '#FBBF24'
            : isMetro
              ? '#F97316'
              : isMetrobus
                ? '#38BDF8'
                : '#34D399';
          const arrowColor = isMetro
            ? '#FB923C'
            : isMetrobus
              ? '#38BDF8'
              : '#34D399';
          const headingDeg =
            unit.headingDeg ?? (unit.direction === 1 ? 95 : 275);

          return (
            <AdvancedMarker
              key={unit.id}
              position={{lat: unit.lat, lng: unit.lng}}
              title={`${unit.unitCode} · ${unit.direction === 1 ? 'Sentido Este' : 'Sentido Oeste'} · ${unit.speedKmh} km/h`}
              zIndex={unit.isUserDriverUnit ? 44 : isMetro ? 40 : 38}
              onClick={() => {
                if (backgroundOnly) return;
                setActivePopup({kind: 'unit', id: unit.id});
              }}
            >
              <div className="relative flex flex-col items-center cursor-pointer select-none group">
                {unit.isUserDriverUnit && (
                  <span className="radar-ping-ring pointer-events-none absolute -inset-1.5 rounded-full bg-amber-400/25 border border-amber-400/70" />
                )}
                <div
                  className="relative px-1.5 py-1 rounded-2xl bg-[#0C1017]/95 backdrop-blur-md shadow-[0_8px_20px_rgba(0,0,0,0.65)] flex items-center gap-1 transition-transform group-hover:scale-110"
                  style={{
                    border: `2px solid ${ringBorder}`,
                  }}
                >
                  {isMetro ? (
                    <MetroTrainVehicleIcon flip={flipWest} />
                  ) : isMetrobus ? (
                    <MetrobusVehicleIcon flip={flipWest} />
                  ) : (
                    <CamioneticaVehicleIcon flip={flipWest} />
                  )}
                  <DirectionArrowBadge
                    headingDeg={headingDeg}
                    color={arrowColor}
                  />
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{
                      backgroundColor: isDwelling ? '#FACC15' : occ.color,
                      boxShadow: `0 0 6px ${isDwelling ? '#FACC15' : occ.color}`,
                    }}
                  />
                </div>
                <span
                  className="mt-0.5 px-1.5 py-[1px] rounded-md bg-[#0C1017]/92 font-mono-tabular text-[9px] font-bold tracking-tight border border-white/10 whitespace-nowrap"
                  style={{
                    color: isMetro
                      ? '#FDBA74'
                      : isMetrobus
                        ? '#7DD3FC'
                        : '#6EE7B7',
                  }}
                >
                  {isDwelling
                    ? `${unit.unitCode.replace('UNIDAD-', 'U')} · Parada`
                    : `${isMetro ? unit.unitCode.replace('TREN-', 'L1 ') : isMetrobus ? unit.unitCode : unit.plate.slice(0, 6)} ${unit.direction === 1 ? '→' : '←'}`}
                </span>
              </div>
            </AdvancedMarker>
          );
        })}

        {/* Allied Merchant Pins (Passenger Only, crisp vector Store badge) */}
        {!backgroundOnly &&
          role === 'passenger' &&
          merchants.map((merchant) => (
            <AdvancedMarker
              key={merchant.id}
              position={{lat: merchant.lat, lng: merchant.lng}}
              title={`${merchant.name} · ${merchant.offerTitle}`}
              zIndex={26}
              onClick={() => setActivePopup({kind: 'merchant', id: merchant.id})}
            >
              <div className="w-7 h-7 rounded-xl bg-amber-400 text-slate-950 border-2 border-[#0C1017] shadow-md flex items-center justify-center cursor-pointer hover:scale-110 transition-transform">
                <Store className="w-3.5 h-3.5 stroke-[2.4]" />
              </div>
            </AdvancedMarker>
          ))}

        {/* Rich Stop / Station Detail Card (Name, Transport Type, Direction, Queue Status, Next 3 ETAs) */}
        {selectedStopPopup && !backgroundOnly && (
          <InfoWindow
            position={{lat: selectedStopPopup.lat, lng: selectedStopPopup.lng}}
            pixelOffset={[0, -24]}
            onCloseClick={() => setActivePopup(null)}
          >
            <div className="w-[272px] p-3.5 bg-white dark:bg-[#131924] text-slate-900 dark:text-slate-100 space-y-2.5">
              <div className="pr-6">
                <p className="font-display text-sm font-extrabold text-slate-900 dark:text-white leading-tight">
                  {selectedStopPopup.name}
                </p>
                <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                  {getTransportTypeListLabel(selectedStopPopup)}
                </p>
                <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {selectedStopPopup.directionLabel}
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 py-2 border-y border-slate-200 dark:border-white/10 text-[11px]">
                <span className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                  {selectedStopPopup.waitingCount} en fila ·{' '}
                  <span
                    style={{
                      color: getQueueSeverity(selectedStopPopup.waitingCount).bg,
                    }}
                  >
                    {getQueueSeverity(selectedStopPopup.waitingCount).statusWord}
                  </span>
                </span>
                <span className="font-mono-tabular text-sky-700 dark:text-sky-300 font-semibold shrink-0">
                  a{' '}
                  {formatDistanceMeters(
                    haversineDistanceMeters(userCoords, {
                      lat: selectedStopPopup.lat,
                      lng: selectedStopPopup.lng,
                    })
                  )}
                </span>
              </div>

              {/* Next 3 Arriving Units (Dynamic ETA) */}
              <div className="space-y-1.5">
                <p className="text-[10.5px] font-bold text-slate-600 dark:text-slate-300">
                  Próximos 3 arribos (ETA en vivo)
                </p>
                {selectedStopArrivals.length === 0 ? (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Sin unidades activas en el filtro actual.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                    {selectedStopArrivals.map((est) => {
                      const isMetro = est.unit.transportType === 'metro';
                      const isMb = est.unit.transportType === 'metrobus';
                      return (
                        <div
                          key={est.unit.id}
                          className="py-1.5 flex items-center justify-between gap-2 text-[11px]"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            {isMetro ? (
                              <TrainFront className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                            ) : (
                              <Bus
                                className={`w-3.5 h-3.5 shrink-0 ${
                                  isMb ? 'text-sky-500' : 'text-emerald-500'
                                }`}
                              />
                            )}
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 dark:text-white truncate">
                                {est.unit.unitCode}{' '}
                                <span className="font-normal text-slate-500 dark:text-slate-400">
                                  {est.unit.direction === 1 ? '→ Este' : '← Oeste'}
                                </span>
                              </p>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono-tabular truncate">
                                {formatDistanceMeters(est.distanceMeters)} ·{' '}
                                {est.unit.dwellTicksRemaining &&
                                est.unit.dwellTicksRemaining > 0
                                  ? 'Detenida'
                                  : `${est.unit.speedKmh} km/h`}
                              </p>
                            </div>
                          </div>
                          <span className="font-mono-tabular text-xs font-extrabold text-emerald-600 dark:text-emerald-400 shrink-0">
                            {est.isStoppedAtThisStop
                              ? 'Aquí'
                              : est.isArrivingNow
                                ? '<1m'
                                : `${est.etaMinutes} min`}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {role === 'passenger' && (
                <button
                  type="button"
                  onClick={() => {
                    onSimulateAtStop(selectedStopPopup);
                    setActivePopup(null);
                  }}
                  className="w-full min-h-[38px] rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs hover:bg-emerald-400 transition-colors"
                >
                  Fijar como mi parada
                </button>
              )}
            </div>
          </InfoWindow>
        )}

        {/* Active Unit InfoWindow (Metro Trains & Surface Vehicles) */}
        {selectedUnitPopup && !backgroundOnly && (
          <InfoWindow
            position={{lat: selectedUnitPopup.lat, lng: selectedUnitPopup.lng}}
            pixelOffset={[0, -24]}
            onCloseClick={() => setActivePopup(null)}
          >
            <div className="w-[242px] p-3.5 bg-white dark:bg-[#131924] text-slate-900 dark:text-slate-100 space-y-2">
              <div className="flex items-center justify-between gap-2 pr-5">
                <span className="font-mono-tabular text-xs font-extrabold text-slate-900 dark:text-white">
                  {selectedUnitPopup.unitCode} · {selectedUnitPopup.plate}
                </span>
              </div>
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300 leading-snug">
                {selectedUnitPopup.routeName}
              </p>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                {selectedUnitPopup.direction === 1 ? (
                  <ArrowRight className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                ) : (
                  <ArrowLeft className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                )}
                <span>
                  {selectedUnitPopup.direction === 1
                    ? 'Sentido Este (Petare)'
                    : 'Sentido Oeste (Plz. Venezuela)'}
                </span>
              </div>
              <p className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
                {selectedUnitPopup.dwellTicksRemaining &&
                selectedUnitPopup.dwellTicksRemaining > 0
                  ? `Detenida en ${selectedUnitPopup.stoppedAtStopName ?? 'estación'}`
                  : `Velocidad GPS: ${selectedUnitPopup.speedKmh} km/h`}
              </p>
              <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-white/10 text-xs">
                <span
                  style={{
                    color: getOccupancyInfo(selectedUnitPopup.occupancy).color,
                  }}
                  className="font-semibold"
                >
                  {getOccupancyInfo(selectedUnitPopup.occupancy).label}
                </span>
                <span className="font-mono-tabular font-bold text-slate-700 dark:text-slate-300">
                  {selectedUnitPopup.pagoMovil.fareBs} Bs
                </span>
              </div>
            </div>
          </InfoWindow>
        )}

        {/* Merchant InfoWindow */}
        {selectedMerchantPopup && !backgroundOnly && (
          <InfoWindow
            position={{
              lat: selectedMerchantPopup.lat,
              lng: selectedMerchantPopup.lng,
            }}
            pixelOffset={[0, -22]}
            onCloseClick={() => setActivePopup(null)}
          >
            <div className="w-[240px] bg-white dark:bg-[#131924] text-slate-900 dark:text-slate-100 overflow-hidden">
              <div className="relative h-24 w-full bg-slate-200 dark:bg-slate-900">
                <img
                  src={selectedMerchantPopup.imageUrl}
                  alt={selectedMerchantPopup.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/50 dark:from-[#131924] via-transparent to-transparent" />
                <span className="absolute bottom-1.5 right-2.5 font-mono-tabular text-xs font-bold text-amber-300 bg-[#0C1017]/90 px-2 py-0.5 rounded-lg">
                  {selectedMerchantPopup.pointsCost} pts
                </span>
              </div>
              <div className="p-3 space-y-2">
                <p className="font-display text-sm font-bold text-slate-900 dark:text-white leading-tight">
                  {selectedMerchantPopup.name}
                </p>
                <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                  {selectedMerchantPopup.offerTitle}
                </p>
                {role === 'passenger' && (
                  <button
                    type="button"
                    onClick={() => {
                      onRedeemMerchantFromMap(selectedMerchantPopup);
                      setActivePopup(null);
                    }}
                    disabled={
                      confirmedPoints < selectedMerchantPopup.pointsCost
                    }
                    className={`w-full min-h-[36px] rounded-xl font-bold text-xs transition-colors ${
                      confirmedPoints >= selectedMerchantPopup.pointsCost
                        ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                        : 'bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    {confirmedPoints >= selectedMerchantPopup.pointsCost
                      ? 'Canjear aquí'
                      : `Faltan ${selectedMerchantPopup.pointsCost - confirmedPoints} pts`}
                  </button>
                )}
              </div>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>

      {/* Top-Center/Left Quick Transport & Route Filters Bar */}
      {showQuickFilters && (
        <div className="absolute top-16 left-3.5 right-3.5 xl:top-3.5 xl:left-1/2 xl:-translate-x-1/2 xl:right-auto z-20 flex flex-col items-start xl:items-center gap-1.5 pointer-events-none">
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 max-w-full">
            {/* Primary Mode Filter: Todos | Metro | Superficial */}
            <div
              role="group"
              aria-label="Filtrar modo de transporte en mapa"
              className="inline-flex items-center p-0.5 rounded-xl bg-white/94 dark:bg-[#0C1017]/92 backdrop-blur-xl border border-slate-200 dark:border-white/[0.12] shadow-lg"
            >
              {(
                [
                  {id: 'all', label: 'Todos'},
                  {id: 'metro', label: 'Metro'},
                  {id: 'superficial', label: 'Superficial'},
                ] as const
              ).map((item) => {
                const active = transportFilter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onChangeTransportFilter?.(item.id);
                      if (
                        item.id === 'metro' &&
                        routeFilter !== 'all' &&
                        routeFilter !== 'metro-l1'
                      ) {
                        onChangeRouteFilter?.('all');
                      }
                      if (
                        item.id === 'superficial' &&
                        routeFilter === 'metro-l1'
                      ) {
                        onChangeRouteFilter?.('all');
                      }
                    }}
                    className={`min-h-[34px] px-2.5 sm:px-3 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors ${
                      active
                        ? item.id === 'metro'
                          ? 'bg-orange-500 text-slate-950 shadow-sm'
                          : item.id === 'superficial'
                            ? 'bg-emerald-500 text-slate-950 shadow-sm'
                            : 'bg-slate-900 dark:bg-white text-white dark:text-slate-950 shadow-sm'
                        : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            {/* Specific Line / Route Selector */}
            <select
              aria-label="Filtrar línea o ruta específica"
              value={routeFilter}
              onChange={(e) => {
                const nextRoute = e.target.value as MapRouteFilter;
                onChangeRouteFilter?.(nextRoute);
                if (nextRoute === 'metro-l1') {
                  onChangeTransportFilter?.('metro');
                } else if (
                  nextRoute === 'surface-miranda' ||
                  nextRoute === 'surface-metrobus-221'
                ) {
                  onChangeTransportFilter?.('superficial');
                }
              }}
              className="min-h-[38px] px-2.5 rounded-xl bg-white/94 dark:bg-[#0C1017]/92 backdrop-blur-xl border border-slate-200 dark:border-white/[0.12] shadow-lg text-[11px] font-semibold text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer"
            >
              <option
                value="all"
                className="bg-white dark:bg-[#131924] text-slate-900 dark:text-white"
              >
                Todas las rutas
              </option>
              <option
                value="metro-l1"
                className="bg-white dark:bg-[#131924] text-slate-900 dark:text-white"
              >
                Línea 1 Metro (Naranja)
              </option>
              <option
                value="surface-miranda"
                className="bg-white dark:bg-[#131924] text-slate-900 dark:text-white"
              >
                Av. Miranda · Camionetas (Verde)
              </option>
              <option
                value="surface-metrobus-221"
                className="bg-white dark:bg-[#131924] text-slate-900 dark:text-white"
              >
                Metrobús 221 (Azul)
              </option>
            </select>
          </div>

          {/* Interactive Map-Click Pin Simulation Banner when Active */}
          <AnimatePresence>
            {isMapPinMode && (
              <motion.div
                key="map-pin-mode-banner"
                initial={{opacity: 0, y: -6}}
                animate={{opacity: 1, y: 0}}
                exit={{opacity: 0, y: -6}}
                transition={{duration: 0.18}}
                className="pointer-events-auto inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500 text-slate-950 shadow-xl text-xs font-bold"
              >
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Toca cualquier punto del mapa para mover tu pin (Haversine)
                </span>
                {onToggleMapPinMode && (
                  <button
                    type="button"
                    onClick={onToggleMapPinMode}
                    aria-label="Salir del modo simular ubicación"
                    className="ml-1 w-5 h-5 rounded-full bg-slate-950/15 hover:bg-slate-950/25 flex items-center justify-center"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Top-Right Map Utility Controls + Discrete Live Telemetry HUD */}
      {!backgroundOnly && (
        <div className="absolute top-3.5 right-3.5 z-20 flex flex-col items-end gap-2">
          <div className="flex items-center gap-1.5">
            {/* Simulate Location by Tapping Map */}
            {role === 'passenger' && onToggleMapPinMode && (
              <motion.button
                type="button"
                whileTap={{scale: 0.94}}
                onClick={onToggleMapPinMode}
                title="Simular mi ubicación tocando el mapa"
                aria-label="Simular mi ubicación tocando el mapa"
                aria-pressed={isMapPinMode}
                className={`min-h-[40px] px-2.5 rounded-xl flex items-center gap-1.5 text-[11px] font-bold transition-colors shadow-lg ${
                  isMapPinMode
                    ? 'bg-emerald-500 text-slate-950 border border-emerald-400'
                    : 'map-control-btn text-slate-800 dark:text-slate-100 hover:text-emerald-600 dark:hover:text-emerald-400'
                }`}
              >
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden md:inline whitespace-nowrap">
                  {isMapPinMode ? 'Toca el mapa' : 'Ubicar en mapa'}
                </span>
              </motion.button>
            )}

            {/* Real Browser Geolocation */}
            {role === 'passenger' && onEnableLiveGps && (
              <motion.button
                type="button"
                whileTap={{scale: 0.94}}
                onClick={onEnableLiveGps}
                title="Usar mi GPS real"
                aria-label="Usar mi GPS real"
                className={`map-control-btn w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
                  gpsMode === 'live'
                    ? 'text-sky-500 ring-2 ring-sky-400/60'
                    : 'text-slate-700 dark:text-slate-200 hover:text-sky-600 dark:hover:text-sky-400'
                }`}
              >
                <LocateFixed className="w-4 h-4" />
              </motion.button>
            )}

            {/* Compact Layers & Traffic Popover */}
            <div className="relative">
              <motion.button
                type="button"
                whileTap={{scale: 0.94}}
                onClick={() => setLayerMenuOpen((prev) => !prev)}
                aria-label="Capas de Google Maps"
                className={`map-control-btn w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
                  layerMenuOpen || showTraffic
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                <Layers className="w-4 h-4" />
              </motion.button>

              <AnimatePresence>
                {layerMenuOpen && (
                  <motion.div
                    key="layer-menu-popover"
                    initial={{opacity: 0, y: -8, scale: 0.96}}
                    animate={{opacity: 1, y: 0, scale: 1}}
                    exit={{opacity: 0, y: -6, scale: 0.96}}
                    transition={{duration: 0.16, ease: [0.16, 1, 0.3, 1]}}
                    className="absolute top-12 right-0 w-44 rounded-2xl bg-white dark:bg-[#131924] border border-slate-200 dark:border-white/10 shadow-2xl p-1.5 space-y-1 z-30"
                  >
                    {MAP_TYPE_ORDER.map((id) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setMapTypeId(id);
                          setLayerMenuOpen(false);
                        }}
                        className={`w-full px-3 py-2 rounded-xl text-left text-xs font-medium flex items-center justify-between transition-colors ${
                          mapTypeId === id
                            ? 'bg-emerald-500/12 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
                        }`}
                      >
                        <span>{MAP_TYPES[id]}</span>
                        {mapTypeId === id && <span>✓</span>}
                      </button>
                    ))}
                    <div className="pt-1 mt-1 border-t border-slate-200 dark:border-white/[0.08]">
                      <button
                        type="button"
                        onClick={() => setShowTraffic((prev) => !prev)}
                        className={`w-full px-3 py-2 rounded-xl text-left text-xs font-medium flex items-center justify-between transition-colors ${
                          showTraffic
                            ? 'bg-emerald-500/12 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Activity className="w-3.5 h-3.5" />
                          Tráfico real
                        </span>
                        <span>{showTraffic ? 'ON' : 'OFF'}</span>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Recenter GPS Button */}
            <motion.button
              type="button"
              whileTap={{scale: 0.94}}
              onClick={() =>
                setLocalFocus({
                  lat: userCoords.lat,
                  lng: userCoords.lng,
                  zoom: 15,
                  ts: Date.now(),
                })
              }
              aria-label="Centrar en mi ubicación"
              title="Centrar en mi pin"
              className="map-control-btn w-10 h-10 rounded-xl flex items-center justify-center text-sky-600 dark:text-sky-400 hover:text-sky-500 dark:hover:text-sky-300 transition-colors"
            >
              <Crosshair className="w-4 h-4" />
            </motion.button>
          </div>
        </div>
      )}

      {/* Bottom-Right Discrete Live GPS Telemetry Demo Control & Route Legend */}
      {!backgroundOnly && (
        <div className="absolute bottom-[168px] right-3.5 lg:bottom-4 lg:right-4 z-20 flex flex-col items-end gap-2 pointer-events-none">
          {/* Compact Route Legend (Metro vs Superficial differentiation) */}
          <div className="hidden lg:flex pointer-events-auto map-control-btn rounded-xl px-2.5 py-1.5 items-center gap-3 text-[10.5px] font-medium text-slate-700 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="w-4 border-t-2 border-dashed border-orange-500" />
              Metro L1
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="w-4 border-t-[3px] border-solid border-emerald-500 rounded-full" />
              Camionetas
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="w-4 border-t-2 border-solid border-sky-500 rounded-full" />
              Metrobús 221
            </span>
          </div>

          {/* Discrete Live GPS Telemetry Demo Control (Play/Pause + Speed 1x/2x/4x) */}
          {onToggleTelemetryPause && onCycleTelemetrySpeed && (
            <div className="pointer-events-auto map-control-btn rounded-xl px-2 py-1 flex items-center gap-1.5 text-[11px] font-semibold text-slate-800 dark:text-slate-100">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  telemetryPaused
                    ? 'bg-amber-400'
                    : 'bg-emerald-400 animate-pulse'
                }`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline whitespace-nowrap">
                {telemetryPaused ? 'Telemetría pausada' : 'Telemetría en vivo'}
              </span>
              <span className="font-mono-tabular text-[10px] text-slate-500 dark:text-slate-400">
                {visibleUnits.length} uds
              </span>
              <button
                type="button"
                onClick={onToggleTelemetryPause}
                aria-label={
                  telemetryPaused
                    ? 'Reanudar telemetría GPS'
                    : 'Pausar telemetría GPS'
                }
                title={telemetryPaused ? 'Reanudar' : 'Pausar'}
                className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-white/[0.08] hover:bg-slate-200 dark:hover:bg-white/[0.15] flex items-center justify-center text-slate-800 dark:text-white transition-colors"
              >
                {telemetryPaused ? (
                  <Play className="w-3.5 h-3.5" />
                ) : (
                  <Pause className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={onCycleTelemetrySpeed}
                aria-label="Cambiar velocidad de simulación GPS"
                title="Acelerar simulación (1x / 2x / 4x)"
                className={`h-7 px-2 rounded-lg font-mono-tabular text-[10.5px] font-bold flex items-center gap-1 transition-colors ${
                  telemetrySpeed > 1
                    ? 'bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-500/35'
                    : 'bg-slate-100 dark:bg-white/[0.08] hover:bg-slate-200 dark:hover:bg-white/[0.15] text-slate-800 dark:text-white'
                }`}
              >
                <FastForward className="w-3 h-3" />
                <span>{telemetrySpeed}x</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
