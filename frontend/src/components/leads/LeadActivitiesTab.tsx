import React, { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check, ChevronDown, Pencil, Trash2, X } from 'lucide-react';
import { Button } from '../ui/Button';
import { InlineAlert, ErrorState, LoadingState } from '../ui/Feedback';
import { ConfirmDialog } from '../ui/Dialog';
import { cn } from '../ui/cn';
import { activityFormSchema, type ActivityFormInput } from '../../schemas/lead.schema';
import {
  activitiesService,
  type ActivityApiResponse,
  type ActivityTypeApi,
} from '../../services/activities.service';
import { getApiErrorMessage } from '../../services/apiError';
import {
  ACTIVITY_TYPE_ICONS,
  ACTIVITY_TYPE_LABELS,
  ACTIVITY_TYPE_OPTIONS,
  dateInputToIso,
  formatTimestamp,
  toDateInputValue,
  todayInputValue,
} from './lead-format';
import type { LeadRecord } from './lead-types';

export interface LeadActivitiesTabProps {
  lead: LeadRecord;
  activities: ActivityApiResponse[];
  onChange: (activities: ActivityApiResponse[]) => void;
  userName: (id: number | null | undefined) => string | undefined;
  isLoading: boolean;
  loadError: string | null;
  onRetry: () => void;
}

const fieldClass =
  'h-9 w-full rounded-md border border-line-strong bg-surface px-2.5 text-[13px] text-ink transition-colors placeholder:text-ink-3 hover:border-line-hover focus:border-sage focus:outline-none focus:ring-3 focus:ring-sage-fill-2';

const FieldLabel: React.FC<{ htmlFor: string; children: React.ReactNode }> = ({
  htmlFor,
  children,
}) => (
  <label htmlFor={htmlFor} className="mb-1 block text-[12px] font-medium text-ink-2">
    {children}
  </label>
);

/** Aba Atividades: formulário inline + histórico, mais recentes primeiro. */
export const LeadActivitiesTab: React.FC<LeadActivitiesTabProps> = ({
  lead,
  activities,
  onChange,
  userName,
  isLoading,
  loadError,
  onRetry,
}) => {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ActivityApiResponse | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ActivityFormInput>({
    resolver: zodResolver(activityFormSchema),
    defaultValues: {
      activityType: 'call',
      description: '',
      doneAt: todayInputValue(),
    },
  });

  const sortedActivities = useMemo(
    () =>
      [...activities].sort((a, b) => {
        const dateA = new Date(a.done_at ?? a.created_at).getTime();
        const dateB = new Date(b.done_at ?? b.created_at).getTime();
        return dateB - dateA;
      }),
    [activities],
  );

  const startEditing = (activity: ActivityApiResponse) => {
    setEditingId(activity.id);
    setFormError(null);
    reset({
      activityType: activity.activity_type,
      description: activity.description,
      doneAt: toDateInputValue(activity.done_at ?? activity.created_at),
    });
  };

  const cancelEditing = () => {
    setEditingId(null);
    setFormError(null);
    reset({ activityType: 'call', description: '', doneAt: todayInputValue() });
  };

  const onSubmit = async (data: ActivityFormInput) => {
    setFormError(null);
    const payload = {
      activity_type: data.activityType as ActivityTypeApi,
      description: data.description.trim(),
      done_at: dateInputToIso(data.doneAt),
    };

    try {
      if (editingId !== null) {
        const updated = await activitiesService.update(editingId, payload);
        onChange(activities.map((item) => (item.id === updated.id ? updated : item)));
      } else {
        const created = await activitiesService.create({ lead_id: lead.id, ...payload });
        onChange([created, ...activities]);
      }
      cancelEditing();
    } catch (error) {
      setFormError(getApiErrorMessage(error, 'Não foi possível salvar a atividade.'));
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await activitiesService.delete(pendingDelete.id);
      onChange(activities.filter((item) => item.id !== pendingDelete.id));
      if (editingId === pendingDelete.id) cancelEditing();
      setPendingDelete(null);
    } catch (error) {
      setDeleteError(getApiErrorMessage(error, 'Não foi possível excluir a atividade.'));
      setPendingDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 overflow-y-auto scroll-thin">
        {/* Formulário inline */}
        <div className="shrink-0 border-b border-line px-4 py-3.5">
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <div className="grid grid-cols-[128px_176px_1fr] items-end gap-2">
              <div>
                <FieldLabel htmlFor="activity-type">Tipo</FieldLabel>
                <div className="relative">
                  <select
                    id="activity-type"
                    className={cn(fieldClass, 'appearance-none pr-7')}
                    {...register('activityType')}
                  >
                    {ACTIVITY_TYPE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 text-ink-3"
                    aria-hidden
                  />
                </div>
              </div>

              <div>
                <FieldLabel htmlFor="activity-done-at">Realizada em</FieldLabel>
                <input
                  id="activity-done-at"
                  type="date"
                  className={cn(fieldClass, 'tabular')}
                  {...register('doneAt')}
                />
              </div>

              <div className="flex justify-end">
                <Button
                  type="submit"
                  variant="primary"
                  className="h-[34px] px-3 font-medium"
                  icon={<Check className="size-[15px]" aria-hidden />}
                  isLoading={isSubmitting}
                >
                  {editingId !== null ? 'Atualizar atividade' : 'Salvar atividade'}
                </Button>
              </div>
            </div>

            <div className="mt-2">
              <FieldLabel htmlFor="activity-description">Descrição da atividade</FieldLabel>
              <textarea
                id="activity-description"
                rows={2}
                placeholder="Resumo do contato"
                className={cn(fieldClass, 'h-[54px] resize-none py-[7px] leading-[18px]')}
                {...register('description')}
              />
            </div>

            {errors.activityType || errors.doneAt || errors.description ? (
              <p className="mt-1.5 text-[12px] text-terra-deep" role="alert">
                {errors.description?.message ?? errors.doneAt?.message ?? errors.activityType?.message}
              </p>
            ) : null}

            {formError ? (
              <InlineAlert tone="danger" className="mt-2">
                {formError}
              </InlineAlert>
            ) : null}

            {editingId !== null ? (
              <div className="mt-2 flex items-center justify-between">
                <span className="text-[12px] text-ink-3">Editando atividade</span>
                <button
                  type="button"
                  onClick={cancelEditing}
                  className="flex h-7 items-center gap-1 rounded-md px-2 text-[12px] font-medium text-ink-2 hover:bg-surface-hover hover:text-ink"
                >
                  <X className="size-3.5" aria-hidden />
                  Cancelar edição
                </button>
              </div>
            ) : null}
          </form>
        </div>

        {/* Histórico */}
        <div className="flex shrink-0 items-center justify-between px-4 pb-2 pt-3">
          <span className="text-[12px] font-medium uppercase tracking-[0.04em] text-ink-3">
            Histórico de atividades
          </span>
          <span className="tabular text-[12px] text-ink-3">Mais recentes primeiro</span>
        </div>

        {deleteError ? (
          <InlineAlert tone="danger" className="mx-4 mb-2">
            {deleteError}
          </InlineAlert>
        ) : null}

        {isLoading ? (
          <LoadingState message="Carregando atividades..." className="py-8" />
        ) : loadError ? (
          <ErrorState message={loadError} onRetry={onRetry} className="mx-4 mb-4" />
        ) : sortedActivities.length === 0 ? (
          <p className="px-4 py-8 text-center text-[13px] text-ink-3">
            Nenhuma atividade registrada para este lead.
          </p>
        ) : (
          <ul className="flex flex-col">
            {sortedActivities.map((activity) => {
              const Icon = ACTIVITY_TYPE_ICONS[activity.activity_type] ?? ACTIVITY_TYPE_ICONS.other;
              const isEditing = editingId === activity.id;
              const author = userName(activity.user_id);

              return (
                <li
                  key={activity.id}
                  className={cn(
                    'group border-b border-line px-4 py-2.5 last:border-b-0 hover:bg-surface-muted',
                    isEditing && 'bg-sage-fill/60',
                  )}
                >
                  <div className="flex items-center gap-2">
                    <Icon className="size-[15px] shrink-0 text-ink-2" aria-hidden />
                    <span className="text-[13px] font-medium text-ink">
                      {ACTIVITY_TYPE_LABELS[activity.activity_type] ?? 'Outro'}
                    </span>
                    <span className="tabular text-[12px] text-ink-3">
                      {formatTimestamp(activity.done_at ?? activity.created_at)}
                    </span>

                    <div className="ml-auto flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                      <button
                        type="button"
                        onClick={() => startEditing(activity)}
                        aria-label="Editar atividade"
                        title="Editar atividade"
                        className="flex size-6 items-center justify-center rounded text-ink-3 hover:bg-surface-hover hover:text-ink"
                      >
                        <Pencil className="size-3.5" aria-hidden />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDelete(activity)}
                        aria-label="Excluir atividade"
                        title="Excluir atividade"
                        className="flex size-6 items-center justify-center rounded text-ink-3 hover:bg-surface-hover hover:text-terra-deep"
                      >
                        <Trash2 className="size-3.5" aria-hidden />
                      </button>
                    </div>
                  </div>

                  <p className="mt-1 text-[13px] leading-[19px] text-ink-2">{activity.description}</p>
                  <p className="mt-1 text-[12px] leading-4 text-ink-3">
                    Por {author ?? 'Usuário'}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Excluir atividade"
        description="Excluir esta atividade do histórico do lead? Esta ação não pode ser desfeita."
        confirmLabel="Excluir atividade"
        isBusy={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
};
