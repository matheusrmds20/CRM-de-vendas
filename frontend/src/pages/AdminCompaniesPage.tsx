import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CircleDot, Filter, Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';
import { Button } from '../components/ui/Button';
import { FilterBar, SearchInput, SelectFilter, ClearFilters } from '../components/ui/FilterBar';
import { EmptyState, ErrorState, InlineAlert, LoadingState } from '../components/ui/Feedback';
import { TableFooter } from '../components/ui/Table';
import { Pagination } from '../components/ui/Pagination';
import { ConfirmDialog } from '../components/ui/Dialog';
import { cn } from '../components/ui/cn';
import { CompanyModal } from '../components/companies/CompanyModal';
import { formatCnpj, formatDate } from '../components/companies/company-format';
import { companiesService, type CompanyApiResponse } from '../services/companies.service';
import { getApiErrorMessage, getApiErrorStatus } from '../services/apiError';
import {
  COMPANY_STATUS_LABELS,
  COMPANY_STATUS_VALUES,
  toSectorPayload,
  type CompanyFormInput,
} from '../schemas/company.schema';

const PAGE_SIZE = 10;

type StateFilter = 'all' | 'active' | 'inactive';

const ALL = 'all';

export const AdminCompaniesPage: React.FC = () => {
  const [companies, setCompanies] = useState<CompanyApiResponse[]>([]);
  const [isFetching, setIsFetching] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState<StateFilter>('all');
  const [sectorFilter, setSectorFilter] = useState<string>(ALL);
  const [companyStatusFilter, setCompanyStatusFilter] = useState<string>(ALL);
  const [page, setPage] = useState(1);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<CompanyApiResponse | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const [pendingDelete, setPendingDelete] = useState<CompanyApiResponse | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    setIsFetching(true);
    setFetchError(null);

    // status=all: a gestao mostra ativas e inativas; o filtro fino e local.
    companiesService
      .list({ status: 'all' })
      .then((data) => {
        if (isMounted) setCompanies(data);
      })
      .catch((err) => {
        if (!isMounted) return;
        setFetchError(
          getApiErrorStatus(err) === 403
            ? 'Você não tem permissão para gerenciar as empresas.'
            : getApiErrorMessage(err, 'Não foi possível carregar as empresas. Tente novamente.'),
        );
      })
      .finally(() => {
        if (isMounted) setIsFetching(false);
      });

    return () => {
      isMounted = false;
    };
  }, [reloadToken]);

  const handleRetry = useCallback(() => setReloadToken((token) => token + 1), []);

  const hasFilters =
    search.trim() !== '' ||
    stateFilter !== 'all' ||
    sectorFilter !== ALL ||
    companyStatusFilter !== ALL;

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
    const digits = term.replace(/\D/g, '');
    return companies.filter((company) => {
      if (stateFilter === 'active' && !company.is_active) return false;
      if (stateFilter === 'inactive' && company.is_active) return false;
      if (sectorFilter !== ALL && (company.sector ?? '') !== sectorFilter) return false;
      if (companyStatusFilter !== ALL && company.status !== companyStatusFilter) return false;
      if (!term) return true;
      const byName = company.name.toLowerCase().includes(term);
      const bySector = (company.sector ?? '').toLowerCase().includes(term);
      const cnpjDigits = company.cnpj.replace(/\D/g, '');
      const byCnpj = digits.length > 0 ? cnpjDigits.includes(digits) : false;
      return byName || bySector || byCnpj;
    });
  }, [companies, search, stateFilter, sectorFilter, companyStatusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredCompanies.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visibleCompanies = useMemo(
    () => filteredCompanies.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [filteredCompanies, currentPage],
  );

  useEffect(() => {
    setPage(1);
  }, [search, stateFilter, sectorFilter, companyStatusFilter]);

  const rangeStart = (currentPage - 1) * PAGE_SIZE;
  const rangeLabel =
    filteredCompanies.length === 0
      ? 'Nenhuma empresa'
      : `${rangeStart + 1}–${Math.min(rangeStart + PAGE_SIZE, filteredCompanies.length)} de ${filteredCompanies.length}`;

  const handleOpenCreate = () => {
    setEditingCompany(null);
    setIsModalOpen(true);
    setActionError(null);
  };

  const handleOpenEdit = (company: CompanyApiResponse) => {
    setEditingCompany(company);
    setIsModalOpen(true);
    setActionError(null);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingCompany(null);
  };

  const handleSave = async (data: CompanyFormInput) => {
    setActionError(null);
    setActionSuccess(null);
    try {
      if (editingCompany) {
        const updated = await companiesService.update(editingCompany.id, {
          name: data.name.trim(),
          cnpj: data.cnpj.trim(),
          sector: toSectorPayload(data.sector),
          status: data.status,
        });
        setCompanies((current) =>
          current.map((company) => (company.id === updated.id ? updated : company)),
        );
        setActionSuccess(`Empresa "${updated.name}" atualizada.`);
      } else {
        const created = await companiesService.create({
          name: data.name.trim(),
          cnpj: data.cnpj.trim(),
          sector: toSectorPayload(data.sector),
          status: data.status,
        });
        setCompanies((current) => [created, ...current]);
        setActionSuccess(`Empresa "${created.name}" cadastrada.`);
        setSearch('');
        setStateFilter('all');
        setSectorFilter(ALL);
        setCompanyStatusFilter(ALL);
        setPage(1);
      }
    } catch (err) {
      if (getApiErrorStatus(err) === 409) {
        throw new Error('Já existe uma empresa cadastrada com este CNPJ.', { cause: err });
      }
      if (getApiErrorStatus(err) === 403) {
        throw new Error('Você não tem permissão para salvar empresas.', { cause: err });
      }
      throw new Error(getApiErrorMessage(err, 'Não foi possível salvar a empresa.'), { cause: err });
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setIsDeleting(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      await companiesService.delete(pendingDelete.id);
      setCompanies((current) => current.filter((company) => company.id !== pendingDelete.id));
      setActionSuccess(`Empresa "${pendingDelete.name}" excluída.`);
      if (selectedId === pendingDelete.id) setSelectedId(null);
      setPendingDelete(null);
    } catch (err) {
      setPendingDelete(null);
      setActionError(
        getApiErrorStatus(err) === 400
          ? getApiErrorMessage(
              err,
              'Não é possível excluir esta empresa: existem leads vinculados a ela.',
            )
          : getApiErrorStatus(err) === 403
            ? 'Você não tem permissão para excluir empresas.'
            : getApiErrorMessage(err, 'Não foi possível excluir a empresa.'),
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const clearFilters = () => {
    setSearch('');
    setStateFilter('all');
    setSectorFilter(ALL);
    setCompanyStatusFilter(ALL);
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-hidden p-5">
      <PageHeader
        title="Gestão de Empresas"
        meta={`${companies.length} ${companies.length === 1 ? 'empresa' : 'empresas'}`}
        actions={
          <Button variant="primary" icon={<Plus className="size-4" aria-hidden />} onClick={handleOpenCreate}>
            Adicionar Nova Empresa
          </Button>
        }
      />

      <FilterBar>
        <SearchInput
          value={search}
          onValueChange={setSearch}
          placeholder="Pesquisar empresas..."
          className="w-[244px] shrink-0"
          label="Pesquisar empresas"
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
          label="Filtrar por status comercial"
          value={companyStatusFilter}
          onValueChange={setCompanyStatusFilter}
          options={[
            { value: ALL, label: 'Todos os status' },
            ...COMPANY_STATUS_VALUES.map((value) => ({ value, label: COMPANY_STATUS_LABELS[value] })),
          ]}
          icon={<CircleDot className="size-3.5" aria-hidden />}
          className="w-[190px] shrink-0"
        />
        <SelectFilter
          label="Filtrar por situação"
          value={stateFilter}
          onValueChange={(value) => setStateFilter(value as StateFilter)}
          options={[
            { value: 'all', label: 'Ativas e inativas' },
            { value: 'active', label: 'Ativas' },
            { value: 'inactive', label: 'Inativas' },
          ]}
          icon={<Filter className="size-3.5" aria-hidden />}
          className="w-[180px] shrink-0"
        />
        <ClearFilters onClick={clearFilters} visible={hasFilters} className="ml-auto" />
      </FilterBar>

      {actionSuccess ? (
        <InlineAlert tone="success" className="shrink-0">
          {actionSuccess}
        </InlineAlert>
      ) : null}

      {actionError ? (
        <InlineAlert tone="danger" className="shrink-0">
          {actionError}
        </InlineAlert>
      ) : null}

      {fetchError ? (
        <ErrorState message={fetchError} onRetry={handleRetry} />
      ) : isFetching ? (
        <div className="flex min-h-0 flex-1 items-center justify-center rounded-lg border border-line bg-surface">
          <LoadingState message="Carregando empresas..." />
        </div>
      ) : (
        <section
          className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-line bg-surface"
          aria-label="Gestão de Empresas"
        >
          {filteredCompanies.length === 0 ? (
            <div className="flex flex-1 items-center justify-center">
              <EmptyState
                title={
                  companies.length === 0
                    ? 'Nenhuma empresa cadastrada. Clique em "Adicionar Nova Empresa" para começar.'
                    : 'Nenhuma empresa encontrada com estes filtros.'
                }
                action={
                  hasFilters ? (
                    <Button size="sm" variant="outline" onClick={clearFilters}>
                      Limpar filtros
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <div className="min-h-0 flex-1 overflow-y-auto scroll-thin">
              <table className="w-full table-fixed border-collapse text-left">
                <caption className="sr-only">Gestão de Empresas</caption>
                <colgroup>
                  <col style={{ width: '31%' }} />
                  <col style={{ width: '27%' }} />
                  <col style={{ width: '20%' }} />
                  <col style={{ width: '22%' }} />
                </colgroup>
                <thead className="sticky top-0 z-10">
                  <tr className="h-8 bg-surface-muted text-[12px] font-medium uppercase tracking-[0.04em] text-ink-3">
                    <th scope="col" className="border-b border-line px-4 font-medium">
                      Empresa
                    </th>
                    <th scope="col" className="border-b border-line px-2 font-medium">
                      CNPJ / Ramo
                    </th>
                    <th scope="col" className="border-b border-line px-2 font-medium">
                      Criado em
                    </th>
                    <th scope="col" className="border-b border-line pl-2 pr-4 text-right font-medium">
                      Ações
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visibleCompanies.map((company) => {
                    const isSelected = selectedId === company.id;
                    return (
                      <tr
                        key={company.id}
                        onClick={() => setSelectedId(company.id)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            setSelectedId(company.id);
                          }
                        }}
                        tabIndex={0}
                        aria-selected={isSelected}
                        className={cn(
                          'group h-12 cursor-pointer border-b border-line last:border-b-0',
                          isSelected ? 'bg-sage-fill' : 'hover:bg-surface-muted focus-visible:bg-surface-muted',
                        )}
                      >
                        <td className="px-4">
                          <span
                            className={cn(
                              'block truncate text-[14px] leading-5',
                              isSelected ? 'font-semibold text-[#1F3325]' : 'font-medium text-ink',
                            )}
                            title={company.name}
                          >
                            {company.name}
                          </span>
                        </td>
                        <td
                          className={cn(
                            'tabular px-2 text-[13px]',
                            isSelected ? 'text-[#40544A]' : 'text-ink-2',
                          )}
                          title={
                            company.sector
                              ? `${formatCnpj(company.cnpj)} · ${company.sector}`
                              : formatCnpj(company.cnpj)
                          }
                        >
                          <span className="block truncate">{formatCnpj(company.cnpj)}</span>
                          {company.sector ? (
                            <span className="block truncate text-[12px] text-ink-3 capitalize">
                              {company.sector}
                            </span>
                          ) : null}
                        </td>
                        <td
                          className={cn(
                            'tabular whitespace-nowrap px-2 text-[13px]',
                            isSelected ? 'text-[#40544A]' : 'text-ink-2',
                          )}
                        >
                          {formatDate(company.created_at)}
                        </td>
                        <td className="px-4">
                          <div
                            className={cn(
                              'flex items-center justify-end gap-1 transition-opacity',
                              isSelected
                                ? 'opacity-100'
                                : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100',
                            )}
                          >
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                handleOpenEdit(company);
                              }}
                              aria-label={`Editar ${company.name}`}
                              title="Editar"
                              className={cn(
                                'flex size-7 items-center justify-center rounded-md text-ink-2 transition-colors',
                                isSelected ? 'hover:bg-[#E4EBE3] hover:text-ink' : 'text-ink-3 hover:bg-surface-hover hover:text-ink',
                              )}
                            >
                              <Pencil className="size-4" aria-hidden />
                            </button>
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                setPendingDelete(company);
                              }}
                              aria-label={`Excluir ${company.name}`}
                              title="Excluir"
                              className={cn(
                                'flex size-7 items-center justify-center rounded-md transition-colors',
                                isSelected
                                  ? 'text-ink-2 hover:bg-[#E4EBE3] hover:text-terra-deep'
                                  : 'text-ink-3 hover:bg-surface-hover hover:text-terra-deep',
                              )}
                            >
                              <Trash2 className="size-4" aria-hidden />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <TableFooter rangeLabel={rangeLabel} className="h-[52px]">
            <Pagination page={currentPage} totalPages={totalPages} onPageChange={setPage} />
          </TableFooter>
        </section>
      )}

      <CompanyModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        onSave={handleSave}
        initialData={editingCompany}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Excluir empresa"
        description={
          pendingDelete ? (
            <>
              Excluir a empresa{' '}
              <strong className="font-medium text-ink">{pendingDelete.name}</strong>? Só é possível
              excluir empresas sem leads vinculados. Esta ação não pode ser desfeita.
            </>
          ) : null
        }
        confirmLabel="Excluir empresa"
        isBusy={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
};
