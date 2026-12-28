/** Utilidades de formatação e carga compartilhadas entre Empresas e Gestão de Empresas. */

const MONTHS_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

function parseDate(value?: string | Date | null): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** 27/05/2024 */
export function formatDate(value?: string | Date | null): string {
  const date = parseDate(value);
  if (!date) return '—';
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** 27 mai 2024 — usado na lista de contas. */
export function formatDayMonthYear(value?: string | Date | null): string {
  const date = parseDate(value);
  if (!date) return '—';
  const day = String(date.getDate()).padStart(2, '0');
  return `${day} ${MONTHS_SHORT[date.getMonth()]} ${date.getFullYear()}`;
}

/** 26/12 14:20 — usado nas últimas atividades. */
export function formatShortDateTime(value?: string | Date | null): string {
  const date = parseDate(value);
  if (!date) return '—';
  const day = date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  const time = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return `${day} ${time}`;
}

/** 12.345.678/0001-90; mantém o valor original se não tiver 14 dígitos. */
export function formatCnpj(value?: string | null): string {
  if (!value) return '—';
  const digits = value.replace(/\D/g, '');
  if (digits.length !== 14) return value;
  return digits.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
}
