import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, X } from 'lucide-react';
import { Button } from './Button';
import { cn } from './cn';

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])';

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  width?: number;
  className?: string;
  /** Enquanto true, Esc e clique no fundo não fecham. */
  busy?: boolean;
}

/**
 * Diálogo padrão do sistema (criar/editar/confirmar). 520px de largura,
 * raio 8px, título 16px, rodapé com ações à direita. Usa overlay curto,
 * sem blur nem sombra por card.
 */
export const Dialog: React.FC<DialogProps> = ({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  width = 520,
  className,
  busy = false,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    previouslyFocused.current = document.activeElement as HTMLElement | null;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key !== 'Tab' || !panelRef.current) return;

      const focusables = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE),
      ).filter((element) => element.offsetParent !== null);
      if (focusables.length === 0) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    const focusTarget = panelRef.current?.querySelector<HTMLElement>(
      '[data-autofocus], input:not([disabled]), select:not([disabled]), textarea:not([disabled])',
    );
    focusTarget?.focus();

    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = overflow;
      previouslyFocused.current?.focus?.();
    };
  }, [open, onClose, busy]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/45 px-4 py-[8vh]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        style={{ width }}
        className={cn(
          'flex max-w-full flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-[0_16px_40px_-24px_rgba(43,36,32,0.65)]',
          className,
        )}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-4 py-3">
          <div className="min-w-0">
            <h2 id="dialog-title" className="text-[16px] font-semibold leading-6 text-ink">
              {title}
            </h2>
            {description ? (
              <p className="mt-0.5 text-[13px] leading-5 text-ink-2">{description}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Fechar"
            title="Fechar"
            className="flex size-8 shrink-0 items-center justify-center rounded-md text-ink-2 transition-colors hover:bg-surface-hover hover:text-ink disabled:opacity-50"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>

        {children ? <div className="min-h-0 overflow-y-auto scroll-thin px-4 py-4">{children}</div> : null}

        {footer ? (
          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-line bg-surface-muted px-4 py-3">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
};

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'default';
  isBusy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Confirmação em duas etapas para exclusões — substitui window.confirm. */
export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Excluir',
  cancelLabel = 'Cancelar',
  tone = 'danger',
  isBusy = false,
  onConfirm,
  onCancel,
}) => (
  <Dialog
    open={open}
    onClose={onCancel}
    busy={isBusy}
    title={title}
    width={420}
    footer={
      <>
        <Button variant="outline" onClick={onCancel} disabled={isBusy}>
          {cancelLabel}
        </Button>
        <Button
          variant={tone === 'danger' ? 'danger' : 'primary'}
          onClick={onConfirm}
          isLoading={isBusy}
          data-autofocus
        >
          {confirmLabel}
        </Button>
      </>
    }
  >
    <div className="flex items-start gap-2.5 text-[13px] leading-5 text-ink-2">
      {tone === 'danger' ? (
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-terra" aria-hidden />
      ) : null}
      <div>{description}</div>
    </div>
  </Dialog>
);
