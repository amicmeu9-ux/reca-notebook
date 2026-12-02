import { Check, CheckCircle2, Plus, RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getTodayUniqueModules, type ModuleId } from '../../config/classroomData';
import type { NotebookTask, TaskProgressStatus } from '../../types/notebook';
import { getTodayISO } from '../../utils/dateUtils';
import { getTomorrowUrgencyInfo } from '../../utils/taskPriority';
import { LiveSchedulePanel } from '../classroom/LiveSchedulePanel';
import { AntiAgendaTaskCard } from '../tasks/AntiAgendaTaskCard';

const EXIT_CHECK_DISMISS_KEY = 'reca_exit_check_done_date';

interface TodayViewProps {
  tasks: NotebookTask[];
  hasDemoTasks?: boolean;
  onClearDemoTasks?: () => void;
  onSetProgress: (taskId: string, status: TaskProgressStatus) => void;
  onChangeModule: (taskId: string, moduleId: ModuleId) => void;
  onChangeDate: (taskId: string, dueDate: string | null) => void;
  onQuickHalfFinished: (moduleId: ModuleId) => void;
  onQuickRename: (taskId: string, title: string) => void;
  onShareTask: (task: NotebookTask) => void;
  onDeleteTask: (taskId: string) => void;
  showSchedule?: boolean;
  isAdmin?: boolean;
  onOpenProjector?: () => void;
}

export function TodayView({
  tasks,
  hasDemoTasks = false,
  onClearDemoTasks,
  onSetProgress,
  onChangeModule,
  onChangeDate,
  onQuickHalfFinished,
  onQuickRename,
  onShareTask,
  onDeleteTask,
  showSchedule = true,
  isAdmin = false,
  onOpenProjector,
}: TodayViewProps) {
  const todayISO = getTodayISO();
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [exitCheckDone, setExitCheckDone] = useState<boolean>(() => {
    try {
      return localStorage.getItem(EXIT_CHECK_DISMISS_KEY) === todayISO;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const t = window.setInterval(() => setNowTick(Date.now()), 60_000);
    return () => window.clearInterval(t);
  }, []);

  // Tarjetas de mañana prioritarias (solo primera hora o exámenes mañana, renderizadas directamente sin doble caja)
  const tomorrowPriority = tasks.filter((t) => {
    const info = getTomorrowUrgencyInfo(t, todayISO);
    return Boolean(info?.isCoralCritical) && t.progressStatus !== 'skip_today';
  });
  const tomorrowIds = new Set(tomorrowPriority.map((t) => t.id));

  // Foco inmediato de hoy (excluye "Paso hoy" porque ya se movió a mañana)
  const focusTasks = tasks.filter((t) => {
    if (t.completed || t.progressStatus === 'done' || t.progressStatus === 'skip_today') return false;
    if (tomorrowIds.has(t.id)) return false;
    return !t.dueDate || t.dueDate <= todayISO;
  });

  const todayModules = getTodayUniqueModules(new Date(nowTick));

  const handleAllUpToDate = () => {
    setExitCheckDone(true);
    try {
      localStorage.setItem(EXIT_CHECK_DISMISS_KEY, todayISO);
    } catch {
      // ignore
    }
  };

  const formattedToday = new Date().toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const activeCount = focusTasks.length + tomorrowPriority.length;

  return (
    <div className="space-y-5 bg-[#09090B] px-5 pb-32 pt-4 md:px-0 md:pb-0 md:pt-0">
      {/* Barra compacta y discreta de 1 sola línea para borrar datos de ejemplo */}
      {hasDemoTasks && onClearDemoTasks && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#27272A]/80 bg-[#121215]/70 px-3 py-1.5">
          <span className="truncate text-[11px] text-[#A1A1AA]">
            Tareas de ejemplo activas
          </span>
          <button
            type="button"
            onClick={onClearDemoTasks}
            title="Empezar de cero (borrar ejemplos)"
            className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 text-[11px] font-medium text-zinc-200 transition hover:bg-zinc-800 active:scale-95"
          >
            <RotateCcw className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
            <span>Empezar de cero</span>
          </button>
        </div>
      )}

      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA]">
            {formattedToday}
          </p>
          <h1 className="font-display mt-1 text-2xl font-semibold tracking-tight text-[#FAFAFA]">
            Hoy
          </h1>
        </div>
        <span className="rounded-full border border-[#27272A] bg-[#121215] px-2.5 py-1 font-mono text-xs text-[#A1A1AA]">
          {activeCount === 1 ? '1 activa' : `${activeCount} activas`}
        </span>
      </div>

      {/* Tarjetas de prioridad de mañana + foco de hoy (sin caja roja envolvente duplicada) */}
      <section className="space-y-2.5">
        {tomorrowPriority.map((task) => (
          <AntiAgendaTaskCard
            key={task.id}
            task={task}
            onSetProgress={onSetProgress}
            onChangeModule={onChangeModule}
            onChangeDate={onChangeDate}
            onQuickRename={onQuickRename}
            onShare={onShareTask}
            onDelete={onDeleteTask}
          />
        ))}

        {focusTasks.map((task) => (
          <AntiAgendaTaskCard
            key={task.id}
            task={task}
            onSetProgress={onSetProgress}
            onChangeModule={onChangeModule}
            onChangeDate={onChangeDate}
            onQuickRename={onQuickRename}
            onShare={onShareTask}
            onDelete={onDeleteTask}
          />
        ))}

        {tomorrowPriority.length === 0 && focusTasks.length === 0 && (
          <div className="flex items-center gap-3 rounded-2xl border border-[#27272A] bg-[#121215] p-4 text-xs text-[#A1A1AA]">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FAFAFA]" strokeWidth={1.75} aria-hidden="true" />
            <span>Sin pendientes inmediatos para hoy.</span>
          </div>
        )}
      </section>

      {/* Check rápido de salida de clase: 1 clic por asignatura cursada hoy */}
      {!exitCheckDone && todayModules.length > 0 && (
        <section className="rounded-2xl border border-[#27272A] bg-[#121215] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold text-[#FAFAFA]">
              ¿Te quedó algo a medias hoy?
            </h2>
            <button
              type="button"
              onClick={handleAllUpToDate}
              className="inline-flex h-7 items-center gap-1 rounded-full bg-[#FFFFFF] px-2.5 text-[11px] font-semibold text-[#09090B] transition hover:bg-[#E4E4E7] active:scale-95"
            >
              <Check className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
              <span>Todo al día</span>
            </button>
          </div>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {todayModules.map((mod) => (
              <button
                key={mod.id}
                type="button"
                onClick={() => onQuickHalfFinished(mod.id)}
                className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-[#27272A] bg-[#09090B] px-3 text-xs font-medium text-[#FAFAFA] transition hover:border-[#3F3F46] active:scale-95"
              >
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: mod.color }}
                />
                <span>{mod.label}</span>
                <Plus className="h-3 w-3 text-[#A1A1AA]" strokeWidth={1.75} aria-hidden="true" />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Horario del día en vivo (en móvil dentro de Hoy) */}
      {showSchedule && (
        <LiveSchedulePanel
          tasks={tasks}
          isAdmin={isAdmin}
          onOpenProjector={onOpenProjector}
        />
      )}
    </div>
  );
}
