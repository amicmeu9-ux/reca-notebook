export interface SchedulePeriod {
  start: string;
  end: string;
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
  name: '1r Comerç i Màrqueting (Activitats Comercials)',
  shortName: '1r Comerç',
  institute: 'Salesians',
  cycle: 'Comerç',
  year: 1,
  schedule: [
    {
      dayName: 'Dilluns',
      dayShort: 'DL',
      dayIndex: 1,
      periods: [
        {
          start: '08:00',
          end: '09:00',
          code: '1229-Compres',
          name: 'Processos de Venda i Compres',
          color: '#5B45BA',
        },
        {
          start: '09:00',
          end: '10:00',
          code: 'SAC G2',
          name: 'Servei d’Atenció al Client (G2)',
          color: '#C41C5C',
        },
        {
          start: '10:15',
          end: '11:15',
          code: 'Mòdul 1231',
          name: 'Mòdul 1231 - Màrqueting en l’activitat comercial',
          color: '#891D59',
        },
        {
          start: '11:15',
          end: '12:15',
          code: 'M1223',
          name: 'M1223 Dinamització del punt de venda',
          color: '#A0155A',
        },
        {
          start: '12:25',
          end: '13:25',
          code: 'SOSTENIBILITAT',
          name: 'Sostenibilitat aplicada al sector productiu',
          color: '#3F35A3',
        },
      ],
    },
    {
      dayName: 'Dimarts',
      dayShort: 'DT',
      dayIndex: 2,
      periods: [
        {
          start: '08:00',
          end: '09:00',
          code: 'VENDA TÈCNICA',
          name: 'Tècniques de Venda i Negociació',
          color: '#4937B3',
        },
        {
          start: '09:00',
          end: '10:00',
          code: 'CAT',
          name: 'Català Professional i Tècnic',
          color: '#4432A8',
        },
        {
          start: '10:15',
          end: '11:15',
          code: '1229-Compres',
          name: 'Processos de Venda i Compres',
          color: '#EB4D2B',
        },
        {
          start: '11:15',
          end: '12:15',
          code: 'COMERÇ ELECTR.',
          name: 'Comerç Electrònic',
          color: '#5542BA',
        },
        {
          start: '12:25',
          end: '13:25',
          code: 'Mòdul 0156',
          name: 'Mòdul 0156 - Anglès Professional',
          color: '#0284C7',
        },
        {
          start: '13:25',
          end: '14:25',
          code: 'IPO I',
          name: 'Itinerari Personal per a l’Ocupabilitat I (FOL)',
          color: '#4C3AB8',
        },
      ],
    },
    {
      dayName: 'Dimecres',
      dayShort: 'DM',
      dayIndex: 3,
      periods: [
        {
          start: '08:00',
          end: '09:00',
          code: 'CAT',
          name: 'Català Professional i Tècnic',
          color: '#5542BA',
        },
        {
          start: '09:00',
          end: '10:00',
          code: 'OPTATIVA G2',
          name: 'Optativa (Grup 2)',
          color: '#0D9488',
        },
        {
          start: '10:15',
          end: '11:15',
          code: 'OPTATIVA G2',
          name: 'Optativa (Grup 2)',
          color: '#C02640',
        },
        {
          start: '11:15',
          end: '12:15',
          code: 'M1223 DINAMITZAC',
          name: 'M1223 Dinamització del punt de venda',
          color: '#4C3AB8',
        },
        {
          start: '12:25',
          end: '13:25',
          code: 'M1223',
          name: 'M1223 Dinamització del punt de venda',
          color: '#E04F34',
        },
        {
          start: '13:25',
          end: '14:25',
          code: 'IPO I',
          name: 'Itinerari Personal per a l’Ocupabilitat I (FOL)',
          color: '#E02424',
        },
      ],
    },
    {
      dayName: 'Dijous',
      dayShort: 'DJ',
      dayIndex: 4,
      periods: [
        {
          start: '08:00',
          end: '09:00',
          code: 'COMERÇ ELECTR.',
          name: 'Comerç Electrònic',
          color: '#5542BA',
        },
        {
          start: '09:00',
          end: '10:00',
          code: 'Tutoria',
          name: 'Tutoria de Grup',
          color: '#0F766E',
        },
        {
          start: '10:15',
          end: '11:15',
          code: '1228-Magatzem',
          name: 'Gestió d’un Petit Comerç / Magatzem',
          color: '#D91D5C',
        },
        {
          start: '11:15',
          end: '12:15',
          code: 'DINAMITZAC',
          name: 'M1223 Dinamització Comercial',
          color: '#1565C0',
        },
        {
          start: '12:25',
          end: '13:25',
          code: 'VENDA TÈCNICA',
          name: 'Tècniques de Venda i Negociació',
          color: '#0284C7',
        },
        {
          start: '13:25',
          end: '14:25',
          code: 'IPO I',
          name: 'Itinerari Personal per a l’Ocupabilitat I (FOL)',
          color: '#3F35A3',
        },
      ],
    },
    {
      dayName: 'Divendres',
      dayShort: 'DV',
      dayIndex: 5,
      periods: [
        {
          start: '08:00',
          end: '09:00',
          code: 'VENDA TÈCNICA G2',
          name: 'Tècniques de Venda (G2)',
          color: '#E11D62',
        },
        {
          start: '09:00',
          end: '10:00',
          code: '1228-MAGatzem',
          name: 'Gestió d’un Petit Comerç / Magatzem',
          color: '#C5221F',
        },
        {
          start: '10:15',
          end: '11:15',
          code: 'IPO I',
          name: 'Itinerari Personal per a l’Ocupabilitat I (FOL)',
          color: '#4C3AB8',
        },
        {
          start: '11:15',
          end: '12:15',
          code: 'Mòdul 1234',
          name: 'Mòdul 1234 - Aplicacions Informàtiques',
          color: '#831843',
        },
        {
          start: '13:25',
          end: '14:25',
          code: 'Mòdul 1231',
          name: 'Mòdul 1231 - Màrqueting Comercial',
          color: '#B91C1C',
        },
      ],
    },
  ],
};
