import { ArrowUp, CalendarPlus, Loader2, Search, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { processQuickVoiceAi } from '../../services/ai/geminiClient';
import type {
  ExtractedTaskDraft,
  NotebookTask,
  TaskProgressStatus,
  TaskSource,
} from '../../types/notebook';
import { downloadTasksAsIcs } from '../../utils/icsUtils';
import { AntiAgendaTaskCard } from '../tasks/AntiAgendaTaskCard';

type AllFilter = 'pendientes' | 'escuela' | 'personal' | 'half' | 'skip_today' | 'done';

interface AllTasksViewProps {
  tasks: NotebookTask[];
  showInlineAdd?: boolean;
  onSetProgress: (taskId: string, status: TaskProgressStatus) => void;
  onQuickRename: (taskId: string, title: string) => void;
  onDeleteTask: (taskId: string) => void;
  onAddTasks: (drafts: ExtractedTaskDraft[], source: TaskSource) => Promise<NotebookTask[]>;
  onClearCompleted: () => Promise<number>;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

const FILTERS: Array<{ id: AllFilter; label: string }> = [
  { id: 'pendientes', label: 'Pendientes' },
  { id: 'escuela', label: 'Escuela' },
  { id: 'personal', label: 'Personal' },
  { id: 'half', label: 'A medias' },
  { id: 'skip_today', label: 'Paso hoy' },
  { id: 'done', label: 'Hecho' },
];

export function AllTasksView({
  tasks,
  showInlineAdd = true,
  onSetProgress,
  onQuickRename,
  onDeleteTask,
  onAddTasks,
  onClearCompleted,
  onNotify,
}: AllTasksViewProps) {
  const [filter, setFilter] = useState<AllFilter>('pendientes');
  const [searchTerm, setSearchTerm] = useState('');
  const [quickLine, setQuickLine] = useState('');
  const [adding, setAdding] = useState(false);

  const handleQuickLineAdd = async (e: FormEvent) => {
    e.preventDefault();
    const clean = quickLine.trim();
    if (!clean || adding) return;
    setAdding(true);
    try {
      const res = await processQuickVoiceAi({ text: clean });
      if (res.tasks.length > 0) {
        await onAddTasks(res.tasks, 'manual');
        setQuickLine('');
        onNotify(`Guardado: ${res.tasks[0].title}`, 'success');
      } else {
        await onAddTasks(
          [
            {
              title: clean,
              category: 'Personal',
              dueDate: null,
              dueTime: null,
              isExam: false,
              notes: null,
            },
          ],
          'manual'
        );
        setQuickLine('');
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'No se pudo guardar.', 'error');
    } finally {
      setAdding(false);
    }
  };

  const filteredTasks = tasks
    .filter((t) => {
      const st: TaskProgressStatus = t.completed ? 'done' : t.progressStatus || 'pending';
      if (filter === 'pendientes' && st === 'done') return false;
      if (filter === 'escuela' && (st === 'done' || (t.category !== 'Estudios' && !t.isExam))) return false;
      if (filter === 'personal' && (st === 'done' || (t.category !== 'Personal' && t.category !== 'Casa'))) return false;
      if (filter === 'half' && st !== 'half') return false;
      if (filter === 'skip_today' && st !== 'skip_today') return false;
      if (filter === 'done' && st !== 'done') return false;

      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const hay = `${t.title} ${t.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      return (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31');
    });

  const completedTotal = tasks.filter((t) => t.completed).length;
  const datedPending = tasks.filter((t) => !t.completed && Boolean(t.dueDate));

  return (
    <div className="space-y-4 bg-[#09090B] px-5 pb-32 pt-4 md:px-0 md:pb-10 md:pt-0">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold tracking-tight text-[#FAFAFA]">
            Pendientes
          </h2>
          <p className="mt-0.5 text-xs text-[#A1A1AA]">
            Sin atrasos en rojo · Toca Hecho, A medias o Paso hoy
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {datedPending.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const count = downloadTasksAsIcs(datedPending, 'reca-pendientes.ics');
                if (count > 0) {
                  onNotify(`Exportadas ${count} entradas (.ics).`, 'success');
                }
              }}
              title="Exportar a calendario (.ics)"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#27272A] bg-[#121215] px-2.5 text-xs font-medium text-[#A1A1AA] transition hover:border-[#3F3F46] hover:text-[#FAFAFA]"
            >
              <CalendarPlus className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span className="hidden sm:inline">.ics</span>
            </button>
          )}

          {completedTotal > 0 && (
            <button
              type="button"
              onClick={() => void onClearCompleted()}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#27272A] bg-[#121215] px-2.5 text-xs font-medium text-[#A1A1AA] transition hover:border-[#3F3F46] hover:text-[#FAFAFA]"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Limpiar ({completedTotal})</span>
            </button>
          )}
        </div>
      </div>

      {/* Entrada en 1 línea natural (sin formularios largos) */}
      {showInlineAdd && (
        <form onSubmit={handleQuickLineAdd} className="flex items-center gap-2">
          <input
            type="text"
            value={quickLine}
            onChange={(e) => setQuickLine(e.target.value)}
            disabled={adding}
            placeholder="Añadir en una línea: ej. Entregar SAC el jueves..."
            className="min-h-[46px] flex-1 rounded-2xl border border-[#27272A] bg-[#121215] px-4 text-sm text-[#FAFAFA] placeholder:text-[#A1A1AA]/70 focus:border-[#FFFFFF] focus:outline-none"
          />
          <button
            type="submit"
            disabled={adding || !quickLine.trim()}
            aria-label="Añadir tarea en una línea"
            className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-2xl bg-[#FFFFFF] text-[#09090B] transition hover:bg-[#E4E4E7] active:scale-95 disabled:opacity-40"
          >
            {adding ? (
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <ArrowUp className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
        </form>
      )}

      {/* Búsqueda + filtros reales */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search
            aria-hidden="true"
            strokeWidth={1.75}
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A1A1AA]"
          />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filtrar por módulo, examen o nota..."
            className="w-full rounded-xl border border-[#27272A] bg-[#121215] py-2.5 pl-10 pr-4 text-xs text-[#FAFAFA] placeholder:text-[#A1A1AA]/70 focus:border-[#FFFFFF] focus:outline-none"
          />
        </div>

        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
          {FILTERS.map((f) => {
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`min-h-[34px] shrink-0 rounded-full border px-3.5 text-xs font-medium transition ${
                  active
                    ? 'border-[#FFFFFF] bg-[#FFFFFF] text-[#09090B]'
                    : 'border-[#27272A] bg-[#121215] text-[#A1A1AA] hover:border-[#3F3F46] hover:text-[#FAFAFA]'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Lista plana sin culpa */}
      {filteredTasks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#27272A] bg-[#121215] p-8 text-center text-xs text-[#A1A1AA]">
          No hay elementos en esta vista.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredTasks.map((task) => (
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
    </div>
  );
}
