import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Filter, RefreshCw, Tags } from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';
import { FilterBar, SearchInput, SelectFilter, ClearFilters } from '../components/ui/FilterBar';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/Feedback';
import { CompaniesTable } from '../components/companies/CompaniesTable';
import { CompanyReadPanel } from '../components/companies/CompanyReadPanel';
import {
  useCompanyDirectory,
  useCompanyLeads,
} from '../components/companies/useCompanyDirectory';
import { companiesService, type CompanyApiResponse } from '../services/companies.service';
import { getApiErrorMessage, getApiErrorStatus } from '../services/apiError';

const PAGE_SIZE = 10;

const ALL = 'all';

export const CompaniesPage: React.FC = () => {
  const navigate = useNavigate();
  const directory = useCompanyDirectory();

  const [companies, setCompanies] = useState<CompanyApiResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sectorFilter, setSectorFilter] = useState<string>(ALL);
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    setError(null);

    companiesService
      .getAll()
      .then((data) => {
        if (!isMounted) return;
        setCompanies(data);
      })
      .catch((err) => {
        if (!isMounted) return;
        setError(
          getApiErrorStatus(err) === 403
            ? 'Você não tem permissão para visualizar as empresas.'
            : getApiErrorMessage(err, 'Não foi possível carregar as empresas. Tente novamente.'),
        );
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [reloadToken]);

  const handleRefresh = useCallback(() => {
    setReloadToken((token) => token + 1);
  }, []);

  const hasFilters = search.trim() !== '' || statusFilter !== 'all' || sectorFilter !== ALL;

  /** Setores disponiveis no combo (da propria lista carregada). */
  const sectorOptions = useMemo(() => {
    const unique = new Set<string>();
    companies.forEach((company) => {
      if (company.sector) unique.add(company.sector);
    });
    return [...unique].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [companies]);

  const filteredCompanies = useMemo(() => {
    const term = search.trim().toLowerCase();
    const onlyDigits = term.replace(/\D/g, '');
    return companies.filter((company) => {
      if (statusFilter === 'active' && !company.is_active) return false;
      if (statusFilter === 'inactive' && company.is_active) return false;
      if (sectorFilter !== ALL && (company.sector ?? '') !== sectorFilter) return false;
      if (!term) return true;

      const byName = company.name.toLowerCase().includes(term);
      const bySector = (company.sector ?? '').toLowerCase().includes(term);
      const cnpjDigits = company.cnpj.replace(/\D/g, '');
      const byCnpj = onlyDigits.length > 0 ? cnpjDigits.includes(onlyDigits) : cnpjDigits.includes(term);
      return byName || bySector || byCnpj;
    });
  }, [companies, search, statusFilter, sectorFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredCompanies.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visibleCompanies = useMemo(
    () => filteredCompanies.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [filteredCompanies, currentPage],
  );

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, sectorFilter]);

  // Mantém uma seleção válida: quando a empresa selecionada some do filtro/página,
  // seleciona a primeira visível (comportamento de leitura).
  useEffect(() => {
    if (filteredCompanies.length === 0) {
      setSelectedId(null);
      return;
    }
    const stillVisible = selectedId !== null && filteredCompanies.some((company) => company.id === selectedId);
    if (!stillVisible) setSelectedId(filteredCompanies[0].id);
  }, [filteredCompanies, selectedId]);

  const selectedIndex = filteredCompanies.findIndex((company) => company.id === selectedId);
  const selectedCompany = selectedIndex >= 0 ? filteredCompanies[selectedIndex] : null;

  // Leads/atividades vem da API por empresa selecionada (sem N+1 no cliente).
  const companyLeads = useCompanyLeads(selectedCompany?.id ?? null, reloadToken, directory.userName);

  const rangeStart = (currentPage - 1) * PAGE_SIZE;
  const rangeLabel =
    filteredCompanies.length === 0
      ? 'Nenhuma empresa'
      : `${rangeStart + 1}–${Math.min(rangeStart + PAGE_SIZE, filteredCompanies.length)} de ${filteredCompanies.length}`;

  const handleClearFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setSectorFilter(ALL);
  };

  const goToCompany = (offset: number) => {
    const next = filteredCompanies[selectedIndex + offset];
    if (!next) return;
    setSelectedId(next.id);
    // Acompanha a página para que o painel e a linha selecionada fiquem visíveis.
    const nextPage = Math.floor((selectedIndex + offset) / PAGE_SIZE) + 1;
    if (nextPage !== currentPage) setPage(nextPage);
  };

  const activeCount = companies.filter((company) => company.is_active).length;

  return (
    <div className="flex h-full min-h-0 flex-col gap-4 overflow-hidden p-5">
      <PageHeader
        title="Empresas"
        meta={`${companies.length} ${companies.length === 1 ? 'empresa vinculada' : 'empresas vinculadas'}`}
        actions={
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isLoading}
            className="flex h-9 items-center gap-2 rounded-md border border-line-strong bg-surface px-2.5 text-[13px] font-medium text-ink-2 transition-colors hover:border-line-hover hover:text-ink disabled:opacity-50"
          >
            <RefreshCw className={isLoading ? 'size-4 animate-spin text-ink-3' : 'size-4 text-ink-3'} aria-hidden />
            Atualizar
          </button>
        }
      />

      <FilterBar>
        <SearchInput
          value={search}
          onValueChange={setSearch}
          placeholder="Pesquisar por nome ou CNPJ"
          className="w-[240px] shrink-0"
          label="Pesquisar empresas por nome ou CNPJ"
        />
        <SelectFilter
          label="Filtrar por setor"
          value={sectorFilter}
          onValueChange={setSectorFilter}
          options={[
            { value: ALL, label: 'Todos os setores' },
            ...sectorOptions.map((sector) => ({ value: sector, label: sector })),
          ]}
          icon={<Tags className="size-3.5" aria-hidden />}
          className="w-[176px] shrink-0 capitalize"
        />
        <SelectFilter
          label="Filtrar por status"
          value={statusFilter}
          onValueChange={setStatusFilter}
          options={[
            { value: 'all', label: 'Todos os status' },
            { value: 'active', label: 'Ativos' },
            { value: 'inactive', label: 'Inativos' },
          ]}
          icon={<Filter className="size-3.5" aria-hidden />}
          className="w-[168px] shrink-0"
        />
        <span className="tabular ml-1 text-[13px] text-ink-3">
          {search.trim() !== '' || statusFilter !== 'all' || sectorFilter !== ALL
            ? `${filteredCompanies.length} de ${companies.length} ${companies.length === 1 ? 'empresa' : 'empresas'}`
            : `${activeCount} ${activeCount === 1 ? 'ativa' : 'ativas'}`}
        </span>
        <ClearFilters onClick={handleClearFilters} visible={hasFilters} />
      </FilterBar>

      {error ? (
        <ErrorState message={error} onRetry={handleRefresh} />
      ) : isLoading ? (
        <div className="flex min-h-0 flex-1 items-center justify-center rounded-lg border border-line bg-surface">
          <LoadingState message="Carregando empresas..." />
        </div>
      ) : companies.length === 0 ? (
        <div className="flex min-h-0 flex-1 items-center justify-center rounded-lg border border-line bg-surface">
          <EmptyState title="Nenhuma empresa cadastrada." />
        </div>
      ) : filteredCompanies.length === 0 ? (
        <div className="flex min-h-0 flex-1 items-center justify-center rounded-lg border border-line bg-surface">
          <EmptyState
            title="Nenhuma empresa encontrada com estes filtros."
            action={
              <button
                type="button"
                onClick={handleClearFilters}
                className="flex h-7 items-center gap-1 rounded-md border border-line-strong bg-surface px-2 text-[13px] font-medium text-ink-2 hover:border-line-hover hover:text-ink"
              >
                <Tags className="size-3.5" aria-hidden />
                Limpar filtros
              </button>
            }
          />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 items-start gap-4">
          <CompaniesTable
            className="max-h-full"
            companies={visibleCompanies}
            selectedId={selectedId}
            onSelect={(company) => setSelectedId(company.id)}
            total={filteredCompanies.length}
            page={currentPage}
            totalPages={totalPages}
            onPageChange={setPage}
            rangeLabel={rangeLabel}
          />

          {selectedCompany ? (
            <CompanyReadPanel
              className="max-h-full"
              company={selectedCompany}
              leads={companyLeads.leads}
              activities={companyLeads.activities}
              isLoadingLeads={companyLeads.isLoading}
              leadsError={companyLeads.leadsError}
              canGoPrevious={selectedIndex > 0}
              canGoNext={selectedIndex < filteredCompanies.length - 1}
              onPrevious={() => goToCompany(-1)}
              onNext={() => goToCompany(1)}
              onOpenLead={(leadId) => navigate('/leads', { state: { leadId } })}
            />
          ) : null}
        </div>
      )}
    </div>
  );
};
