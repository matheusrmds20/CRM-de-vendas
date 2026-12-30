import type { LeadStatus } from '../../constants/lead-status';
import type { LeadStatusApi } from '../../services/leads.service';
import { resolveLeadStatus } from '../../schemas/lead.schema';

/**
 * Lead no formato da tela de Leads: espelho da resposta da API, que já
 * aceita as seis etapas do funil (mapeamento 1:1 com a interface).
 */
export interface LeadRecord {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  company_id: number | null;
  user_id: number | null;
  subject: string;
  description: string | null;
  estimated_value: number | null;
  status: LeadStatusApi;
  created_at: string;
  updated_at: string | null;
  is_active: boolean;
}

export function leadDisplayStatus(lead: Pick<LeadRecord, 'status'>): LeadStatus {
  return resolveLeadStatus(lead.status);
}
