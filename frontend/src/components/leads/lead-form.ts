import type { LeadStatus } from '../../schemas/lead.schema';
import { leadDisplayStatus, type LeadRecord } from './lead-types';

export interface LeadFormState {
  name: string;
  email: string;
  phone: string;
  companyId: number | null;
  subject: string;
  description: string;
  estimatedValue: number;
  /** Uma das seis etapas; o mesmo valor é enviado à API (1:1). */
  statusExibido: LeadStatus;
}

export function buildLeadFormState(lead: LeadRecord): LeadFormState {
  const statusExibido = leadDisplayStatus(lead);
  return {
    name: lead.name,
    email: lead.email,
    phone: lead.phone ?? '',
    companyId: lead.company_id,
    subject: lead.subject ?? '',
    description: lead.description ?? '',
    estimatedValue: lead.estimated_value ?? 0,
    statusExibido,
  };
}

export function isLeadFormDirty(form: LeadFormState, lead: LeadRecord): boolean {
  return (
    form.name.trim() !== lead.name ||
    form.email.trim() !== lead.email ||
    form.phone.trim() !== (lead.phone ?? '') ||
    form.companyId !== lead.company_id ||
    form.subject.trim() !== (lead.subject ?? '') ||
    form.description.trim() !== (lead.description ?? '') ||
    Number(form.estimatedValue) !== Number(lead.estimated_value ?? 0) ||
    form.statusExibido !== leadDisplayStatus(lead)
  );
}
