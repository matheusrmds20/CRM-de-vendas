import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy, Mail, Phone, Trash2, X } from 'lucide-react';
import { Panel } from '../ui/Panel';
import { Button } from '../ui/Button';
import { StatusDot } from '../ui/StatusDot';
import { InlineAlert } from '../ui/Feedback';
import { ConfirmDialog } from '../ui/Dialog';
import { cn } from '../ui/cn';
import { useLeadDirectory } from './useLeadDirectory';
import { leadDisplayStatus, type LeadRecord } from './lead-types';
import { LeadDataTab } from './LeadDataTab';
import { buildLeadFormState, isLeadFormDirty, type LeadFormState } from './lead-form';
import { LeadActivitiesTab } from './LeadActivitiesTab';
import { LeadProposalsTab } from './LeadProposalsTab';
import { activitiesService, type ActivityApiResponse } from '../../services/activities.service';
import { proposalsService, type ProposalApiResponse } from '../../services/proposals.service';
import { leadsService } from '../../services/leads.service';
import { normalizePhone, statusToApi } from '../../schemas/lead.schema';
import { getApiErrorMessage, getApiErrorStatus } from '../../services/apiError';

export type LeadTab = 'dados' | 'atividades' | 'propostas';

export interface LeadDetailPanelProps {
  lead: LeadRecord;
  activeTab: LeadTab;
  onTabChange: (tab: LeadTab) => void;
  onClose: () => void;
  canGoPrevious: boolean;
  canGoNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onLeadUpdated: (lead: LeadRecord) => void;
  onLeadDeleted: (id: number) => void;
  activities: ActivityApiResponse[];
  proposals: ProposalApiResponse[];
  onActivitiesChange: (activities: ActivityApiResponse[]) => void;
  onProposalsChange: (proposals: ProposalApiResponse[]) => void;
}

function useCopyToClipboard() {
  const [copied, setCopied] = useState<'email' | 'phone' | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  const copy = useCallback(async (value: string, field: 'email' | 'phone') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(field);
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(null), 1600);
    } catch {
      // Clipboard bloqueado (http/permissão): o texto continua selecionável.
    }
  }, []);

  return { copied, copy };
}

const TabButton: React.FC<{
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}> = ({ active, onClick, children }) => (
  <button
    type="button"
    role="tab"
    aria-selected={active}
    onClick={onClick}
    className={cn(
      'flex h-10 items-center gap-1.5 border-b-2 text-[13px] transition-colors',
      active
        ? 'border-terra font-semibold text-ink'
        : 'border-transparent font-medium text-ink-2 hover:text-ink',
    )}
  >
    {children}
  </button>
);

const CountBadge: React.FC<{ active: boolean; children: React.ReactNode }> = ({
  active,
  children,
}) => (
  <span
    className={cn(
      'tabular rounded px-1.5 text-[12px] leading-4',
      active ? 'bg-sage-fill-2 font-medium text-sage-deep' : 'bg-surface-hover text-ink-2',
    )}
  >
    {children}
  </span>
);

export const LeadDetailPanel: React.FC<LeadDetailPanelProps> = ({
  lead,
  activeTab,
  onTabChange,
  onClose,
  canGoPrevious,
  canGoNext,
  onPrevious,
  onNext,
  onLeadUpdated,
  onLeadDeleted,
  activities,
  proposals,
  onActivitiesChange,
  onProposalsChange,
}) => {
  const directory = useLeadDirectory();
  const { copied, copy } = useCopyToClipboard();
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [form, setForm] = useState<LeadFormState>(() => buildLeadFormState(lead));
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    setForm(buildLeadFormState(lead));
    setSaveError(null);
  }, [lead]);

  useEffect(() => {
    let isMounted = true;
    setIsLoadingDetails(true);
    setLoadError(null);

    Promise.all([
      activitiesService.getByLeadId(lead.id),
      proposalsService.getByLeadId(lead.id),
    ])
      .then(([activityList, proposalList]) => {
        if (!isMounted) return;
        onActivitiesChange(activityList);
        onProposalsChange(proposalList);
      })
      .catch((error) => {
        if (!isMounted) return;
        onActivitiesChange([]);
        onProposalsChange([]);
        setLoadError(getApiErrorMessage(error, 'Não foi possível carregar atividades e propostas.'));
      })
      .finally(() => {
        if (isMounted) setIsLoadingDetails(false);
      });

    return () => {
      isMounted = false;
    };
    // Recarrega apenas quando muda o lead ou o usuário pede "Tentar novamente".
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lead.id, loadAttempt]);

  const companyName = useMemo(
    () => directory.companyById(lead.company_id)?.name ?? 'Sem empresa',
    [directory, lead.company_id],
  );
  const ownerName = useMemo(
    () => directory.userName(lead.user_id) ?? 'Não atribuído',
    [directory, lead.user_id],
  );

  const isDirty = isLeadFormDirty(form, lead);

  const handleSave = async () => {
    setIsSaving(true);
    setSaveError(null);
    try {
      const updated = await leadsService.update(lead.id, {
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() ? normalizePhone(form.phone) : null,
        company_id: form.companyId,
        subject: form.subject.trim(),
        description: form.description.trim() || null,
        estimated_value: form.estimatedValue,
        status: statusToApi[form.statusExibido],
      });
      onLeadUpdated({ ...lead, ...updated });
    } catch (error) {
      setSaveError(getApiErrorMessage(error, 'Não foi possível salvar as alterações.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    setActionError(null);
    try {
      await leadsService.delete(lead.id);
      setIsConfirmingDelete(false);
      onLeadDeleted(lead.id);
    } catch (error) {
      setIsConfirmingDelete(false);
      setActionError(
        getApiErrorStatus(error) === 403
          ? 'Você não tem permissão para excluir este lead.'
          : getApiErrorMessage(error, 'Não foi possível excluir o lead.'),
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Panel
      as="aside"
      elevation="raised"
      className="flex min-h-0 w-[520px] shrink-0 flex-col"
      aria-label={`Detalhes de ${lead.name}`}
    >
      {/* Cabeçalho 88px */}
      <div className="flex h-[88px] shrink-0 items-start justify-between gap-3 border-b border-line px-4 pt-3.5">
        <div className="min-w-0">
          <h2 className="truncate text-[16px] font-semibold leading-[22px] text-ink">
            {lead.name}
          </h2>
          <p className="mt-0.5 truncate text-[13px] leading-[18px] text-ink-2">{companyName}</p>
          <StatusDot status={leadDisplayStatus(lead)} className="mt-1.5 leading-[18px]" />
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={onPrevious}
            disabled={!canGoPrevious}
            aria-label="Lead anterior"
            title="Lead anterior"
            className="flex size-[30px] items-center justify-center rounded-md text-ink-2 transition-colors hover:bg-surface-hover hover:text-ink disabled:pointer-events-none disabled:opacity-40"
          >
            <ChevronUp className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={onNext}
            disabled={!canGoNext}
            aria-label="Próximo lead"
            title="Próximo lead"
            className="flex size-[30px] items-center justify-center rounded-md text-ink-2 transition-colors hover:bg-surface-hover hover:text-ink disabled:pointer-events-none disabled:opacity-40"
          >
            <ChevronDown className="size-4" aria-hidden />
          </button>
          <span className="mx-1 h-[18px] w-px bg-line" aria-hidden />
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar painel"
            title="Fechar painel"
            className="flex size-[30px] items-center justify-center rounded-md text-ink-2 transition-colors hover:bg-surface-hover hover:text-ink"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
      </div>

      {/* Faixa de contato 64px */}
      <div className="flex h-16 shrink-0 items-center gap-2 border-b border-line bg-surface-muted px-4">
        <button
          type="button"
          onClick={() => lead.email && copy(lead.email, 'email')}
          title="Copiar e-mail"
          className="flex h-8 min-w-0 flex-1 items-center gap-1.5 rounded-md border border-line bg-surface px-2 transition-colors hover:border-line-hover"
        >
          <Mail className="size-3.5 shrink-0 text-ink-3" aria-hidden />
          <span className="truncate text-[13px] text-ink-2">{lead.email || 'Sem e-mail'}</span>
          {copied === 'email' ? (
            <Check className="size-3.5 shrink-0 text-sage" aria-label="E-mail copiado" />
          ) : null}
        </button>

        <button
          type="button"
          onClick={() => lead.phone && copy(lead.phone, 'phone')}
          title="Copiar telefone"
          disabled={!lead.phone}
          className="flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-line bg-surface px-2 transition-colors hover:border-line-hover disabled:cursor-default disabled:opacity-60"
        >
          <Phone className="size-3.5 text-ink-3" aria-hidden />
          <span className="tabular text-[13px] text-ink-2">{lead.phone || 'Sem telefone'}</span>
          {copied === 'phone' ? (
            <Check className="size-3.5 text-sage" aria-label="Telefone copiado" />
          ) : (
            <Copy className="size-3.5 text-ink-3" aria-hidden />
          )}
        </button>
      </div>

      {/* Abas 40px */}
      <div
        className="flex h-10 shrink-0 items-end gap-5 border-b border-line px-4"
        role="tablist"
        aria-label="Seções do lead"
      >
        <TabButton active={activeTab === 'dados'} onClick={() => onTabChange('dados')}>
          Dados
        </TabButton>
        <TabButton active={activeTab === 'atividades'} onClick={() => onTabChange('atividades')}>
          Atividades{' '}
          <CountBadge active={activeTab === 'atividades'}>{activities.length}</CountBadge>
        </TabButton>
        <TabButton active={activeTab === 'propostas'} onClick={() => onTabChange('propostas')}>
          Propostas <CountBadge active={activeTab === 'propostas'}>{proposals.length}</CountBadge>
        </TabButton>
      </div>

      {actionError ? (
        <InlineAlert tone="danger" className="mx-4 mt-3">
          {actionError}
        </InlineAlert>
      ) : null}

      {activeTab === 'dados' ? (
        <LeadDataTab
          form={form}
          onChange={setForm}
          ownerName={ownerName}
          companies={directory.companies}
          lead={lead}
          activities={activities}
          userName={directory.userName}
          isLoadingDetails={isLoadingDetails}
          loadError={loadError}
          onRetry={() => setLoadAttempt((attempt) => attempt + 1)}
          onShowActivities={() => onTabChange('atividades')}
        />
      ) : null}

      {activeTab === 'atividades' ? (
        <LeadActivitiesTab
          lead={lead}
          activities={activities}
          onChange={onActivitiesChange}
          userName={directory.userName}
          isLoading={isLoadingDetails}
          loadError={loadError}
          onRetry={() => setLoadAttempt((attempt) => attempt + 1)}
        />
      ) : null}

      {activeTab === 'propostas' ? (
        <LeadProposalsTab
          lead={lead}
          proposals={proposals}
          onChange={onProposalsChange}
          isLoading={isLoadingDetails}
          loadError={loadError}
          onRetry={() => setLoadAttempt((attempt) => attempt + 1)}
        />
      ) : null}

      {/* Rodapé de ações */}
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-t border-line px-4">
        <Button
          variant="ghost"
          size="sm"
          className="text-ink-2 hover:text-terra-deep"
          icon={<Trash2 className="size-4" aria-hidden />}
          onClick={() => setIsConfirmingDelete(true)}
        >
          Excluir lead
        </Button>

        {saveError ? (
          <span className="min-w-0 flex-1 truncate text-[12px] text-terra-deep" role="alert">
            {saveError}
          </span>
        ) : null}

        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="h-8 px-3"
            disabled={!isDirty || isSaving}
            onClick={() => setForm(buildLeadFormState(lead))}
          >
            Cancelar
          </Button>
          <Button
            variant="primary"
            size="sm"
            className="h-8 px-3 font-medium"
            isLoading={isSaving}
            disabled={!isDirty}
            onClick={handleSave}
          >
            Salvar alterações
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={isConfirmingDelete}
        title="Excluir lead"
        description={
          <>
            Excluir o lead <strong className="font-medium text-ink">{lead.name}</strong>? O
            histórico de atividades e propostas deixa de aparecer na lista. Esta ação não pode ser
            desfeita.
          </>
        }
        confirmLabel="Excluir lead"
        isBusy={isDeleting}
        onConfirm={handleDelete}
        onCancel={() => setIsConfirmingDelete(false)}
      />
    </Panel>
  );
};
