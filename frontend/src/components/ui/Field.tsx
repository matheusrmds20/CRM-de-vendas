import React, { useId } from 'react';
import { AlertCircle } from 'lucide-react';
import { cn } from './cn';

export interface FieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: string;
  error?: string;
  hint?: string;
  /** Ícone decorativo exibido dentro do controle. */
  leadingIcon?: React.ReactNode;
  /** Botão/ação à direita dentro do controle (ex.: mostrar senha). */
  trailing?: React.ReactNode;
  id?: string;
  containerClassName?: string;
}

/**
 * Campo de formulário padrão do sistema: label persistente acima,
 * controle de 44px, raio 6px, erro com ícone e helper em 12px.
 */
export const Field = React.forwardRef<HTMLInputElement, FieldProps>(
  (
    {
      label,
      error,
      hint,
      leadingIcon,
      trailing,
      id,
      className,
      containerClassName,
      required,
      ...props
    },
    ref,
  ) => {
    const generatedId = useId();
    const fieldId = id ?? `field-${generatedId}`;
    const errorId = `${fieldId}-error`;
    const hintId = `${fieldId}-hint`;

    return (
      <div className={cn('flex flex-col', containerClassName)}>
        <label htmlFor={fieldId} className="mb-1.5 text-[13px] font-medium text-ink-2">
          {label}
          {required ? <span className="ml-1 text-terra" aria-hidden>*</span> : null}
        </label>

        <div className="relative">
          {leadingIcon ? (
            <span className="pointer-events-none absolute left-3 top-1/2 flex -translate-y-1/2 text-ink-3">
              {leadingIcon}
            </span>
          ) : null}

          <input
            ref={ref}
            id={fieldId}
            required={required}
            aria-invalid={error ? true : undefined}
            aria-describedby={cn(error ? errorId : '', hint ? hintId : '') || undefined}
            className={cn(
              'h-11 w-full rounded-md border bg-surface text-[13px] text-ink transition-colors',
              'placeholder:text-ink-3',
              'focus:outline-none focus:ring-3',
              leadingIcon ? 'pl-9 pr-3' : 'px-3',
              trailing ? 'pr-10' : '',
              error
                ? 'border-danger-line bg-danger-fill focus:border-danger-line focus:ring-danger/20'
                : 'border-line-strong hover:border-line-hover focus:border-sage focus:ring-sage-fill-2',
              className,
            )}
            {...props}
          />

          {trailing ? (
            <span className="absolute right-1 top-1/2 flex -translate-y-1/2 items-center">
              {trailing}
            </span>
          ) : null}
        </div>

        {error ? (
          <p id={errorId} className="mt-1 flex items-center gap-1 text-[12px] leading-4 text-terra-deep">
            <AlertCircle className="size-3.5 shrink-0" aria-hidden />
            {error}
          </p>
        ) : hint ? (
          <p id={hintId} className="mt-1 text-[12px] leading-4 text-ink-3">
            {hint}
          </p>
        ) : null}
      </div>
    );
  },
);

Field.displayName = 'Field';

export interface SelectFieldProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  error?: string;
  hint?: string;
  id?: string;
  containerClassName?: string;
}

/** Select com a mesma métrica do Field, usado nos formulários dos painéis. */
export const SelectField = React.forwardRef<HTMLSelectElement, SelectFieldProps>(
  ({ label, error, hint, id, className, containerClassName, children, required, ...props }, ref) => {
    const generatedId = useId();
    const fieldId = id ?? `select-${generatedId}`;
    const errorId = `${fieldId}-error`;

    return (
      <div className={cn('flex flex-col', containerClassName)}>
        <label htmlFor={fieldId} className="mb-1.5 text-[13px] font-medium text-ink-2">
          {label}
          {required ? <span className="ml-1 text-terra" aria-hidden>*</span> : null}
        </label>
        <select
          ref={ref}
          id={fieldId}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={cn(
            'h-11 w-full appearance-none rounded-md border bg-surface px-3 text-[13px] text-ink',
            'focus:outline-none focus:ring-3',
            error
              ? 'border-danger-line focus:ring-danger/20'
              : 'border-line-strong hover:border-line-hover focus:border-sage focus:ring-sage-fill-2',
            className,
          )}
          {...props}
        >
          {children}
        </select>
        {error ? (
          <p id={errorId} className="mt-1 flex items-center gap-1 text-[12px] leading-4 text-terra-deep">
            <AlertCircle className="size-3.5 shrink-0" aria-hidden />
            {error}
          </p>
        ) : hint ? (
          <p className="mt-1 text-[12px] leading-4 text-ink-3">{hint}</p>
        ) : null}
      </div>
    );
  },
);

SelectField.displayName = 'SelectField';
