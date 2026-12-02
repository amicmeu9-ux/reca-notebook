import { addDaysISO, getTodayISO } from '../utils/dateUtils';

export type ModuleId =
  | 'compras'
  | 'atencion'
  | 'marketing'
  | 'escaparatismo'
  | 'sostenibilidad'
  | 'venta_tecnica'
  | 'catalan'
  | 'comercio_electronico'
  | 'ingles'
  | 'ipo'
  | 'optativa'
  | 'tutoria'
  | 'almacen'
  | 'informatica'
  | 'personal';

export interface CycleModule {
  id: ModuleId;
  label: string;
  color: string;
  category: 'Estudios' | 'Personal';
  keywords: string[];
}

export const CYCLE_MODULES: CycleModule[] = [
  {
    id: 'ingles',
    label: 'Inglés',
    color: '#0284C7',
    category: 'Estudios',
    keywords: ['inglés', 'ingles', 'anglès', 'angles', '0156', 'english'],
  },
  {
    id: 'marketing',
    label: 'Marketing',
    color: '#891D59',
    category: 'Estudios',
    keywords: ['marketing', 'màrqueting', 'marqueting', '1231'],
  },
  {
    id: 'compras',
    label: 'Compras',
    color: '#5B45BA',
    category: 'Estudios',
    keywords: ['compras', 'compres', '1229', 'proveedores', 'presupuesto'],
  },
  {
    id: 'almacen',
    label: 'Almacén',
    color: '#D91D5C',
    category: 'Estudios',
    keywords: ['almacén', 'almacen', 'magatzem', '1228', 'stock', 'inventario'],
  },
  {
    id: 'atencion',
    label: 'Atención Cliente',
    color: '#C41C5C',
    category: 'Estudios',
    keywords: ['atención', 'atencion', 'atenció', 'cliente', 'client', 'sac'],
  },
  {
    id: 'escaparatismo',
    label: 'Escaparatismo',
    color: '#E04F34',
    category: 'Estudios',
    keywords: ['escaparatismo', 'dinamització', 'dinamizacion', 'dinamitz', '1223', 'punt de venda', 'punto de venta'],
  },
  {
    id: 'venta_tecnica',
    label: 'Venta Técnica',
    color: '#E11D62',
    category: 'Estudios',
    keywords: ['venta técnica', 'venta tecnica', 'venda tècnica', 'venda tecnica', 'negociación', 'negociacion'],
  },
  {
    id: 'comercio_electronico',
    label: 'Comercio Electrónico',
    color: '#5542BA',
    category: 'Estudios',
    keywords: ['comercio electrónico', 'comercio electronico', 'comerç electr', 'ecommerce', 'e-commerce'],
  },
  {
    id: 'catalan',
    label: 'Catalán',
    color: '#4432A8',
    category: 'Estudios',
    keywords: ['catalán', 'catalan', 'català', 'catala'],
  },
  {
    id: 'ipo',
    label: 'IPO',
    color: '#4C3AB8',
    category: 'Estudios',
    keywords: ['ipo', 'fol', 'ocupabilitat', 'empleabilidad'],
  },
  {
    id: 'informatica',
    label: 'Informática',
    color: '#831843',
    category: 'Estudios',
    keywords: ['informática', 'informatica', 'informàtiques', '1234', 'excel', 'ofimática'],
  },
  {
    id: 'sostenibilidad',
    label: 'Sostenibilidad',
    color: '#3F35A3',
    category: 'Estudios',
    keywords: ['sostenibilidad', 'sostenibilitat'],
  },
  {
    id: 'optativa',
    label: 'Optativa',
    color: '#0D9488',
    category: 'Estudios',
    keywords: ['optativa'],
  },
  {
    id: 'tutoria',
    label: 'Tutoría',
    color: '#0F766E',
    category: 'Estudios',
    keywords: ['tutoría', 'tutoria'],
  },
  {
    id: 'personal',
    label: 'Personal',
    color: '#71717A',
    category: 'Personal',
    keywords: ['médico', 'medico', 'dentista', 'dental', 'gimnasio', 'entrenamiento', 'casa', 'familia'],
  },
];

export const MODULE_MAP: Record<ModuleId, CycleModule> = Object.fromEntries(
  CYCLE_MODULES.map((m) => [m.id, m])
) as Record<ModuleId, CycleModule>;

export interface SchedulePeriod {
  start: string;
  end: string;
  moduleId: ModuleId;
  code: string;
  name: string;
  classroom?: string;
  color: string;
  teacher?: string;
}

export interface DaySchedule {
  dayName: string;
  dayShort: 'DL' | 'DT' | 'DM' | 'DJ' | 'DV';
  dayIndex: number; // 1 = Lunes, ..., 5 = Viernes
  periods: SchedulePeriod[];
}

export interface CourseGroup {
  id: string;
  name: string;
  shortName: string;
  institute: string;
  cycle: string;
  year: number;
  schedule: DaySchedule[];
}

export const SALESIANS_1_COMERCIO: CourseGroup = {
  id: 'salesians-1-comercio',
  name: '1º Actividades Comerciales',
  shortName: '1º Comercio',
  institute: 'Salesians',
  cycle: 'Comercio',
  year: 1,
  schedule: [
    {
      dayName: 'Lunes',
      dayShort: 'DL',
      dayIndex: 1,
      periods: [
        {
          start: '08:00',
          end: '09:00',
          moduleId: 'compras',
          code: 'Compras',
          name: 'Gestión de Compras',
          color: '#5B45BA',
        },
        {
          start: '09:00',
          end: '10:00',
          moduleId: 'atencion',
          code: 'Atención Cliente',
          name: 'Servicio de Atención al Cliente',
          color: '#C41C5C',
        },
        {
          start: '10:15',
          end: '11:15',
          moduleId: 'marketing',
          code: 'Marketing',
          name: 'Marketing Comercial',
          color: '#891D59',
        },
        {
          start: '11:15',
          end: '12:15',
          moduleId: 'escaparatismo',
          code: 'Escaparatismo',
          name: 'Dinamización del Punto de Venta',
          color: '#E04F34',
        },
        {
          start: '12:25',
          end: '13:25',
          moduleId: 'sostenibilidad',
          code: 'Sostenibilidad',
          name: 'Sostenibilidad Productiva',
          color: '#3F35A3',
        },
      ],
    },
    {
      dayName: 'Martes',
      dayShort: 'DT',
      dayIndex: 2,
      periods: [
        {
          start: '08:00',
          end: '09:00',
          moduleId: 'venta_tecnica',
          code: 'Venta Técnica',
          name: 'Técnicas de Venta y Negociación',
          color: '#E11D62',
        },
        {
          start: '09:00',
          end: '10:00',
          moduleId: 'catalan',
          code: 'Catalán',
          name: 'Catalán Profesional',
          color: '#4432A8',
        },
        {
          start: '10:15',
          end: '11:15',
          moduleId: 'compras',
          code: 'Compras',
          name: 'Gestión de Compras',
          color: '#5B45BA',
        },
        {
          start: '11:15',
          end: '12:15',
          moduleId: 'comercio_electronico',
          code: 'Comercio Electrónico',
          name: 'Tienda Online y Digital',
          color: '#5542BA',
        },
        {
          start: '12:25',
          end: '13:25',
          moduleId: 'ingles',
          code: 'Inglés',
          name: 'Inglés Profesional',
          color: '#0284C7',
        },
        {
          start: '13:25',
          end: '14:25',
          moduleId: 'ipo',
          code: 'IPO',
          name: 'Itinerario de Empleabilidad I',
          color: '#4C3AB8',
        },
      ],
    },
    {
      dayName: 'Miércoles',
      dayShort: 'DM',
      dayIndex: 3,
      periods: [
        {
          start: '08:00',
          end: '09:00',
          moduleId: 'catalan',
          code: 'Catalán',
          name: 'Catalán Profesional',
          color: '#4432A8',
        },
        {
          start: '09:00',
          end: '10:00',
          moduleId: 'optativa',
          code: 'Optativa',
          name: 'Optativa · Grupo 2',
          color: '#0D9488',
        },
        {
          start: '10:15',
          end: '11:15',
          moduleId: 'optativa',
          code: 'Optativa',
          name: 'Optativa · Grupo 2',
          color: '#0D9488',
        },
        {
          start: '11:15',
          end: '12:15',
          moduleId: 'escaparatismo',
          code: 'Escaparatismo',
          name: 'Dinamización del Punto de Venta',
          color: '#E04F34',
        },
        {
          start: '12:25',
          end: '13:25',
          moduleId: 'escaparatismo',
          code: 'Escaparatismo',
          name: 'Dinamización del Punto de Venta',
          color: '#E04F34',
        },
        {
          start: '13:25',
          end: '14:25',
          moduleId: 'ipo',
          code: 'IPO',
          name: 'Itinerario de Empleabilidad I',
          color: '#4C3AB8',
        },
      ],
    },
    {
      dayName: 'Jueves',
      dayShort: 'DJ',
      dayIndex: 4,
      periods: [
        {
          start: '08:00',
          end: '09:00',
          moduleId: 'comercio_electronico',
          code: 'Comercio Electrónico',
          name: 'Tienda Online y Digital',
          color: '#5542BA',
        },
        {
          start: '09:00',
          end: '10:00',
          moduleId: 'tutoria',
          code: 'Tutoría',
          name: 'Tutoría de Grupo',
          color: '#0F766E',
        },
        {
          start: '10:15',
          end: '11:15',
          moduleId: 'almacen',
          code: 'Almacén',
          name: 'Gestión de Almacén y Stock',
          color: '#D91D5C',
        },
        {
          start: '11:15',
          end: '12:15',
          moduleId: 'escaparatismo',
          code: 'Escaparatismo',
          name: 'Dinamización Comercial',
          color: '#E04F34',
        },
        {
          start: '12:25',
          end: '13:25',
          moduleId: 'venta_tecnica',
          code: 'Venta Técnica',
          name: 'Técnicas de Venta y Negociación',
          color: '#E11D62',
        },
        {
          start: '13:25',
          end: '14:25',
          moduleId: 'ipo',
          code: 'IPO',
          name: 'Itinerario de Empleabilidad I',
          color: '#4C3AB8',
        },
      ],
    },
    {
      dayName: 'Viernes',
      dayShort: 'DV',
      dayIndex: 5,
      periods: [
        {
          start: '08:00',
          end: '09:00',
          moduleId: 'venta_tecnica',
          code: 'Venta Técnica',
          name: 'Técnicas de Venta · Grupo 2',
          color: '#E11D62',
        },
        {
          start: '09:00',
          end: '10:00',
          moduleId: 'almacen',
          code: 'Almacén',
          name: 'Gestión de Almacén y Stock',
          color: '#D91D5C',
        },
        {
          start: '10:15',
          end: '11:15',
          moduleId: 'ipo',
          code: 'IPO',
          name: 'Itinerario de Empleabilidad I',
          color: '#4C3AB8',
        },
        {
          start: '11:15',
          end: '12:15',
          moduleId: 'informatica',
          code: 'Informática',
          name: 'Aplicaciones Informáticas',
          color: '#831843',
        },
        {
          start: '13:25',
          end: '14:25',
          moduleId: 'marketing',
          code: 'Marketing',
          name: 'Marketing Comercial',
          color: '#891D59',
        },
      ],
    },
  ],
};

export function detectModuleForTask(
  task: { title: string; notes?: string | null; category?: string; moduleId?: ModuleId },
  overrideModuleId?: ModuleId
): CycleModule {
  if (overrideModuleId && MODULE_MAP[overrideModuleId]) {
    return MODULE_MAP[overrideModuleId];
  }
  if (task.moduleId && MODULE_MAP[task.moduleId]) {
    return MODULE_MAP[task.moduleId];
  }

  const hay = ` ${task.title || ''} ${task.notes || ''} `.toLowerCase();
  for (const mod of CYCLE_MODULES) {
    if (mod.id === 'personal') continue;
    if (mod.keywords.some((kw) => hay.includes(kw))) {
      return mod;
    }
  }

  if (task.category === 'Estudios') {
    return MODULE_MAP.marketing;
  }
  return MODULE_MAP.personal;
}

/**
 * Devuelve la fecha ISO (YYYY-MM-DD) de la próxima clase de ese módulo
 * estrictamente posterior a `fromISO`, o null si es Personal.
 */
export function getNextClassDateForModule(
  moduleId: ModuleId,
  fromISO = getTodayISO()
): { dateISO: string; dayName: string; startTime: string } | null {
  if (moduleId === 'personal') return null;

  const base = new Date(`${fromISO}T12:00:00`);
  for (let delta = 1; delta <= 10; delta += 1) {
    const candidateISO = addDaysISO(fromISO, delta);
    const d = new Date(base);
    d.setDate(d.getDate() + delta);
    const jsDay = d.getDay(); // 1..5
    const daySchedule = SALESIANS_1_COMERCIO.schedule.find((s) => s.dayIndex === jsDay);
    if (!daySchedule) continue;
    const match = daySchedule.periods.find((p) => p.moduleId === moduleId);
    if (match) {
      return {
        dateISO: candidateISO,
        dayName: daySchedule.dayName,
        startTime: match.start,
      };
    }
  }
  return null;
}

/**
 * Calcula el día previo a la próxima clase de ese módulo.
 * Si la próxima clase es justo mañana (delta = 1), devuelve mañana para no dejarla atrás.
 */
export function getDayBeforeNextClassISO(
  moduleId: ModuleId,
  fromISO = getTodayISO()
): { targetISO: string; nextClassDayName: string | null } {
  const next = getNextClassDateForModule(moduleId, fromISO);
  if (!next) {
    return { targetISO: addDaysISO(fromISO, 1), nextClassDayName: null };
  }
  const dayBefore = addDaysISO(next.dateISO, -1);
  if (dayBefore <= fromISO) {
    return { targetISO: next.dateISO, nextClassDayName: next.dayName };
  }
  return { targetISO: dayBefore, nextClassDayName: next.dayName };
}

/**
 * Devuelve los módulos únicos cuya clase ya ha empezado hoy (hora inicio <= ahora)
 * para el check rápido "¿Te quedó algo a medias hoy?".
 * En fin de semana o antes de la primera clase (08:00) devuelve [].
 */
export function getTodayUniqueModules(date = new Date()): CycleModule[] {
  const jsDay = date.getDay();
  if (jsDay < 1 || jsDay > 5) return [];

  const schedule = SALESIANS_1_COMERCIO.schedule.find((d) => d.dayIndex === jsDay);
  if (!schedule) return [];

  const nowHHMM = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

  const seen = new Set<ModuleId>();
  const result: CycleModule[] = [];
  for (const period of schedule.periods) {
    if (period.start > nowHHMM) continue;
    if (!seen.has(period.moduleId) && MODULE_MAP[period.moduleId]) {
      seen.add(period.moduleId);
      result.push(MODULE_MAP[period.moduleId]);
    }
  }
  return result;
}

const JS_DAY_TO_SHORT: Record<number, DaySchedule['dayShort']> = {
  1: 'DL',
  2: 'DT',
  3: 'DM',
  4: 'DJ',
  5: 'DV',
};

export interface DefaultScheduleDayResolution {
  dayShort: DaySchedule['dayShort'];
  todayShort: DaySchedule['dayShort'] | null;
  isPreview: boolean;
  previewLabel: string | null;
}

/**
 * Determina qué día mostrar por defecto en el Horario en vivo:
 * - Durante la jornada lectiva (antes de que termine la última clase): hoy.
 * - Cuando ya terminaron todas las clases de hoy (L–J): selecciona mañana ("Vista previa · Mañana").
 * - Viernes tarde o fin de semana: selecciona Lunes ("Vista previa · Mañana" si es domingo, "Vista previa · Lunes" viernes/sábado).
 */
export function resolveDefaultScheduleDay(date = new Date()): DefaultScheduleDayResolution {
  const jsDay = date.getDay(); // 0=Dom, 1=Lun .. 5=Vie, 6=Sáb
  const nowHHMM = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

  if (jsDay === 0 || jsDay === 6) {
    return {
      dayShort: 'DL',
      todayShort: null,
      isPreview: true,
      previewLabel: jsDay === 0 ? 'Vista previa · Mañana' : 'Vista previa · Lunes',
    };
  }

  const todayShort = JS_DAY_TO_SHORT[jsDay] || 'DL';
  const todaySchedule = SALESIANS_1_COMERCIO.schedule.find((d) => d.dayShort === todayShort);
  const lastPeriod = todaySchedule?.periods[todaySchedule.periods.length - 1];
  const lastEnd = lastPeriod?.end || '14:25';

  if (nowHHMM >= lastEnd) {
    if (jsDay === 5) {
      return {
        dayShort: 'DL',
        todayShort,
        isPreview: true,
        previewLabel: 'Vista previa · Lunes',
      };
    }
    const nextShort = JS_DAY_TO_SHORT[jsDay + 1] || 'DL';
    return {
      dayShort: nextShort,
      todayShort,
      isPreview: true,
      previewLabel: 'Vista previa · Mañana',
    };
  }

  return {
    dayShort: todayShort,
    todayShort,
    isPreview: false,
    previewLabel: null,
  };
}
