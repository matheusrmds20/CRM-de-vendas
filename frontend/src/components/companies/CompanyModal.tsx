import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle } from 'lucide-react';
import { Dialog } from '../ui/Dialog';
import { Button } from '../ui/Button';
import { InlineAlert } from '../ui/Feedback';
import { cn } from '../ui/cn';
import {
  companyFormSchema,
  maskCnpj,
  COMPANY_STATUS_LABELS,
  COMPANY_STATUS_VALUES,
  type CompanyFormInput,
} from '../../schemas/company.schema';
import { formatCnpj } from './company-format';
import { getApiErrorMessage } from '../../services/apiError';
import type { CompanyApiResponse } from '../../services/companies.service';

export interface CompanyModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Se falhar, o erro sobe (Error) e o modal permanece aberto com a mensagem. */
  onSave: (data: CompanyFormInput) => Promise<void>;
  /** Empresa em edição; `null`/ausente = cadastro de nova empresa. */
  initialData?: CompanyApiResponse | null;
}

const labelClass = 'mb-1.5 block text-[13px] font-medium leading-[18px] text-ink-2';

const inputClass = (hasError: boolean) =>
  cn(
    'h-10 w-full rounded-md border bg-surface px-3 text-[14px] leading-5 text-ink transition-colors',
    'placeholder:text-ink-3 focus:outline-none focus:ring-3',
    hasError
      ? 'border-danger-line bg-danger-fill focus:border-danger-line focus:ring-danger/20'
      : 'border-line-strong hover:border-line-hover focus:border-sage focus:ring-sage-fill-2',
  );

/**
 * Modal de criar/editar empresa (520px), com estado de erro no nome, máscara
 * de CNPJ e helper. Envia `name`, `cnpj`, `sector` e `status`.
 */
export const CompanyModal: React.FC<CompanyModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialData,
}) => {
  const isEditing = Boolean(initialData);
  const [isSaving, setIsSaving] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<CompanyFormInput>({
    resolver: zodResolver(companyFormSchema),
    defaultValues: { name: '', cnpj: '', sector: '', status: 'prospect' },
  });

  useEffect(() => {
    if (!isOpen) return;
    setApiError(null);
    reset({
      name: initialData?.name ?? '',
      cnpj: initialData ? formatCnpj(initialData.cnpj) : '',
      sector: initialData?.sector ?? '',
      status: initialData?.status ?? 'prospect',
    });
  }, [isOpen, initialData, reset]);

  const submit = async (data: CompanyFormInput) => {
    setApiError(null);
    setIsSaving(true);
    try {
      await onSave({ ...data, sector: (data.sector ?? '').trim() });
      onClose();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : getApiErrorMessage(error, 'Não foi possível salvar a empresa.');
      setApiError(message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      busy={isSaving}
      title={isEditing ? 'Editar Empresa' : 'Nova Empresa'}
      description={
        isEditing && initialData ? (
          <span className="tabular">Empresa #{initialData.id}</span>
        ) : (
          'A empresa cadastrada pode receber leads e aparecer na carteira.'
        )
      }
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSaving}>
            Cancelar
          </Button>
          <Button type="submit" form="company-form" variant="primary" isLoading={isSaving}>
            {isEditing ? 'Salvar Alterações' : 'Cadastrar Empresa'}
          </Button>
        </>
      }
    >
      <form
        id="company-form"
        onSubmit={handleSubmit(submit)}
        noValidate
        className="flex flex-col gap-[18px]"
      >
        <div>
          <label htmlFor="company-name" className={labelClass}>
            Nome da Empresa <span className="text-terra" aria-hidden>*</span>
          </label>
          <input
            id="company-name"
            type="text"
            autoComplete="organization"
            placeholder="Ex: Oliveira & Filhos"
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? 'company-name-error' : undefined}
            className={inputClass(Boolean(errors.name))}
            {...register('name')}
          />
          {errors.name ? (
            <p
              id="company-name-error"
              className="mt-1.5 flex items-center gap-1 text-[12px] leading-4 text-terra-deep"
              role="alert"
            >
              <AlertCircle className="size-3.5 shrink-0" aria-hidden />
              {errors.name.message}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="company-cnpj" className={labelClass}>
            CNPJ <span className="text-terra" aria-hidden>*</span>
          </label>
          <input
            id="company-cnpj"
            type="text"
            inputMode="numeric"
            placeholder="Ex: 11.222.333/0001-81"
            aria-invalid={errors.cnpj ? true : undefined}
            aria-describedby={errors.cnpj ? 'company-cnpj-error' : 'company-cnpj-hint'}
            className={cn(inputClass(Boolean(errors.cnpj)), 'tabular')}
            {...register('cnpj', {
              onChange: (event) =>
                setValue('cnpj', maskCnpj(event.target.value), { shouldDirty: true }),
            })}
          />
          {errors.cnpj ? (
            <p
              id="company-cnpj-error"
              className="mt-1.5 flex items-center gap-1 text-[12px] leading-4 text-terra-deep"
              role="alert"
            >
              <AlertCircle className="size-3.5 shrink-0" aria-hidden />
              {errors.cnpj.message}
            </p>
          ) : (
            <p id="company-cnpj-hint" className="mt-1.5 text-[12px] leading-4 text-ink-3">
              Digite um CNPJ válido com ou sem pontuação.
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="company-sector" className={labelClass}>
              Setor
            </label>
            <input
              id="company-sector"
              type="text"
              placeholder="Ex: Indústria"
              aria-invalid={errors.sector ? true : undefined}
              aria-describedby={errors.sector ? 'company-sector-error' : undefined}
              className={inputClass(Boolean(errors.sector))}
              {...register('sector')}
            />
            {errors.sector ? (
              <p
                id="company-sector-error"
                className="mt-1.5 flex items-center gap-1 text-[12px] leading-4 text-terra-deep"
                role="alert"
              >
                <AlertCircle className="size-3.5 shrink-0" aria-hidden />
                {errors.sector.message}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="company-status" className={labelClass}>
              Status
            </label>
            <select
              id="company-status"
              className={cn(inputClass(Boolean(errors.status)), 'appearance-none pr-8')}
              {...register('status')}
            >
              {COMPANY_STATUS_VALUES.map((value) => (
                <option key={value} value={value}>
                  {COMPANY_STATUS_LABELS[value]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {apiError ? <InlineAlert tone="danger">{apiError}</InlineAlert> : null}
      </form>
    </Dialog>
  );
};
