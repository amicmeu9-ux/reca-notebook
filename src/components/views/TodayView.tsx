import { AlertTriangle, CheckCircle2, Sparkles } from 'lucide-react';
import type { NotebookTask, TaskProgressStatus } from '../../types/notebook';
import { getTodayISO } from '../../utils/dateUtils';
import { isTomorrowFirstThing } from '../../utils/taskPriority';
import { LiveSchedulePanel } from '../classroom/LiveSchedulePanel';
import { AntiAgendaTaskCard } from '../tasks/AntiAgendaTaskCard';

interface TodayViewProps {
  tasks: NotebookTask[];
  onSetProgress: (taskId: string, status: TaskProgressStatus) => void;
  onQuickRename: (taskId: string, title: string) => void;
  onDeleteTask: (taskId: string) => void;
  showSchedule?: boolean;
}

export function TodayView({
  tasks,
  onSetProgress,
  onQuickRename,
  onDeleteTask,
  showSchedule = true,
}: TodayViewProps) {
  const todayISO = getTodayISO();

  const tomorrowCritical = tasks.filter((t) => isTomorrowFirstThing(t, todayISO));
  const tomorrowIds = new Set(tomorrowCritical.map((t) => t.id));

  // Enfoque actual: tareas de hoy, sin fecha activas o marcadas "A medias" (excluye "Paso hoy" y hechas)
  const focusTasks = tasks.filter((t) => {
    if (t.completed || t.progressStatus === 'done' || t.progressStatus === 'skip_today') return false;
    if (tomorrowIds.has(t.id)) return false;
    if (t.progressStatus === 'half') return true;
    return !t.dueDate || t.dueDate <= todayISO;
  });

  const skippedTodayCount = tasks.filter(
    (t) => !t.completed && t.progressStatus === 'skip_today'
  ).length;

  const formattedToday = new Date().toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  return (
    <div className="space-y-6 bg-[#09090B] px-5 pb-32 pt-4 md:px-0 md:pb-0 md:pt-0">
      {/* Cabecera Hoy */}
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA]">
            {formattedToday}
          </p>
          <h1 className="font-display mt-1 text-2xl font-semibold tracking-tight text-[#FAFAFA]">
            Enfoque actual
          </h1>
        </div>
        <span className="rounded-full border border-[#27272A] bg-[#121215] px-2.5 py-1 font-mono text-xs text-[#A1A1AA]">
          {focusTasks.length + tomorrowCritical.length} activas
        </span>
      </div>

      {/* AVISO CRÍTICO EXCLUSIVO (#FF4545): Mañana a primera hora */}
      {tomorrowCritical.length > 0 && (
        <section className="space-y-2.5 rounded-2xl border border-[#FF4545]/45 bg-[#FF4545]/8 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#FF4545]">
            <AlertTriangle className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Mañana a primera hora</span>
          </div>
          <div className="space-y-2">
            {tomorrowCritical.map((task) => (
              <AntiAgendaTaskCard
                key={task.id}
                task={task}
                onSetProgress={onSetProgress}
                onQuickRename={onQuickRename}
                onDelete={onDeleteTask}
              />
            ))}
          </div>
        </section>
      )}

      {/* Tareas en enfoque hoy */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#FAFAFA]">
            <Sparkles className="h-3.5 w-3.5 text-[#A1A1AA]" strokeWidth={1.75} aria-hidden="true" />
            Para hoy y en curso
          </span>
          {skippedTodayCount > 0 && (
            <span className="font-mono text-[11px] text-[#A1A1AA]">
              {skippedTodayCount} en «Paso hoy»
            </span>
          )}
        </div>

        {focusTasks.length === 0 ? (
          <div className="flex items-center gap-3 rounded-2xl border border-[#27272A] bg-[#121215] p-5 text-xs text-[#A1A1AA]">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-[#FAFAFA]" strokeWidth={1.75} aria-hidden="true" />
            <span>Día despejado. Captura cualquier cosa por voz o en una línea cuando surja.</span>
          </div>
        ) : (
          <div className="space-y-2.5">
            {focusTasks.map((task) => (
              <AntiAgendaTaskCard
                key={task.id}
                task={task}
                onSetProgress={onSetProgress}
                onQuickRename={onQuickRename}
                onDelete={onDeleteTask}
              />
            ))}
          </div>
        )}
      </section>

      {/* Horario en vivo de Salesians 1º Comercio (en móvil dentro de Hoy) */}
      {showSchedule && <LiveSchedulePanel tasks={tasks} />}
    </div>
  );
}
