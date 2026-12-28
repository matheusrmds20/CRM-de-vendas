import React from 'react';
import { cn } from './cn';

export interface PanelProps extends React.HTMLAttributes<HTMLElement> {
  /** `raised` apenas para o painel lateral de detalhe; o resto fica em nível 0. */
  elevation?: 'flat' | 'raised';
  as?: React.ElementType;
}

export const Panel: React.FC<PanelProps> = ({
  elevation = 'flat',
  as,
  className,
  children,
  ...props
}) => {
  const Component = (as ?? 'section') as React.ElementType;

  return (
    <Component
      className={cn(
        'overflow-hidden rounded-lg border border-line bg-surface',
        elevation === 'raised' && 'shadow-[0_8px_20px_-16px_rgba(43,36,32,0.55)]',
        className,
      )}
      {...props}
    >
      {children}
    </Component>
  );
};

export interface PanelHeaderProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  heading: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  /** Altura fixa do cabeçalho da faixa de seção (44px por padrão). */
  compact?: boolean;
}

export const PanelHeader: React.FC<PanelHeaderProps> = ({
  heading,
  subtitle,
  actions,
  compact = true,
  className,
  children,
  ...props
}) => (
  <div
    className={cn(
      'flex shrink-0 items-center justify-between gap-3 border-b border-line px-4',
      compact ? 'h-11' : 'py-3',
      className,
    )}
    {...props}
  >
    <div className="flex min-w-0 items-baseline gap-3">
      <h2 className="truncate text-[14px] font-semibold leading-5 text-ink">{heading}</h2>
      {subtitle ? (
        <span className="truncate text-[13px] text-ink-3">{subtitle}</span>
      ) : null}
      {children}
    </div>
    {actions ? <div className="flex shrink-0 items-center gap-1">{actions}</div> : null}
  </div>
);

