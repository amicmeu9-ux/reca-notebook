import {
  BookOpen,
  Calendar,
  CalendarPlus,
  ChevronDown,
  GraduationCap,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { ExtractedTaskDraft, NotebookTask, TaskSource } from '../../types/notebook';
import { getTodayISO } from '../../utils/dateUtils';
import { downloadTasksAsIcs } from '../../utils/icsUtils';
import { TaskCard } from '../tasks/TaskCard';

interface TasksViewProps {
  tasks: NotebookTask[];
  onToggleTask: (taskId: string) => void;
  onEditTask: (task: NotebookTask) => void;
  onDeleteTask: (taskId: string) => void;
  onAddTasks: (drafts: ExtractedTaskDraft[], source: TaskSource) => Promise<NotebookTask[]>;
  onClearCompleted: () => Promise<number>;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

export function TasksView({
  tasks,
  onToggleTask,
  onEditTask,
  onDeleteTask,
  onAddTasks,
  onClearCompleted,
  onNotify,
}: TasksViewProps) {
  const [onlyExams, setOnlyExams] = useState(false);
  const [showCompleted, setShowCompleted] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const [quickOpen, setQuickOpen] = useState(false);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickDate, setQuickDate] = useState(getTodayISO());
  const [quickIsExam, setQuickIsExam] = useState(false);

  const schoolTasks = tasks.filter((t) => t.category === 'Estudios' || t.isExam);

  const filteredTasks = schoolTasks.filter((t) => {
    if (onlyExams && !t.isExam) return false;
    if (!showCompleted && t.completed) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const hay = `${t.title} ${t.notes || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const pendingTotal = schoolTasks.filter((t) => !t.completed).length;
  const completedTotal = schoolTasks.length - pendingTotal;
  const datedPendingTasks = schoolTasks.filter((t) => !t.completed && Boolean(t.dueDate));

  const handleQuickAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    await onAddTasks(
      [
        {
          title: quickTitle.trim(),
          category: 'Estudios',
          dueDate: quickDate || null,
          dueTime: null,
          isExam: quickIsExam,
          notes: null,
        },
      ],
      'manual'
    );
    setQuickTitle('');
    setQuickIsExam(false);
    setQuickOpen(false);
  };

  const groupedByDate: Record<string, NotebookTask[]> = {};
  filteredTasks.forEach((t) => {
    const key = t.dueDate || 'Sin fecha programada';
    if (!groupedByDate[key]) groupedByDate[key] = [];
    groupedByDate[key].push(t);
  });

  const sortedDates = Object.keys(groupedByDate).sort((a, b) => {
    if (a === 'Sin fecha programada') return 1;
    if (b === 'Sin fecha programada') return -1;
    return a.localeCompare(b);
  });

  const formatHeaderDate = (dateStr: string) => {
    if (dateStr === 'Sin fecha programada') return 'Sin fecha programada';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="space-y-5 bg-[#09090B] px-5 pb-32 pt-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-[26px] font-bold leading-tight tracking-[-0.025em] text-[#FFFFFF]">
            Escuela
          </h1>
          <p className="mt-1 text-xs text-[#9CA3AF]">
            {pendingTotal} {pendingTotal === 1 ? 'pendiente' : 'pendientes'} · 1r Comerç
          </p>
        </div>

        {/* Botón de acción primaria en listas: blanco #FFFFFF con texto negro #09090B */}
        <button
          type="button"
          onClick={() => setQuickOpen((v) => !v)}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#FFFFFF] px-4 py-1.5 text-xs font-semibold text-[#09090B] transition hover:bg-[#E4E4E7] active:scale-95"
        >
          <Plus className="h-3.5 w-3.5 stroke-[2.4]" aria-hidden="true" />
          Añadir
        </button>
      </div>

      {/* Tarjeta de contexto */}
      <div className="flex items-center gap-3 rounded-2xl border border-[#27272A] bg-[#121215] p-3.5">
        <div className="rounded-xl border border-[#27272A] bg-[#09090B] p-2 text-[#D4D4D8]">
          <BookOpen className="h-4 w-4" />
        </div>
        <p className="text-xs leading-relaxed text-[#9CA3AF]">
          Exámenes, entregas y tareas del ciclo vinculados con tu <span className="font-medium text-[#FFFFFF]">Aula</span>.
        </p>
      </div>

      {/* Formulario rápido */}
      {quickOpen && (
        <form
          onSubmit={handleQuickAdd}
          className="space-y-3 rounded-2xl border border-[#27272A] bg-[#121215] p-4"
        >
          <input
            type="text"
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder="Ej: Examen parcial de 1229-Compres"
            autoFocus
            className="w-full rounded-xl border border-[#27272A] bg-[#09090B] px-3.5 py-2.5 text-sm text-[#FFFFFF] placeholder:text-[#71717A] focus:border-[#FFFFFF] focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={quickDate}
              onChange={(e) => setQuickDate(e.target.value)}
              className="rounded-xl border border-[#27272A] bg-[#09090B] px-2.5 py-1.5 text-xs text-[#FFFFFF] [color-scheme:dark] focus:border-[#FFFFFF] focus:outline-none"
            />
            <label className="ml-1 flex cursor-pointer items-center gap-2 text-xs text-[#D4D4D8]">
              <input
                type="checkbox"
                checked={quickIsExam}
                onChange={(e) => setQuickIsExam(e.target.checked)}
                className="accent-[#FFFFFF]"
              />
              Es examen
            </label>
            <div className="ml-auto flex gap-2">
              <button
                type="button"
                onClick={() => setQuickOpen(false)}
                className="rounded-xl px-3 py-1.5 text-xs font-medium text-[#9CA3AF] hover:text-[#FFFFFF]"
              >
                Cerrar
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#FFFFFF] px-4 py-1.5 text-xs font-semibold text-[#09090B] transition hover:bg-[#E4E4E7]"
              >
                Guardar
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Búsqueda y filtros */}
      <div className="space-y-3">
        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 stroke-[1.7] text-[#71717A]"
          />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar examen, módulo o entrega..."
            className="w-full rounded-xl border border-[#27272A] bg-[#121215] py-2.5 pl-10 pr-4 text-xs text-[#FFFFFF] placeholder:text-[#71717A] focus:border-[#FFFFFF] focus:outline-none"
          />
        </div>

        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1 text-xs">
          <button
            type="button"
            onClick={() => setOnlyExams((v) => !v)}
            className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
              onlyExams
                ? 'border-[#FFFFFF] bg-[#FFFFFF] text-[#09090B]'
                : 'border-[#27272A] bg-[#121215] text-[#9CA3AF] hover:text-[#FFFFFF]'
            }`}
          >
            <GraduationCap className="h-3.5 w-3.5 stroke-[1.7]" aria-hidden="true" />
            Solo exámenes
          </button>

          <button
            type="button"
            onClick={() => setShowCompleted((v) => !v)}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
              showCompleted
                ? 'border-[#3F3F46] bg-[#18181B] text-[#FFFFFF]'
                : 'border-[#27272A] bg-[#121215] text-[#9CA3AF] hover:text-[#FFFFFF]'
            }`}
          >
            {showCompleted ? 'Ocultar hechas' : 'Ver hechas'}
          </button>

          {datedPendingTasks.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const count = downloadTasksAsIcs(datedPendingTasks, 'reca-escuela.ics');
                if (count > 0) {
                  onNotify(`Exportadas ${count} tareas escolares a calendario (.ics).`, 'success');
                }
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#27272A] bg-[#121215] px-3 py-1.5 text-xs font-medium text-[#9CA3AF] hover:text-[#FFFFFF]"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              Exportar .ics
            </button>
          )}

          {completedTotal > 0 && (
            <button
              type="button"
              onClick={() => void onClearCompleted()}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#27272A] bg-[#121215] px-3 py-1.5 text-xs font-medium text-[#9CA3AF] hover:text-[#FFFFFF]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Limpiar ({completedTotal})
            </button>
          )}
        </div>
      </div>

      {/* Lista agrupada por fecha */}
      <div className="space-y-4">
        {sortedDates.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#27272A] bg-[#121215] p-8 text-center text-xs text-[#9CA3AF]">
            Sin exámenes ni entregas pendientes. Dicta una nota desde Grabar.
          </div>
        ) : (
          sortedDates.map((dateKey) => {
            const dayTasks = groupedByDate[dateKey];
            const isCollapsed = collapsed[dateKey];

            return (
              <section key={dateKey} className="space-y-2">
                <button
                  type="button"
                  onClick={() => setCollapsed((prev) => ({ ...prev, [dateKey]: !prev[dateKey] }))}
                  className="flex w-full items-center justify-between rounded-xl border border-[#27272A] bg-[#121215] px-3 py-2 text-left transition hover:border-[#3F3F46]"
                >
                  <div className="flex items-center gap-2">
                    <Calendar className="h-3.5 w-3.5 text-[#A1A1AA]" />
                    <span className="text-xs font-semibold capitalize text-[#FFFFFF]">
                      {formatHeaderDate(dateKey)}
                    </span>
                    <span className="rounded-full border border-[#27272A] bg-[#09090B] px-2 py-0.5 font-mono text-[10px] text-[#9CA3AF]">
                      {dayTasks.length}
                    </span>
                  </div>

                  <ChevronDown
                    className={`h-3.5 w-3.5 text-[#71717A] transition-transform ${isCollapsed ? '-rotate-90' : ''}`}
                  />
                </button>

                {!isCollapsed && (
                  <div className="space-y-2">
                    {dayTasks.map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        hideCategoryLabel={false}
                        onToggle={onToggleTask}
                        onEdit={onEditTask}
                        onDelete={onDeleteTask}
                      />
                    ))}
                  </div>
                )}
              </section>
            );
          })
        )}
      </div>
    </div>
  );
}
