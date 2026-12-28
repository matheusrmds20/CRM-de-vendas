import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ChevronDown } from 'lucide-react';
import { Dialog } from '../ui/Dialog';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { InlineAlert } from '../ui/Feedback';
import { LeadStatusSelect } from './LeadStatusSelect';
import { LEAD_STATUSES } from '../../constants/lead-status';
import { leadCreateSchema, type LeadCreateFormData } from '../../schemas/lead.schema';
import type { CompanyApiResponse } from '../../services/companies.service';
import { getApiErrorMessage, getApiErrorStatus } from '../../services/apiError';

export interface LeadCreateDialogProps {
  companies: CompanyApiResponse[];
  isOpen: boolean;
  isSaving: boolean;
  onClose: () => void;
  onSave: (data: LeadCreateFormData) => Promise<void>;
}

const selectClass =
  'h-11 w-full appearance-none rounded-md border border-line-strong bg-surface px-3 text-[13px] text-ink transition-colors hover:border-line-hover focus:border-sage focus:outline-none focus:ring-3 focus:ring-sage-fill-2';

/**
 * Criação de lead em diálogo de 520px, com os mesmos campos e rótulos do
 * formulário inline do painel. Status inicial acompanha as seis etapas
 * exibidas, mas só as quatro aceitas pela API são enviadas.
 */
export const LeadCreateDialog: React.FC<LeadCreateDialogProps> = ({
  companies,
  isOpen,
  isSaving,
  onClose,
  onSave,
}) => {
  const [apiError, setApiError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<LeadCreateFormData>({
    resolver: zodResolver(leadCreateSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      companyId: undefined,
      subject: '',
      description: '',
      estimatedValue: 0,
      status: 'Novo',
    },
  });

  useEffect(() => {
    if (isOpen) {
      reset();
      setApiError(null);
    }
  }, [isOpen, reset]);

  const status = watch('status');

  const submit = async (data: LeadCreateFormData) => {
    setApiError(null);
    try {
      await onSave({ ...data, description: data.description?.trim() || undefined });
    } catch (err) {
      const message = err instanceof Error ? err.message : getApiErrorMessage(err, 'Não foi possível criar o lead.');
      setApiError(message);
    }
  };

  const errorText = (message?: string) =>
    message ? (
      <p className="mt-1 flex items-center gap-1 text-[12px] leading-4 text-terra-deep" role="alert">
        {message}
      </p>
    ) : null;

  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      busy={isSaving}
      title="Criar Lead"
      description="Os dados do lead entram na carteira e já podem receber atividades e propostas."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSaving}>
            Cancelar
          </Button>
          <Button type="submit" form="lead-create-form" variant="primary" isLoading={isSaving}>
            Criar Lead
          </Button>
        </>
      }
    >
      <form id="lead-create-form" onSubmit={handleSubmit(submit)} noValidate className="grid grid-cols-2 gap-x-3 gap-y-3">
        <div className="col-span-2">
          <Field
            label="Nome"
            placeholder="Ex.: Marina Falcão"
            required
            error={errors.name?.message}
            {...register('name')}
          />
        </div>

        <Field
          label="E-mail"
          type="email"
          placeholder="marina@empresa.com.br"
          required
          error={errors.email?.message}
          containerClassName="col-span-1"
          {...register('email')}
        />
        <Field
          label="Telefone"
          type="tel"
          placeholder="(11) 98765-4321"
          required
          error={errors.phone?.message}
          {...register('phone')}
        />

        <div className="col-span-2">
          <Field
            label="Assunto"
            placeholder="Ex.: Implantação do módulo fiscal"
            required
            error={errors.subject?.message}
            {...register('subject')}
          />
        </div>

        <div className="flex flex-col">
          <label htmlFor="lead-create-company" className="mb-1.5 text-[13px] font-medium text-ink-2">
            Empresa
          </label>
          <div className="relative">
            <select
              id="lead-create-company"
              className={selectClass}
              {...register('companyId', {
                setValueAs: (value) => (value === '' ? undefined : Number(value)),
              })}
            >
              <option value="">Sem empresa</option>
              {companies.map((company) => (
                <option key={company.id} value={company.id}>
                  {company.name}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 top-1/2 size-3.5 -translate-y-1/2 text-ink-3"
              aria-hidden
            />
          </div>
        </div>

        <Field
          label="Valor estimado"
          type="number"
          min={0}
          step="0.01"
          placeholder="0,00"
          leadingIcon={<span className="text-[13px] text-ink-3">R$</span>}
          error={errors.estimatedValue?.message}
          className="tabular"
          {...register('estimatedValue', { valueAsNumber: true })}
        />

        <div className="flex flex-col">
          <label htmlFor="lead-create-status" className="mb-1.5 text-[13px] font-medium text-ink-2">
            Status inicial
          </label>
          <LeadStatusSelect
            id="lead-create-status"
            value={status}
            onChange={(next) =>
              setValue('status', next as (typeof LEAD_STATUSES)[number], { shouldValidate: true })
            }
            className="[&>select]:h-11"
          />
        </div>

        <div className="col-span-2">
          <label htmlFor="lead-create-description" className="mb-1.5 block text-[13px] font-medium text-ink-2">
            Descrição
          </label>
          <textarea
            id="lead-create-description"
            rows={3}
            placeholder="Contexto do negócio, próximos passos..."
            aria-invalid={errors.description ? true : undefined}
            className="w-full resize-none rounded-md border border-line-strong bg-surface px-3 py-2 text-[13px] leading-5 text-ink placeholder:text-ink-3 hover:border-line-hover focus:border-sage focus:outline-none focus:ring-3 focus:ring-sage-fill-2"
            {...register('description')}
          />
          {errorText(errors.description?.message)}
        </div>

        {apiError ? (
          <InlineAlert tone="danger" className="col-span-2">
            {apiError}
          </InlineAlert>
        ) : null}
      </form>
    </Dialog>
  );
};

// Mantém o import usado mesmo quando o helper de erro da API não é chamado diretamente.
void getApiErrorStatus;
