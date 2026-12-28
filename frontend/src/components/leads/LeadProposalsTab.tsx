import React, { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Calendar, Check, ChevronDown, Pencil, Trash2, X } from 'lucide-react';
import { Button } from '../ui/Button';
import { InlineAlert, ErrorState, LoadingState } from '../ui/Feedback';
import { ConfirmDialog } from '../ui/Dialog';
import { cn } from '../ui/cn';
import { proposalFormSchema, type ProposalFormInput } from '../../schemas/lead.schema';
import {
  proposalsService,
  type ProposalApiResponse,
  type ProposalStatusApi,
} from '../../services/proposals.service';
import { getApiErrorMessage } from '../../services/apiError';
import {
  PROPOSAL_STATUS_ICONS,
  PROPOSAL_STATUS_LABELS,
  PROPOSAL_STATUS_TEXT_CLASS,
  dateInputToIso,
  formatCurrency,
  formatDate,
  toDateInputValue,
  todayInputValue,
} from './lead-format';
import type { LeadRecord } from './lead-types';

export interface LeadProposalsTabProps {
  lead: LeadRecord;
  proposals: ProposalApiResponse[];
  onChange: (proposals: ProposalApiResponse[]) => void;
  isLoading: boolean;
  loadError: string | null;
  onRetry: () => void;
}

const fieldClass =
  'h-9 w-full rounded-md border border-line-strong bg-surface px-2.5 text-[13px] text-ink transition-colors placeholder:text-ink-3 hover:border-line-hover focus:border-sage focus:outline-none focus:ring-3 focus:ring-sage-fill-2';

/** Aceita "92.000,00" ou "92000.00" e devolve número. */
function parseCurrencyInput(raw: string): number {
  const normalized = raw.replace(/\s/g, '');
  if (normalized.includes(',')) {
    return Number(normalized.replace(/\./g, '').replace(',', '.'));
  }
  return Number(normalized);
}

function formatCurrencyInput(value: number | null): string {
  if (value === null || value === undefined) return '';
  return value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Aba Propostas: formulário inline, total proposto e resumo por status. */
export const LeadProposalsTab: React.FC<LeadProposalsTabProps> = ({
  lead,
  proposals,
  onChange,
  isLoading,
  loadError,
  onRetry,
}) => {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [isFormVisible, setIsFormVisible] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ProposalApiResponse | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [valueText, setValueText] = useState('');
  const [valueError, setValueError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ProposalFormInput>({
    resolver: zodResolver(proposalFormSchema),
    defaultValues: {
      value: 0,
      status: 'pending',
      sentAt: todayInputValue(),
    },
  });

  const sortedProposals = useMemo(
    () =>
      [...proposals].sort((a, b) => {
        const dateA = new Date(a.sent_at ?? a.created_at).getTime();
        const dateB = new Date(b.sent_at ?? b.created_at).getTime();
        return dateB - dateA;
      }),
    [proposals],
  );

  const totals = useMemo(() => {
    const sum = (items: ProposalApiResponse[]) =>
      items.reduce((total, item) => total + item.value, 0);
    return {
      proposed: sum(proposals),
      accepted: sum(proposals.filter((item) => item.status === 'accepted')),
      pending: sum(proposals.filter((item) => item.status === 'pending')),
      acceptedCount: proposals.filter((item) => item.status === 'accepted').length,
      pendingCount: proposals.filter((item) => item.status === 'pending').length,
    };
  }, [proposals]);

  const startEditing = (proposal: ProposalApiResponse) => {
    setEditingId(proposal.id);
    setFormError(null);
    setValueError(null);
    setIsFormVisible(true);
    setValue('value', proposal.value);
    setValue('status', proposal.status);
    setValue('sentAt', toDateInputValue(proposal.sent_at ?? proposal.created_at));
    setValueText(formatCurrencyInput(proposal.value));
  };

  const resetForm = () => {
    setEditingId(null);
    setFormError(null);
    setValueError(null);
    setValueText('');
    reset({ value: 0, status: 'pending', sentAt: todayInputValue() });
  };

  const onSubmit = async (data: ProposalFormInput) => {
    setFormError(null);
    const payload = {
      status: data.status as ProposalStatusApi,
      value: data.value,
      sent_at: dateInputToIso(data.sentAt),
    };

    try {
      if (editingId !== null) {
        const updated = await proposalsService.update(editingId, payload);
        onChange(proposals.map((item) => (item.id === updated.id ? updated : item)));
      } else {
        const created = await proposalsService.create({ lead_id: lead.id, ...payload });
        onChange([created, ...proposals]);
      }
      resetForm();
    } catch (error) {
      setFormError(getApiErrorMessage(error, 'Não foi possível salvar a proposta.'));
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await proposalsService.delete(pendingDelete.id);
      onChange(proposals.filter((item) => item.id !== pendingDelete.id));
      if (editingId === pendingDelete.id) resetForm();
      setPendingDelete(null);
    } catch (error) {
      setDeleteError(getApiErrorMessage(error, 'Não foi possível excluir a proposta.'));
      setPendingDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 overflow-y-auto scroll-thin px-4 py-3.5">
        {isFormVisible ? (
          <form
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            className="rounded-md border border-line bg-surface-muted p-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[13px] font-semibold text-ink">
                {editingId !== null ? 'Editar proposta' : 'Nova proposta'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setIsFormVisible(false);
                }}
                aria-label="Fechar formulário de proposta"
                title="Fechar formulário"
                className="flex size-6 items-center justify-center rounded text-ink-3 hover:bg-surface-hover hover:text-ink"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            </div>

            <div className="mt-2.5 flex gap-2">
              <label className="flex flex-1 flex-col">
                <span className="mb-1 text-[12px] font-medium text-ink-2">Valor</span>
                <span
                  className={cn(
                    'flex h-9 items-center rounded-md border bg-surface pl-2.5 transition-colors focus-within:border-sage focus-within:ring-3 focus-within:ring-sage-fill-2',
                    valueError ? 'border-danger-line' : 'border-line-strong hover:border-line-hover',
                  )}
                >
                  <span className="text-[13px] text-ink-2">R$</span>
                  <input
                    aria-label="Valor da proposta"
                    inputMode="decimal"
                    type="text"
                    value={valueText}
                    onChange={(event) => {
                      const raw = event.target.value;
                      setValueText(raw);
                      const parsed = parseCurrencyInput(raw);
                      if (Number.isNaN(parsed)) {
                        setValueError('Informe um valor numérico, ex.: 92.000,00');
                        return;
                      }
                      setValueError(null);
                      setValue('value', parsed, { shouldValidate: true });
                    }}
                    placeholder="0,00"
                    className="tabular h-full w-full border-0 bg-transparent px-1.5 text-[13px] font-medium text-ink outline-none placeholder:font-normal placeholder:text-ink-3"
                  />
                </span>
              </label>

              <label className="flex w-[168px] shrink-0 flex-col">
                <span className="mb-1 text-[12px] font-medium text-ink-2">Status</span>
                <span className="relative">
                  <select
                    className={cn(fieldClass, 'appearance-none pr-7')}
                    {...register('status')}
                  >
                    <option value="pending">Pendente</option>
                    <option value="accepted">Aceita</option>
                    <option value="rejected">Recusada</option>
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 text-ink-3"
                    aria-hidden
                  />
                </span>
              </label>

              <label className="flex w-[168px] shrink-0 flex-col">
                <span className="mb-1 text-[12px] font-medium text-ink-2">Enviada em</span>
                <span className="relative">
                  <input
                    type="date"
                    className={cn(fieldClass, 'tabular pr-8')}
                    {...register('sentAt')}
                  />
                  <Calendar
                    className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 text-ink-3"
                    aria-hidden
                  />
                </span>
              </label>
            </div>

            {valueError || errors.sentAt || errors.value || errors.status ? (
              <p className="mt-1.5 text-[12px] text-terra-deep" role="alert">
                {valueError ?? errors.sentAt?.message ?? errors.value?.message ?? errors.status?.message}
              </p>
            ) : null}

            {formError ? (
              <InlineAlert tone="danger" className="mt-2">
                {formError}
              </InlineAlert>
            ) : null}

            <div className="mt-2.5 flex justify-end gap-2">
              {editingId !== null ? (
                <Button variant="outline" size="sm" className="h-9 px-3" onClick={resetForm}>
                  Cancelar
                </Button>
              ) : null}
              <Button
                type="submit"
                variant="primary"
                className="h-9 px-3 font-medium"
                icon={<Check className="size-[15px]" aria-hidden />}
                isLoading={isSubmitting}
              >
                Salvar proposta
              </Button>
            </div>
          </form>
        ) : (
          <Button
            variant="outline"
            size="sm"
            className="h-9 px-3"
            onClick={() => setIsFormVisible(true)}
          >
            Nova proposta
          </Button>
        )}

        <div className="mt-3 flex items-baseline justify-between border-b border-line pb-2">
          <span className="text-[13px] font-medium text-ink-2">Total proposto</span>
          <span className="tabular text-[13px] font-semibold text-ink">
            {formatCurrency(totals.proposed)}
          </span>
        </div>

        {deleteError ? (
          <InlineAlert tone="danger" className="mt-3">
            {deleteError}
          </InlineAlert>
        ) : null}

        {isLoading ? (
          <LoadingState message="Carregando propostas..." className="py-8" />
        ) : loadError ? (
          <ErrorState message={loadError} onRetry={onRetry} className="mt-3" />
        ) : sortedProposals.length === 0 ? (
          <p className="py-8 text-center text-[13px] text-ink-3">
            Nenhuma proposta registrada para este lead.
          </p>
        ) : (
          <ul className="flex flex-col">
            {sortedProposals.map((proposal) => {
              const StatusIcon =
                PROPOSAL_STATUS_ICONS[proposal.status] ?? PROPOSAL_STATUS_ICONS.pending;
              const statusLabel = PROPOSAL_STATUS_LABELS[proposal.status] ?? proposal.status;
              const isEditing = editingId === proposal.id;

              return (
                <li
                  key={proposal.id}
                  className={cn(
                    'flex h-11 items-center gap-2.5 border-b border-line',
                    isEditing && 'bg-sage-fill/60',
                  )}
                >
                  <span
                    className={cn(
                      'flex w-[104px] shrink-0 items-center gap-1.5 text-[13px]',
                      PROPOSAL_STATUS_TEXT_CLASS[proposal.status] ?? 'text-ink-2',
                    )}
                  >
                    <StatusIcon className="size-[15px] shrink-0" aria-hidden />
                    {statusLabel}
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="tabular text-[13px] font-semibold leading-[18px] text-ink">
                      {formatCurrency(proposal.value)}
                    </p>
                    <p className="tabular text-[10px] leading-4 text-ink-3">
                      Enviada em {formatDate(proposal.sent_at ?? proposal.created_at)}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => startEditing(proposal)}
                      aria-label={`Editar proposta de ${formatCurrency(proposal.value)}`}
                      title="Editar proposta"
                      className="flex size-7 items-center justify-center rounded text-ink-3 hover:bg-surface-hover hover:text-ink"
                    >
                      <Pencil className="size-3.5" aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDelete(proposal)}
                      aria-label={`Excluir proposta de ${formatCurrency(proposal.value)}`}
                      title="Excluir proposta"
                      className="flex size-7 items-center justify-center rounded text-ink-3 hover:bg-surface-hover hover:text-terra-deep"
                    >
                      <Trash2 className="size-3.5" aria-hidden />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {proposals.length > 0 ? (
          <div className="mt-3 grid grid-cols-2 gap-4 rounded-md border border-line px-3 py-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[12px] text-ink-2">Aceitas ({totals.acceptedCount})</span>
              <span className="tabular text-[13px] font-semibold text-sage">
                {formatCurrency(totals.accepted)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[12px] text-ink-2">Pendentes ({totals.pendingCount})</span>
              <span className="tabular text-[13px] font-semibold text-ink">
                {formatCurrency(totals.pending)}
              </span>
            </div>
          </div>
        ) : null}
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Excluir proposta"
        description={
          pendingDelete ? (
            <>
              Excluir a proposta de{' '}
              <strong className="font-medium text-ink">
                {formatCurrency(pendingDelete.value)}
              </strong>
              ? Esta ação não pode ser desfeita.
            </>
          ) : null
        }
        confirmLabel="Excluir proposta"
        isBusy={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
};
