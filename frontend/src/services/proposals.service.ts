import { api } from './api';

export type ProposalStatusApi = 'pending' | 'accepted' | 'rejected';

export interface ProposalApiResponse {
  id: number;
  lead_id: number;
  user_id: number;
  status: ProposalStatusApi;
  value: number;
  sent_at: string | null;
  created_at: string;
  updated_at: string | null;
}

export interface ProposalCreatePayload {
  lead_id: number;
  status?: ProposalStatusApi;
  value: number;
  sent_at?: string | null;
}

export interface ProposalUpdatePayload {
  status?: ProposalStatusApi;
  value?: number;
  sent_at?: string | null;
}

export interface ProposalFilters {
  status?: ProposalStatusApi;
  lead_id?: number;
  /** Data inicial (ISO) — compara com created_at ou sent_at (ver date_field). */
  from?: string;
  to?: string;
  date_field?: 'created_at' | 'sent_at';
  limit?: number;
  offset?: number;
}

export interface ProposalSummaryResponse {
  pending_count: number;
  pending_leads: number;
  pending_value: number;
  accepted_value: number;
}

export const proposalsService = {
  async getAll(filters: ProposalFilters = {}): Promise<ProposalApiResponse[]> {
    const response = await api.get<ProposalApiResponse[]>('/proposals', { params: filters });
    return response.data;
  },
  async getSummary(
    filters: Pick<ProposalFilters, 'from' | 'to' | 'date_field'> = {},
  ): Promise<ProposalSummaryResponse> {
    const response = await api.get<ProposalSummaryResponse>('/proposals/summary', { params: filters });
    return response.data;
  },
  async create(payload: ProposalCreatePayload): Promise<ProposalApiResponse> {
    const response = await api.post<ProposalApiResponse>('/proposals/create', payload);
    return response.data;
  },
  async update(id: number, payload: ProposalUpdatePayload): Promise<ProposalApiResponse> {
    const response = await api.patch<ProposalApiResponse>(`/proposals/update/${id}`, payload);
    return response.data;
  },
  async delete(id: number): Promise<ProposalApiResponse> {
    const response = await api.delete<ProposalApiResponse>(`/proposals/delete/${id}`);
    return response.data;
  },
  async getByLeadId(leadId: number): Promise<ProposalApiResponse[]> {
    const response = await api.get<ProposalApiResponse[]>(`/proposals/lead_id/${leadId}`);
    return response.data;
  },
};
