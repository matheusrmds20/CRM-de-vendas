import React from 'react';
import { ChevronDown } from 'lucide-react';
import { LEAD_STATUSES, type LeadStatus } from '../../constants/lead-status';
import { cn } from '../ui/cn';

/** Mesma paleta de pontos do StatusDot, exposta à parte para o ponto do select. */
const dotClass: Record<LeadStatus, string> = {
  Novo: 'bg-sage-2',
  'Em Contato': 'bg-committed',
  Qualificado: 'bg-sage',
  Negociação: 'bg-committed',
  Ganho: 'bg-sage',
  Perdido: 'bg-lost',
};

export interface LeadStatusSelectProps {
  id?: string;
  value: LeadStatus;
  onChange: (status: LeadStatus) => void;
  className?: string;
  disabled?: boolean;
}

/**
 * Select de etapa do funil com o ponto de status ao lado do valor.
 * O elemento nativo atende teclado/leitor de tela; o ponto é desenhado por cima
 * porque <option> não aceita mark-up.
 */
export const LeadStatusSelect: React.FC<LeadStatusSelectProps> = ({
  id,
  value,
  onChange,
  className,
  disabled,
}) => (
  <div className={cn('relative', className)}>
    <select
      id={id}
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value as LeadStatus)}
      className="h-9 w-full appearance-none rounded-md border border-line-strong bg-surface pl-7 pr-8 text-[13px] text-ink transition-colors hover:border-line-hover focus:border-sage focus:outline-none focus:ring-3 focus:ring-sage-fill-2 disabled:opacity-60"
    >
      {LEAD_STATUSES.map((status) => (
        <option key={status} value={status}>
          {status}
        </option>
      ))}
    </select>

    <span
      aria-hidden
      className={cn(
        'pointer-events-none absolute left-2.5 top-1/2 size-2 -translate-y-1/2 rounded-full',
        dotClass[value],
      )}
    />

    <ChevronDown
      className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-3"
      aria-hidden
    />
  </div>
);
