import React from 'react';
import { cn } from '../ui/cn';

export interface BrandMarkProps {
  /** `dark` para uso sobre superfície sálvia/escura. */
  tone?: 'default' | 'dark';
  className?: string;
}

/** Assinatura da marca usada na sidebar, no login e no rodapé de telas de acesso. */
export const BrandMark: React.FC<BrandMarkProps> = ({ tone = 'default', className }) => (
  <div className={cn('flex items-center gap-2.5', className)}>
    <div
      className={cn(
        'grid size-[30px] shrink-0 place-items-center rounded-md text-[15px] font-semibold',
        tone === 'dark' ? 'bg-sage-fill-2 text-sage-deep' : 'bg-sage-fill-2 text-sage-deep',
      )}
      aria-hidden
    >
      C
    </div>
    <div className="flex flex-col">
      <span
        className={cn(
          'text-[14px] font-semibold leading-[18px]',
          tone === 'dark' ? 'text-white' : 'text-ink',
        )}
      >
        Clientel
      </span>
      <span
        className={cn(
          'text-[13px] leading-4',
          tone === 'dark' ? 'text-white/70' : 'text-ink-3',
        )}
      >
        CRM
      </span>
    </div>
  </div>
);

