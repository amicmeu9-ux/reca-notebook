import { CalendarPlus, ChevronDown, GraduationCap, Plus, Search, Trash2, User, School, Calendar } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { CATEGORIES } from '../../config/brand';
import type { ExtractedTaskDraft, NotebookTask, TaskCategory, TaskSource } from '../../types/notebook';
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

type ScheduleMode = 'escuela' | 'personal';

export function TasksView({
  tasks,
  onToggleTask,
  onEditTask,
  onDeleteTask,
  onAddTasks,
  onClearCompleted,
  onNotify,
}: TasksViewProps) {
  // Selector principal: Horario de la escuela vs Horario personal
  const [scheduleMode, setScheduleMode] = useState<ScheduleMode>('escuela');

  const [onlyExams, setOnlyExams] = useState(false);
  const [showCompleted, setShowCompleted] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({
    Estudios: false,
    Casa: false,
    Personal: false,
  });

  const [quickOpen, setQuickOpen] = useState(false);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickCategory, setQuickCategory] = useState<TaskCategory>('Estudios');
  const [quickDate, setQuickDate] = useState(getTodayISO());
  const [quickIsExam, setQuickIsExam] = useState(false);

  const handleQuickAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    await onAddTasks(
      [
        {
          title: quickTitle.trim(),
          category: quickCategory,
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

  // Filtrar según el modo (Escuela = Estudios / Exámenes; Personal = Casa, Personal, Médico, citas)
  const modeFilteredTasks = tasks.filter((t) => {
    if (scheduleMode === 'escuela') {
      return t.category === 'Estudios' || t.isExam;
    } else {
      return t.category === 'Personal' || t.category === 'Casa';
    }
  });

  const filteredTasks = modeFilteredTasks.filter((t) => {
    if (onlyExams && !t.isExam) return false;
    if (!showCompleted && t.completed) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const hay = `${t.title} ${t.notes || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const pendingTotal = modeFilteredTasks.filter((t) => !t.completed).length;
  const completedTotal = modeFilteredTasks.length - pendingTotal;
  const datedPendingTasks = modeFilteredTasks.filter((t) => !t.completed && Boolean(t.dueDate));

  // Agrupación por días / fechas para ver claramente qué hay cada día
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
    <div className="space-y-5 px-5 pb-28 pt-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-[26px] font-bold leading-tight tracking-[-0.025em] text-white">
            Agenda y Tareas
          </h1>
          <p className="mt-1 text-xs text-white/50">
            {pendingTotal} {pendingTotal === 1 ? 'pendiente' : 'pendientes'} · Graba con tu voz para agendar
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setQuickCategory(scheduleMode === 'escuela' ? 'Estudios' : 'Personal');
            setQuickOpen((v) => !v);
          }}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#FF2E43] px-3.5 py-1.5 text-xs font-semibold text-white shadow-[0_0_12px_rgba(255,46,67,0.3)] transition hover:bg-[#ff4456] active:scale-95"
        >
          <Plus className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
          Nueva
        </button>
      </div>

      {/* SELECTOR DE LOS DOS HORARIOS (Escuela vs Personal) */}
      <div className="p-1 rounded-2xl bg-[#14171d] border border-white/10 grid grid-cols-2 gap-1">
        <button
          type="button"
          onClick={() => setScheduleMode('escuela')}
          className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all ${
            scheduleMode === 'escuela'
              ? 'bg-[#FF2E43] text-white shadow-[0_0_14px_rgba(255,46,67,0.35)]'
              : 'text-white/60 hover:text-white hover:bg-white/5'
          }`}
        >
          <School className="w-4 h-4" />
          <span>Horario Escuela</span>
        </button>
        <button
          type="button"
          onClick={() => setScheduleMode('personal')}
          className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all ${
            scheduleMode === 'personal'
              ? 'bg-[#FF2E43] text-white shadow-[0_0_14px_rgba(255,46,67,0.35)]'
              : 'text-white/60 hover:text-white hover:bg-white/5'
          }`}
        >
          <User className="w-4 h-4" />
          <span>Horario Personal</span>
        </button>
      </div>

      {/* Formulario rápido manual */}
      {quickOpen && (
        <form onSubmit={handleQuickAdd} className="p-4 rounded-2xl bg-[#14171d] border border-white/10 space-y-3 shadow-lg">
          <input
            type="text"
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder={scheduleMode === 'escuela' ? "Ej: Examen de Compres tema 3" : "Ej: Cita médico a las 17:00"}
            autoFocus
            className="w-full rounded-xl border border-white/10 bg-[#0d0f12] px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#FF2E43]"
          />
          <div className="flex flex-wrap items-center gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setQuickCategory(cat)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  quickCategory === cat
                    ? 'bg-[#FF2E43] text-white'
                    : 'border border-white/10 bg-white/5 text-white/60 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
            <input
              type="date"
              value={quickDate}
              onChange={(e) => setQuickDate(e.target.value)}
              className="ml-auto rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-white [color-scheme:dark] focus:outline-none focus:border-[#FF2E43]"
            />
          </div>
          <div className="flex items-center justify-between pt-1">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-white/80">
              <input
                type="checkbox"
                checked={quickIsExam}
                onChange={(e) => setQuickIsExam(e.target.checked)}
                className="accent-[#FF2E43]"
              />
              Es examen o entrega importante
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setQuickOpen(false)}
                className="rounded-xl px-3 py-1.5 text-xs font-medium text-white/50 hover:text-white"
              >
                Cerrar
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#FF2E43] px-4 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-[#ff4456]"
              >
                Añadir
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Búsqueda y controles */}
      <div className="space-y-3">
        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 stroke-[1.7] -translate-y-1/2 text-white/40"
          />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={scheduleMode === 'escuela' ? "Buscar examen o módulo..." : "Buscar médico, cita o recado..."}
            className="w-full rounded-xl border border-white/10 bg-[#14171d] py-2.5 pl-10 pr-4 text-xs font-normal text-white placeholder:text-white/40 focus:border-[#FF2E43] focus:outline-none"
          />
        </div>

        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1 text-xs">
          {scheduleMode === 'escuela' && (
            <button
              type="button"
              onClick={() => setOnlyExams((v) => !v)}
              className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition ${
                onlyExams
                  ? 'border-[#FF2E43] bg-[#FF2E43] text-white shadow-[0_0_10px_rgba(255,46,67,0.3)]'
                  : 'border-white/10 bg-white/5 text-white/60 hover:text-white'
              }`}
            >
              <GraduationCap className="h-3.5 w-3.5 stroke-[1.7]" aria-hidden="true" />
              Solo exámenes
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowCompleted((v) => !v)}
            className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition ${
              showCompleted
                ? 'border-white/20 bg-white/10 text-white'
                : 'border-white/10 bg-white/5 text-white/50 hover:text-white'
            }`}
          >
            {showCompleted ? 'Ocultar hechas' : 'Ver hechas'}
          </button>

          {datedPendingTasks.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const count = downloadTasksAsIcs(datedPendingTasks, `reca-${scheduleMode}.ics`);
                if (count > 0) {
                  onNotify(`Exportadas ${count} tareas a calendario (.ics).`, 'success');
                }
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-white/60 hover:text-white"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              Exportar .ics
            </button>
          )}

          {completedTotal > 0 && (
            <button
              type="button"
              onClick={() => void onClearCompleted()}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-white/60 hover:text-white"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Limpiar ({completedTotal})
            </button>
          )}
        </div>
      </div>

      {/* Tareas agrupadas por Día/Fecha para ver qué tienes cada día */}
      <div className="space-y-4">
        {sortedDates.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-white/5 border border-dashed border-white/10 text-white/40 text-xs">
            {scheduleMode === 'escuela' 
              ? 'No hay exámenes ni entregas escolares registradas. ¡Di por voz "el viernes tengo examen de compras" para agendarlo!' 
              : 'No hay citas personales ni médicas registradas. ¡Di por voz "el martes tengo cita con el médico" para guardarlo!'}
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
                  className="flex w-full items-center justify-between rounded-xl px-2 py-1 text-left bg-white/5 border border-white/5 hover:border-white/10 transition"
                >
                  <div className="flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-[#FF2E43]" />
                    <span className="text-xs font-bold uppercase tracking-wide text-white capitalize">
                      {formatHeaderDate(dateKey)}
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/10 text-white/70">
                      {dayTasks.length} {dayTasks.length === 1 ? 'evento' : 'eventos'}
                    </span>
                  </div>

                  <ChevronDown
                    className={`h-3.5 w-3.5 text-white/40 transition-transform ${isCollapsed ? '-rotate-90' : ''}`}
                  />
                </button>

                {!isCollapsed && (
                  <div className="space-y-2 pl-1">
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
