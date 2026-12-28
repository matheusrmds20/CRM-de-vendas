import React from 'react';
import { AlertCircle, CheckCircle2, Inbox, Loader2 } from 'lucide-react';
import { Button } from './Button';
import { cn } from './cn';

export interface EmptyStateProps {
  title: string;
  /** Ação opcional, ex.: "Limpar filtros". */
  action?: React.ReactNode;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ title, action, className }) => (
  <div className={cn('flex flex-col items-center gap-3 py-12 text-center', className)}>
    <Inbox className="size-6 text-line-strong" aria-hidden />
    <p className="text-[13px] text-ink-3">{title}</p>
    {action}
  </div>
);

export interface LoadingStateProps {
  message?: string;
  className?: string;
}

export const LoadingState: React.FC<LoadingStateProps> = ({
  message = 'Carregando...',
  className,
}) => (
  <div
    className={cn('flex items-center justify-center gap-2 py-12 text-[13px] text-ink-3', className)}
    role="status"
    aria-live="polite"
  >
    <Loader2 className="size-4 animate-spin" aria-hidden />
    {message}
  </div>
);

export interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  message,
  onRetry,
  retryLabel = 'Tentar novamente',
  className,
}) => (
  <div
    className={cn(
      'flex flex-col items-start gap-3 rounded-lg border border-danger-line/60 bg-danger-fill px-4 py-3 text-[13px] text-terra-deep',
      className,
    )}
    role="alert"
  >
    <p className="flex items-center gap-2">
      <AlertCircle className="size-4 shrink-0" aria-hidden />
      {message}
    </p>
    {onRetry ? (
      <Button size="sm" variant="outline" onClick={onRetry}>
        {retryLabel}
      </Button>
    ) : null}
  </div>
);

export interface InlineAlertProps {
  tone?: 'success' | 'danger';
  children: React.ReactNode;
  className?: string;
}

/** Feedback de formulário: uma linha, tom sálvia (sucesso) ou terracota (erro). */
export const InlineAlert: React.FC<InlineAlertProps> = ({
  tone = 'success',
  children,
  className,
}) => {
  const Icon = tone === 'success' ? CheckCircle2 : AlertCircle;

  return (
    <div
      role="status"
      className={cn(
        'flex items-start gap-2 rounded-md border px-3 py-2 text-[13px] leading-5',
        tone === 'success'
          ? 'border-sage-line bg-sage-fill text-sage-deep'
          : 'border-danger-line/60 bg-danger-fill text-terra-deep',
        className,
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </div>
  );
};

