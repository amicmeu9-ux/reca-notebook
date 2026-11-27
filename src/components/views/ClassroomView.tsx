import { useState } from 'react';
import {
  Clock,
  GraduationCap,
  Sparkles,
  School,
  CheckCircle2,
} from 'lucide-react';
import { SALESIANS_1_COMERCIO } from '../../config/classroomData';
import type { NotebookTask } from '../../types/notebook';

interface ClassroomViewProps {
  tasks: NotebookTask[];
  onNavigateTab: (index: number) => void;
  onQuickTaskForSubject?: (subjectName: string) => void;
}

export function ClassroomView({
  tasks,
  onNavigateTab,
}: ClassroomViewProps) {
  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(() => {
    const jsDay = new Date().getDay(); // 0 domingo, 1 lunes... 6 sabado
    if (jsDay >= 1 && jsDay <= 5) return jsDay;
    return 1; // Por defecto lunes
  });

  const activeGroup = SALESIANS_1_COMERCIO;
  const currentDaySchedule = activeGroup.schedule.find((s) => s.dayIndex === selectedDayIndex) || activeGroup.schedule[0];

  // Identificar qué clase toca en este momento si es hoy
  const now = new Date();
  const currentDayOfWeek = now.getDay();
  const isTodaySelected = currentDayOfWeek === selectedDayIndex;
  const currentTimeString = now.toTimeString().slice(0, 5); // "HH:MM"

  const activeCurrentPeriod = isTodaySelected
    ? currentDaySchedule.periods.find((p) => currentTimeString >= p.start && currentTimeString < p.end)
    : null;

  // Filtrar exámenes y tareas que coincidan con materias de este ciclo
  const classTasks = tasks.filter((t) => !t.completed);

  return (
    <div className="space-y-6 px-5 pb-28 pt-4">
      {/* Header del Aula */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-pink-500/30 bg-pink-500/10 px-2.5 py-0.5 text-[11px] font-medium text-pink-400">
            <School className="h-3 w-3" />
            {activeGroup.institute} · {activeGroup.cycle}
          </div>
          <h1 className="mt-1.5 font-display text-[26px] font-medium leading-tight tracking-[-0.025em] text-[#F5F5F7]">
            Aula: {activeGroup.shortName}
          </h1>
          <p className="mt-0.5 text-[13px] font-normal text-[#8E8E93]">
            {activeGroup.name}
          </p>
        </div>

        <div className="flex flex-col items-end">
          <span className="rounded-xl border border-white/10 bg-[#161618] px-3 py-1.5 text-xs font-medium text-[#F5F5F7] shadow-sm">
            1r Curs
          </span>
        </div>
      </div>

      {/* Clase actual / siguiente en directo */}
      {isTodaySelected && activeCurrentPeriod ? (
        <div className="relative overflow-hidden rounded-2xl border border-pink-500/40 bg-gradient-to-r from-pink-950/40 via-[#1C1824] to-[#161618] p-4.5 shadow-lg">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-pink-400">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-pink-400 opacity-75"></span>
                <span className="relative inline-flex h-2 w-2 rounded-full bg-pink-500"></span>
              </span>
              En curs ara mateix ({activeCurrentPeriod.start} - {activeCurrentPeriod.end})
            </span>
            <span className="text-[11px] font-mono text-[#8E8E93]">Aula Salesians</span>
          </div>
          <div className="mt-2">
            <h2 className="text-[18px] font-semibold text-[#F5F5F7]">
              {activeCurrentPeriod.code}
            </h2>
            <p className="text-[13px] text-[#A1A1AA]">{activeCurrentPeriod.name}</p>
          </div>
        </div>
      ) : null}

      {/* Selector de días de la semana (Lunes a Viernes) */}
      <div className="flex items-center justify-between gap-1.5 rounded-2xl border border-white/5 bg-[#161618]/80 p-1.5 backdrop-blur-md">
        {activeGroup.schedule.map((day) => {
          const isSelected = day.dayIndex === selectedDayIndex;
          const isCurrentToday = day.dayIndex === currentDayOfWeek;

          return (
            <button
              key={day.dayIndex}
              type="button"
              onClick={() => setSelectedDayIndex(day.dayIndex)}
              className={`relative flex flex-1 flex-col items-center justify-center rounded-xl py-2 text-xs font-medium transition-all duration-200 ${
                isSelected
                  ? 'bg-pink-600 text-white shadow-md shadow-pink-600/30'
                  : 'text-[#8E8E93] hover:bg-white/5 hover:text-[#F5F5F7]'
              }`}
            >
              <span className="font-bold text-[13px]">{day.dayShort}</span>
              <span className="text-[10px] opacity-80">{day.dayName.slice(0, 3)}</span>
              {isCurrentToday && !isSelected && (
                <span className="absolute bottom-1 h-1 w-1 rounded-full bg-pink-400" />
              )}
            </button>
          );
        })}
      </div>

      {/* Lista del horario del día seleccionado */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-pink-400" />
            <h2 className="text-[15px] font-medium text-[#F5F5F7]">
              Horari de {currentDaySchedule.dayName}
            </h2>
          </div>
          <span className="text-xs text-[#8E8E93]">
            {currentDaySchedule.periods.length} sessions
          </span>
        </div>

        <div className="space-y-2">
          {currentDaySchedule.periods.map((period, idx) => {
            const isLive =
              isTodaySelected &&
              currentTimeString >= period.start &&
              currentTimeString < period.end;

            return (
              <div
                key={`${period.code}-${idx}`}
                className={`relative flex items-center justify-between rounded-xl border p-3.5 transition ${
                  isLive
                    ? 'border-pink-500/50 bg-pink-500/10 shadow-[0_0_15px_rgba(236,72,153,0.15)]'
                    : 'border-white/[0.07] bg-[#161618] hover:border-white/15'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  {/* Etiqueta de hora */}
                  <div className="flex flex-col items-center justify-center rounded-lg bg-[#242428] px-2 py-1 text-center font-mono text-[11px] text-[#A1A1AA]">
                    <span className="font-semibold text-white">{period.start}</span>
                    <span className="text-[9px] opacity-70">{period.end}</span>
                  </div>

                  {/* Nombre y código de la materia */}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-block h-2 w-2 rounded-full"
                        style={{ backgroundColor: period.color }}
                      />
                      <h3 className="truncate text-[14px] font-semibold text-[#F5F5F7]">
                        {period.code}
                      </h3>
                      {isLive && (
                        <span className="rounded bg-pink-500/20 px-1.5 py-0.2 text-[10px] font-medium text-pink-300">
                          Ara
                        </span>
                      )}
                    </div>
                    <p className="truncate text-[12px] text-[#8E8E93]">
                      {period.name}
                    </p>
                  </div>
                </div>

                {/* Tag de acción rápida */}
                <button
                  type="button"
                  onClick={() => onNavigateTab(2)} // Ir a grabar
                  title="Anotar feina d'aquesta matèria"
                  className="ml-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/5 bg-[#202024] text-[#8E8E93] transition hover:border-pink-500/40 hover:bg-pink-500/10 hover:text-pink-400"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Resumen de exámenes o entregas de ciclo */}
      <div className="rounded-2xl border border-white/10 bg-[#161618] p-4.5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4 text-pink-400" />
            <h3 className="text-[14px] font-semibold text-[#F5F5F7]">
              Tasques i Exàmens del Curs
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab(1)} // Ver todas las tareas
            className="text-xs text-pink-400 hover:underline"
          >
            Veure totes
          </button>
        </div>

        {classTasks.length === 0 ? (
          <div className="py-4 text-center">
            <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-400/80 mb-1" />
            <p className="text-[13px] font-medium text-[#F5F5F7]">Cap tasca pendent!</p>
            <p className="text-xs text-[#8E8E93]">Tot al dia a 1r de Comerç.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {classTasks.slice(0, 3).map((task) => (
              <div
                key={task.id}
                className="flex items-center justify-between rounded-lg bg-[#202024] p-2.5 text-xs"
              >
                <div className="flex items-center gap-2 truncate">
                  {task.isExam && (
                    <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-400">
                      EXAMEN
                    </span>
                  )}
                  <span className="truncate font-medium text-[#F5F5F7]">{task.title}</span>
                </div>
                <span className="shrink-0 font-mono text-[11px] text-[#8E8E93]">
                  {task.dueDate || 'Sense data'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Info sobre ampliación a más ciclos */}
      <div className="rounded-2xl border border-white/5 bg-[#121214] p-4 text-center">
        <p className="text-xs text-[#8E8E93]">
          💡 <strong className="text-[#F5F5F7]">Versió pilot Salesians</strong>: configurat per defecte a 1r de Comerç. Properament disponible per a la resta de cicles i cursos del centre.
        </p>
      </div>
    </div>
  );
}
