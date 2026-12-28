import { z } from 'zod';
import { LEAD_STATUSES } from '../constants/lead-status';
import type { LeadStatusApi } from '../services/leads.service';

export const leadStatusEnum = z.enum(LEAD_STATUSES);

export type LeadStatus = z.infer<typeof leadStatusEnum>;

/**
 * As seis etapas exibidas na interface são mapeadas para as quatro aceitas
 * pela API.  guarda a etapa escolhida quando ela não tem
 * representação própria no backend (Qualificado/Negociação -> contacted),
 * para que o rótulo não regrida ao recarregar a lista.
 */
export const statusToApi: Record<LeadStatus, LeadStatusApi> = {
  Novo: 'new',
  'Em Contato': 'contacted',
  Qualificado: 'contacted',
  Negociação: 'contacted',
  Ganho: 'won',
  Perdido: 'lost',
};

export const apiToStatus: Record<LeadStatusApi, LeadStatus> = {
  new: 'Novo',
  contacted: 'Em Contato',
  won: 'Ganho',
  lost: 'Perdido',
};

export function resolveLeadStatus(
  apiStatus: LeadStatusApi,
  statusExibido?: LeadStatus | null,
): LeadStatus {
  if (statusExibido && statusToApi[statusExibido] === apiStatus) return statusExibido;
  return apiToStatus[apiStatus] ?? 'Novo';
}

export const leadCreateSchema = z.object({
  name: z.string().min(3, 'O nome deve ter pelo menos 3 caracteres').max(100, 'O nome deve ter no máximo 100 caracteres'),
  email: z.string().email('Informe um e-mail válido'),
  phone: z.string().min(9, 'Informe um telefone válido').max(20, 'O telefone deve ter no máximo 20 caracteres'),
  companyId: z.number().int().positive().optional(),
  subject: z.string().min(3, 'O assunto deve ter pelo menos 3 caracteres').max(100, 'O assunto deve ter no máximo 100 caracteres'),
  description: z.string().max(500, 'A descrição deve ter no máximo 500 caracteres').optional(),
  estimatedValue: z.number().min(0, 'O valor estimado não pode ser negativo'),
  status: leadStatusEnum,
});

export type LeadCreateFormData = z.infer<typeof leadCreateSchema>;

export const activityFormSchema = z.object({
  activityType: z.enum(['call', 'meeting', 'email', 'whatsapp', 'other']),
  description: z.string().trim().min(3, 'Descreva a atividade em pelo menos 3 caracteres').max(500, 'A descrição deve ter no máximo 500 caracteres'),
  doneAt: z.string().min(1, 'Informe a data em que a atividade foi realizada'),
});

export type ActivityFormInput = z.infer<typeof activityFormSchema>;

export const proposalFormSchema = z.object({
  value: z.number({ error: 'Informe o valor da proposta' }).min(0, 'O valor não pode ser negativo'),
  status: z.enum(['pending', 'accepted', 'rejected']),
  sentAt: z.string().min(1, 'Informe a data de envio'),
});

export type ProposalFormInput = z.infer<typeof proposalFormSchema>;
