import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDownUp, Filter, Plus, User } from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';
import { Button } from '../components/ui/Button';
import { FilterBar, SearchInput, SelectFilter, ClearFilters } from '../components/ui/FilterBar';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/Feedback';
import { LeadsTable } from '../components/leads/LeadsTable';
import { LeadDetailPanel, type LeadTab } from '../components/leads/LeadDetailPanel';
import { LeadCreateDialog } from '../components/leads/LeadCreateDialog';
import { useLeadDirectory } from '../components/leads/useLeadDirectory';
import { leadDisplayStatus, type LeadRecord } from '../components/leads/lead-types';
import { apiToStatus, statusToApi, type LeadCreateFormData } from '../schemas/lead.schema';
import { leadsService } from '../services/leads.service';
import { getApiErrorStatus, getApiErrorMessage } from '../services/apiError';
import { LEAD_STATUSES } from '../constants/lead-status';
import type { ActivityApiResponse } from '../services/activities.service';
import type { ProposalApiResponse } from '../services/proposals.service';

const PAGE_SIZE = 14;

type SortOrder = 'desc' | 'asc';

function toRecord(lead: Awaited<ReturnType<typeof leadsService.getAll>>[number]): LeadRecord {
  return {
    ...lead,
    user_id: lead.user_id ?? null,
    statusExibido: apiToStatus[lead.status] ?? 'Novo',
  };
}

export const LeadsPage: React.FC = () => {
  const directory = useLeadDirectory();

  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  // Filtros
  const [search, setSearch] = useState('');
  const [ownerFilter, setOwnerFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [page, setPage] = useState(1);

  // Seleção e painel
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<LeadTab>('dados');
  const [selectedActivities, setSelectedActivities] = useState<ActivityApiResponse[]>([]);
  const [selectedProposals, setSelectedProposals] = useState<ProposalApiResponse[]>([]);

  // Criação
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    setError(null);

    leadsService
      .getAll()
      .then((data) => {
        if (!isMounted) return;
        setLeads(data.map(toRecord));
      })
      .catch((err) => {
        if (!isMounted) return;
        setError(
          getApiErrorStatus(err) === 403
            ? 'Você não tem permissão para visualizar os leads.'
            : getApiErrorMessage(err, 'Não foi possível carregar os leads. Tente novamente.'),
        );
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [reloadToken]);

  const companyName = useCallback(
    (companyId: number | null) =>
      directory.companyById(companyId)?.name ?? (companyId === null ? 'Sem empresa' : `Empresa #${companyId}`),
    [directory],
  );

  const ownerName = useCallback(
    (userId: number | null) => directory.userName(userId) ?? (userId === null ? 'Não atribuído' : `Usuário #${userId}`),
    [directory],
  );

  const ownerOptions = useMemo(() => {
    const ids = new Set<number>();
    leads.forEach((lead) => {
      if (lead.user_id !== null) ids.add(lead.user_id);
    });
    return [
      { value: 'all', label: 'Todos os responsáveis' },
      ...Array.from(ids).map((id) => ({
        value: String(id),
        label: directory.userName(id) ?? `Usuário #${id}`,
      })),
    ];
  }, [leads, directory]);

  const hasFilters = search.trim() !== '' || ownerFilter !== 'all' || statusFilter !== 'all';

  const filteredLeads = useMemo(() => {
    const term = search.trim().toLowerCase();
    const result = leads.filter((lead) => {
      if (term) {
        const haystack = [
          lead.name,
          lead.email,
          lead.subject,
          companyName(lead.company_id),
          ownerName(lead.user_id),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(term)) return false;
      }
      if (ownerFilter !== 'all' && String(lead.user_id) !== ownerFilter) return false;
      if (statusFilter !== 'all' && leadDisplayStatus(lead) !== statusFilter) return false;
      return true;
    });

    result.sort((a, b) => {
      const diff = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      return sortOrder === 'asc' ? diff : -diff;
    });

    return result;
  }, [leads, search, ownerFilter, statusFilter, sortOrder, companyName, ownerName]);

  const totalPages = Math.max(1, Math.ceil(filteredLeads.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageLeads = useMemo(
    () => filteredLeads.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [filteredLeads, currentPage],
  );

  useEffect(() => {
    setPage(1);
  }, [search, ownerFilter, statusFilter, sortOrder]);

  const selectedLead = useMemo(
    () => (selectedId === null ? null : leads.find((lead) => lead.id === selectedId) ?? null),
    [leads, selectedId],
  );

  const selectedIndex = selectedLead ? pageLeads.findIndex((lead) => lead.id === selectedLead.id) : -1;

  // Contagens das abas são recarregadas pelo painel; ao trocar de lead, limpamos até vir a resposta.
  useEffect(() => {
    setSelectedActivities([]);
    setSelectedProposals([]);
  }, [selectedId]);

  const handleLeadUpdated = (updated: LeadRecord) => {
    setLeads((current) => current.map((lead) => (lead.id === updated.id ? updated : lead)));
  };

  const handleLeadDeleted = (id: number) => {
    setLeads((current) => current.filter((lead) => lead.id !== id));
    setSelectedId(null);
  };

  const handleClearFilters = () => {
    setSearch('');
    setOwnerFilter('all');
    setStatusFilter('all');
    setSortOrder('desc');
  };

  const handleCreateLead = async (data: LeadCreateFormData) => {
    setIsCreating(true);
    try {
      const created = await leadsService.create({
        name: data.name,
        email: data.email,
        phone: data.phone,
        company_id: data.companyId ?? null,
        subject: data.subject,
        description: data.description || null,
        estimated_value: data.estimatedValue,
        status: statusToApi[data.status],
      });
      const record: LeadRecord = {
        ...created,
        user_id: created.user_id ?? null,
        statusExibido: data.status,
      };
      setLeads((current) => [record, ...current]);
      setSearch('');
      setOwnerFilter('all');
      setStatusFilter('all');
      setSortOrder('desc');
      setPage(1);
      setSelectedId(record.id);
      setActiveTab('dados');
      setIsCreateOpen(false);
    } catch (err) {
      if (getApiErrorStatus(err) === 409) {
        throw new Error('Já existe um lead cadastrado com este e-mail.');
      }
      throw new Error(getApiErrorMessage(err, 'Não foi possível criar o lead. Tente novamente.'));
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-4 overflow-hidden p-5">
      <PageHeader
        title="Todas as Leads"
        meta={`${leads.length} ${leads.length === 1 ? 'lead' : 'leads'}`}
        actions={
          <Button
            variant="primary"
            icon={<Plus className="size-4" aria-hidden />}
            onClick={() => setIsCreateOpen(true)}
          >
            Criar Lead
          </Button>
        }
      />

      <FilterBar>
        <SearchInput
          value={search}
          onValueChange={setSearch}
          placeholder="Pesquisar leads..."
          className="w-[228px] shrink-0"
          label="Pesquisar leads"
        />
        <SelectFilter
          label="Filtrar por responsável"
          value={ownerFilter}
          onValueChange={setOwnerFilter}
          options={ownerOptions}
          icon={<User className="size-3.5" aria-hidden />}
          className="w-[184px] shrink-0"
        />
        <SelectFilter
          label="Filtrar por status"
          value={statusFilter}
          onValueChange={setStatusFilter}
          options={[
            { value: 'all', label: 'Todos os status' },
            ...LEAD_STATUSES.map((status) => ({ value: status, label: status })),
          ]}
          icon={<Filter className="size-3.5" aria-hidden />}
          className="w-[168px] shrink-0"
        />
        <Button
          variant="outline"
          className="shrink-0 font-normal"
          icon={<ArrowDownUp className="size-3.5 text-ink-3" aria-hidden />}
          onClick={() => setSortOrder((order) => (order === 'desc' ? 'asc' : 'desc'))}
          title={sortOrder === 'desc' ? 'Mais recentes primeiro' : 'Mais antigos primeiro'}
        >
          Ordenar por Data
        </Button>
        <ClearFilters onClick={handleClearFilters} visible={hasFilters} />
      </FilterBar>

      {error ? (
        <ErrorState message={error} onRetry={() => setReloadToken((token) => token + 1)} />
      ) : (
        <div className="flex min-h-0 flex-1 gap-4">
          {isLoading ? (
            <div className="flex min-h-0 flex-1 items-center justify-center rounded-lg border border-line bg-surface">
              <LoadingState message="Carregando leads..." />
            </div>
          ) : filteredLeads.length === 0 ? (
            <div className="flex min-h-0 flex-1 items-center justify-center rounded-lg border border-line bg-surface">
              <EmptyState
                title={leads.length === 0 ? 'Nenhum lead cadastrado ainda.' : 'Nenhum lead encontrado com estes filtros.'}
                action={
                  hasFilters ? (
                    <Button size="sm" variant="outline" onClick={handleClearFilters}>
                      Limpar filtros
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <LeadsTable
              leads={pageLeads}
              selectedId={selectedLead ? String(selectedLead.id) : null}
              onSelect={(lead) => setSelectedId(lead.id)}
              page={currentPage}
              totalPages={totalPages}
              onPageChange={setPage}
              companyName={companyName}
              ownerName={ownerName}
              showOwner={selectedLead === null}
            />
          )}

          {selectedLead ? (
            <LeadDetailPanel
              lead={selectedLead}
              activeTab={activeTab}
              onTabChange={setActiveTab}
              onClose={() => setSelectedId(null)}
              canGoPrevious={selectedIndex > 0}
              canGoNext={selectedIndex >= 0 && selectedIndex < pageLeads.length - 1}
              onPrevious={() => {
                if (selectedIndex > 0) setSelectedId(pageLeads[selectedIndex - 1].id);
              }}
              onNext={() => {
                if (selectedIndex >= 0 && selectedIndex < pageLeads.length - 1) {
                  setSelectedId(pageLeads[selectedIndex + 1].id);
                }
              }}
              onLeadUpdated={handleLeadUpdated}
              onLeadDeleted={handleLeadDeleted}
              activities={selectedActivities}
              proposals={selectedProposals}
              onActivitiesChange={setSelectedActivities}
              onProposalsChange={setSelectedProposals}
            />
          ) : null}
        </div>
      )}

      <LeadCreateDialog
        companies={directory.companies}
        isOpen={isCreateOpen}
        isSaving={isCreating}
        onClose={() => setIsCreateOpen(false)}
        onSave={handleCreateLead}
      />
    </div>
  );
};
