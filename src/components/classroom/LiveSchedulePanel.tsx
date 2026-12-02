import { AlertTriangle, Clock, GraduationCap, MapPin, QrCode } from 'lucide-react';
import { useState } from 'react';
import { SALESIANS_1_COMERCIO, type DaySchedule } from '../../config/classroomData';
import type { NotebookTask } from '../../types/notebook';
import { isTomorrowFirstThing } from '../../utils/taskPriority';

interface LiveSchedulePanelProps {
  tasks: NotebookTask[];
  compact?: boolean;
  isAdmin?: boolean;
  onOpenProjector?: () => void;
}

const DAY_LABELS_ES: Record<DaySchedule['dayShort'], { short: string; full: string }> = {
  DL: { short: 'L', full: 'Lunes' },
  DT: { short: 'M', full: 'Martes' },
  DM: { short: 'X', full: 'Miércoles' },
  DJ: { short: 'J', full: 'Jueves' },
  DV: { short: 'V', full: 'Viernes' },
};

function getCurrentTimeHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function LiveSchedulePanel({
  tasks,
  compact = false,
  isAdmin = false,
  onOpenProjector,
}: LiveSchedulePanelProps) {
  const todayJs = new Date().getDay();
  const defaultShort: DaySchedule['dayShort'] =
    todayJs === 1
      ? 'DL'
      : todayJs === 2
        ? 'DT'
        : todayJs === 3
          ? 'DM'
          : todayJs === 4
            ? 'DJ'
            : todayJs === 5
              ? 'DV'
              : 'DL';

  const [selectedDayShort, setSelectedDayShort] = useState<DaySchedule['dayShort']>(defaultShort);

  const currentDaySchedule =
    SALESIANS_1_COMERCIO.schedule.find((d) => d.dayShort === selectedDayShort) ||
    SALESIANS_1_COMERCIO.schedule[0];

  const isViewingToday = selectedDayShort === defaultShort && todayJs >= 1 && todayJs <= 5;
  const nowHHMM = getCurrentTimeHHMM();

  const activeTasks = tasks.filter((t) => !t.completed);

  return (
    <section className="rounded-2xl border border-[#27272A] bg-[#121215] p-4">
      {/* Cabecera en castellano unificado + icono QR discreto solo para creador */}
      <div className="flex items-center justify-between gap-2 border-b border-[#27272A] pb-3">
        <div>
          <div className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4 text-[#FAFAFA]" strokeWidth={1.75} aria-hidden="true" />
            <h2 className="font-display text-sm font-semibold text-[#FAFAFA]">
              Horario en vivo
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[#A1A1AA]">
            Salesians · 1º Comercio · {DAY_LABELS_ES[selectedDayShort].full}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[#27272A] bg-[#09090B] px-2.5 py-1 font-mono text-[11px] text-[#A1A1AA]">
            <MapPin className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
            Aula Comercio
          </span>

          {isAdmin && onOpenProjector && (
            <button
              type="button"
              onClick={onOpenProjector}
              title="Proyector QR de clase"
              aria-label="Abrir Proyector QR de clase"
              className="flex h-7 w-7 items-center justify-center rounded-full border border-[#27272A] bg-[#09090B] text-[#A1A1AA] transition hover:border-[#3F3F46] hover:text-[#FAFAFA] active:scale-95"
            >
              <QrCode className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Selector semanal L · M · X · J · V */}
      <div className="my-3 grid grid-cols-5 gap-1.5">
        {SALESIANS_1_COMERCIO.schedule.map((day) => {
          const selected = day.dayShort === selectedDayShort;
          return (
            <button
              key={day.dayShort}
              type="button"
              onClick={() => setSelectedDayShort(day.dayShort)}
              className={`flex min-h-[42px] flex-col items-center justify-center rounded-xl border text-xs font-semibold transition ${
                selected
                  ? 'border-[#FFFFFF] bg-[#FFFFFF] text-[#09090B]'
                  : 'border-[#27272A] bg-[#09090B] text-[#A1A1AA] hover:border-[#3F3F46] hover:text-[#FAFAFA]'
              }`}
            >
              <span>{DAY_LABELS_ES[day.dayShort].short}</span>
              <span
                className={`font-mono text-[10px] ${
                  selected ? 'text-[#09090B]/70' : 'text-[#A1A1AA]/70'
                }`}
              >
                {day.periods.length}h
              </span>
            </button>
          );
        })}
      </div>

      {/* Sesiones del día */}
      <div className={`space-y-2 ${compact ? 'max-h-[340px] overflow-y-auto pr-0.5' : ''}`}>
        {currentDaySchedule.periods.map((period, idx) => {
          const isNow = isViewingToday && nowHHMM >= period.start && nowHHMM < period.end;
          const matchingTasks = activeTasks.filter(
            (t) =>
              t.title.toLowerCase().includes(period.code.toLowerCase()) ||
              t.title.toLowerCase().includes(period.name.toLowerCase())
          );

          return (
            <div
              key={`${selectedDayShort}-${period.code}-${idx}`}
              className={`rounded-xl border px-3 py-2.5 transition ${
                isNow
                  ? 'border-[#FFFFFF] bg-[#18181B]'
                  : 'border-[#27272A] bg-[#09090B]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-start gap-2.5">
                  <span
                    aria-hidden="true"
                    className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: period.color }}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-xs font-semibold text-[#FAFAFA]">
                        {period.code}
                      </span>
                      {isNow && (
                        <span className="rounded bg-[#FFFFFF] px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase text-[#09090B]">
                          Ahora
                        </span>
                      )}
                    </div>
                    <p className="truncate text-[11px] text-[#A1A1AA]">{period.name}</p>
                  </div>
                </div>

                <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] text-[#A1A1AA]">
                  <Clock className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                  {period.start}–{period.end}
                </span>
              </div>

              {matchingTasks.length > 0 && (
                <div className="mt-2 space-y-1 border-t border-[#27272A] pt-2">
                  {matchingTasks.map((t) => {
                    const critical = isTomorrowFirstThing(t);
                    return (
                      <div
                        key={t.id}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-2 py-1 text-[11px] ${
                          critical
                            ? 'border-[#FF4545]/45 bg-[#FF4545]/10 text-[#FF4545]'
                            : 'border-[#27272A] bg-[#121215] text-[#FAFAFA]'
                        }`}
                      >
                        <span className="flex items-center gap-1.5 truncate font-medium">
                          {critical && (
                            <AlertTriangle className="h-3 w-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                          )}
                          <span className="truncate">{t.title}</span>
                        </span>
                        {t.dueDate && (
                          <span className="shrink-0 font-mono text-[10px] opacity-80">
                            {t.dueDate}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
