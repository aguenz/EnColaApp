import React, {useMemo, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Bus,
  CheckCircle2,
  Clock,
  Flame,
  Fuel,
  Radar,
  Search,
  ShieldAlert,
  TrainFront,
  TrendingDown,
  Users,
  Wrench,
  Zap,
} from 'lucide-react';
import {CORRIDOR_HOURLY_PROFILE} from '../../lib/caracasData';
import type {
  ActiveUnit,
  FleetIncident,
  FleetIncidentStatus,
  FleetIncidentType,
  TransitStop,
  TransportType,
} from '../../types';

interface GovDashboardViewProps {
  stops: TransitStop[];
  units: ActiveUnit[];
  fleetIncidents: FleetIncident[];
  energySchemeActive: boolean;
  appliedMeasures: string[];
  dispatchedReliefCount: number;
  onApplyMeasure: (
    measureId: string,
    meta?: {stopId?: string; stopName?: string; incidentId?: string}
  ) => void;
  onResolveIncident: (incidentId: string) => void;
}

type IncidentFilter = 'all' | 'urgent' | 'out' | 'resolved';
type ModeScope = 'all' | TransportType;

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

const MODE_META: Record<
  TransportType,
  {
    label: string;
    shortLabel: string;
    colorText: string;
    strokeColor: string;
    dotClass: string;
  }
> = {
  camioneta: {
    label: 'Camioneticas',
    shortLabel: 'Camionetica',
    colorText: 'text-emerald-600 dark:text-emerald-400',
    strokeColor: '#10B981',
    dotClass: 'bg-emerald-500 dark:bg-emerald-400',
  },
  metro: {
    label: 'Metro',
    shortLabel: 'Metro',
    colorText: 'text-orange-600 dark:text-orange-400',
    strokeColor: '#F97316',
    dotClass: 'bg-orange-500 dark:bg-orange-400',
  },
  metrobus: {
    label: 'Metrobús',
    shortLabel: 'Metrobús',
    colorText: 'text-sky-600 dark:text-sky-400',
    strokeColor: '#0EA5E9',
    dotClass: 'bg-sky-500 dark:bg-sky-400',
  },
};

function getSaturationLevel(waiting: number): {
  label: 'Normal' | 'Alta' | 'Crítica';
  barClass: string;
  textClass: string;
  glowClass: string;
} {
  if (waiting >= 16) {
    return {
      label: 'Crítica',
      barClass: 'bg-gradient-to-r from-red-600 via-red-500 to-rose-400',
      textClass: 'text-red-600 dark:text-red-400',
      glowClass: 'dark:shadow-[0_0_12px_rgba(239,68,68,0.45)]',
    };
  }
  if (waiting >= 11) {
    return {
      label: 'Alta',
      barClass: 'bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-300',
      textClass: 'text-amber-600 dark:text-amber-300',
      glowClass: 'dark:shadow-[0_0_10px_rgba(245,158,11,0.35)]',
    };
  }
  return {
    label: 'Normal',
    barClass: 'bg-gradient-to-r from-emerald-600 via-emerald-400 to-teal-300',
    textClass: 'text-emerald-600 dark:text-emerald-400',
    glowClass: 'dark:shadow-[0_0_10px_rgba(16,185,129,0.28)]',
  };
}

function getIncidentTypeLabel(type: FleetIncidentType): string {
  switch (type) {
    case 'falla_mecanica':
      return 'Falla mecánica';
    case 'accidentada':
      return 'Accidentada';
    case 'fuera_de_servicio':
      return 'Fuera de servicio';
    case 'incidencia_vial':
      return 'Incidencia vial';
  }
}

function getStatusMeta(status: FleetIncidentStatus): {
  label: string;
  dotClass: string;
  textClass: string;
} {
  switch (status) {
    case 'fuera_de_operacion':
      return {
        label: 'Fuera de operación',
        dotClass: 'bg-red-500',
        textClass: 'text-red-600 dark:text-red-400',
      };
    case 'critico':
      return {
        label: 'Crítico',
        dotClass: 'bg-amber-500 dark:bg-amber-400',
        textClass: 'text-amber-600 dark:text-amber-300',
      };
    case 'en_revision':
      return {
        label: 'En revisión',
        dotClass: 'bg-cyan-500 dark:bg-cyan-400',
        textClass: 'text-cyan-700 dark:text-cyan-300',
      };
    case 'atendido':
      return {
        label: 'Atendido',
        dotClass: 'bg-emerald-500 dark:bg-emerald-400',
        textClass: 'text-emerald-600 dark:text-emerald-400',
      };
  }
}

/** Crisp animated SVG readiness ring for each transport mode */
const ReadinessRing: React.FC<{
  percent: number;
  stroke: string;
}> = ({percent, stroke}) => {
  const radius = 17;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));

  return (
    <div className="relative w-11 h-11 flex items-center justify-center shrink-0">
      <svg
        className="w-11 h-11 -rotate-90"
        viewBox="0 0 42 42"
        aria-hidden="true"
      >
        <circle
          cx="21"
          cy="21"
          r={radius}
          fill="none"
          className="stroke-slate-200 dark:stroke-white/[0.08]"
          strokeWidth="3.5"
        />
        <motion.circle
          cx="21"
          cy="21"
          r={radius}
          fill="none"
          stroke={stroke}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{strokeDashoffset: circumference}}
          animate={{
            strokeDashoffset: circumference * (1 - clamped / 100),
          }}
          transition={{duration: 0.7, ease: EASE}}
        />
      </svg>
      <span className="absolute font-mono-tabular text-[10px] font-bold text-slate-900 dark:text-white">
        {clamped}%
      </span>
    </div>
  );
};

/** Subtle animated SVG sparkline for executive KPI tiles */
const KpiSparkline: React.FC<{
  points: number[];
  color: string;
  gradId: string;
}> = ({points, color, gradId}) => {
  if (points.length === 0) return null;
  const width = 92;
  const height = 28;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = Math.max(1, max - min);

  const coords = points.map((v, i) => {
    const x = (i / Math.max(1, points.length - 1)) * width;
    const y = height - 4 - ((v - min) / range) * (height - 8);
    return {x, y};
  });

  const linePath = coords
    .map(
      (pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`
    )
    .join(' ');
  const areaPath = `${linePath} L ${width} ${height} L 0 ${height} Z`;

  const lastCoord = coords[coords.length - 1];

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="overflow-visible shrink-0 opacity-90"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <motion.path
        d={areaPath}
        fill={`url(#${gradId})`}
        initial={{opacity: 0}}
        animate={{opacity: 1}}
        transition={{duration: 0.55, ease: EASE}}
      />
      <motion.path
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{pathLength: 0, opacity: 0.4}}
        animate={{pathLength: 1, opacity: 1}}
        transition={{duration: 0.75, ease: EASE}}
      />
      {lastCoord && (
        <motion.circle
          cx={lastCoord.x}
          cy={lastCoord.y}
          r="2.6"
          fill={color}
          initial={{scale: 0}}
          animate={{scale: 1}}
          transition={{delay: 0.55, duration: 0.25, ease: EASE}}
        />
      )}
    </svg>
  );
};

export const GovDashboardView: React.FC<GovDashboardViewProps> = ({
  stops,
  units,
  fleetIncidents,
  energySchemeActive,
  appliedMeasures,
  dispatchedReliefCount,
  onApplyMeasure,
  onResolveIncident,
}) => {
  const [modeScope, setModeScope] = useState<ModeScope>('all');
  const [selectedSlotIdx, setSelectedSlotIdx] = useState<number>(2);
  const [selectedStopId, setSelectedStopId] = useState<string | null>(null);
  const [incidentFilter, setIncidentFilter] = useState<IncidentFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Multimodal Network Breakdown (Live Counts per Transport System)
  const modeSummary = useMemo(() => {
    const activeCamLive = units.filter(
      (u) => u.isActive && u.transportType === 'camioneta'
    ).length;
    const activeMbLive = units.filter(
      (u) => u.isActive && u.transportType === 'metrobus'
    ).length;

    const camOpenInc = fleetIncidents.filter(
      (i) => i.transportType === 'camioneta' && i.status !== 'atendido'
    ).length;
    const metroOpenInc = fleetIncidents.filter(
      (i) => i.transportType === 'metro' && i.status !== 'atendido'
    ).length;
    const mbOpenInc = fleetIncidents.filter(
      (i) => i.transportType === 'metrobus' && i.status !== 'atendido'
    ).length;

    const metroDelayedStops = stops.filter(
      (s) => s.metroStatus === 'retraso'
    ).length;
    const metroFluidStops = stops.filter(
      (s) => s.metroStatus === 'fluido'
    ).length;

    const camActive =
      22 + activeCamLive + Math.ceil(dispatchedReliefCount * 0.5);
    const metroActive = metroDelayedStops === 0 ? 14 : 12;
    const mbActive = 10 + activeMbLive + Math.floor(dispatchedReliefCount * 0.5);

    return {
      camioneta: {
        active: camActive,
        incidents: camOpenInc,
        readinessPct: Math.max(
          72,
          Math.min(
            99,
            Math.round((camActive / Math.max(1, camActive + camOpenInc)) * 100)
          )
        ),
        headwayMin: Math.max(
          3.5,
          Number((5.8 - dispatchedReliefCount * 0.4).toFixed(1))
        ),
      },
      metro: {
        active: metroActive,
        incidents: metroOpenInc,
        delayedStops: metroDelayedStops,
        fluidStops: metroFluidStops,
        readinessPct: Math.round((metroActive / 14) * 100),
        headwayMin: metroDelayedStops === 0 ? 3.5 : 5.2,
      },
      metrobus: {
        active: mbActive,
        incidents: mbOpenInc,
        readinessPct: Math.max(
          70,
          Math.min(
            99,
            Math.round((mbActive / Math.max(1, mbActive + mbOpenInc)) * 100)
          )
        ),
        headwayMin: Math.max(
          4.5,
          Number((7.4 - dispatchedReliefCount * 0.5).toFixed(1))
        ),
      },
    };
  }, [units, fleetIncidents, stops, dispatchedReliefCount]);

  // Scoped Stops & Incidents according to Multimodal Filter
  const scopedStops = useMemo(() => {
    if (modeScope === 'all') return stops;
    return stops.filter((s) => s.transportTypes.includes(modeScope));
  }, [stops, modeScope]);

  const scopedIncidents = useMemo(() => {
    if (modeScope === 'all') return fleetIncidents;
    return fleetIncidents.filter((i) => i.transportType === modeScope);
  }, [fleetIncidents, modeScope]);

  const totalWaitingNow = useMemo(
    () => scopedStops.reduce((sum, st) => sum + st.waitingCount, 0),
    [scopedStops]
  );

  const totalActiveFleet = useMemo(() => {
    if (modeScope === 'camioneta') return modeSummary.camioneta.active;
    if (modeScope === 'metro') return modeSummary.metro.active;
    if (modeScope === 'metrobus') return modeSummary.metrobus.active;
    return (
      modeSummary.camioneta.active +
      modeSummary.metro.active +
      modeSummary.metrobus.active
    );
  }, [modeScope, modeSummary]);

  const openIncidents = useMemo(
    () => scopedIncidents.filter((inc) => inc.status !== 'atendido'),
    [scopedIncidents]
  );

  const urgentRecurrenceCount = useMemo(
    () => openIncidents.filter((inc) => inc.recurrenceCount >= 3).length,
    [openIncidents]
  );

  const energyEfficiencyPct = energySchemeActive ? 31 : 18;
  const estimatedFuelLitersSaved = energySchemeActive ? 415 : 220;
  const estimatedMetroKwhSaved = energySchemeActive ? 680 : 340;

  const avgWaitMinutes = useMemo(() => {
    if (modeScope === 'metro') return modeSummary.metro.headwayMin;
    if (modeScope === 'metrobus') return modeSummary.metrobus.headwayMin;
    if (modeScope === 'camioneta') return modeSummary.camioneta.headwayMin;
    const baseWait =
      3.8 + totalWaitingNow * 0.056 - dispatchedReliefCount * 0.55;
    return Math.max(4.0, Number(baseWait.toFixed(1)));
  }, [modeScope, modeSummary, totalWaitingNow, dispatchedReliefCount]);

  // Ranked Stops
  const rankedStops = useMemo(
    () => [...scopedStops].sort((a, b) => b.waitingCount - a.waitingCount),
    [scopedStops]
  );
  const maxWaiting = Math.max(24, rankedStops[0]?.waitingCount ?? 24);
  const topSaturatedStop = rankedStops[0];
  const secondSaturatedStop = rankedStops[1];
  const inspectedStop =
    rankedStops.find((s) => s.id === selectedStopId) ?? topSaturatedStop;

  // Filtered Incidents for Table
  const filteredIncidents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedIncidents.filter((inc) => {
      if (
        incidentFilter === 'urgent' &&
        (inc.recurrenceCount < 3 || inc.status === 'atendido')
      ) {
        return false;
      }
      if (
        incidentFilter === 'out' &&
        inc.status !== 'fuera_de_operacion' &&
        inc.status !== 'critico'
      ) {
        return false;
      }
      if (incidentFilter === 'resolved' && inc.status !== 'atendido') {
        return false;
      }
      if (!q) return true;
      return (
        inc.unitCode.toLowerCase().includes(q) ||
        inc.plate.toLowerCase().includes(q) ||
        inc.lineName.toLowerCase().includes(q) ||
        inc.stopName.toLowerCase().includes(q) ||
        inc.detail.toLowerCase().includes(q) ||
        MODE_META[inc.transportType].label.toLowerCase().includes(q)
      );
    });
  }, [scopedIncidents, incidentFilter, searchQuery]);

  // Live Driver Report for Contextual Smart Recommendation
  const latestLiveDriverIncident = useMemo(
    () =>
      fleetIncidents.find(
        (inc) => inc.isLiveDriverReport && inc.status !== 'atendido'
      ) ?? null,
    [fleetIncidents]
  );

  const delayedMetroStations = useMemo(
    () => stops.filter((s) => s.metroStatus === 'retraso'),
    [stops]
  );

  // Smart Multimodal Recommendations
  const recommendations = useMemo(() => {
    const list: {
      id: string;
      category: 'demanda' | 'energia' | 'flota';
      modesLabel: string;
      title: string;
      description: string;
      impact: string;
      meta?: {stopId?: string; stopName?: string; incidentId?: string};
    }[] = [];

    if (latestLiveDriverIncident) {
      list.push({
        id: `live-relief-${latestLiveDriverIncident.id}`,
        category: 'flota',
        modesLabel: MODE_META[latestLiveDriverIncident.transportType].label,
        title: `Enviar relevo por novedad en ${latestLiveDriverIncident.unitCode} (${latestLiveDriverIncident.stopName})`,
        description: `El conductor reportó "${latestLiveDriverIncident.detail}". Despachar unidad suplente y notificar a pasajeros en cola.`,
        impact: '+1 unidad activa · -2.1 min espera en sector',
        meta: {incidentId: latestLiveDriverIncident.id},
      });
    }

    if (topSaturatedStop) {
      list.push({
        id: 'dispatch-top-stop',
        category: 'demanda',
        modesLabel: 'Camioneticas · Metrobús',
        title: `Desviar 2 unidades hacia Parada ${topSaturatedStop.name} por alta demanda`,
        description: `Concentra ${topSaturatedStop.waitingCount} pasajeros en fila${
          secondSaturatedStop
            ? ` (seguida por ${secondSaturatedStop.name} con ${secondSaturatedStop.waitingCount})`
            : ''
        }. Redirigir camioneticas y refuerzo Metrobús alivia la saturación en 8 minutos.`,
        impact: '-35% cola en parada crítica · +2 unidades en corredor',
        meta: {stopId: topSaturatedStop.id, stopName: topSaturatedStop.name},
      });
    }

    if (
      delayedMetroStations.length > 0 ||
      appliedMeasures.includes('metro-metrobus-sync')
    ) {
      const stationNames =
        delayedMetroStations.map((s) => s.name).join(' y ') ||
        'Plaza Venezuela y Petare';
      list.push({
        id: 'metro-metrobus-sync',
        category: 'demanda',
        modesLabel: 'Metro · Metrobús',
        title: `Activar contingencia Metrobús y normalizar frecuencia del Metro (${stationNames})`,
        description:
          'Despachar puente superficial Metrobús 221 y equilibrar intervalos a 3.5 min en la red Metro para absorber los andenes congestionados.',
        impact: 'Estaciones Metro fluidas · -28% cola en terminales',
      });
    }

    list.push({
      id: 'energy-valley-scheme',
      category: 'energia',
      modesLabel: 'Multimodal (3 sistemas)',
      title:
        'Activar esquema de ahorro energético: reducir 25% despacho en superficie y espaciar Metro (10:00 AM – 2:30 PM)',
      description:
        'La afluencia cae por debajo del 48% en horas de baja demanda. Coordinar camioneticas, Metrobús y trenes evita recorridos vacíos, ahorra combustible y reduce carga eléctrica.',
      impact: '+13% eficiencia · ~195 L combustible + 340 kWh/día',
    });

    list.push({
      id: 'urgent-maintenance-audit',
      category: 'flota',
      modesLabel: 'Camioneticas · Metro · Metrobús',
      title: `Ordenar revisión mecánica urgente a ${Math.max(
        1,
        urgentRecurrenceCount
      )} unidades y trenes reincidentes (≥3 fallas)`,
      description:
        'Equipos con múltiples fallas en 30 días elevan el riesgo de detención en hora pico sobre Av. Francisco de Miranda y andenes del Metro.',
      impact: 'Pasa equipos críticos a taller preventivo',
    });

    return list;
  }, [
    latestLiveDriverIncident,
    topSaturatedStop,
    secondSaturatedStop,
    delayedMetroStations,
    appliedMeasures,
    urgentRecurrenceCount,
  ]);

  const selectedSlot =
    CORRIDOR_HOURLY_PROFILE[selectedSlotIdx] ?? CORRIDOR_HOURLY_PROFILE[0];

  return (
    <div className="relative h-full w-full overflow-y-auto sheet-scroll bg-[#F4F7FB] dark:bg-[#080C14] text-slate-900 dark:text-slate-100 transition-colors">
      {/* Subtle architectural radial illumination */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_75%_65%_at_50%_0%,rgba(6,182,212,0.08),rgba(16,185,129,0.04)_45%,transparent_80%)] dark:bg-[radial-gradient(ellipse_75%_65%_at_50%_0%,rgba(34,211,238,0.09),rgba(16,185,129,0.04)_45%,transparent_80%)]"
      />

      <div className="relative max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-6 pb-12">
        {/* Executive Situation Room Header + Spring-Animated Multimodal Scope Switcher */}
        <motion.header
          initial={{opacity: 0, y: 8}}
          animate={{opacity: 1, y: 0}}
          transition={{duration: 0.35, ease: EASE}}
          className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200/90 dark:border-white/[0.08]"
        >
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-cyan-700 dark:text-cyan-400">
              Sala Situacional Multimodal · Inteligencia Vial Caracas
            </p>
            <h1 className="font-display text-xl sm:text-2xl lg:text-[26px] font-extrabold text-slate-900 dark:text-white tracking-[-0.025em] leading-tight">
              Centro de Control · Movilidad Caracas
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
              Monitoreo integrado de Camioneticas, Metro de Caracas y Metrobús en la red metropolitana (tramo activo: Plaza Venezuela – Petare).
            </p>
          </div>

          {/* Spring-Gliding Multimodal Filter Switcher (2x2 Grid on Mobile, Inline Row on sm+) */}
          <div
            role="group"
            aria-label="Filtrar sistema de transporte"
            className="grid grid-cols-2 sm:inline-flex sm:items-center gap-1.5 sm:gap-1 p-1.5 sm:p-1 w-full sm:w-auto rounded-2xl bg-white dark:bg-[#0F172A]/95 border border-slate-200 dark:border-white/[0.09] shrink-0 shadow-sm dark:shadow-lg dark:shadow-black/25"
          >
            {(
              [
                {id: 'all', label: 'Todo el sistema'},
                {id: 'camioneta', label: 'Camioneticas'},
                {id: 'metro', label: 'Metro'},
                {id: 'metrobus', label: 'Metrobús'},
              ] as const
            ).map((tab) => {
              const active = modeScope === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setModeScope(tab.id)}
                  className={`relative min-h-[40px] sm:min-h-[38px] px-3 sm:px-3.5 rounded-xl text-xs font-semibold text-center whitespace-nowrap transition-colors ${
                    active
                      ? 'text-slate-950 font-bold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="govModeScopeThumb"
                      transition={{type: 'spring', stiffness: 460, damping: 34}}
                      className="absolute inset-0 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </motion.header>

        {/* 4 Top Executive KPIs with Animated Counters & Micro-Sparklines */}
        <motion.section
          initial={{opacity: 0, y: 12}}
          animate={{opacity: 1, y: 0}}
          transition={{duration: 0.4, delay: 0.05, ease: EASE}}
          aria-label="Indicadores clave del corredor"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4"
        >
          {/* KPI 1: Active Fleet vs Incidents */}
          <motion.div
            whileHover={{y: -2}}
            transition={{duration: 0.18, ease: EASE}}
            className="group relative overflow-hidden rounded-2xl bg-white dark:bg-gradient-to-b dark:from-[#131D31]/90 dark:to-[#0D1424]/95 border border-slate-200/90 dark:border-white/[0.08] hover:border-cyan-500/40 dark:hover:border-cyan-400/30 shadow-sm dark:shadow-none p-4 sm:p-5 flex flex-col justify-between gap-3 transition-colors"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                {modeScope === 'metro'
                  ? 'Trenes activos vs. novedades'
                  : 'Flota activa vs. novedades'}
              </span>
              {modeScope === 'metro' ? (
                <TrainFront className="w-4 h-4 text-orange-500 dark:text-orange-400 shrink-0" />
              ) : (
                <Bus className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
              )}
            </div>

            <div className="flex items-end justify-between gap-2">
              <div className="flex items-baseline gap-2">
                <AnimatePresence mode="wait">
                  <motion.span
                    key={`${modeScope}-${totalActiveFleet}`}
                    initial={{opacity: 0, y: 8}}
                    animate={{opacity: 1, y: 0}}
                    exit={{opacity: 0, y: -8}}
                    transition={{duration: 0.22, ease: EASE}}
                    className="font-mono-tabular text-3xl sm:text-[34px] font-extrabold text-slate-900 dark:text-white leading-none tracking-tight"
                  >
                    {totalActiveFleet}
                  </motion.span>
                </AnimatePresence>
                <span className="font-mono-tabular text-xs font-bold text-amber-600 dark:text-amber-400">
                  / {openIncidents.length} nov.
                </span>
              </div>
              <div className="hidden sm:block">
                <KpiSparkline
                  points={[36, 39, 42, 41, 45, 44, totalActiveFleet]}
                  color="#06B6D4"
                  gradId="kpiFleetGrad"
                />
              </div>
            </div>

            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              {urgentRecurrenceCount > 0 ? (
                <span className="text-red-600 dark:text-red-400 font-semibold">
                  {urgentRecurrenceCount} requieren revisión urgente
                </span>
              ) : (
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                  Flota crítica bajo control
                </span>
              )}
            </p>
          </motion.div>

          {/* KPI 2: Total Waiting Passengers */}
          <motion.div
            whileHover={{y: -2}}
            transition={{duration: 0.18, ease: EASE}}
            className="group relative overflow-hidden rounded-2xl bg-white dark:bg-gradient-to-b dark:from-[#131D31]/90 dark:to-[#0D1424]/95 border border-slate-200/90 dark:border-white/[0.08] hover:border-amber-500/40 dark:hover:border-amber-400/30 shadow-sm dark:shadow-none p-4 sm:p-5 flex flex-col justify-between gap-3 transition-colors"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Pasajeros en paradas ahora
              </span>
              <Users className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />
            </div>

            <div className="flex items-end justify-between gap-2">
              <div className="flex items-baseline gap-1.5">
                <AnimatePresence mode="wait">
                  <motion.span
                    key={`${modeScope}-${totalWaitingNow}`}
                    initial={{opacity: 0, y: 8}}
                    animate={{opacity: 1, y: 0}}
                    exit={{opacity: 0, y: -8}}
                    transition={{duration: 0.22, ease: EASE}}
                    className="font-mono-tabular text-3xl sm:text-[34px] font-extrabold text-slate-900 dark:text-white leading-none tracking-tight"
                  >
                    {totalWaitingNow}
                  </motion.span>
                </AnimatePresence>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  en fila
                </span>
              </div>
              <div className="hidden sm:block">
                <KpiSparkline
                  points={[74, 88, 95, 112, 108, 102, totalWaitingNow]}
                  color="#F59E0B"
                  gradId="kpiDemandGrad"
                />
              </div>
            </div>

            <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
              Pico actual:{' '}
              <span className="text-slate-900 dark:text-white font-semibold">
                {topSaturatedStop?.name ?? '—'}
              </span>
            </p>
          </motion.div>

          {/* KPI 3: Energy Efficiency Index (Fuel + Metro Electric Grid) */}
          <motion.div
            whileHover={{y: -2}}
            transition={{duration: 0.18, ease: EASE}}
            className="group relative overflow-hidden rounded-2xl bg-white dark:bg-gradient-to-b dark:from-[#131D31]/90 dark:to-[#0D1424]/95 border border-slate-200/90 dark:border-white/[0.08] hover:border-emerald-500/40 dark:hover:border-emerald-400/30 shadow-sm dark:shadow-none p-4 sm:p-5 flex flex-col justify-between gap-3 transition-colors"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Eficiencia energética
              </span>
              <Fuel className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            </div>

            <div className="flex items-end justify-between gap-2">
              <div className="flex items-baseline gap-1.5">
                <AnimatePresence mode="wait">
                  <motion.span
                    key={energyEfficiencyPct}
                    initial={{opacity: 0, y: 8}}
                    animate={{opacity: 1, y: 0}}
                    exit={{opacity: 0, y: -8}}
                    transition={{duration: 0.22, ease: EASE}}
                    className="font-mono-tabular text-3xl sm:text-[34px] font-extrabold text-emerald-600 dark:text-emerald-400 leading-none tracking-tight"
                  >
                    {energyEfficiencyPct}%
                  </motion.span>
                </AnimatePresence>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  baja dem.
                </span>
              </div>
              <div className="hidden sm:block">
                <KpiSparkline
                  points={[12, 14, 15, 18, 21, 24, energyEfficiencyPct]}
                  color="#10B981"
                  gradId="kpiEnergyGrad"
                />
              </div>
            </div>

            <p className="text-[11px] text-slate-600 dark:text-slate-400 font-mono-tabular truncate flex items-center gap-1">
              <ArrowUpRight className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              {modeScope === 'metro'
                ? `~${estimatedMetroKwhSaved} kWh tracción/día`
                : `~${estimatedFuelLitersSaved} L + ${estimatedMetroKwhSaved} kWh/día`}
            </p>
          </motion.div>

          {/* KPI 4: Corridor Average Wait Time */}
          <motion.div
            whileHover={{y: -2}}
            transition={{duration: 0.18, ease: EASE}}
            className="group relative overflow-hidden rounded-2xl bg-white dark:bg-gradient-to-b dark:from-[#131D31]/90 dark:to-[#0D1424]/95 border border-slate-200/90 dark:border-white/[0.08] hover:border-sky-500/40 dark:hover:border-sky-400/30 shadow-sm dark:shadow-none p-4 sm:p-5 flex flex-col justify-between gap-3 transition-colors"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Espera promedio corredor
              </span>
              <Clock className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
            </div>

            <div className="flex items-end justify-between gap-2">
              <div className="flex items-baseline gap-1.5">
                <AnimatePresence mode="wait">
                  <motion.span
                    key={`${modeScope}-${avgWaitMinutes}`}
                    initial={{opacity: 0, y: 8}}
                    animate={{opacity: 1, y: 0}}
                    exit={{opacity: 0, y: -8}}
                    transition={{duration: 0.22, ease: EASE}}
                    className="font-mono-tabular text-3xl sm:text-[34px] font-extrabold text-slate-900 dark:text-white leading-none tracking-tight"
                  >
                    {avgWaitMinutes}
                  </motion.span>
                </AnimatePresence>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  min
                </span>
              </div>
              <div className="hidden sm:block">
                <KpiSparkline
                  points={[11.2, 10.6, 10.1, 9.5, 9.2, 8.7, avgWaitMinutes]}
                  color="#0EA5E9"
                  gradId="kpiWaitGrad"
                />
              </div>
            </div>

            <p className="text-[11px] text-slate-600 dark:text-slate-400 flex items-center gap-1">
              {dispatchedReliefCount > 0 ? (
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold inline-flex items-center gap-1">
                  <ArrowDownRight className="w-3.5 h-3.5 shrink-0" />
                  Refuerzo activo ({appliedMeasures.length} medidas)
                </span>
              ) : (
                <span>Meta operativa: ≤ 8.0 min</span>
              )}
            </p>
          </motion.div>
        </motion.section>

        {/* Multimodal Network Health Strip with Animated Radial Readiness Gauges */}
        <motion.section
          initial={{opacity: 0, y: 12}}
          animate={{opacity: 1, y: 0}}
          transition={{duration: 0.42, delay: 0.1, ease: EASE}}
          aria-label="Estado por modalidad de transporte"
          className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4"
        >
          {/* Camioneticas Card */}
          <motion.button
            type="button"
            whileHover={{y: -2}}
            whileTap={{scale: 0.99}}
            onClick={() =>
              setModeScope((prev) =>
                prev === 'camioneta' ? 'all' : 'camioneta'
              )
            }
            className={`relative overflow-hidden text-left rounded-2xl p-4 border transition-colors flex items-center justify-between gap-3 shadow-sm dark:shadow-none ${
              modeScope === 'camioneta'
                ? 'bg-emerald-50 dark:bg-emerald-500/[0.11] border-emerald-500/60 dark:border-emerald-400/50'
                : 'bg-white dark:bg-[#0E1627]/85 border-slate-200/90 dark:border-white/[0.08] hover:border-emerald-500/40 dark:hover:border-emerald-400/30'
            }`}
          >
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                  Camioneticas Urbanas
                </span>
                <span className="font-mono-tabular text-xs font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                  {modeSummary.camioneta.active} uds
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                <span>Frecuencia {modeSummary.camioneta.headwayMin} min</span>
                <span aria-hidden="true">·</span>
                <span
                  className={`font-mono-tabular font-semibold ${
                    modeSummary.camioneta.incidents > 0
                      ? 'text-amber-600 dark:text-amber-300'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {modeSummary.camioneta.incidents} novedades
                </span>
              </div>
            </div>
            <ReadinessRing
              percent={modeSummary.camioneta.readinessPct}
              stroke="#10B981"
            />
          </motion.button>

          {/* Metro Card */}
          <motion.button
            type="button"
            whileHover={{y: -2}}
            whileTap={{scale: 0.99}}
            onClick={() =>
              setModeScope((prev) => (prev === 'metro' ? 'all' : 'metro'))
            }
            className={`relative overflow-hidden text-left rounded-2xl p-4 border transition-colors flex items-center justify-between gap-3 shadow-sm dark:shadow-none ${
              modeScope === 'metro'
                ? 'bg-orange-50 dark:bg-orange-500/[0.11] border-orange-500/60 dark:border-orange-400/50'
                : 'bg-white dark:bg-[#0E1627]/85 border-slate-200/90 dark:border-white/[0.08] hover:border-orange-500/40 dark:hover:border-orange-400/30'
            }`}
          >
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                  Metro de Caracas
                </span>
                <span className="font-mono-tabular text-xs font-bold text-orange-600 dark:text-orange-300 shrink-0">
                  {modeSummary.metro.active}/14 trenes
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                <span>
                  {modeSummary.metro.fluidStops} fluidas ·{' '}
                  <span
                    className={
                      modeSummary.metro.delayedStops > 0
                        ? 'text-amber-600 dark:text-amber-300 font-semibold'
                        : 'text-emerald-600 dark:text-emerald-400 font-semibold'
                    }
                  >
                    {modeSummary.metro.delayedStops} retraso
                  </span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular text-slate-700 dark:text-slate-300">
                  {modeSummary.metro.headwayMin} min
                </span>
              </div>
            </div>
            <ReadinessRing
              percent={modeSummary.metro.readinessPct}
              stroke="#F97316"
            />
          </motion.button>

          {/* Metrobús Card */}
          <motion.button
            type="button"
            whileHover={{y: -2}}
            whileTap={{scale: 0.99}}
            onClick={() =>
              setModeScope((prev) => (prev === 'metrobus' ? 'all' : 'metrobus'))
            }
            className={`relative overflow-hidden text-left rounded-2xl p-4 border transition-colors flex items-center justify-between gap-3 shadow-sm dark:shadow-none ${
              modeScope === 'metrobus'
                ? 'bg-sky-50 dark:bg-sky-500/[0.11] border-sky-500/60 dark:border-sky-400/50'
                : 'bg-white dark:bg-[#0E1627]/85 border-slate-200/90 dark:border-white/[0.08] hover:border-sky-500/40 dark:hover:border-sky-400/30'
            }`}
          >
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                  Metrobús (Rutas Integradas)
                </span>
                <span className="font-mono-tabular text-xs font-bold text-sky-600 dark:text-sky-300 shrink-0">
                  {modeSummary.metrobus.active} uds
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                <span>Frecuencia {modeSummary.metrobus.headwayMin} min</span>
                <span aria-hidden="true">·</span>
                <span
                  className={`font-mono-tabular font-semibold ${
                    modeSummary.metrobus.incidents > 0
                      ? 'text-amber-600 dark:text-amber-300'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {modeSummary.metrobus.incidents} novedades
                </span>
              </div>
            </div>
            <ReadinessRing
              percent={modeSummary.metrobus.readinessPct}
              stroke="#0EA5E9"
            />
          </motion.button>
        </motion.section>

        {/* Main Analytical Workspace: Left Charts (7 cols) + Right Smart Diagnostics (5 cols) */}
        <motion.div
          initial={{opacity: 0, y: 14}}
          animate={{opacity: 1, y: 0}}
          transition={{duration: 0.44, delay: 0.14, ease: EASE}}
          className="grid grid-cols-1 xl:grid-cols-12 gap-5"
        >
          {/* LEFT COLUMN: Stop Saturation Ranking + Peak vs Valley Energy Analysis */}
          <div className="xl:col-span-7 space-y-5">
            {/* 1. Stop Saturation Ranking (Animated Heatmap Bars) */}
            <section className="rounded-2xl bg-white dark:bg-gradient-to-b dark:from-[#111A2E]/90 dark:to-[#0C1322]/95 border border-slate-200/90 dark:border-white/[0.08] shadow-sm dark:shadow-none p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Flame className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                    Afluencia por Parada y Estación (Mapa de Calor)
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    Ranking en vivo de saturación multimodal en Av. Francisco de Miranda
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                  <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                    Normal
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-600 dark:text-amber-300 font-medium">
                    Alta
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="text-red-600 dark:text-red-400 font-medium">
                    Crítica
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                {rankedStops.map((stop, idx) => {
                  const sat = getSaturationLevel(stop.waitingCount);
                  const pct = Math.min(
                    100,
                    Math.max(
                      12,
                      Math.round((stop.waitingCount / maxWaiting) * 100)
                    )
                  );
                  const isFocused = inspectedStop?.id === stop.id;

                  return (
                    <motion.button
                      key={stop.id}
                      layout
                      type="button"
                      whileTap={{scale: 0.995}}
                      onClick={() => setSelectedStopId(stop.id)}
                      className={`w-full text-left px-3 py-2.5 rounded-xl border transition-colors ${
                        isFocused
                          ? 'bg-cyan-50/90 dark:bg-cyan-400/[0.06] border-cyan-500/45 dark:border-cyan-400/35'
                          : 'bg-transparent border-transparent hover:bg-slate-50 dark:hover:bg-white/[0.03]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono-tabular text-[11px] text-slate-400 dark:text-slate-500 w-4 shrink-0">
                            {idx + 1}.
                          </span>
                          <span className="font-semibold text-slate-900 dark:text-white truncate">
                            {stop.name}
                          </span>
                          <span className="text-[10.5px] text-slate-500 hidden sm:inline truncate">
                            ·{' '}
                            {stop.transportTypes
                              .map((t) => MODE_META[t].shortLabel)
                              .join(' · ')}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span
                            className={`text-[11px] font-bold ${sat.textClass}`}
                          >
                            {sat.label}
                          </span>
                          <span className="font-mono-tabular text-xs font-bold text-slate-900 dark:text-white w-14 text-right">
                            {stop.waitingCount} pers.
                          </span>
                        </div>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden">
                        <motion.div
                          initial={{width: '0%'}}
                          animate={{width: `${pct}%`}}
                          transition={{
                            duration: 0.55,
                            delay: idx * 0.03,
                            ease: EASE,
                          }}
                          className={`h-full rounded-full ${sat.barClass} ${sat.glowClass}`}
                        />
                      </div>
                    </motion.button>
                  );
                })}
              </div>

              <AnimatePresence mode="wait">
                {inspectedStop && (
                  <motion.div
                    key={inspectedStop.id}
                    initial={{opacity: 0, y: 4}}
                    animate={{opacity: 1, y: 0}}
                    exit={{opacity: 0, y: -4}}
                    transition={{duration: 0.2, ease: EASE}}
                    className="pt-3 border-t border-slate-200/80 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300"
                  >
                    <span>
                      Nodo seleccionado:{' '}
                      <strong className="text-slate-900 dark:text-white">
                        {inspectedStop.name}
                      </strong>{' '}
                      · Metro{' '}
                      <span
                        className={
                          inspectedStop.metroStatus === 'fluido'
                            ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                            : 'text-amber-600 dark:text-amber-300 font-semibold'
                        }
                      >
                        {inspectedStop.metroStatus === 'fluido'
                          ? 'Fluido'
                          : 'Con retraso'}
                      </span>
                    </span>
                    <span className="font-mono-tabular text-[11px] text-cyan-700 dark:text-cyan-300 font-semibold">
                      Despacho sugerido:{' '}
                      {inspectedStop.waitingCount >= 16
                        ? '+2 camioneticas + 1 Metrobús'
                        : inspectedStop.waitingCount >= 11
                          ? '+1 unidad de apoyo'
                          : 'Frecuencia estándar'}
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>
            </section>

            {/* 2. Peak vs Valley Energy Efficiency Chart with Animated Columns */}
            <section className="rounded-2xl bg-white dark:bg-gradient-to-b dark:from-[#111A2E]/90 dark:to-[#0C1322]/95 border border-slate-200/90 dark:border-white/[0.08] shadow-sm dark:shadow-none p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Zap className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    Horas Pico vs. Baja Demanda (Ahorro Energético Multimodal)
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    Despacho combinado (camioneticas, Metrobús y trenes del Metro) para ahorrar combustible, electricidad y desgaste
                  </p>
                </div>
                <AnimatePresence>
                  {energySchemeActive && (
                    <motion.span
                      key="energy-scheme-active"
                      initial={{opacity: 0, scale: 0.9}}
                      animate={{opacity: 1, scale: 1}}
                      exit={{opacity: 0, scale: 0.9}}
                      transition={{duration: 0.22, ease: EASE}}
                      className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1 shrink-0"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Esquema ahorro activo
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>

              {/* Interactive Hourly Column Chart */}
              <div className="relative pt-2 pb-2 border-b border-slate-200/80 dark:border-white/[0.08]">
                <div className="grid grid-cols-8 gap-1.5 sm:gap-2.5 items-end h-48">
                  {CORRIDOR_HOURLY_PROFILE.map((slot, idx) => {
                    const isSelected = idx === selectedSlotIdx;
                    const isValleyOptimized =
                      slot.period === 'valle' && energySchemeActive;
                    const effectiveBarPct = isValleyOptimized
                      ? Math.max(14, Math.round(slot.demandPct * 0.84))
                      : Math.max(14, slot.demandPct);

                    const barColor =
                      slot.period === 'pico'
                        ? 'bg-gradient-to-t from-amber-500/90 via-orange-400 to-rose-400'
                        : slot.period === 'valle'
                          ? isValleyOptimized
                            ? 'bg-gradient-to-t from-emerald-500 via-teal-400 to-cyan-300 dark:shadow-[0_0_16px_rgba(34,211,238,0.3)]'
                            : 'bg-gradient-to-t from-emerald-600/85 to-emerald-400/90'
                          : 'bg-gradient-to-t from-sky-600/85 to-cyan-400/90';

                    return (
                      <button
                        key={slot.hourLabel}
                        type="button"
                        onClick={() => setSelectedSlotIdx(idx)}
                        className="relative group h-full flex flex-col items-center justify-end gap-1.5 rounded-xl p-1.5 transition-colors hover:bg-slate-100/80 dark:hover:bg-white/[0.03]"
                      >
                        {isSelected && (
                          <motion.span
                            layoutId="activeHourlySlotBg"
                            transition={{
                              type: 'spring',
                              stiffness: 420,
                              damping: 32,
                            }}
                            className="absolute inset-0 rounded-xl bg-cyan-50/90 dark:bg-white/[0.06] ring-1 ring-cyan-500/45 dark:ring-cyan-400/40"
                          />
                        )}
                        <span className="relative z-10 font-mono-tabular text-[10px] font-bold text-slate-700 dark:text-slate-300">
                          {slot.demandPct}%
                        </span>
                        <div className="relative z-10 w-full flex-1 flex items-end justify-center">
                          <motion.div
                            initial={{height: '0%'}}
                            animate={{height: `${effectiveBarPct}%`}}
                            transition={{
                              duration: 0.55,
                              delay: idx * 0.035,
                              ease: EASE,
                            }}
                            className={`w-full max-w-[36px] rounded-t-lg ${barColor}`}
                          />
                        </div>
                        <span
                          className={`relative z-10 font-mono-tabular text-[10px] ${
                            isSelected
                              ? 'text-cyan-700 dark:text-cyan-300 font-bold'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {slot.hourLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Animated Selected Time Slot Operational Detail */}
              <AnimatePresence mode="wait">
                {selectedSlot && (
                  <motion.div
                    key={`${selectedSlot.hourLabel}-${energySchemeActive}`}
                    initial={{opacity: 0, y: 5}}
                    animate={{opacity: 1, y: 0}}
                    exit={{opacity: 0, y: -5}}
                    transition={{duration: 0.2, ease: EASE}}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                          {selectedSlot.rangeLabel}
                        </span>
                        <span className="text-slate-400 dark:text-slate-600">
                          ·
                        </span>
                        <span
                          className={`font-bold ${
                            selectedSlot.period === 'pico'
                              ? 'text-red-600 dark:text-red-400'
                              : selectedSlot.period === 'valle'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-cyan-700 dark:text-cyan-300'
                          }`}
                        >
                          {selectedSlot.period === 'pico'
                            ? 'Hora Pico (Incrementar flota y trenes)'
                            : selectedSlot.period === 'valle'
                              ? 'Baja Demanda (Ahorro energético)'
                              : 'Demanda Media'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                        {selectedSlot.energyAction}
                      </p>
                    </div>

                    <div className="flex items-center gap-4 shrink-0 border-t sm:border-t-0 border-slate-200 dark:border-white/[0.06] pt-2 sm:pt-0">
                      <div>
                        <span className="text-[10px] uppercase tracking-wider text-slate-500 block">
                          Flota actual
                        </span>
                        <span className="font-mono-tabular text-sm font-bold text-slate-800 dark:text-slate-200">
                          {selectedSlot.period === 'valle' && energySchemeActive
                            ? selectedSlot.recommendedUnits
                            : selectedSlot.activeUnits}{' '}
                          eq.
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase tracking-wider text-slate-500 block">
                          Óptimo sugerido
                        </span>
                        <span className="font-mono-tabular text-sm font-bold text-emerald-600 dark:text-emerald-400">
                          {selectedSlot.recommendedUnits} eq.
                        </span>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </section>
          </div>

          {/* RIGHT COLUMN: Smart Diagnostics & Actionable Measures */}
          <div className="xl:col-span-5">
            <section className="relative overflow-hidden rounded-2xl bg-white dark:bg-gradient-to-b dark:from-[#132038]/95 dark:to-[#0C1322]/95 border border-cyan-500/25 dark:border-cyan-400/20 shadow-sm dark:shadow-none p-4 sm:p-5 h-full flex flex-col justify-between gap-4">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-20 -right-20 w-56 h-56 rounded-full bg-cyan-500/[0.08] dark:bg-cyan-400/[0.08] blur-3xl"
              />
              <div className="relative space-y-4">
                <div className="-mx-4 -mt-4 sm:-mx-5 sm:-mt-5 px-4 sm:px-5 py-4 bg-gradient-to-r from-cyan-50 via-teal-50/90 to-emerald-50/80 dark:from-[#0D3244] dark:via-[#113C4E] dark:to-[#0D363B] border-b border-cyan-500/25 dark:border-cyan-400/25 flex items-start gap-3">
                  <span className="w-10 h-10 rounded-xl bg-white/80 dark:bg-cyan-950/70 border border-cyan-500/35 dark:border-cyan-300/35 flex items-center justify-center shrink-0 mt-0.5 shadow-sm shadow-cyan-900/10 dark:shadow-black/30">
                    <Radar className="w-5 h-5 text-cyan-600 dark:text-cyan-300" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-display text-lg sm:text-xl font-extrabold tracking-[-0.02em] leading-snug text-slate-900 dark:text-white text-balance">
                      Diagnóstico Inteligente{' '}
                      <span className="bg-gradient-to-r from-cyan-600 to-emerald-600 dark:from-cyan-300 dark:to-emerald-300 bg-clip-text text-transparent">
                        y Medidas Sugeridas
                      </span>
                    </h2>
                    <p className="text-xs sm:text-[13px] text-slate-700 dark:text-cyan-100/80 mt-1">
                      Recomendaciones coordinadas para Camioneticas, Metro y Metrobús
                    </p>
                  </div>
                </div>

                <div className="divide-y divide-slate-200/80 dark:divide-white/[0.08]">
                  <AnimatePresence initial={false}>
                    {recommendations.map((rec, idx) => {
                      const isApplied = appliedMeasures.includes(rec.id);
                      const accentIcon =
                        rec.category === 'energia' ? (
                          <TrendingDown className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        ) : rec.category === 'flota' ? (
                          <Wrench className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                        ) : (
                          <Activity className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0 mt-0.5" />
                        );

                      return (
                        <motion.div
                          key={rec.id}
                          layout
                          initial={{opacity: 0, y: 8}}
                          animate={{opacity: 1, y: 0}}
                          exit={{opacity: 0, y: -8}}
                          transition={{
                            duration: 0.28,
                            delay: idx * 0.03,
                            ease: EASE,
                          }}
                          className="py-3.5 space-y-2.5"
                        >
                          <div className="flex items-start gap-2.5">
                            {accentIcon}
                            <div className="min-w-0 flex-1">
                              <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 block mb-0.5">
                                {rec.modesLabel}
                              </span>
                              <h3 className="font-display text-[13.5px] font-bold text-slate-900 dark:text-white leading-snug">
                                {rec.title}
                              </h3>
                              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mt-1">
                                {rec.description}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pl-6">
                            <span className="font-mono-tabular text-[11px] font-semibold text-cyan-700 dark:text-cyan-300">
                              {rec.impact}
                            </span>

                            <AnimatePresence mode="wait">
                              {isApplied ? (
                                <motion.span
                                  key="applied"
                                  initial={{opacity: 0, scale: 0.88}}
                                  animate={{opacity: 1, scale: 1}}
                                  transition={{duration: 0.22, ease: EASE}}
                                  className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400"
                                >
                                  <CheckCircle2 className="w-4 h-4" />
                                  Medida aplicada
                                </motion.span>
                              ) : (
                                <motion.button
                                  key="apply-btn"
                                  type="button"
                                  whileHover={{scale: 1.02}}
                                  whileTap={{scale: 0.96}}
                                  onClick={() => onApplyMeasure(rec.id, rec.meta)}
                                  className="min-h-[38px] px-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white dark:text-slate-950 font-display font-bold text-xs transition-colors whitespace-nowrap shadow-sm shadow-emerald-600/20 dark:shadow-emerald-950/40"
                                >
                                  Aplicar medida
                                </motion.button>
                              )}
                            </AnimatePresence>
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200/80 dark:border-white/[0.08] flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400">
                <span>
                  Sincronizado con Cabina Conductor y red Metro/Metrobús
                </span>
                <span className="font-mono-tabular text-emerald-600 dark:text-emerald-400 font-semibold">
                  En vivo
                </span>
              </div>
            </section>
          </div>
        </motion.div>

        {/* Full-Width Multimodal Fleet Health & Live Incidents Monitor */}
        <motion.section
          initial={{opacity: 0, y: 14}}
          animate={{opacity: 1, y: 0}}
          transition={{duration: 0.46, delay: 0.18, ease: EASE}}
          className="rounded-2xl bg-white dark:bg-gradient-to-b dark:from-[#111A2E]/90 dark:to-[#0C1322]/95 border border-slate-200/90 dark:border-white/[0.08] shadow-sm dark:shadow-none p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-red-500 dark:text-red-400" />
                Monitor de Salud de Flota e Incidencias (Multimodal)
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Historial en vivo de camioneticas, trenes del Metro y unidades Metrobús con averías, accidentes o alertas viales
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              {/* Live Search */}
              <div className="flex items-center gap-2 px-3 min-h-[40px] rounded-xl bg-slate-50 dark:bg-[#080C14] border border-slate-200 dark:border-white/[0.09] focus-within:border-cyan-500/70 dark:focus-within:border-cyan-400/60 transition-colors">
                <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar unidad, tren, Metro o parada..."
                  aria-label="Buscar incidencia de flota"
                  className="bg-transparent text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none w-full sm:w-56"
                />
              </div>

              {/* Spring-Gliding Filter Tabs (2x2 Grid on Mobile, Inline Row on sm+) */}
              <div className="grid grid-cols-2 sm:inline-flex sm:items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#080C14] border border-slate-200 dark:border-white/[0.08]">
                {(
                  [
                    {id: 'all', label: 'Todas'},
                    {id: 'urgent', label: 'Reincidentes'},
                    {id: 'out', label: 'Fuera / Críticas'},
                    {id: 'resolved', label: 'Atendidas'},
                  ] as const
                ).map((tab) => {
                  const isActive = incidentFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setIncidentFilter(tab.id)}
                      className={`relative min-h-[36px] sm:min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold text-center whitespace-nowrap transition-colors ${
                        isActive
                          ? 'text-slate-900 dark:text-white'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="govIncidentFilterThumb"
                          transition={{
                            type: 'spring',
                            stiffness: 460,
                            damping: 34,
                          }}
                          className="absolute inset-0 rounded-lg bg-white dark:bg-[#1A263B] shadow-sm dark:shadow-none"
                        />
                      )}
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {filteredIncidents.length === 0 ? (
            <motion.div
              initial={{opacity: 0}}
              animate={{opacity: 1}}
              className="py-10 text-center border-t border-slate-200 dark:border-white/[0.06] space-y-2"
            >
              <CheckCircle2 className="w-7 h-7 text-emerald-500 dark:text-emerald-400 mx-auto" />
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Sin incidencias bajo este filtro
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Cualquier falla o alerta que reporte un conductor aparecerá aquí automáticamente.
              </p>
            </motion.div>
          ) : (
            <div className="overflow-x-auto -mx-4 sm:mx-0">
              <table className="w-full text-left border-collapse min-w-[780px]">
                <thead>
                  <tr className="border-y border-slate-200 dark:border-white/[0.08] text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-4 sm:px-3">Equipo / Placa</th>
                    <th className="py-2.5 px-3">Sistema / Línea</th>
                    <th className="py-2.5 px-3">Tipo de falla / Novedad</th>
                    <th className="py-2.5 px-3">Reincidencia (30d)</th>
                    <th className="py-2.5 px-3">Estado</th>
                    <th className="py-2.5 px-4 sm:px-3 text-right">Gestión</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 dark:divide-white/[0.06] text-xs">
                  {filteredIncidents.map((inc) => {
                    const statusMeta = getStatusMeta(inc.status);
                    const modeMeta = MODE_META[inc.transportType];
                    const needsUrgentReview =
                      inc.recurrenceCount >= 3 && inc.status !== 'atendido';

                    return (
                      <motion.tr
                        key={inc.id}
                        initial={{opacity: 0, y: 4}}
                        animate={{opacity: 1, y: 0}}
                        transition={{duration: 0.22, ease: EASE}}
                        className={`hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors ${
                          inc.isLiveDriverReport && inc.status !== 'atendido'
                            ? 'bg-red-50/70 dark:bg-red-500/[0.04]'
                            : ''
                        }`}
                      >
                          <td className="py-3 px-4 sm:px-3 align-top">
                            <div className="flex items-center gap-2">
                              <span className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                                {inc.unitCode}
                              </span>
                              {inc.isLiveDriverReport && (
                                <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-300">
                                  · En vivo
                                </span>
                              )}
                            </div>
                            <span className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                              {inc.plate} · {inc.driverName}
                            </span>
                          </td>

                          <td className="py-3 px-3 align-top">
                            <span
                              className={`text-[11px] font-bold block ${modeMeta.colorText}`}
                            >
                              {modeMeta.shortLabel}
                            </span>
                            <span className="font-medium text-slate-800 dark:text-slate-200 block mt-0.5">
                              {inc.lineName}
                            </span>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                              {inc.stopName} · {inc.reportedAt}
                            </span>
                          </td>

                          <td className="py-3 px-3 align-top max-w-[260px]">
                            <span className="font-semibold text-slate-900 dark:text-white block">
                              {getIncidentTypeLabel(inc.incidentType)}
                            </span>
                            <span className="text-[11px] text-slate-600 dark:text-slate-400 block mt-0.5 leading-snug">
                              {inc.detail}
                            </span>
                          </td>

                          <td className="py-3 px-3 align-top">
                            <span className="font-mono-tabular font-bold text-slate-900 dark:text-white block">
                              {inc.recurrenceCount}{' '}
                              {inc.recurrenceCount === 1
                                ? 'reporte'
                                : 'reportes'}
                            </span>
                            {needsUrgentReview ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-red-600 dark:text-red-400 mt-0.5">
                                <AlertTriangle className="w-3 h-3 shrink-0" />
                                Revisión urgente
                              </span>
                            ) : (
                              <span className="text-[11px] text-slate-500 mt-0.5 block">
                                Frecuencia normal
                              </span>
                            )}
                          </td>

                          <td className="py-3 px-3 align-top">
                            <span
                              className={`font-semibold ${statusMeta.textClass}`}
                            >
                              {statusMeta.label}
                            </span>
                          </td>

                          <td className="py-3 px-4 sm:px-3 align-top text-right">
                            {inc.status === 'atendido' ? (
                              <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                                Resuelto
                              </span>
                            ) : (
                              <motion.button
                                type="button"
                                whileTap={{scale: 0.96}}
                                onClick={() => onResolveIncident(inc.id)}
                                className="min-h-[34px] px-3 rounded-lg bg-slate-100 dark:bg-white/[0.06] hover:bg-emerald-500/15 dark:hover:bg-emerald-500/20 hover:text-emerald-700 dark:hover:text-emerald-300 text-slate-700 dark:text-slate-200 font-semibold text-[11px] transition-colors whitespace-nowrap"
                              >
                                Marcar atendida
                              </motion.button>
                            )}
                          </td>
                        </motion.tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          )}
        </motion.section>
      </div>
    </div>
  );
};
