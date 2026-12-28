import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from './cn';

export type ButtonVariant = 'primary' | 'outline' | 'ghost' | 'danger' | 'dangerGhost';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  /** Deve existir apenas um botão primário por superfície. */
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-terra text-white font-semibold hover:bg-terra-hover active:bg-terra-hover disabled:bg-terra/50',
  outline:
    'border border-line-strong bg-surface text-ink-2 font-medium hover:border-line-hover hover:text-ink disabled:text-ink-3',
  ghost:
    'text-ink-2 font-medium hover:bg-surface-hover hover:text-ink disabled:text-ink-3',
  danger:
    'bg-danger text-white font-semibold hover:bg-danger/90 disabled:bg-danger/50',
  dangerGhost:
    'text-danger font-medium hover:bg-danger-fill disabled:text-danger/50',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-7 px-2 gap-1 text-[13px] rounded-md',
  md: 'h-9 px-3 gap-1.5 text-[13px] rounded-md',
  lg: 'h-11 px-4 gap-2 text-[14px] rounded-md',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'outline',
      size = 'md',
      isLoading = false,
      icon,
      iconPosition = 'left',
      className,
      children,
      type = 'button',
      disabled,
      ...props
    },
    ref,
  ) => (
    <button
      ref={ref}
      type={type}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      className={cn(
        'inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-colors',
        'disabled:cursor-not-allowed disabled:border-dashed',
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden />
      ) : (
        iconPosition === 'left' && icon
      )}
      {children}
      {!isLoading && iconPosition === 'right' && icon}
    </button>
  ),
);

Button.displayName = 'Button';

