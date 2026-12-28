import React from 'react';
import type { LeadStatus } from '../../constants/lead-status';
import { cn } from './cn';

export type StatusTone =
  | 'new'
  | 'contact'
  | 'qualified'
  | 'negotiation'
  | 'won'
  | 'lost'
  | 'neutral';

const statusTone: Record<LeadStatus, StatusTone> = {
  Novo: 'new',
  'Em Contato': 'contact',
  Qualificado: 'qualified',
  Negociação: 'negotiation',
  Ganho: 'won',
  Perdido: 'lost',
};

const toneDotClasses: Record<StatusTone, string> = {
  new: 'bg-sage-2',
  contact: 'bg-committed',
  qualified: 'bg-sage',
  negotiation: 'bg-committed',
  won: 'bg-sage',
  lost: 'bg-lost',
  neutral: 'bg-line-strong',
};

export interface StatusDotProps {
  /** Rótulo em português; se não for uma etapa conhecida, cai em tom neutro. */
  status: LeadStatus | string;
  tone?: StatusTone;
  className?: string;
}

export const StatusDot: React.FC<StatusDotProps> = ({ status, tone, className }) => {
  const resolvedTone = tone ?? statusTone[status as LeadStatus] ?? 'neutral';

  return (
    <span className={cn('flex items-center gap-1.5 text-[13px] text-ink', className)}>
      <span
        className={cn('inline-block size-2 shrink-0 rounded-full', toneDotClasses[resolvedTone])}
        aria-hidden
      />
      {status}
    </span>
  );
};

