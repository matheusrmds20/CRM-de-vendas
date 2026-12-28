import type { LeadStatus } from '../../constants/lead-status';
import type { LeadStatusApi } from '../../services/leads.service';
import { resolveLeadStatus } from '../../schemas/lead.schema';

/**
 * Lead no formato da tela de Leads: espelho da resposta da API (que só tem
 * new/contacted/won/lost) mais a etapa exibida na interface, preservada
 * localmente enquanto o backend não aceitar as seis etapas.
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
  /** Etapa escolhida na interface; prevalece quando mapeia para o mesmo status da API. */
  statusExibido: LeadStatus | null;
  created_at: string;
  updated_at: string | null;
  is_active: boolean;
}

export function leadDisplayStatus(lead: Pick<LeadRecord, 'status' | 'statusExibido'>): LeadStatus {
  return resolveLeadStatus(lead.status, lead.statusExibido);
}
