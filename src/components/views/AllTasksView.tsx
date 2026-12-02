import { ArrowUp, CalendarPlus, Loader2, Search, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { processBrainDumpAi, processQuickVoiceAi } from '../../services/ai/geminiClient';
import type {
  ExtractedTaskDraft,
  NotebookTask,
  TaskProgressStatus,
  TaskSource,
} from '../../types/notebook';
import { downloadTasksAsIcs } from '../../utils/icsUtils';
import { AntiAgendaTaskCard } from '../tasks/AntiAgendaTaskCard';

type StatusFilter = 'pendientes' | 'half' | 'skip_today' | 'done';

interface ModuleFilterDef {
  id: string;
  label: string;
  dotColor?: string;
  keywords?: string[];
}

const MODULE_FILTERS: ModuleFilterDef[] = [
  { id: 'all', label: 'Todo' },
  { id: 'personal', label: 'Personal' },
  { id: 'compres', label: '1229-Compres', dotColor: '#5B45BA', keywords: ['compres', 'compras', '1229'] },
  { id: 'sac', label: 'SAC G2', dotColor: '#C41C5C', keywords: ['sac', 'atenció', 'atencion', 'client'] },
  { id: 'venda', label: 'Venda Tècnica', dotColor: '#2B6CB0', keywords: ['venda', 'venta', 'tècnica', 'tecnica'] },
  { id: 'ecom', label: 'Comerç Electr.', dotColor: '#6B46C1', keywords: ['electr', 'ecommerce', 'comerç', 'comercio'] },
  { id: 'm1231', label: 'Mòdul 1231', dotColor: '#891D59', keywords: ['1231', 'màrqueting', 'marketing'] },
  { id: 'm1223', label: 'M1223', dotColor: '#C53030', keywords: ['1223', 'dinamitz', 'dinamiz'] },
  { id: 'magatzem', label: '1228-Magatzem', dotColor: '#D53F8C', keywords: ['1228', 'magatzem', 'almac'] },
  { id: 'ipo', label: 'IPO I', dotColor: '#4C51BF', keywords: ['ipo', 'fol'] },
  { id: 'angles', label: 'Mòdul 0156', dotColor: '#1E5B94', keywords: ['0156', 'anglès', 'angles', 'inglés', 'ingles'] },
  { id: 'sost', label: 'Sostenibilitat', dotColor: '#4A369B', keywords: ['sostenib'] },
  { id: 'cat', label: 'CAT', dotColor: '#553C9A', keywords: ['català', 'catala', 'catalán', 'catalan', ' cat'] },
];

const STATUS_FILTERS: Array<{ id: StatusFilter; label: string }> = [
  { id: 'pendientes', label: 'Activas' },
  { id: 'half', label: 'A medias' },
  { id: 'skip_today', label: 'Paso hoy' },
  { id: 'done', label: 'Hecho' },
];

function taskMatchesModule(task: NotebookTask, moduleId: string): boolean {
  if (moduleId === 'all') return true;
  if (moduleId === 'personal') {
    return task.category === 'Personal' || task.category === 'Casa';
  }
  const def = MODULE_FILTERS.find((m) => m.id === moduleId);
  if (!def?.keywords) return true;
  const hay = ` ${task.title} ${task.notes || ''}`.toLowerCase();
  return def.keywords.some((kw) => hay.includes(kw));
}

function shouldSplitLine(text: string): boolean {
  const clean = text.trim();
  if (clean.length > 55) return true;
  return /\b(y\s+(?:el\s+|la\s+|mañana|hoy|pasado|también|luego|examen|parcial|entrega|tengo|hacer|acabar|terminar|estudiar|repasar|ir|pedir|comprar|llamar)|también|además|luego|por otro lado)\b|[,;\n]/i.test(
    clean
  );
}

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
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('pendientes');
  const [moduleFilter, setModuleFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [quickLine, setQuickLine] = useState('');
  const [adding, setAdding] = useState(false);

  const handleQuickLineAdd = async (e: FormEvent) => {
    e.preventDefault();
    const clean = quickLine.trim();
    if (!clean || adding) return;
    setAdding(true);
    try {
      const isMulti = shouldSplitLine(clean);
      const res = isMulti
        ? await processBrainDumpAi({ transcript: clean })
        : await processQuickVoiceAi({ text: clean });
      if (res.tasks.length > 0) {
        await onAddTasks(res.tasks, isMulti ? 'brain_dump' : 'manual');
        setQuickLine('');
        onNotify(
          res.tasks.length === 1
            ? `Guardado: ${res.tasks[0].title}`
            : `Separadas y guardadas ${res.tasks.length} tareas.`,
          'success'
        );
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
      if (statusFilter === 'pendientes' && st === 'done') return false;
      if (statusFilter === 'half' && st !== 'half') return false;
      if (statusFilter === 'skip_today' && st !== 'skip_today') return false;
      if (statusFilter === 'done' && st !== 'done') return false;

      if (!taskMatchesModule(t, moduleFilter)) return false;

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
        <h2 className="font-display text-xl font-semibold tracking-tight text-[#FAFAFA]">
          Todo
        </h2>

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

      {/* Entrada en 1 línea natural */}
      {showInlineAdd && (
        <form onSubmit={handleQuickLineAdd} className="flex items-center gap-2">
          <input
            type="text"
            value={quickLine}
            onChange={(e) => setQuickLine(e.target.value)}
            disabled={adding}
            placeholder="Añadir en una línea..."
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

      {/* Búsqueda + filtros por estado y por módulo oficial del ciclo / Personal */}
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
            placeholder="Buscar tarea o módulo..."
            className="w-full rounded-xl border border-[#27272A] bg-[#121215] py-2.5 pl-10 pr-4 text-xs text-[#FAFAFA] placeholder:text-[#A1A1AA]/70 focus:border-[#FFFFFF] focus:outline-none"
          />
        </div>

        {/* Filtro de módulos del ciclo y Personal */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {MODULE_FILTERS.map((mod) => {
            const active = moduleFilter === mod.id;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => setModuleFilter(mod.id)}
                className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition ${
                  active
                    ? 'border-[#FFFFFF] bg-[#FFFFFF] text-[#09090B]'
                    : 'border-[#27272A] bg-[#121215] text-[#A1A1AA] hover:border-[#3F3F46] hover:text-[#FAFAFA]'
                }`}
              >
                {mod.dotColor && (
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: mod.dotColor }}
                  />
                )}
                <span>{mod.label}</span>
              </button>
            );
          })}
        </div>

        {/* Filtro de estado real */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {STATUS_FILTERS.map((sf) => {
            const active = statusFilter === sf.id;
            return (
              <button
                key={sf.id}
                type="button"
                onClick={() => setStatusFilter(sf.id)}
                className={`min-h-[30px] shrink-0 rounded-lg border px-2.5 text-[11px] font-medium transition ${
                  active
                    ? 'border-[#3F3F46] bg-[#1C1C21] text-[#FAFAFA]'
                    : 'border-transparent bg-transparent text-[#A1A1AA] hover:text-[#FAFAFA]'
                }`}
              >
                {sf.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Lista */}
      {filteredTasks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#27272A] bg-[#121215] p-8 text-center text-xs text-[#A1A1AA]">
          Sin elementos en este filtro.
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
