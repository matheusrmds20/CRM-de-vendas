import React, { useId } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import { cn } from './cn';

export interface FilterBarProps {
  children: React.ReactNode;
  className?: string;
}

export const FilterBar: React.FC<FilterBarProps> = ({ children, className }) => (
  <div className={cn('flex h-9 shrink-0 flex-wrap items-center gap-2', className)}>
    {children}
  </div>
);

export interface SearchInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  label?: string;
}

export const SearchInput: React.FC<SearchInputProps> = ({
  value,
  onValueChange,
  placeholder = 'Pesquisar...',
  className,
  label,
  ...props
}) => {
  const id = useId();

  return (
    <div className={cn('relative', className)}>
      <label htmlFor={id} className="sr-only">
        {label ?? placeholder}
      </label>
      <Search
        className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-ink-3"
        aria-hidden
      />
      <input
        id={id}
        type="search"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onValueChange(event.target.value)}
        className={cn(
          'h-9 w-full rounded-md border border-line-strong bg-surface pl-9 pr-3 text-[13px] text-ink',
          'placeholder:text-ink-3 hover:border-line-hover',
          'focus:border-sage focus:outline-none focus:ring-3 focus:ring-sage-fill-2',
          '[&::-webkit-search-cancel-button]:appearance-none',
        )}
        {...props}
      />
      {value ? (
        <button
          type="button"
          onClick={() => onValueChange('')}
          aria-label="Limpar busca"
          className="absolute right-1.5 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded text-ink-3 hover:bg-surface-hover hover:text-ink"
        >
          <X className="size-3.5" aria-hidden />
        </button>
      ) : null}
    </div>
  );
};

export interface SelectFilterProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'onChange' | 'value'> {
  value: string;
  onValueChange: (value: string) => void;
  options: { value: string; label: string }[];
  icon?: React.ReactNode;
  className?: string;
  label: string;
}

/** Select de filtro estilizado como botão de 36px, com chevron próprio. */
export const SelectFilter: React.FC<SelectFilterProps> = ({
  value,
  onValueChange,
  options,
  icon,
  className,
  label,
  ...props
}) => {
  const id = useId();
  const isActive = options[0] ? value !== options[0].value : false;

  return (
    <div className={cn('relative', className)}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      {icon ? (
        <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-3">
          {icon}
        </span>
      ) : null}
      <select
        id={id}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        className={cn(
          'h-9 w-full appearance-none rounded-md border bg-surface pr-8 text-[13px] font-medium',
          'hover:border-line-hover focus:border-sage focus:outline-none focus:ring-3 focus:ring-sage-fill-2',
          icon ? 'pl-8' : 'pl-3',
          isActive
            ? 'border-sage-line bg-sage-fill text-sage-deep'
            : 'border-line-strong text-ink',
        )}
        {...props}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-3"
        aria-hidden
      />
    </div>
  );
};

export interface ClearFiltersProps {
  onClick: () => void;
  visible?: boolean;
  label?: string;
  className?: string;
}

export const ClearFilters: React.FC<ClearFiltersProps> = ({
  onClick,
  visible = true,
  label = 'Limpar filtros',
  className,
}) => {
  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex h-9 items-center gap-1.5 rounded-md px-2 text-[13px] font-medium text-ink-2 hover:bg-surface-hover hover:text-ink',
        className,
      )}
    >
      <X className="size-3.5" aria-hidden />
      {label}
    </button>
  );
};
