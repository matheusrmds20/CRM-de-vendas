import React from 'react';
import { cn } from './cn';

export interface PageHeaderProps {
  title: string;
  /** Contagem ou contexto curto exibido ao lado do título. Só dado, nunca frase. */
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  meta,
  actions,
  className,
}) => (
  <div className={cn('flex h-11 shrink-0 items-center justify-between gap-4', className)}>
    <div className="flex min-w-0 items-baseline gap-3">
      <h1 className="truncate text-[20px] font-semibold leading-7 text-ink">{title}</h1>
      {meta ? <span className="tabular shrink-0 text-[13px] text-ink-3">{meta}</span> : null}
    </div>
    {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
  </div>
);

