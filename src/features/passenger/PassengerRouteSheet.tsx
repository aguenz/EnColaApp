import React from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bus,
  Calculator,
  ChevronRight,
  Crosshair,
  Gauge,
  LocateFixed,
  MapPin,
  QrCode,
  ShieldCheck,
  Store,
  TrainFront,
  Users,
} from 'lucide-react';
import type {ProofOfTransitState} from '../../hooks/useProofOfTransit';
import {TRANSIT_ROUTE_POLYLINES} from '../../lib/caracasData';
import {
  calculateUnitArrivalEstimate,
  formatDistanceMeters,
  getNextApproachingUnitsForStop,
  haversineDistanceMeters,
} from '../../lib/geo';
import type {
  ActiveUnit,
  MapRouteFilter,
  MapTransportFilter,
  Merchant,
  RoadAlert,
  TransitStop,
  UnitArrivalEstimate,
} from '../../types';

interface PassengerRouteSheetProps {
  stops: TransitStop[];
  units: ActiveUnit[];
  originStop: TransitStop;
  destinationStop: TransitStop;
  proof: ProofOfTransitState;
  roadAlerts: RoadAlert[];
  nearbyMerchant: Merchant | null;
  transportFilter: MapTransportFilter;
  routeFilter: MapRouteFilter;
  isMapPinMode: boolean;
  onToggleMapPinMode: () => void;
  onEnableLiveGps: () => void;
  onSelectDestinationStop: (stop: TransitStop) => void;
  onSelectStop: (stop: TransitStop) => void;
  onCheckInClick: () => void;
  onOpenQrScanner: () => void;
  onOpenFareCalculator: () => void;
  onOpenMerchantsTab: () => void;
}

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

function getOccupancyText(occ: ActiveUnit['occupancy']) {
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

function getMetroMeta(status: TransitStop['metroStatus']) {
  if (status === 'fluido') {
    return {
      label: 'Fluido',
      colorClass: 'text-emerald-600 dark:text-emerald-400',
    };
  }
  if (status === 'retraso') {
    return {
      label: 'Retraso',
      colorClass: 'text-amber-600 dark:text-amber-400',
    };
  }
  return {
    label: 'Cerrado',
    colorClass: 'text-red-600 dark:text-red-400',
  };
}

export function estimateUnitEtaMin(unit: ActiveUnit, stop: TransitStop): number {
  return calculateUnitArrivalEstimate(unit, stop, TRANSIT_ROUTE_POLYLINES)
    .etaMinutes;
}

export function getTop3Arrivals(
  units: ActiveUnit[],
  stop: TransitStop,
  transportFilter: MapTransportFilter = 'all',
  routeFilter: MapRouteFilter = 'all'
): UnitArrivalEstimate[] {
  return getNextApproachingUnitsForStop(units, stop, TRANSIT_ROUTE_POLYLINES, {
    limit: 3,
    transportFilter,
    routeFilter,
  });
}

export const PassengerRouteSheet: React.FC<PassengerRouteSheetProps> = ({
  stops,
  units,
  originStop,
  destinationStop,
  proof,
  roadAlerts,
  nearbyMerchant,
  transportFilter,
  routeFilter,
  isMapPinMode,
  onToggleMapPinMode,
  onEnableLiveGps,
  onSelectDestinationStop,
  onSelectStop,
  onCheckInClick,
  onOpenQrScanner,
  onOpenFareCalculator,
  onOpenMerchantsTab,
}) => {
  const distanceToSelectedStopM = Math.round(
    haversineDistanceMeters(proof.userCoords, {
      lat: originStop.lat,
      lng: originStop.lng,
    })
  );
  const isNearStop = distanceToSelectedStopM <= 50;
  const metroInfo = getMetroMeta(originStop.metroStatus);

  const nextThreeArrivals = getTop3Arrivals(
    units,
    originStop,
    transportFilter,
    routeFilter
  );
  const nextArrival = nextThreeArrivals[0] ?? null;
  const waitMinutes = nextArrival ? nextArrival.etaMinutes : 4;

  const originIdx = stops.findIndex((s) => s.id === originStop.id);
  const destIdx = stops.findIndex((s) => s.id === destinationStop.id);
  const stopsBetween = Math.max(1, Math.abs(destIdx - originIdx));
  const tripDurationMin = stopsBetween * 3 + 2;

  const destinationOptions = stops.filter((s) => s.id !== originStop.id);

  const distPct = Math.min(
    100,
    Math.round((proof.distanceFromPendingStopM / 150) * 100)
  );
  const speedPct = Math.min(100, Math.round((proof.currentSpeedKmh / 15) * 100));

  return (
    <motion.div
      initial={{opacity: 0, y: 6}}
      animate={{opacity: 1, y: 0}}
      transition={{duration: 0.22, ease: EASE}}
      className="space-y-4"
    >
      {/* Geolocation + Haversine Nearest Stop Strip */}
      <div className="surface-elevated rounded-2xl p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="min-w-0">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Parada más cercana (Haversine)
            </p>
            <p className="font-display text-xs font-bold text-slate-900 dark:text-white truncate mt-0.5">
              {proof.nearestStop.name}{' '}
              <span className="font-mono-tabular text-emerald-600 dark:text-emerald-400">
                · {formatDistanceMeters(proof.distanceToNearestStopM)}
              </span>
            </p>
          </div>
          <span className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400 shrink-0">
            {proof.gpsMode === 'live'
              ? 'GPS real'
              : proof.gpsMode === 'manual'
                ? 'Pin manual'
                : 'GPS Demo'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onEnableLiveGps}
            className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border ${
              proof.gpsMode === 'live'
                ? 'bg-sky-500/15 border-sky-500/40 text-sky-700 dark:text-sky-300'
                : 'bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.05] dark:hover:bg-white/[0.09] border-slate-200 dark:border-white/[0.08] text-slate-800 dark:text-slate-200'
            }`}
          >
            <LocateFixed className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">GPS real</span>
          </button>

          <button
            type="button"
            onClick={onToggleMapPinMode}
            className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border ${
              isMapPinMode
                ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                : 'bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.05] dark:hover:bg-white/[0.09] border-slate-200 dark:border-white/[0.08] text-slate-800 dark:text-slate-200'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {isMapPinMode ? 'Tocando mapa...' : 'Simular en mapa'}
            </span>
          </button>
        </div>

        {proof.gpsError && (
          <p className="text-[11px] text-amber-600 dark:text-amber-400">
            {proof.gpsError}
          </p>
        )}
      </div>

      {/* Inline Destination Selector */}
      <div className="flex items-center justify-between gap-2.5 bg-white dark:bg-[#131924] border border-slate-200 dark:border-white/[0.06] rounded-xl px-3 py-2 shadow-xs dark:shadow-none">
        <div className="flex items-center gap-1.5 min-w-0 text-xs">
          <span className="text-slate-500 dark:text-slate-400 shrink-0">
            Hacia
          </span>
          <ArrowRight className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
          <select
            aria-label="Seleccionar parada destino"
            value={destinationStop.id}
            onChange={(e) => {
              const target = stops.find((s) => s.id === e.target.value);
              if (target) onSelectDestinationStop(target);
            }}
            className="bg-transparent text-sky-700 dark:text-sky-300 font-semibold text-xs focus:outline-none cursor-pointer truncate pr-1"
          >
            {destinationOptions.map((st) => (
              <option
                key={st.id}
                value={st.id}
                className="bg-white dark:bg-[#131924] text-slate-900 dark:text-white"
              >
                {st.name}
              </option>
            ))}
          </select>
        </div>
        <span className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
          {stopsBetween} {stopsBetween === 1 ? 'estación' : 'estaciones'} · ~
          {tripDurationMin}m
        </span>
      </div>

      {/* Serene Two-Metric Summary Card (Live Next ETA & Queue) */}
      <div className="surface-elevated rounded-2xl p-4 space-y-3.5">
        <div className="grid grid-cols-2 divide-x divide-slate-200 dark:divide-white/[0.08]">
          <div className="pr-3">
            <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
              Próximo arribo (ETA)
            </span>
            <div className="mt-1 flex items-baseline gap-1">
              <motion.span
                key={
                  nextArrival?.isStoppedAtThisStop
                    ? 'arrived'
                    : `${waitMinutes}-${nextArrival?.unit.id ?? 'none'}`
                }
                initial={{opacity: 0.4, y: -3}}
                animate={{opacity: 1, y: 0}}
                className="font-mono-tabular text-3xl font-bold text-slate-900 dark:text-white leading-none"
              >
                {nextArrival?.isStoppedAtThisStop ? '0' : waitMinutes}
              </motion.span>
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                {nextArrival?.isStoppedAtThisStop ? 'En parada' : 'min'}
              </span>
            </div>
            {nextArrival && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 truncate">
                {nextArrival.unit.unitCode} ·{' '}
                <span className="font-mono-tabular">
                  {formatDistanceMeters(nextArrival.distanceMeters)}
                </span>
              </p>
            )}
          </div>

          <div className="pl-3">
            <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
              En fila aquí
            </span>
            <div className="mt-1 flex items-baseline gap-1">
              <motion.span
                key={originStop.waitingCount}
                initial={{scale: 1.12}}
                animate={{scale: 1}}
                className="font-mono-tabular text-3xl font-bold text-slate-900 dark:text-white leading-none"
              >
                {originStop.waitingCount}
              </motion.span>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                pers.
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
              Metro ·{' '}
              <span className={`font-semibold ${metroInfo.colorClass}`}>
                {metroInfo.label}
              </span>
            </p>
          </div>
        </div>

        {/* Subtle Animated Signal Track */}
        <div className="relative h-1 w-full rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
          <div className="route-signal-beam absolute inset-y-0 left-0 w-1/3 rounded-full bg-gradient-to-r from-transparent via-sky-500 dark:via-sky-400 to-emerald-500 dark:to-emerald-400" />
        </div>
      </div>

      {/* Dynamic Next 3 Approaching Units (Live ETA recalculated continuously) */}
      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold text-slate-900 dark:text-white">
              Próximas 3 unidades en camino
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              ETA dinámico según distancia restante y velocidad GPS
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenFareCalculator}
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:text-emerald-500 dark:hover:text-emerald-300 transition-colors shrink-0"
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>Pasajes Bs/$</span>
          </button>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-white/[0.06] border-t border-slate-200 dark:border-white/[0.06]">
          {nextThreeArrivals.map((est, index) => {
            const {unit} = est;
            const occ = getOccupancyText(unit.occupancy);
            const isMetro = unit.transportType === 'metro';
            const isMetrobus = unit.transportType === 'metrobus';
            const isDwelling = Boolean(
              unit.dwellTicksRemaining && unit.dwellTicksRemaining > 0
            );

            return (
              <button
                key={unit.id}
                type="button"
                onClick={() =>
                  onSelectStop({
                    ...originStop,
                    lat: unit.lat,
                    lng: unit.lng,
                  })
                }
                className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-200/50 dark:hover:bg-white/[0.03] px-1.5 -mx-1.5 rounded-xl transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      isMetro
                        ? 'bg-orange-500/12 dark:bg-orange-500/15 text-orange-600 dark:text-orange-400'
                        : isMetrobus
                          ? 'bg-sky-500/12 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400'
                          : 'bg-emerald-500/12 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {isMetro ? (
                      <TrainFront className="w-4 h-4" />
                    ) : (
                      <Bus className="w-4 h-4" />
                    )}
                  </span>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono-tabular text-[10px] font-bold text-slate-400 dark:text-slate-500">
                        #{index + 1}
                      </span>
                      <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {isMetro
                          ? `Metro L1 · ${unit.unitCode}`
                          : isMetrobus
                            ? `Metrobús · ${unit.unitCode}`
                            : `Camionetica · ${unit.plate}`}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      <span className="inline-flex items-center gap-0.5 font-medium text-slate-700 dark:text-slate-300">
                        {unit.direction === 1 ? (
                          <ArrowRight className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <ArrowLeft className="w-3 h-3 text-sky-600 dark:text-sky-400" />
                        )}
                        {est.directionText.replace('Sentido ', '')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">
                        {formatDistanceMeters(est.distanceMeters)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">
                        {isDwelling
                          ? `Detenida (${unit.stoppedAtStopName ?? 'parada'})`
                          : `${unit.speedKmh} km/h`}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={occ.colorClass}>{occ.label}</span>
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span
                    className={`font-mono-tabular text-sm font-extrabold block ${
                      est.isArrivingNow
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {est.isStoppedAtThisStop
                      ? 'Aquí'
                      : est.isArrivingNow
                        ? '< 1 min'
                        : `${est.etaMinutes} min`}
                  </span>
                  <span className="font-mono-tabular text-[10px] text-slate-500 dark:text-slate-400">
                    {unit.pagoMovil.fareBs} Bs
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Primary Proof of Transit Action */}
      <AnimatePresence mode="wait">
        {!proof.pendingReport ? (
          <motion.div
            key="po-ready"
            initial={{opacity: 0, y: 6}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: -6}}
            transition={{duration: 0.2, ease: EASE}}
            className="space-y-1.5"
          >
            <motion.button
              type="button"
              whileTap={proof.canCheckIn ? {scale: 0.98} : undefined}
              onClick={onCheckInClick}
              disabled={!proof.canCheckIn}
              className={`w-full min-h-[46px] px-4 rounded-xl font-display font-bold text-xs flex items-center justify-center gap-2 transition-colors ${
                proof.canCheckIn
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                  : 'bg-slate-200/80 dark:bg-[#131924] text-slate-500 border border-slate-300/70 dark:border-white/[0.06] cursor-not-allowed'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" />
              <span>Estoy en la fila · +10 pts</span>
            </motion.button>

            {!isNearStop && (
              <button
                type="button"
                onClick={() => proof.simulateAtStop(originStop)}
                className="w-full min-h-[36px] rounded-lg text-[11px] font-medium text-sky-600 dark:text-sky-400 hover:bg-slate-200/60 dark:hover:bg-white/[0.04] flex items-center justify-center gap-1.5 transition-colors"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>
                  Acercar pin a {originStop.name} (estás a{' '}
                  {formatDistanceMeters(distanceToSelectedStopM)})
                </span>
              </button>
            )}
          </motion.div>
        ) : (
          <motion.div
            key="po-active"
            initial={{opacity: 0, y: 6}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: -6}}
            transition={{duration: 0.22, ease: EASE}}
            className="surface-elevated rounded-2xl p-3.5 space-y-3"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-amber-700 dark:text-amber-300 inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                Validando viaje
              </span>
              <span className="font-mono-tabular font-semibold text-amber-600 dark:text-amber-400">
                +10 pts pendientes
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span>Distancia</span>
                  <span className="font-mono-tabular text-slate-900 dark:text-white">
                    {proof.distanceFromPendingStopM}/150m
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
                  <motion.div
                    animate={{width: `${distPct}%`}}
                    transition={{type: 'spring', stiffness: 180, damping: 24}}
                    className="h-full rounded-full bg-amber-500 dark:bg-amber-400"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span>Velocidad</span>
                  <span className="font-mono-tabular text-slate-900 dark:text-white">
                    {proof.currentSpeedKmh}/15 km/h
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
                  <motion.div
                    animate={{width: `${speedPct}%`}}
                    transition={{type: 'spring', stiffness: 180, damping: 24}}
                    className="h-full rounded-full bg-emerald-500 dark:bg-emerald-400"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <motion.button
                type="button"
                whileTap={{scale: 0.97}}
                onClick={onOpenQrScanner}
                className="min-h-[40px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
              >
                <QrCode className="w-4 h-4" />
                <span>Escanear QR</span>
              </motion.button>
              <motion.button
                type="button"
                whileTap={{scale: 0.97}}
                disabled={proof.isSimulatingBoarding}
                onClick={proof.simulateBoardingAt25Kmh}
                className="min-h-[40px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.07] dark:hover:bg-white/[0.12] border border-slate-200 dark:border-transparent text-slate-900 dark:text-white font-semibold text-xs flex items-center justify-center gap-1.5 disabled:opacity-60 transition-colors"
              >
                <Gauge className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>
                  {proof.isSimulatingBoarding
                    ? 'Abordando...'
                    : 'Simular 25 km/h'}
                </span>
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Quiet Live Alert (Only the latest active road alert) */}
      {(() => {
        const latestAlert = roadAlerts[0];
        if (!latestAlert) return null;
        return (
          <div className="surface-elevated rounded-xl p-3 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-white leading-snug">
                {latestAlert.label}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {latestAlert.stopName} · {latestAlert.timeAgo}
              </p>
            </div>
          </div>
        );
      })()}

      {/* Subtle Nearby Merchant Shortcut */}
      {nearbyMerchant && (
        <button
          type="button"
          onClick={onOpenMerchantsTab}
          className="w-full p-3 rounded-xl bg-amber-50 hover:bg-amber-100/80 dark:bg-amber-400/[0.07] dark:hover:bg-amber-400/[0.12] border border-amber-300/70 dark:border-amber-400/20 flex items-center justify-between gap-3 text-left transition-colors"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Store className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                {nearbyMerchant.name}
              </p>
              <p className="text-[11px] text-amber-700 dark:text-amber-300 truncate">
                {nearbyMerchant.offerTitle} · {nearbyMerchant.pointsCost} pts
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0" />
        </button>
      )}
    </motion.div>
  );
};
