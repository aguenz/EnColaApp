import merchantArepasImg from '../assets/images/merchant_arepas_altamira_1795711631736.jpg';
import merchantCafeImg from '../assets/images/merchant_cafe_chacaito_1795711630856.jpg';
import merchantPanaderiaImg from '../assets/images/merchant_panaderia_cortijos_1795711633123.jpg';
import merchantSaldoImg from '../assets/images/merchant_saldo_plaza_vzla_1795711633248.jpg';
import type {
  ActiveUnit,
  FleetIncident,
  HourlyCorridorSlot,
  Merchant,
  RoadAlert,
  TransitRouteId,
  TransitStop,
} from '../types';

/**
 * 1) Surface Corridor: Av. Francisco de Miranda (Camionetas & Autobuses Urbanos)
 * Plaza Venezuela -> Sabana Grande -> Chacaíto -> Chacao -> Altamira -> Miranda -> Los Cortijos -> La California -> Petare
 */
export const AV_FRANCISCO_DE_MIRANDA_ROUTE: [number, number][] = [
  [10.4962, -66.8856], // 0: Plaza Venezuela
  [10.4946, -66.8805], // 1: Sabana Grande (Bulevar / Av. Casanova)
  [10.4926, -66.8748], // 2: Av. Casanova este
  [10.4906, -66.8689], // 3: Chacaíto
  [10.4912, -66.8632], // 4: Centro Lido oeste
  [10.4923, -66.8588], // 5: El Rosal
  [10.4932, -66.8548], // 6: Chacao
  [10.4951, -66.8515], // 7: Altamira oeste
  [10.4961, -66.8489], // 8: Altamira (Plaza Francia)
  [10.4966, -66.8421], // 9: Miranda / Parque Cristal
  [10.4959, -66.8364], // 10: Parque del Este este
  [10.4949, -66.8294], // 11: Los Dos Caminos
  [10.4934, -66.8245], // 12: Los Cortijos
  [10.4892, -66.8172], // 13: C.C. Líder / La California
  [10.4841, -66.8114], // 14: Av. Fco. de Miranda / Boleíta Sur
  [10.4789, -66.8058], // 15: Redoma de Petare (Terminal)
];

/**
 * 2) Línea 1 del Metro de Caracas (Trazo subterráneo)
 * Plaza Venezuela -> Sabana Grande -> Chacaíto -> Chacao -> Altamira -> Miranda -> Los Dos Caminos -> Los Cortijos -> La California -> Petare
 */
export const METRO_LINE_1_ROUTE: [number, number][] = [
  [10.4956, -66.8858], // 0: Estación Plaza Venezuela
  [10.4939, -66.8807], // 1: Estación Sabana Grande
  [10.4919, -66.8749], // 2: Túnel Bulevar
  [10.4899, -66.8691], // 3: Estación Chacaíto
  [10.4905, -66.8633], // 4: Túnel El Bosque
  [10.4916, -66.8589], // 5: Túnel El Rosal
  [10.4925, -66.8549], // 6: Estación Chacao
  [10.4944, -66.8516], // 7: Túnel Altamira Oeste
  [10.4954, -66.8490], // 8: Estación Altamira
  [10.4959, -66.8422], // 9: Estación Miranda (Parque del Este)
  [10.4952, -66.8365], // 10: Túnel Los Palos Grandes
  [10.4942, -66.8295], // 11: Estación Los Dos Caminos
  [10.4927, -66.8246], // 12: Estación Los Cortijos
  [10.4885, -66.8173], // 13: Estación La California
  [10.4834, -66.8115], // 14: Túnel Boleíta
  [10.4782, -66.8059], // 15: Estación Petare
];

/**
 * 3) Metrobús Ruta 221 (Superficial Integrada)
 * Plaza Venezuela -> Chacaíto -> Chacao -> Altamira -> Los Cortijos -> La California
 */
export const METROBUS_221_ROUTE: [number, number][] = [
  [10.4967, -66.8854], // 0: Plaza Venezuela
  [10.4951, -66.8803], // 1: Sabana Grande Norte
  [10.4931, -66.8746], // 2: Av. Solano / Casanova
  [10.4911, -66.8687], // 3: Chacaíto
  [10.4917, -66.8630], // 4: Centro Lido
  [10.4928, -66.8586], // 5: El Rosal Norte
  [10.4937, -66.8546], // 6: Chacao
  [10.4956, -66.8513], // 7: Altamira Oeste
  [10.4966, -66.8487], // 8: Altamira
  [10.4971, -66.8419], // 9: Miranda / Parque Cristal
  [10.4964, -66.8362], // 10: Parque del Este
  [10.4954, -66.8292], // 11: Los Dos Caminos
  [10.4939, -66.8243], // 12: Los Cortijos
  [10.4897, -66.8170], // 13: La California
];

export const TRANSIT_ROUTE_POLYLINES: Record<TransitRouteId, [number, number][]> =
  {
    'metro-l1': METRO_LINE_1_ROUTE,
    'surface-miranda': AV_FRANCISCO_DE_MIRANDA_ROUTE,
    'surface-metrobus-221': METROBUS_221_ROUTE,
  };

export const TRANSIT_ROUTES_META: Record<
  TransitRouteId,
  {
    id: TransitRouteId;
    name: string;
    shortName: string;
    category: 'metro' | 'superficial';
    color: string;
    style: 'dashed' | 'solid';
    endpoints: string;
  }
> = {
  'metro-l1': {
    id: 'metro-l1',
    name: 'Línea 1 · Metro de Caracas',
    shortName: 'Línea 1 Metro',
    category: 'metro',
    color: '#F97316',
    style: 'dashed',
    endpoints: 'Plaza Venezuela ↔ Petare',
  },
  'surface-miranda': {
    id: 'surface-miranda',
    name: 'Corredor Av. Francisco de Miranda',
    shortName: 'Av. Miranda',
    category: 'superficial',
    color: '#10B981',
    style: 'solid',
    endpoints: 'Plaza Venezuela ↔ Petare',
  },
  'surface-metrobus-221': {
    id: 'surface-metrobus-221',
    name: 'Metrobús 221 · Ruta Integrada',
    shortName: 'Metrobús 221',
    category: 'superficial',
    color: '#0EA5E9',
    style: 'solid',
    endpoints: 'Plaza Venezuela ↔ La California',
  },
};

export const CARACAS_CENTER: [number, number] = [10.4926, -66.854];

export const INITIAL_STOPS: TransitStop[] = [
  {
    id: 'stop-plaza-vzla',
    slug: 'plaza-venezuela',
    name: 'Plaza Venezuela',
    zone: 'Torre La Previsora · Estación Línea 1',
    lat: 10.4962,
    lng: -66.8856,
    transportTypes: ['camioneta', 'metro', 'metrobus'],
    routeIds: ['metro-l1', 'surface-miranda', 'surface-metrobus-221'],
    directionLabel: 'Bidireccional · Este (Petare) ↔ Oeste',
    waitingCount: 16,
    metroStatus: 'retraso',
    routeIndex: 0,
    metroRouteIndex: 0,
  },
  {
    id: 'stop-sabana-grande',
    slug: 'sabana-grande',
    name: 'Sabana Grande',
    zone: 'Bulevar Sabana Grande · Estación Línea 1',
    lat: 10.4946,
    lng: -66.8805,
    transportTypes: ['metro', 'camioneta'],
    routeIds: ['metro-l1', 'surface-miranda'],
    directionLabel: 'Este (Petare) ↔ Oeste (Plaza Venezuela)',
    waitingCount: 10,
    metroStatus: 'fluido',
    routeIndex: 1,
    metroRouteIndex: 1,
  },
  {
    id: 'stop-chacaito',
    slug: 'chacaito',
    name: 'Chacaíto',
    zone: 'Terminal Chacaíto · Conexión Metro y Metrobús',
    lat: 10.4906,
    lng: -66.8689,
    transportTypes: ['camioneta', 'metro', 'metrobus'],
    routeIds: ['metro-l1', 'surface-miranda', 'surface-metrobus-221'],
    directionLabel: 'Este (Petare) ↔ Oeste (Plaza Venezuela)',
    waitingCount: 14,
    metroStatus: 'fluido',
    routeIndex: 3,
    metroRouteIndex: 3,
  },
  {
    id: 'stop-chacao',
    slug: 'chacao',
    name: 'Chacao',
    zone: 'Plaza Brión · Centro Lido',
    lat: 10.4932,
    lng: -66.8548,
    transportTypes: ['camioneta', 'metro', 'metrobus'],
    routeIds: ['metro-l1', 'surface-miranda', 'surface-metrobus-221'],
    directionLabel: 'Este (Petare) ↔ Oeste (Plaza Venezuela)',
    waitingCount: 8,
    metroStatus: 'fluido',
    routeIndex: 6,
    metroRouteIndex: 6,
  },
  {
    id: 'stop-altamira',
    slug: 'altamira',
    name: 'Altamira',
    zone: 'Plaza Francia · Av. Fco. de Miranda',
    lat: 10.4961,
    lng: -66.8489,
    transportTypes: ['camioneta', 'metro', 'metrobus'],
    routeIds: ['metro-l1', 'surface-miranda', 'surface-metrobus-221'],
    directionLabel: 'Este (Petare) ↔ Oeste (Plaza Venezuela)',
    waitingCount: 11,
    metroStatus: 'fluido',
    routeIndex: 8,
    metroRouteIndex: 8,
  },
  {
    id: 'stop-miranda',
    slug: 'parque-del-este',
    name: 'Miranda',
    zone: 'Parque del Este · Parque Cristal',
    lat: 10.4966,
    lng: -66.8421,
    transportTypes: ['camioneta', 'metro', 'metrobus'],
    routeIds: ['metro-l1', 'surface-miranda', 'surface-metrobus-221'],
    directionLabel: 'Este (Petare) ↔ Oeste (Plaza Venezuela)',
    waitingCount: 6,
    metroStatus: 'fluido',
    routeIndex: 9,
    metroRouteIndex: 9,
  },
  {
    id: 'stop-los-cortijos',
    slug: 'los-cortijos',
    name: 'Los Cortijos',
    zone: 'Av. Principal · Zona Empresarial',
    lat: 10.4934,
    lng: -66.8245,
    transportTypes: ['camioneta', 'metro', 'metrobus'],
    routeIds: ['metro-l1', 'surface-miranda', 'surface-metrobus-221'],
    directionLabel: 'Este (Petare) ↔ Oeste (Plaza Venezuela)',
    waitingCount: 15,
    metroStatus: 'fluido',
    routeIndex: 12,
    metroRouteIndex: 12,
  },
  {
    id: 'stop-la-california',
    slug: 'la-california',
    name: 'La California',
    zone: 'C.C. Líder · Av. Fco. de Miranda',
    lat: 10.4892,
    lng: -66.8172,
    transportTypes: ['camioneta', 'metro', 'metrobus'],
    routeIds: ['metro-l1', 'surface-miranda', 'surface-metrobus-221'],
    directionLabel: 'Este (Petare) ↔ Oeste (Plaza Venezuela)',
    waitingCount: 12,
    metroStatus: 'fluido',
    routeIndex: 13,
    metroRouteIndex: 13,
  },
  {
    id: 'stop-petare',
    slug: 'petare',
    name: 'Petare',
    zone: 'Redoma de Petare · Terminal Este',
    lat: 10.4789,
    lng: -66.8058,
    transportTypes: ['camioneta', 'metro'],
    routeIds: ['metro-l1', 'surface-miranda'],
    directionLabel: 'Terminal Este · Salida hacia Oeste',
    waitingCount: 24,
    metroStatus: 'retraso',
    routeIndex: 15,
    metroRouteIndex: 15,
  },
];

export const INITIAL_UNITS: ActiveUnit[] = [
  // Surface Camionetas (Corredor Av. Francisco de Miranda)
  {
    id: 'unit-01',
    unitCode: 'UNIDAD-01',
    plate: 'AB-412-VE',
    driverName: 'Roberto Herrera',
    routeId: 'surface-miranda',
    routeName: 'Corredor Miranda · Plz. Vzla ↔ Petare',
    transportType: 'camioneta',
    lat: 10.4919,
    lng: -66.8615,
    speedKmh: 26,
    baseSpeedKmh: 26,
    headingDeg: 78,
    occupancy: 'libre',
    isActive: true,
    direction: 1,
    routeProgress: 0.28,
    dwellTicksRemaining: 0,
    stoppedAtStopName: null,
    lastVisitedStopId: null,
    pagoMovil: {
      bank: 'Banesco (0134)',
      phone: '0412-555-0194',
      idNumber: 'V-19.482.310',
      fareBs: 300,
    },
  },
  {
    id: 'unit-07',
    unitCode: 'UNIDAD-07',
    plate: 'CD-889-CS',
    driverName: 'Luis Rodríguez',
    routeId: 'surface-miranda',
    routeName: 'Chacaíto ↔ Petare Directo',
    transportType: 'camioneta',
    lat: 10.4959,
    lng: -66.8364,
    speedKmh: 22,
    baseSpeedKmh: 23,
    headingDeg: 262,
    occupancy: 'de_pie',
    isActive: true,
    direction: -1,
    routeProgress: 0.67,
    dwellTicksRemaining: 0,
    stoppedAtStopName: null,
    lastVisitedStopId: null,
    pagoMovil: {
      bank: 'Mercantil (0105)',
      phone: '0414-301-8842',
      idNumber: 'V-15.203.991',
      fareBs: 300,
    },
  },
  {
    id: 'unit-12',
    unitCode: 'UNIDAD-12',
    plate: 'KL-205-VE',
    driverName: 'Andrés Castellanos',
    routeId: 'surface-miranda',
    routeName: 'Corredor Miranda · Plz. Vzla ↔ Petare',
    transportType: 'camioneta',
    lat: 10.4946,
    lng: -66.8805,
    speedKmh: 29,
    baseSpeedKmh: 28,
    headingDeg: 112,
    occupancy: 'libre',
    isActive: true,
    direction: 1,
    routeProgress: 0.08,
    dwellTicksRemaining: 0,
    stoppedAtStopName: null,
    lastVisitedStopId: null,
    pagoMovil: {
      bank: 'Banesco (0134)',
      phone: '0424-218-6601',
      idNumber: 'V-21.094.112',
      fareBs: 300,
    },
  },
  // Surface Metrobús 221
  {
    id: 'unit-mb-402',
    unitCode: 'MB-402',
    plate: 'EF-104-MR',
    driverName: 'José Gregorio Pérez',
    routeId: 'surface-metrobus-221',
    routeName: 'Metrobús 221 · Plz. Vzla ↔ La California',
    transportType: 'metrobus',
    lat: 10.4939,
    lng: -66.8781,
    speedKmh: 24,
    baseSpeedKmh: 24,
    headingDeg: 108,
    occupancy: 'de_pie',
    isActive: true,
    direction: 1,
    routeProgress: 0.16,
    dwellTicksRemaining: 0,
    stoppedAtStopName: null,
    lastVisitedStopId: null,
    pagoMovil: {
      bank: 'BDV (0102)',
      phone: '0416-712-3309',
      idNumber: 'J-20001234-5',
      fareBs: 160,
    },
  },
  {
    id: 'unit-mb-408',
    unitCode: 'MB-408',
    plate: 'EF-408-MR',
    driverName: 'Carmen Villalobos',
    routeId: 'surface-metrobus-221',
    routeName: 'Metrobús 221 · Plz. Vzla ↔ La California',
    transportType: 'metrobus',
    lat: 10.4966,
    lng: -66.8487,
    speedKmh: 21,
    baseSpeedKmh: 22,
    headingDeg: 256,
    occupancy: 'libre',
    isActive: true,
    direction: -1,
    routeProgress: 0.62,
    dwellTicksRemaining: 0,
    stoppedAtStopName: null,
    lastVisitedStopId: null,
    pagoMovil: {
      bank: 'BDV (0102)',
      phone: '0416-712-3309',
      idNumber: 'J-20001234-5',
      fareBs: 160,
    },
  },
  // Metro de Caracas Línea 1 Trains (Live Underground Telemetry)
  {
    id: 'unit-metro-m01',
    unitCode: 'TREN-M01',
    plate: 'L1-M01',
    driverName: 'Cabina Metro 01',
    routeId: 'metro-l1',
    routeName: 'Línea 1 Metro · Propatria ↔ Palo Verde',
    transportType: 'metro',
    lat: 10.4939,
    lng: -66.8807,
    speedKmh: 46,
    baseSpeedKmh: 46,
    headingDeg: 108,
    occupancy: 'de_pie',
    isActive: true,
    direction: 1,
    routeProgress: 0.11,
    dwellTicksRemaining: 0,
    stoppedAtStopName: null,
    lastVisitedStopId: null,
    pagoMovil: {
      bank: 'Tarjeta SUVE',
      phone: 'Metro CCS',
      idNumber: 'G-20000123-0',
      fareBs: 160,
    },
  },
  {
    id: 'unit-metro-m04',
    unitCode: 'TREN-M04',
    plate: 'L1-M04',
    driverName: 'Cabina Metro 04',
    routeId: 'metro-l1',
    routeName: 'Línea 1 Metro · Propatria ↔ Palo Verde',
    transportType: 'metro',
    lat: 10.4954,
    lng: -66.849,
    speedKmh: 44,
    baseSpeedKmh: 44,
    headingDeg: 255,
    occupancy: 'libre',
    isActive: true,
    direction: -1,
    routeProgress: 0.54,
    dwellTicksRemaining: 0,
    stoppedAtStopName: null,
    lastVisitedStopId: null,
    pagoMovil: {
      bank: 'Tarjeta SUVE',
      phone: 'Metro CCS',
      idNumber: 'G-20000123-0',
      fareBs: 160,
    },
  },
  {
    id: 'unit-metro-m08',
    unitCode: 'TREN-M08',
    plate: 'L1-M08',
    driverName: 'Cabina Metro 08',
    routeId: 'metro-l1',
    routeName: 'Línea 1 Metro · Propatria ↔ Palo Verde',
    transportType: 'metro',
    lat: 10.4927,
    lng: -66.8246,
    speedKmh: 48,
    baseSpeedKmh: 48,
    headingDeg: 122,
    occupancy: 'full',
    isActive: true,
    direction: 1,
    routeProgress: 0.8,
    dwellTicksRemaining: 0,
    stoppedAtStopName: null,
    lastVisitedStopId: null,
    pagoMovil: {
      bank: 'Tarjeta SUVE',
      phone: 'Metro CCS',
      idNumber: 'G-20000123-0',
      fareBs: 160,
    },
  },
];

export const INITIAL_ROAD_ALERTS: RoadAlert[] = [
  {
    id: 'alert-init-1',
    type: 'traffic',
    label: 'Tráfico lento altura Distribuidor Altamira',
    stopName: 'Altamira',
    timeAgo: 'Hace 4 min',
    reporter: 'AB-412-VE',
  },
];

export const INITIAL_MERCHANTS: Merchant[] = [
  {
    id: 'merchant-cafe-chacaito',
    name: 'Café & Cachitos El Bulevar',
    category: 'cafe',
    emoji: '☕',
    stopId: 'stop-chacaito',
    lat: 10.4914,
    lng: -66.8681,
    referenceStop: 'A 30m de Metro Chacaíto',
    offerTitle: 'Café Marrón + Cachito (-50%)',
    offerDescription:
      'Muestra el boleto activo en barra para recibir 50% de descuento en combo mañanero.',
    pointsCost: 25,
    imageUrl: merchantCafeImg,
  },
  {
    id: 'merchant-arepas-altamira',
    name: 'Arepera Express Plaza Francia',
    category: 'comida',
    emoji: '🍔',
    stopId: 'stop-altamira',
    lat: 10.4969,
    lng: -66.8495,
    referenceStop: 'A 25m de Metro Altamira',
    offerTitle: '2 Empanadas + Malta Fría',
    offerDescription:
      'Canje directo sin fila en barra rápida presentando tu código de 6 dígitos.',
    pointsCost: 35,
    imageUrl: merchantArepasImg,
  },
  {
    id: 'merchant-saldo-plaza',
    name: 'Taquilla SUVE · Plaza Venezuela',
    category: 'saldo',
    emoji: '💳',
    stopId: 'stop-plaza-vzla',
    lat: 10.497,
    lng: -66.8848,
    referenceStop: 'Acceso Metro Plaza Venezuela',
    offerTitle: 'Saldo en Tarjeta SUVE (+5 viajes)',
    offerDescription:
      'Acreditación instantánea de 800 Bs en tu Tarjeta SUVE para Metro y Metrobús al validar tu código.',
    pointsCost: 30,
    imageUrl: merchantSaldoImg,
  },
  {
    id: 'merchant-suve-chacaito',
    name: 'Módulo SUVE · Estación Chacaíto',
    category: 'saldo',
    emoji: '💳',
    stopId: 'stop-chacaito',
    lat: 10.4909,
    lng: -66.8693,
    referenceStop: 'Mezzanina Metro Chacaíto',
    offerTitle: 'Saldo en Tarjeta SUVE (+10 viajes)',
    offerDescription:
      'Recarga directa de 1.600 Bs en tu Tarjeta SUVE válida en todas las líneas del Metro y Metrobús.',
    pointsCost: 50,
    imageUrl: merchantSaldoImg,
  },
  {
    id: 'merchant-panaderia-cortijos',
    name: 'Panadería La Esquina Cortijos',
    category: 'cafe',
    emoji: '🥐',
    stopId: 'stop-los-cortijos',
    lat: 10.4945,
    lng: -66.8226,
    referenceStop: 'A 40m de Metro Los Cortijos',
    offerTitle: 'Golfeado con Queso de Mano',
    offerDescription:
      'Golfeado recién salido del horno con queso de mano o café guayoyo grande.',
    pointsCost: 30,
    imageUrl: merchantPanaderiaImg,
  },
];

export const FARE_RATES = {
  bcvRateBsPerUsd: 52.4,
  fares: [
    {
      id: 'camioneta' as const,
      label: 'Camioneta Urbana',
      fareBs: 300,
      color: '#10B981',
      note: 'Efectivo o Pago Móvil al colector',
    },
    {
      id: 'metro' as const,
      label: 'Metro de Caracas',
      fareBs: 160,
      color: '#F97316',
      note: 'Tarjeta SUVE recargable',
    },
    {
      id: 'metrobus' as const,
      label: 'Metrobús',
      fareBs: 160,
      color: '#3B82F6',
      note: 'Tarjeta SUVE integrada',
    },
  ],
};

export const INITIAL_FLEET_INCIDENTS: FleetIncident[] = [
  {
    id: 'inc-01',
    unitCode: 'UNIDAD-14',
    plate: 'GH-309-VE',
    transportType: 'camioneta',
    lineName: 'Unión Conductores Miranda',
    driverName: 'Carlos Márquez',
    incidentType: 'falla_mecanica',
    detail: 'Recalentamiento de motor / pérdida de refrigerante',
    stopName: 'Chacaíto',
    recurrenceCount: 4,
    status: 'fuera_de_operacion',
    reportedAt: 'Hace 12 min',
  },
  {
    id: 'inc-05',
    unitCode: 'TREN-M04',
    plate: 'MCCS-04',
    transportType: 'metro',
    lineName: 'Metro de Caracas · Red Subterránea',
    driverName: 'Operador Cabina 04',
    incidentType: 'falla_mecanica',
    detail: 'Falla en apertura de puertas vagón 3 (demora parcial en andén)',
    stopName: 'Plaza Venezuela',
    recurrenceCount: 3,
    status: 'critico',
    reportedAt: 'Hace 16 min',
  },
  {
    id: 'inc-02',
    unitCode: 'UNIDAD-09',
    plate: 'JK-512-CS',
    transportType: 'camioneta',
    lineName: 'Corredor Petare · Plz. Vzla',
    driverName: 'Miguel Ángel Torres',
    incidentType: 'accidentada',
    detail: 'Colisión leve lateral en canal lento (sin lesionados)',
    stopName: 'Altamira',
    recurrenceCount: 2,
    status: 'critico',
    reportedAt: 'Hace 24 min',
  },
  {
    id: 'inc-03',
    unitCode: 'MB-218',
    plate: 'EF-882-MR',
    transportType: 'metrobus',
    lineName: 'Metrobús 221 · Corredor Este',
    driverName: 'Pedro Zambrano',
    incidentType: 'fuera_de_servicio',
    detail: 'Falla en sistema neumático de puertas traseras',
    stopName: 'Los Cortijos',
    recurrenceCount: 3,
    status: 'en_revision',
    reportedAt: 'Hace 48 min',
  },
  {
    id: 'inc-06',
    unitCode: 'MB-405',
    plate: 'EF-405-MR',
    transportType: 'metrobus',
    lineName: 'Metrobús 221 · Plz. Vzla ↔ La California',
    driverName: 'Rafael Briceño',
    incidentType: 'falla_mecanica',
    detail: 'Baja presión de aceite reportada — unidad retirada a patio',
    stopName: 'Chacaíto',
    recurrenceCount: 4,
    status: 'fuera_de_operacion',
    reportedAt: 'Hace 55 min',
  },
  {
    id: 'inc-07',
    unitCode: 'TREN-M11',
    plate: 'MCCS-11',
    transportType: 'metro',
    lineName: 'Metro de Caracas · Red Subterránea',
    driverName: 'Operador Cabina 11',
    incidentType: 'fuera_de_servicio',
    detail: 'Revisión preventiva de tracción y climatización en patio',
    stopName: 'Petare',
    recurrenceCount: 2,
    status: 'en_revision',
    reportedAt: 'Hace 1 h',
  },
];

export const CORRIDOR_HOURLY_PROFILE: HourlyCorridorSlot[] = [
  {
    hourLabel: '06:00',
    rangeLabel: '06:00 – 07:30',
    demandPct: 86,
    activeUnits: 44,
    recommendedUnits: 52,
    period: 'pico',
    energyAction:
      'Refuerzo temprano: +5 camioneticas, +2 Metrobús y Metro cada 3.5 min',
  },
  {
    hourLabel: '08:00',
    rangeLabel: '07:30 – 09:30',
    demandPct: 96,
    activeUnits: 50,
    recommendedUnits: 60,
    period: 'pico',
    energyAction:
      'Máxima demanda laboral: 100% flota superficie + 14 trenes Metro activos',
  },
  {
    hourLabel: '10:00',
    rangeLabel: '10:00 – 12:00',
    demandPct: 42,
    activeUnits: 46,
    recommendedUnits: 34,
    period: 'valle',
    energyAction:
      'Baja demanda: reducir 25% camioneticas/Metrobús y espaciar Metro a 6 min',
  },
  {
    hourLabel: '12:30',
    rangeLabel: '12:00 – 14:30',
    demandPct: 48,
    activeUnits: 44,
    recommendedUnits: 34,
    period: 'valle',
    energyAction:
      'Ventana ahorro energético: menos combustible en superficie y menor carga eléctrica Metro',
  },
  {
    hourLabel: '15:00',
    rangeLabel: '14:30 – 16:30',
    demandPct: 68,
    activeUnits: 43,
    recommendedUnits: 47,
    period: 'normal',
    energyAction:
      'Transición vespertina: incorporar Metrobús alimentadores y trenes de refuerzo',
  },
  {
    hourLabel: '17:30',
    rangeLabel: '16:30 – 19:30',
    demandPct: 94,
    activeUnits: 49,
    recommendedUnits: 60,
    period: 'pico',
    energyAction:
      'Pico de retorno: refuerzo simultáneo Metro, Metrobús 221 y camioneticas en Chacaíto',
  },
  {
    hourLabel: '20:00',
    rangeLabel: '19:30 – 21:30',
    demandPct: 38,
    activeUnits: 34,
    recommendedUnits: 25,
    period: 'valle',
    energyAction:
      'Baja demanda nocturna: operar frecuencia controlada en Metro y rutas express de superficie',
  },
  {
    hourLabel: '22:00',
    rangeLabel: '21:30 – 23:00',
    demandPct: 22,
    activeUnits: 22,
    recommendedUnits: 15,
    period: 'valle',
    energyAction:
      'Cierre multimodal: ahorro máximo de combustible, energía eléctrica y desgaste',
  },
];
