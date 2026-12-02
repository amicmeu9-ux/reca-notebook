import { AlertTriangle, ChevronDown, Clock, GraduationCap, MapPin, QrCode } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  SALESIANS_1_COMERCIO,
  detectModuleForTask,
  resolveDefaultScheduleDay,
  type DaySchedule,
} from '../../config/classroomData';
import type { NotebookTask } from '../../types/notebook';
import { formatShortDateEs, getTomorrowUrgencyInfo } from '../../utils/taskPriority';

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

export function LiveSchedulePanel({
  tasks,
  compact = false,
  isAdmin = false,
  onOpenProjector,
}: LiveSchedulePanelProps) {
  const [nowDate, setNowDate] = useState<Date>(() => new Date());
  const defaultResolution = resolveDefaultScheduleDay(nowDate);

  const [selectedDayShort, setSelectedDayShort] = useState<DaySchedule['dayShort']>(
    defaultResolution.dayShort
  );
  const [showPastToday, setShowPastToday] = useState(false);

  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const t = window.setInterval(() => setNowDate(new Date()), 30_000);
    return () => window.clearInterval(t);
  }, []);

  const nowHHMM = `${String(nowDate.getHours()).padStart(2, '0')}:${String(nowDate.getMinutes()).padStart(2, '0')}`;

  const currentDaySchedule =
    SALESIANS_1_COMERCIO.schedule.find((d) => d.dayShort === selectedDayShort) ||
    SALESIANS_1_COMERCIO.schedule[0];

  const isViewingToday =
    defaultResolution.todayShort !== null && selectedDayShort === defaultResolution.todayShort;
  const showPreviewBadge =
    defaultResolution.isPreview &&
    selectedDayShort === defaultResolution.dayShort &&
    Boolean(defaultResolution.previewLabel);

  // Determinar clase en curso (AHORA) y la inmediatamente siguiente (SIGUIENTE)
  const currentIdx = isViewingToday
    ? currentDaySchedule.periods.findIndex((p) => nowHHMM >= p.start && nowHHMM < p.end)
    : -1;

  const nextIdx = isViewingToday
    ? currentDaySchedule.periods.findIndex((p, i) => i > currentIdx && p.start > nowHHMM)
    : -1;

  // Contar clases ya terminadas hoy para ocultarlas en compacto sin cortar ninguna tarjeta
  const pastIndices = isViewingToday
    ? currentDaySchedule.periods
        .map((p, i) => (p.end <= nowHHMM ? i : -1))
        .filter((i) => i !== -1)
    : [];
  const hasUpcomingToday =
    isViewingToday && pastIndices.length > 0 && pastIndices.length < currentDaySchedule.periods.length;
  const hidePastByDefault = compact && hasUpcomingToday && !showPastToday;

  // Resetear scroll al cambiar de día para empezar siempre desde la primera tarjeta completa
  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
    setShowPastToday(false);
  }, [selectedDayShort]);

  const activeTasks = tasks.filter((t) => !t.completed);

  return (
    <section className={`rounded-2xl border border-[#27272A] bg-[#121215] ${compact ? 'p-3.5' : 'p-4'}`}>
      {/* Cabecera en castellano + icono QR discreto solo para creador */}
      <div className={`flex items-center justify-between gap-2 border-b border-[#27272A] ${compact ? 'pb-2.5' : 'pb-3'}`}>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4 shrink-0 text-[#FAFAFA]" strokeWidth={1.75} aria-hidden="true" />
            <h2 className="font-display truncate text-sm font-semibold text-[#FAFAFA]">
              Horario en vivo
            </h2>
          </div>
          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[#A1A1AA]">
            <span>Salesians · 1º Comercio · {DAY_LABELS_ES[selectedDayShort].full}</span>
            {showPreviewBadge && (
              <span className="inline-flex items-center rounded-full border border-[#27272A] bg-[#09090B] px-2 py-0.5 font-mono text-[10px] text-[#FAFAFA]/85">
                {defaultResolution.previewLabel}
              </span>
            )}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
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
      <div className={`grid grid-cols-5 gap-1.5 ${compact ? 'my-2.5' : 'my-3'}`}>
        {SALESIANS_1_COMERCIO.schedule.map((day) => {
          const selected = day.dayShort === selectedDayShort;
          return (
            <button
              key={day.dayShort}
              type="button"
              onClick={() => setSelectedDayShort(day.dayShort)}
              className={`flex flex-col items-center justify-center rounded-xl border text-xs font-semibold transition ${
                compact ? 'min-h-[36px]' : 'min-h-[42px]'
              } ${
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

      {/* Sesiones del día con separador limpio y scroll aislado (sin cortes bajo L M X J V) */}
      <div className="border-t border-[#27272A]/80 pt-2.5">
        {compact && hasUpcomingToday && (
          <button
            type="button"
            onClick={() => setShowPastToday((v) => !v)}
            className="mb-2 flex w-full items-center justify-between rounded-lg border border-[#27272A] bg-[#09090B] px-2.5 py-1.5 text-[11px] font-medium text-[#A1A1AA] transition hover:border-[#3F3F46] hover:text-[#FAFAFA]"
          >
            <span>
              {showPastToday
                ? 'Ocultar clases anteriores'
                : `Ver ${pastIndices.length === 1 ? '1 clase anterior' : `${pastIndices.length} clases anteriores`}`}
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${showPastToday ? 'rotate-180' : ''}`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </button>
        )}

        <div
          ref={listRef}
          className={`no-scrollbar relative space-y-2 ${compact ? 'max-h-[280px] overflow-y-auto pr-0.5' : ''}`}
        >
        {currentDaySchedule.periods.map((period, idx) => {
          const isNow = idx === currentIdx;
          const isNext = idx === nextIdx;
          const isPast = isViewingToday && period.end <= nowHHMM;
          if (hidePastByDefault && isPast) return null;

          const matchingTasks = activeTasks.filter(
            (t) => detectModuleForTask(t).id === period.moduleId
          );

          return (
            <div
              key={`${selectedDayShort}-${period.moduleId}-${idx}`}
              className={`rounded-xl border px-3 py-2.5 transition ${
                isNow
                  ? 'border-[#FFFFFF] bg-[#18181B]'
                  : isNext
                    ? 'border-[#3F3F46] bg-[#141418]'
                    : 'border-[#27272A] bg-[#09090B]'
              } ${isPast ? 'opacity-50' : ''}`}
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
                      {!isNow && isNext && (
                        <span className="rounded border border-[#27272A] bg-[#121215] px-1.5 py-0.5 font-mono text-[9px] font-medium uppercase text-[#FAFAFA]">
                          Siguiente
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
                    const urgency = getTomorrowUrgencyInfo(t);
                    const isCritical = Boolean(urgency?.isCoralCritical);
                    return (
                      <div
                        key={t.id}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-2 py-1 text-[11px] ${
                          isCritical
                            ? 'border-[#FF4545]/45 bg-[#FF4545]/10 text-[#FF4545]'
                            : 'border-[#27272A] bg-[#121215] text-[#FAFAFA]'
                        }`}
                      >
                        <span className="flex items-center gap-1.5 truncate font-medium">
                          {isCritical && (
                            <AlertTriangle className="h-3 w-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                          )}
                          <span className="truncate">{t.title}</span>
                        </span>
                        {t.dueDate && (
                          <span className="shrink-0 font-mono text-[10px] opacity-80">
                            {formatShortDateEs(t.dueDate)}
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
      </div>
    </section>
  );
}
