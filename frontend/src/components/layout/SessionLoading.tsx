import React from 'react';
import { Loader2 } from 'lucide-react';
import { BrandMark } from './BrandMark';

/** Tela de espera enquanto a sessão é restaurada — mesmo fundo e marca do shell. */
export const SessionLoading: React.FC = () => (
  <div className="flex h-screen w-screen flex-col items-center justify-center gap-6 bg-page">
    <BrandMark />
    <div className="flex items-center gap-2 text-[13px] text-ink-3" role="status" aria-live="polite">
      <Loader2 className="size-4 animate-spin" aria-hidden />
      Carregando sua sessão...
    </div>
  </div>
);

