import React, {useState} from 'react';
import {motion} from 'motion/react';
import {
  AlertOctagon,
  BadgeCheck,
  Bus,
  Calculator,
  CheckCircle2,
  ChevronRight,
  LogOut,
  MapPin,
  QrCode,
  Radio,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Star,
  Ticket,
  User,
  Wrench,
} from 'lucide-react';
import {PWAInstallButton} from '../../components/ui/PWAInstallButton';
import type {
  ActiveUnit,
  FleetIncidentType,
  RedemptionTicket,
  TransitStop,
  UserProfile,
} from '../../types';

interface ProfileSheetProps {
  profile: UserProfile;
  driverUnit?: ActiveUnit;
  shiftValidatedPassengers?: number;
  stops?: TransitStop[];
  redemptions: RedemptionTicket[];
  onSwitchToDriver: (unitCode: string) => void;
  onSwitchToPassenger: () => void;
  onToggleDriverRoute?: () => void;
  onOpenDriverQr?: () => void;
  onReportDriverOutOfService?: (
    reason: string,
    incidentType: FleetIncidentType
  ) => void;
  onResumeDriverOperation?: () => void;
  onOpenControlCenter?: () => void;
  onOpenMerchants?: () => void;
  onOpenQrScanner?: () => void;
  onOpenFareCalc?: () => void;
  onSelectFavoriteStop?: (stop: TransitStop) => void;
  onOpenTicket: (ticket: RedemptionTicket) => void;
  onSignOut: () => void;
}

const DRIVER_BREAKDOWN_REASONS: {
  id: string;
  label: string;
  incidentType: FleetIncidentType;
}[] = [
  {
    id: 'motor',
    label: 'Falla mecánica (motor / frenos)',
    incidentType: 'falla_mecanica',
  },
  {
    id: 'caucho',
    label: 'Caucho dañado / suspensión',
    incidentType: 'fuera_de_servicio',
  },
  {
    id: 'accidente',
    label: 'Accidente o colisión en vía',
    incidentType: 'accidentada',
  },
  {
    id: 'combustible',
    label: 'Sin combustible / falla eléctrica',
    incidentType: 'fuera_de_servicio',
  },
];

export const ProfileSheet: React.FC<ProfileSheetProps> = ({
  profile,
  driverUnit,
  shiftValidatedPassengers = 28,
  stops = [],
  redemptions,
  onSwitchToDriver,
  onSwitchToPassenger,
  onToggleDriverRoute,
  onOpenDriverQr,
  onReportDriverOutOfService,
  onResumeDriverOperation,
  onOpenControlCenter,
  onOpenMerchants,
  onOpenQrScanner,
  onOpenFareCalc,
  onSelectFavoriteStop,
  onOpenTicket,
  onSignOut,
}) => {
  const [unitCodeInput, setUnitCodeInput] = useState(
    profile.unitCode ?? driverUnit?.unitCode ?? 'UNIDAD-01'
  );

  // =========================================================================
  // DRIVER PROFILE VIEW
  // =========================================================================
  if (profile.role === 'driver' && driverUnit) {
    const fareBs = driverUnit.pagoMovil.fareBs;
    const estShiftBs = shiftValidatedPassengers * fareBs;

    return (
      <motion.div
        initial={{opacity: 0, y: 10}}
        animate={{opacity: 1, y: 0}}
        transition={{duration: 0.26, ease: [0.16, 1, 0.3, 1]}}
        className="space-y-5"
      >
        {/* Driver Identity Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            {profile.avatarUrl ? (
              <img
                src={profile.avatarUrl}
                alt={profile.fullName}
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-2xl object-cover ring-2 ring-amber-400/80 shadow-lg shrink-0"
              />
            ) : (
              <div className="w-14 h-14 rounded-2xl bg-amber-400 text-slate-950 font-display font-extrabold text-base flex items-center justify-center shrink-0">
                {profile.avatarInitials}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white truncate">
                  {profile.fullName}
                </h3>
                <BadgeCheck className="w-4 h-4 text-sky-500 dark:text-sky-400 shrink-0" />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {profile.email}
              </p>
              <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-300 font-semibold">
                  <Star className="w-3 h-3 fill-amber-500 dark:fill-amber-300" />
                  4.9
                </span>
                <span className="text-slate-400 dark:text-slate-600">·</span>
                <span className="font-mono-tabular">1.240 viajes</span>
                <span className="text-slate-400 dark:text-slate-600">·</span>
                <span className="text-amber-600 dark:text-amber-400 font-semibold">
                  Conductor
                </span>
              </div>
            </div>
          </div>

          {onToggleDriverRoute && (
            <button
              type="button"
              onClick={
                driverUnit.outOfServiceReason && onResumeDriverOperation
                  ? onResumeDriverOperation
                  : onToggleDriverRoute
              }
              className={`h-8 px-2.5 rounded-full border flex items-center gap-1.5 text-[11px] font-bold shrink-0 transition-colors ${
                driverUnit.outOfServiceReason
                  ? 'bg-red-500/12 dark:bg-red-500/15 border-red-400/50 dark:border-red-500/40 text-red-700 dark:text-red-300'
                  : driverUnit.isActive
                    ? 'bg-emerald-500/12 dark:bg-emerald-500/15 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                    : 'bg-slate-200/70 dark:bg-white/[0.04] border-slate-300 dark:border-white/[0.1] text-slate-600 dark:text-slate-400'
              }`}
            >
              <Radio className="w-3 h-3" />
              <span>
                {driverUnit.outOfServiceReason
                  ? 'Fuera de servicio'
                  : driverUnit.isActive
                    ? 'En Línea'
                    : 'Pausado'}
              </span>
            </button>
          )}
        </div>

        {/* Shift Metrics Strip */}
        <div className="grid grid-cols-2 divide-x divide-slate-200 dark:divide-white/[0.08] py-3.5 border-y border-slate-200 dark:border-white/[0.08]">
          <div className="pr-4">
            <span className="text-xs text-slate-500 dark:text-slate-400 block">
              Pasajeros hoy
            </span>
            <span className="font-mono-tabular text-2xl font-extrabold text-slate-900 dark:text-white mt-0.5 block">
              {shiftValidatedPassengers}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              validados en turno
            </span>
          </div>
          <div className="pl-4">
            <span className="text-xs text-slate-500 dark:text-slate-400 block">
              Recaudado hoy
            </span>
            <span className="font-mono-tabular text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5 block">
              {estShiftBs.toLocaleString('es-VE')} Bs
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
              Tarifa: {fareBs} Bs
            </span>
          </div>
        </div>

        {/* Primary 1-Tap Out-of-Service Control (Feeds Control Center Faulty-Units Dashboard) */}
        {onReportDriverOutOfService && (
          <div
            className={`rounded-2xl p-4 space-y-3 border transition-colors ${
              driverUnit.outOfServiceReason
                ? 'bg-red-50 dark:bg-red-500/10 border-red-300 dark:border-red-500/40'
                : 'surface-elevated border-red-300/80 dark:border-red-500/25'
            }`}
          >
            {driverUnit.outOfServiceReason ? (
              <div className="space-y-3">
                <div className="flex items-start gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-red-500/15 dark:bg-red-500/20 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                    <AlertOctagon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-display text-sm font-bold text-red-700 dark:text-red-300">
                        Unidad fuera de servicio
                      </p>
                      <span className="font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
                        En Centro de Control
                      </span>
                    </div>
                    <p className="text-xs text-slate-800 dark:text-slate-200 mt-0.5 leading-snug">
                      {driverUnit.outOfServiceReason}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                      Registrada en el monitor de unidades con fallas. Especifica el motivo (opcional):
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {DRIVER_BREAKDOWN_REASONS.map((item) => {
                    const isPicked = driverUnit.outOfServiceReason === item.label;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          onReportDriverOutOfService(
                            item.label,
                            item.incidentType
                          )
                        }
                        className={`min-h-[38px] px-2.5 py-1.5 rounded-xl text-left text-[11px] font-semibold border transition-colors ${
                          isPicked
                            ? 'bg-red-500/15 dark:bg-red-500/20 border-red-400 text-red-900 dark:text-white'
                            : 'bg-white dark:bg-[#0C1017]/90 border-slate-200 dark:border-white/[0.08] text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-white/[0.18]'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-col sm:flex-row gap-2 pt-0.5">
                  {onResumeDriverOperation && (
                    <button
                      type="button"
                      onClick={onResumeDriverOperation}
                      className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-xs flex items-center justify-center gap-2 active:scale-[0.98] transition"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Reanudar servicio</span>
                    </button>
                  )}
                  {onOpenControlCenter && (
                    <button
                      type="button"
                      onClick={onOpenControlCenter}
                      className="min-h-[44px] px-3.5 rounded-xl bg-white hover:bg-slate-100 dark:bg-white/[0.07] dark:hover:bg-white/[0.13] border border-slate-200 dark:border-white/[0.1] text-cyan-700 dark:text-cyan-300 font-semibold text-xs flex items-center justify-center gap-1.5 transition"
                    >
                      <span>Ver en Control</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-red-500/12 dark:bg-red-500/15 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                    <Wrench className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      Estado de la unidad
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                      Si presentas una falla, marca tu unidad fuera de servicio para alimentar el Centro de Control
                    </p>
                  </div>
                </div>

                <motion.button
                  type="button"
                  whileTap={{scale: 0.98}}
                  onClick={() =>
                    onReportDriverOutOfService(
                      'Unidad reportada fuera de servicio por falla operativa',
                      'fuera_de_servicio'
                    )
                  }
                  className="w-full min-h-[46px] px-4 rounded-xl bg-red-500 hover:bg-red-400 text-white font-display font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-red-500/20 dark:shadow-red-950/40 transition-colors"
                >
                  <AlertOctagon className="w-4 h-4 shrink-0" />
                  <span>Unidad fuera de servicio</span>
                </motion.button>
              </div>
            )}
          </div>
        )}

        {/* Assigned Unit Card */}
        <div className="surface-elevated rounded-2xl p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-amber-500/15 dark:bg-amber-400/15 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
                <Bus className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Unidad asignada
                </p>
                <p className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                  {driverUnit.transportType === 'metrobus'
                    ? 'Metrobús'
                    : 'Camionetica'}{' '}
                  ·{' '}
                  <span className="font-mono-tabular text-amber-600 dark:text-amber-300">
                    {driverUnit.plate}
                  </span>
                </p>
              </div>
            </div>
            <span className="font-mono-tabular text-xs font-bold text-sky-700 dark:text-sky-300 bg-sky-500/12 dark:bg-sky-500/10 px-2.5 py-1 rounded-lg shrink-0">
              {driverUnit.unitCode}
            </span>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-white/[0.06] pt-2.5">
            Ruta activa:{' '}
            <span className="text-slate-800 dark:text-slate-200 font-medium">
              {driverUnit.routeName}
            </span>
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const clean = unitCodeInput.trim().toUpperCase() || 'UNIDAD-01';
              onSwitchToDriver(clean);
            }}
            className="flex gap-2 pt-1"
          >
            <input
              aria-label="Cambiar código de unidad"
              type="text"
              value={unitCodeInput}
              onChange={(e) => setUnitCodeInput(e.target.value.toUpperCase())}
              placeholder="UNIDAD-01"
              className="flex-1 min-h-[42px] px-3 rounded-xl bg-slate-100 dark:bg-[#0C1017] border border-slate-200 dark:border-white/[0.09] font-mono-tabular font-bold text-xs text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 dark:focus:border-amber-400"
            />
            <button
              type="submit"
              className="min-h-[42px] px-3.5 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-slate-900 dark:text-white font-semibold text-xs transition-colors whitespace-nowrap"
            >
              Cambiar unidad
            </button>
          </form>
        </div>

        {/* Driver Pago Móvil & QR Cobro Card */}
        <div className="surface-elevated rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 font-display text-sm font-bold text-slate-900 dark:text-white">
              <Smartphone className="w-4 h-4 text-amber-500 dark:text-amber-400" />
              Datos de Cobro · Pago Móvil
            </span>
            <span className="font-mono-tabular text-xs font-bold text-emerald-600 dark:text-emerald-400">
              {fareBs} Bs
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="rounded-xl bg-slate-100 dark:bg-[#0C1017] border border-slate-200 dark:border-white/[0.06] p-2.5">
              <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
                Banco
              </span>
              <span className="font-semibold text-slate-900 dark:text-white truncate block mt-0.5">
                {driverUnit.pagoMovil.bank.split(' ')[0]}
              </span>
            </div>
            <div className="rounded-xl bg-slate-100 dark:bg-[#0C1017] border border-slate-200 dark:border-white/[0.06] p-2.5">
              <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
                Teléfono
              </span>
              <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white truncate block mt-0.5">
                {driverUnit.pagoMovil.phone}
              </span>
            </div>
            <div className="rounded-xl bg-slate-100 dark:bg-[#0C1017] border border-slate-200 dark:border-white/[0.06] p-2.5">
              <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
                Cédula
              </span>
              <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white truncate block mt-0.5">
                {driverUnit.pagoMovil.idNumber}
              </span>
            </div>
          </div>

          {onOpenDriverQr && (
            <button
              type="button"
              onClick={onOpenDriverQr}
              className="w-full min-h-[44px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-xs flex items-center justify-center gap-2 active:scale-[0.98] transition"
            >
              <QrCode className="w-4 h-4" />
              <span>Mostrar QR de Cobro y Validación</span>
            </button>
          )}
        </div>

        {/* Role Switch & Sign Out */}
        <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-white/[0.08]">
          <button
            type="button"
            onClick={onSwitchToPassenger}
            className="w-full min-h-[46px] px-4 rounded-xl bg-emerald-500/12 dark:bg-emerald-500/15 hover:bg-emerald-500/20 dark:hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-bold text-xs flex items-center justify-center gap-2 active:scale-[0.98] transition"
          >
            <User className="w-4 h-4" />
            <span>Cambiar a Vista Pasajero</span>
          </button>

          <PWAInstallButton />

          <button
            type="button"
            onClick={onSignOut}
            className="w-full min-h-[44px] rounded-xl bg-slate-200/80 hover:bg-slate-300/80 dark:bg-white/[0.05] dark:hover:bg-white/[0.09] text-slate-800 dark:text-slate-200 font-semibold text-xs flex items-center justify-center gap-2 active:scale-[0.98] transition"
          >
            <LogOut className="w-4 h-4" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </motion.div>
    );
  }

  // =========================================================================
  // PASSENGER PROFILE VIEW
  // =========================================================================
  const favoriteStops = stops.filter((s) =>
    ['stop-chacaito', 'stop-altamira', 'stop-los-cortijos'].includes(s.id)
  );

  return (
    <motion.div
      initial={{opacity: 0, y: 10}}
      animate={{opacity: 1, y: 0}}
      transition={{duration: 0.26, ease: [0.16, 1, 0.3, 1]}}
      className="space-y-5"
    >
      {/* Clean Passenger Identity Row */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          {profile.avatarUrl ? (
            <img
              src={profile.avatarUrl}
              alt={profile.fullName}
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-2xl object-cover ring-2 ring-[#1BB37D]/75 shadow-lg shrink-0"
            />
          ) : (
            <div className="w-14 h-14 rounded-2xl bg-[#1BB37D] text-slate-950 font-display font-extrabold text-base flex items-center justify-center shrink-0">
              {profile.avatarInitials}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white truncate">
                {profile.fullName}
              </h3>
              <BadgeCheck className="w-4 h-4 text-emerald-600 dark:text-[#1BB37D] shrink-0" />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {profile.email}
            </p>
            <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-600 dark:text-slate-300">
              <span className="text-emerald-600 dark:text-[#1BB37D] font-semibold">
                Viajera Frecuente
              </span>
              <span className="text-slate-400 dark:text-slate-600">·</span>
              <span className="font-mono-tabular">18 viajes</span>
            </div>
          </div>
        </div>
        <span className="text-xs font-bold text-emerald-600 dark:text-[#1BB37D] shrink-0">
          Pasajero
        </span>
      </div>

      {/* Points Balance & Direct Rewards CTA */}
      <div className="space-y-3.5 py-3.5 border-y border-slate-200 dark:border-white/[0.08]">
        <div className="grid grid-cols-2 divide-x divide-slate-200 dark:divide-white/[0.08]">
          <div className="pr-4">
            <span className="text-xs text-slate-500 dark:text-slate-400 block">
              Puntos disponibles
            </span>
            <span className="font-mono-tabular text-2xl font-extrabold text-emerald-600 dark:text-[#1BB37D] mt-0.5 block">
              {profile.confirmedPoints} pts
            </span>
          </div>
          <div className="pl-4">
            <span className="text-xs text-slate-500 dark:text-slate-400 block">
              Por confirmar
            </span>
            <span className="font-mono-tabular text-2xl font-extrabold text-amber-600 dark:text-amber-400 mt-0.5 block">
              {profile.pendingPoints} pts
            </span>
          </div>
        </div>

        {onOpenMerchants && (
          <button
            type="button"
            onClick={onOpenMerchants}
            className="w-full min-h-[46px] px-4 rounded-xl bg-[#1BB37D] hover:bg-emerald-400 text-[#04140E] font-display font-bold text-xs flex items-center justify-between gap-2 active:scale-[0.98] transition"
          >
            <span className="inline-flex items-center gap-2">
              <ShoppingBag className="w-4 h-4" />
              <span>Canjear puntos en comercios cercanos</span>
            </span>
            <ChevronRight className="w-4 h-4 shrink-0" />
          </button>
        )}
      </div>

      {/* Frequent Stops — Instant Jump on Live Map */}
      {favoriteStops.length > 0 && onSelectFavoriteStop && (
        <div className="space-y-2.5">
          <h4 className="font-display text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Tus paradas frecuentes
          </h4>
          <div className="divide-y divide-slate-200 dark:divide-white/[0.06] rounded-2xl bg-white dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.07] shadow-xs dark:shadow-none overflow-hidden">
            {favoriteStops.map((stop) => (
              <button
                key={stop.id}
                type="button"
                onClick={() => onSelectFavoriteStop(stop)}
                className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-white/[0.04] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-xl bg-emerald-500/12 dark:bg-[#1BB37D]/15 text-emerald-600 dark:text-[#1BB37D] flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {stop.name}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {stop.zone}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono-tabular text-[11px] font-bold text-amber-600 dark:text-amber-300">
                    {stop.waitingCount} en cola
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Quick Passenger Tools */}
      {(onOpenQrScanner || onOpenFareCalc) && (
        <div className="space-y-2.5">
          <h4 className="font-display text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Herramientas de viaje
          </h4>
          <div className="grid grid-cols-2 gap-2.5">
            {onOpenQrScanner && (
              <button
                type="button"
                onClick={onOpenQrScanner}
                className="min-h-[52px] px-3 py-2.5 rounded-xl bg-white hover:bg-slate-50 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] border border-slate-200 dark:border-white/[0.07] shadow-xs dark:shadow-none text-left flex items-center gap-2.5 transition-colors"
              >
                <QrCode className="w-4 h-4 text-emerald-600 dark:text-[#1BB37D] shrink-0" />
                <span className="min-w-0">
                  <span className="text-xs font-bold text-slate-900 dark:text-white block leading-tight">
                    Validar QR
                  </span>
                  <span className="text-[10.5px] text-slate-500 dark:text-slate-400 block">
                    Confirmar +10 pts
                  </span>
                </span>
              </button>
            )}
            {onOpenFareCalc && (
              <button
                type="button"
                onClick={onOpenFareCalc}
                className="min-h-[52px] px-3 py-2.5 rounded-xl bg-white hover:bg-slate-50 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] border border-slate-200 dark:border-white/[0.07] shadow-xs dark:shadow-none text-left flex items-center gap-2.5 transition-colors"
              >
                <Calculator className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <span className="min-w-0">
                  <span className="text-xs font-bold text-slate-900 dark:text-white block leading-tight">
                    Tarifas hoy
                  </span>
                  <span className="text-[10.5px] text-slate-500 dark:text-slate-400 block">
                    Bs y tasa BCV
                  </span>
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Redeemed Tickets History */}
      {redemptions.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-white/[0.08]">
          <h4 className="font-display text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Mis boletos canjeados
          </h4>
          <div className="divide-y divide-slate-200 dark:divide-white/[0.06]">
            {redemptions.slice(0, 3).map((ticket) => {
              const isValid = ticket.expiresAt > Date.now();
              return (
                <button
                  key={ticket.id}
                  type="button"
                  onClick={() => onOpenTicket(ticket)}
                  className="w-full py-2.5 flex items-center justify-between gap-2 text-left hover:bg-slate-200/50 dark:hover:bg-white/[0.04] px-2 -mx-2 rounded-xl transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Ticket className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {ticket.merchantName}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
                        {ticket.code} · -{ticket.pointsSpent} pts
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-bold shrink-0 ${
                      isValid
                        ? 'text-emerald-600 dark:text-[#1BB37D]'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {isValid ? 'Activo' : 'Expirado'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* PWA Install & Sign Out */}
      <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-white/[0.08]">
        <PWAInstallButton />

        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-[#1BB37D] shrink-0" />
          <span>Puntos verificados en cada viaje con EnCola</span>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="w-full min-h-[46px] rounded-xl bg-slate-200/80 hover:bg-slate-300/80 dark:bg-white/[0.05] dark:hover:bg-white/[0.09] text-slate-800 dark:text-slate-200 font-semibold text-xs flex items-center justify-center gap-2 active:scale-[0.98] transition"
        >
          <LogOut className="w-4 h-4" />
          <span>Cerrar sesión</span>
        </button>
      </div>
    </motion.div>
  );
};
