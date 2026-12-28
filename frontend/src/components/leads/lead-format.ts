import {
  Calendar,
  CircleCheck,
  CircleX,
  Clock,
  Ellipsis,
  Mail,
  MessageSquare,
  Phone,
  type LucideIcon,
} from 'lucide-react';
import type { ActivityTypeApi } from '../../services/activities.service';
import type { ProposalStatusApi } from '../../services/proposals.service';

const brlFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

/** R$ 418.000,00 — sempre com centavos, como nas referências. */
export function formatCurrency(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return brlFormatter.format(value);
}

function parseDate(value?: string | Date | null): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** 26 dez — usado na coluna "Criado em" da tabela. */
export function formatShortDate(value?: string | Date | null): string {
  const date = parseDate(value);
  if (!date) return '—';
  return date
    .toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
    .replace('.', '')
    .toLowerCase();
}

/** 26/12/2026 */
export function formatDate(value?: string | Date | null): string {
  const date = parseDate(value);
  if (!date) return '—';
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** 26/12/2026 14:20 */
export function formatDateTime(value?: string | Date | null): string {
  const date = parseDate(value);
  if (!date) return '—';
  const day = date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const time = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return `${day} ${time}`;
}

/** 26 dez 2026 · 10:30 — usado no histórico de atividades. */
export function formatTimestamp(value?: string | Date | null): string {
  const date = parseDate(value);
  if (!date) return '—';
  const day = date
    .toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
    .replace('.', '');
  const time = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return `${day} · ${time}`;
}

/** yyyy-MM-dd (input type="date") a partir de uma data ISO. */
export function toDateInputValue(value?: string | Date | null): string {
  const date = parseDate(value);
  if (!date) return '';
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function todayInputValue(): string {
  return toDateInputValue(new Date());
}

/** Data local (meio-dia) -> ISO, para campos de data sem hora. */
export function dateInputToIso(value: string): string | null {
  if (!value) return null;
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day, 12, 0, 0).toISOString();
}

export function getInitials(name?: string | null): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/** Primeiro + último nome: "Ana Beatriz Nogueira" -> "Ana Nogueira". */
export function displayUserName(name?: string | null): string {
  if (!name) return 'Não atribuído';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 2) return parts.join(' ');
  return `${parts[0]} ${parts[parts.length - 1]}`;
}

export const ACTIVITY_TYPE_OPTIONS: { value: ActivityTypeApi; label: string }[] = [
  { value: 'call', label: 'Ligação' },
  { value: 'meeting', label: 'Reunião' },
  { value: 'email', label: 'E-mail' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'other', label: 'Outro' },
];

export const ACTIVITY_TYPE_LABELS: Record<ActivityTypeApi, string> = {
  call: 'Ligação',
  meeting: 'Reunião',
  email: 'E-mail',
  whatsapp: 'WhatsApp',
  other: 'Outro',
};

/** O lucide não tem o glifo do WhatsApp; MessagesSquare é o mais próximo. */
export const ACTIVITY_TYPE_ICONS: Record<ActivityTypeApi, LucideIcon> = {
  call: Phone,
  meeting: Calendar,
  email: Mail,
  whatsapp: MessageSquare,
  other: Ellipsis,
};

export const PROPOSAL_STATUS_LABELS: Record<ProposalStatusApi, string> = {
  pending: 'Pendente',
  accepted: 'Aceita',
  rejected: 'Recusada',
};

export const PROPOSAL_STATUS_ICONS: Record<ProposalStatusApi, LucideIcon> = {
  pending: Clock,
  accepted: CircleCheck,
  rejected: CircleX,
};

export const PROPOSAL_STATUS_TEXT_CLASS: Record<ProposalStatusApi, string> = {
  pending: 'text-ink-2',
  accepted: 'text-sage',
  rejected: 'text-committed',
};
