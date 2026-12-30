import { api } from './api';
import type { LeadApiResponse } from './leads.service';
import type { ActivityApiResponse } from './activities.service';

/** Status comercial da empresa (enum proprio da API, valores em ingles). */
export type CompanyStatusApi = 'prospect' | 'active' | 'negotiation' | 'inactive' | 'churned';

export interface CompanyApiResponse {
  id: number;
  name: string;
  cnpj: string;
  sector: string | null;
  status: CompanyStatusApi;
  is_active: boolean;
  created_at: string;
  updated_at: string | null;
}

export interface CompanyCreatePayload {
  name: string;
  cnpj: string;
  sector?: string | null;
  status?: CompanyStatusApi;
  is_active?: boolean;
}

export interface CompanyUpdatePayload {
  name?: string;
  cnpj?: string;
  sector?: string | null;
  status?: CompanyStatusApi;
  is_active?: boolean;
}

export type CompanyStatusFilter = 'active' | 'inactive' | 'all';

export interface CompanyListFilters {
  /** Filtro por is_active (soft delete). Padrao da API: active. */
  status?: CompanyStatusFilter;
  /** Filtro por setor (case-insensitive). */
  sector?: string | null;
  /** Filtro pelo status comercial (prospect|active|negotiation|inactive|churned). */
  companyStatus?: CompanyStatusApi | null;
}

export const companiesService = {
  /** Por padrao retorna apenas empresas ativas. */
  async getAll(status: CompanyStatusFilter = 'active'): Promise<CompanyApiResponse[]> {
    const response = await api.get<CompanyApiResponse[]>('/companies', {
      params: status === 'active' ? undefined : { status },
    });
    return response.data;
  },

  /** Lista com filtros opcionais de is_active, setor e status comercial. */
  async list(filters: CompanyListFilters = {}): Promise<CompanyApiResponse[]> {
    const params: Record<string, string> = {};
    if (filters.status && filters.status !== 'active') params.status = filters.status;
    if (filters.sector) params.sector = filters.sector;
    if (filters.companyStatus) params.company_status = filters.companyStatus;
    const response = await api.get<CompanyApiResponse[]>('/companies', { params });
    return response.data;
  },

  /** Setores distintos ja cadastrados (para os combos de filtro). */
  async getSectors(): Promise<string[]> {
    const response = await api.get<string[]>('/companies/sectors');
    return response.data;
  },

  /** Leads ativos da empresa (sales: apenas os da propria carteira). */
  async getLeads(companyId: number): Promise<LeadApiResponse[]> {
    const response = await api.get<LeadApiResponse[]>(`/companies/${companyId}/leads`);
    return response.data;
  },

  /** Ultimas atividades dos leads da empresa (mais recentes primeiro). */
  async getActivities(companyId: number, limit?: number): Promise<ActivityApiResponse[]> {
    const response = await api.get<ActivityApiResponse[]>(`/companies/${companyId}/activities`, {
      params: limit ? { limit } : undefined,
    });
    return response.data;
  },

  async create(payload: CompanyCreatePayload): Promise<CompanyApiResponse> {
    const response = await api.post<CompanyApiResponse>('/companies/create', payload);
    return response.data;
  },

  async update(id: number, payload: CompanyUpdatePayload): Promise<CompanyApiResponse> {
    const response = await api.patch<CompanyApiResponse>(`/companies/update/${id}`, payload);
    return response.data;
  },

  async delete(id: number): Promise<CompanyApiResponse> {
    const response = await api.delete<CompanyApiResponse>(`/companies/delete/${id}`);
    return response.data;
  },
};