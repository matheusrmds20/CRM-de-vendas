/** Etapas do funil na ordem de leitura, com os rótulos usados na interface. */
export const LEAD_STATUSES = [
  'Novo',
  'Em Contato',
  'Qualificado',
  'Negociação',
  'Ganho',
  'Perdido',
] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];

/** Status terminais não contam como carteira aberta. */
export const CLOSED_STATUSES: LeadStatus[] = ['Ganho', 'Perdido'];

export const OPEN_STATUSES: LeadStatus[] = LEAD_STATUSES.filter(
  (status) => !CLOSED_STATUSES.includes(status),
);

/** Etapas exibidas como barras no funil (Ganho e Perdido aparecem como resultado). */
export const FUNNEL_STAGE_STATUSES: LeadStatus[] = ['Novo', 'Em Contato', 'Qualificado', 'Negociação'];

