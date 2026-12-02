import {
  AlertTriangle,
  BookOpen,
  Check,
  CircleDot,
  Clock,
  Home,
  SkipForward,
  Trash2,
  User,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { NotebookTask, TaskProgressStatus } from '../../types/notebook';
import { formatNeutralDueLabel, isTomorrowFirstThing } from '../../utils/taskPriority';

interface AntiAgendaTaskCardProps {
  task: NotebookTask;
  onSetProgress: (taskId: string, status: TaskProgressStatus) => void;
  onQuickRename: (taskId: string, title: string) => void;
  onDelete: (taskId: string) => void;
}

export function AntiAgendaTaskCard({
  task,
  onSetProgress,
  onQuickRename,
  onDelete,
}: AntiAgendaTaskCardProps) {
  const [editingInline, setEditingInline] = useState(false);
  const [draftTitle, setDraftTitle] = useState(task.title);

  const status: TaskProgressStatus = task.completed
    ? 'done'
    : task.progressStatus || 'pending';

  const criticalTomorrow = isTomorrowFirstThing(task);
  const dueLabel = formatNeutralDueLabel(task);

  const CategoryIcon =
    task.category === 'Estudios' ? BookOpen : task.category === 'Casa' ? Home : User;

  const handleRenameSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = draftTitle.trim();
    if (clean && clean !== task.title) {
      onQuickRename(task.id, clean);
    }
    setEditingInline(false);
  };

  return (
    <article
      className={`rounded-2xl border bg-[#121215] p-3.5 transition-all duration-150 ${
        criticalTomorrow
          ? 'border-[#FF4545]/50'
          : 'border-[#27272A] hover:border-[#3F3F46]'
      } ${status === 'done' ? 'opacity-50' : status === 'skip_today' ? 'opacity-70' : ''}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          {/* Aviso crítico exclusivo: Mañana a primera hora (#FF4545) */}
          {criticalTomorrow && (
            <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full border border-[#FF4545]/40 bg-[#FF4545]/10 px-2 py-0.5 text-[11px] font-medium text-[#FF4545]">
              <AlertTriangle className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
              <span>Mañana a primera hora</span>
            </div>
          )}

          {editingInline ? (
            <form onSubmit={handleRenameSubmit}>
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                onBlur={() => setEditingInline(false)}
                autoFocus
                maxLength={120}
                className="w-full rounded-lg border border-[#FFFFFF] bg-[#09090B] px-2.5 py-1 text-sm font-medium text-[#FAFAFA] focus:outline-none"
              />
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setDraftTitle(task.title);
                setEditingInline(true);
              }}
              title="Toca para editar en una línea"
              className={`block w-full text-left text-sm font-medium leading-snug tracking-[-0.01em] ${
                status === 'done' ? 'text-[#A1A1AA] line-through' : 'text-[#FAFAFA]'
              }`}
            >
              {task.title}
            </button>
          )}

          {/* Metadatos técnicos sobrios (cero culpa, cero rojo en atrasos) */}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#A1A1AA]">
            <span className="inline-flex items-center gap-1">
              <CategoryIcon className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
              <span>{task.category === 'Estudios' ? 'Escuela' : task.category}</span>
            </span>

            {task.isExam && (
              <span className="rounded border border-[#27272A] bg-[#09090B] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wide text-[#FAFAFA]">
                Examen
              </span>
            )}

            <span className="inline-flex items-center gap-1 font-mono text-[11px]">
              <Clock className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
              <span>{dueLabel}</span>
            </span>
          </div>

          {task.notes && (
            <p className="mt-1.5 text-xs leading-relaxed text-[#A1A1AA]">{task.notes}</p>
          )}
        </div>

        <button
          type="button"
          onClick={() => onDelete(task.id)}
          aria-label={`Eliminar ${task.title}`}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#A1A1AA] transition hover:bg-[#09090B] hover:text-[#FAFAFA]"
        >
          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      {/* Estados reales en 1 toque: Hecho · A medias · Paso hoy */}
      <div className="mt-3 flex items-center gap-1.5 border-t border-[#27272A] pt-2.5">
        <button
          type="button"
          onClick={() => onSetProgress(task.id, status === 'done' ? 'pending' : 'done')}
          className={`inline-flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium transition active:scale-[0.98] ${
            status === 'done'
              ? 'border-[#FFFFFF] bg-[#FFFFFF] text-[#09090B]'
              : 'border-[#27272A] bg-[#09090B] text-[#FAFAFA] hover:border-[#3F3F46]'
          }`}
        >
          <Check className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>Hecho</span>
        </button>

        <button
          type="button"
          onClick={() => onSetProgress(task.id, status === 'half' ? 'pending' : 'half')}
          className={`inline-flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium transition active:scale-[0.98] ${
            status === 'half'
              ? 'border-[#FAFAFA] bg-[#27272A] text-[#FAFAFA]'
              : 'border-[#27272A] bg-[#09090B] text-[#A1A1AA] hover:border-[#3F3F46] hover:text-[#FAFAFA]'
          }`}
        >
          <CircleDot className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>A medias</span>
        </button>

        <button
          type="button"
          onClick={() => onSetProgress(task.id, status === 'skip_today' ? 'pending' : 'skip_today')}
          className={`inline-flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium transition active:scale-[0.98] ${
            status === 'skip_today'
              ? 'border-[#FAFAFA] bg-[#27272A] text-[#FAFAFA]'
              : 'border-[#27272A] bg-[#09090B] text-[#A1A1AA] hover:border-[#3F3F46] hover:text-[#FAFAFA]'
          }`}
        >
          <SkipForward className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>Paso hoy</span>
        </button>
      </div>
    </article>
  );
}
