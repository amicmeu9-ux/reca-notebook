import { useState } from 'react';
import {
  MapPin,
  Clock,
  AlertCircle,
  GraduationCap,
} from 'lucide-react';
import { SALESIANS_1_COMERCIO, type DaySchedule } from '../../config/classroomData';
import type { NotebookTask } from '../../types/notebook';

interface ClassroomViewProps {
  tasks: NotebookTask[];
}

export function ClassroomView({ tasks }: ClassroomViewProps) {
  const today = new Date().getDay();
  const defaultShort: 'DL' | 'DT' | 'DM' | 'DJ' | 'DV' =
    today === 1 ? 'DL' :
    today === 2 ? 'DT' :
    today === 3 ? 'DM' :
    today === 4 ? 'DJ' :
    today === 5 ? 'DV' : 'DL';

  const [selectedDayShort, setSelectedDayShort] = useState<'DL' | 'DT' | 'DM' | 'DJ' | 'DV'>(defaultShort);

  const currentDaySchedule: DaySchedule =
    SALESIANS_1_COMERCIO.schedule.find((d) => d.dayShort === selectedDayShort) ||
    SALESIANS_1_COMERCIO.schedule[0];

  const studyTasks = tasks.filter(
    (t) =>
      !t.completed &&
      (t.category === 'Estudios' ||
        t.isExam ||
        t.title.toLowerCase().includes('examen') ||
        t.title.toLowerCase().includes('entrega'))
  );

  return (
    <div className="flex min-h-full flex-col bg-[#09090B] px-4 pb-32 pt-4 text-[#F5F5F7] select-none">
      {/* Header Institución & Ciclo */}
      <div className="flex items-center justify-between border-b border-[#27272A] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display flex items-center gap-2 text-xl font-bold tracking-tight text-[#FFFFFF]">
              <span>{SALESIANS_1_COMERCIO.institute}</span>
              <span className="rounded-full border border-[#27272A] bg-[#121215] px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider text-[#D4D4D8]">
                {SALESIANS_1_COMERCIO.shortName}
              </span>
            </h1>
          </div>
          <p className="mt-0.5 text-xs text-[#9CA3AF]">{SALESIANS_1_COMERCIO.name}</p>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-[#27272A] bg-[#121215] px-2.5 py-1.5 text-xs font-medium text-[#D4D4D8]">
          <MapPin className="h-3.5 w-3.5 text-[#A1A1AA]" />
          <span>Aula Comerç</span>
        </div>
      </div>

      {/* Selector de Días: DL, DT, DM, DJ, DV */}
      <div className="my-4">
        <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
          <span>Horari Setmanal</span>
          <span className="font-mono text-[#FFFFFF]">{currentDaySchedule.dayName}</span>
        </div>
        <div className="grid grid-cols-5 gap-2">
          {SALESIANS_1_COMERCIO.schedule.map((day) => {
            const isSelected = selectedDayShort === day.dayShort;
            return (
              <button
                key={day.dayShort}
                type="button"
                onClick={() => setSelectedDayShort(day.dayShort)}
                className={`flex flex-col items-center rounded-2xl border px-1 py-2.5 transition-all duration-150 ${
                  isSelected
                    ? 'border-[#FFFFFF] bg-[#FFFFFF] text-[#09090B]'
                    : 'border-[#27272A] bg-[#121215] text-[#D4D4D8] hover:border-[#3F3F46]'
                }`}
              >
                <span className="text-sm font-bold tracking-wide">{day.dayShort}</span>
                <span
                  className={`mt-0.5 text-[10px] ${
                    isSelected ? 'font-semibold text-[#09090B]/70' : 'text-[#9CA3AF]'
                  }`}
                >
                  {day.periods.length}h
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Lista de Clases del Día Seleccionado */}
      <div className="flex-1 space-y-2.5">
        <div className="flex items-center justify-between px-1 text-xs text-[#9CA3AF]">
          <span className="flex items-center gap-1.5 font-medium">
            <Clock className="h-3.5 w-3.5 text-[#A1A1AA]" />
            Sessions de {currentDaySchedule.dayName}
          </span>
          <span className="text-[11px]">{currentDaySchedule.periods.length} matèries</span>
        </div>

        {currentDaySchedule.periods.map((period, idx) => {
          const matchingTasks = studyTasks.filter(
            (t) =>
              t.title.toLowerCase().includes(period.code.toLowerCase()) ||
              t.title.toLowerCase().includes(period.name.toLowerCase())
          );

          return (
            <div
              key={`${selectedDayShort}-${period.code}-${idx}`}
              className="group relative rounded-2xl border border-[#27272A] bg-[#121215] p-3.5 transition-colors hover:border-[#3F3F46]"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-3">
                  {/* Punto con el color específico de la asignatura */}
                  <div
                    className="mt-1 h-3.5 w-3.5 shrink-0 rounded-full"
                    style={{ backgroundColor: period.color }}
                  />
                  <div>
                    <h3 className="text-sm font-semibold text-[#FFFFFF]">{period.code}</h3>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-[#9CA3AF]">
                      <span>{period.name}</span>
                      {period.classroom && (
                        <span className="flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-[#71717A]" />
                          {period.classroom}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1 rounded-lg border border-[#27272A] bg-[#09090B] px-2 py-1 font-mono text-xs font-medium text-[#D4D4D8]">
                  <Clock className="h-3 w-3 text-[#A1A1AA]" />
                  <span>
                    {period.start} - {period.end}
                  </span>
                </div>
              </div>

              {/* Alerta urgente de exámenes / entregas de esta materia (#FF4545 reservado a alertas urgentes) */}
              {matchingTasks.length > 0 && (
                <div className="mt-3 space-y-1.5 border-t border-[#27272A] pt-2.5">
                  {matchingTasks.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded-xl border border-[#FF4545]/35 bg-[#FF4545]/10 px-2.5 py-1.5 text-xs text-[#FFFFFF]"
                    >
                      <div className="flex items-center gap-1.5">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#FF4545]" />
                        <span className="font-medium">{t.title}</span>
                      </div>
                      {t.dueDate && (
                        <span className="rounded bg-[#FF4545]/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#FF4545]">
                          {t.dueDate}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {currentDaySchedule.periods.length === 0 && (
          <div className="rounded-2xl border border-dashed border-[#27272A] bg-[#121215] p-8 text-center text-xs text-[#9CA3AF]">
            No hi ha classes programades per a aquest dia.
          </div>
        )}
      </div>

      {/* Info complementaria */}
      <div className="mt-6 rounded-2xl border border-[#27272A] bg-[#121215] p-4">
        <div className="mb-1.5 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#FFFFFF]">
            <GraduationCap className="h-4 w-4 text-[#A1A1AA]" />
            <span>Salesians Sarrià</span>
          </div>
          <span className="font-mono text-[11px] font-medium text-[#9CA3AF]">1r Comerç</span>
        </div>
        <p className="text-xs leading-relaxed text-[#9CA3AF]">
          Horari oficial de 1r de Comerç. Dicta exàmens o entregues des de Grabar i apareixeran vinculats aquí.
        </p>
      </div>
    </div>
  );
}
