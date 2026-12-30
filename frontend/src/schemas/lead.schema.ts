import { z } from 'zod';
import { LEAD_STATUSES } from '../constants/lead-status';
import type { LeadStatusApi } from '../services/leads.service';

export const leadStatusEnum = z.enum(LEAD_STATUSES);

export type LeadStatus = z.infer<typeof leadStatusEnum>;

/** Mapeamento 1:1 entre as seis etapas da interface e as seis do backend. */
export const statusToApi: Record<LeadStatus, LeadStatusApi> = {
  Novo: 'new',
  'Em Contato': 'contacted',
  Qualificado: 'qualified',
  Negociação: 'negotiation',
  Ganho: 'won',
  Perdido: 'lost',
};

export const apiToStatus: Record<LeadStatusApi, LeadStatus> = {
  new: 'Novo',
  contacted: 'Em Contato',
  qualified: 'Qualificado',
  negotiation: 'Negociação',
  won: 'Ganho',
  lost: 'Perdido',
};

export function resolveLeadStatus(apiStatus: LeadStatusApi): LeadStatus {
  return apiToStatus[apiStatus] ?? 'Novo';
}

export const leadCreateSchema = z.object({
  name: z.string().min(3, 'O nome deve ter pelo menos 3 caracteres').max(100, 'O nome deve ter no máximo 100 caracteres'),
  email: z.string().email('Informe um e-mail válido'),
  phone: z
    .string()
    .refine(isValidPhone, 'Informe um telefone válido (9 a 11 dígitos, com DDD)'),
  companyId: z.number().int().positive().optional(),
  subject: z.string().min(3, 'O assunto deve ter pelo menos 3 caracteres').max(100, 'O assunto deve ter no máximo 100 caracteres'),
  description: z.string().max(500, 'A descrição deve ter no máximo 500 caracteres').optional(),
  estimatedValue: z.number().min(0, 'O valor estimado não pode ser negativo'),
  status: leadStatusEnum,
});

export type LeadCreateFormData = z.infer<typeof leadCreateSchema>;

/** Normaliza o telefone para dígitos (mesma regra do backend: 9–11 dígitos). */
export function normalizePhone(value: string): string {
  return value.replace(/\D/g, '');
}

export function isValidPhone(value: string): boolean {
  const digits = normalizePhone(value);
  return digits.length >= 9 && digits.length <= 11;
}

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
