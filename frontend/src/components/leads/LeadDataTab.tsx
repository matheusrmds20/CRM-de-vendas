import React from 'react';
import { ChevronDown } from 'lucide-react';
import { LeadStatusSelect } from './LeadStatusSelect';
import { ErrorState, LoadingState } from '../ui/Feedback';
import { ACTIVITY_TYPE_ICONS, ACTIVITY_TYPE_LABELS, formatCurrency, formatDate, formatTimestamp, getInitials } from './lead-format';
import { leadDisplayStatus, type LeadRecord } from './lead-types';
import type { CompanyApiResponse } from '../../services/companies.service';
import type { ActivityApiResponse } from '../../services/activities.service';
import { statusToApi, type LeadStatus } from '../../schemas/lead.schema';
import { cn } from '../ui/cn';

export interface LeadFormState {
  name: string;
  email: string;
  phone: string;
  companyId: number | null;
  subject: string;
  description: string;
  estimatedValue: number;
  /** Uma das seis etapas exibidas. */
  statusExibido: LeadStatus;
  /** Valor enviado à API (uma das quatro). */
  statusToApi: LeadRecord['status'];
}

export function buildLeadFormState(lead: LeadRecord): LeadFormState {
  const statusExibido = leadDisplayStatus(lead);
  return {
    name: lead.name,
    email: lead.email,
    phone: lead.phone ?? '',
    companyId: lead.company_id,
    subject: lead.subject ?? '',
    description: lead.description ?? '',
    estimatedValue: lead.estimated_value ?? 0,
    statusExibido,
    statusToApi: statusToApi[statusExibido],
  };
}

export function isLeadFormDirty(form: LeadFormState, lead: LeadRecord): boolean {
  return (
    form.name.trim() !== lead.name ||
    form.email.trim() !== lead.email ||
    form.phone.trim() !== (lead.phone ?? '') ||
    form.companyId !== lead.company_id ||
    form.subject.trim() !== (lead.subject ?? '') ||
    form.description.trim() !== (lead.description ?? '') ||
    Number(form.estimatedValue) !== Number(lead.estimated_value ?? 0) ||
    form.statusExibido !== leadDisplayStatus(lead)
  );
}

export interface LeadDataTabProps {
  form: LeadFormState;
  onChange: (form: LeadFormState) => void;
  ownerName: string;
  companies: CompanyApiResponse[];
  lead: LeadRecord;
  activities: ActivityApiResponse[];
  userName: (id: number | null | undefined) => string | undefined;
  isLoadingDetails: boolean;
  loadError: string | null;
  onRetry: () => void;
  onShowActivities: () => void;
}

const inputClass =
  'h-9 w-full rounded-md border border-line-strong bg-surface px-2.5 text-[13px] text-ink transition-colors placeholder:text-ink-3 hover:border-line-hover focus:border-sage focus:outline-none focus:ring-3 focus:ring-sage-fill-2';

const Label: React.FC<{ children: React.ReactNode; htmlFor?: string }> = ({ children, htmlFor }) => (
  <label
    htmlFor={htmlFor}
    className="text-[12px] font-medium uppercase tracking-[0.04em] text-ink-3"
  >
    {children}
  </label>
);

/** Aba Dados: leitura em grade + edição inline dos campos do lead. */
export const LeadDataTab: React.FC<LeadDataTabProps> = ({
  form,
  onChange,
  ownerName,
  companies,
  lead,
  activities,
  userName,
  isLoadingDetails,
  loadError,
  onRetry,
  onShowActivities,
}) => {
  const update = <K extends keyof LeadFormState>(key: K, value: LeadFormState[K]) =>
    onChange({ ...form, [key]: value });

  const recentActivities = activities.slice(0, 3);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 overflow-y-auto scroll-thin px-4 py-4">
        <div className="grid grid-cols-2 gap-x-4 gap-y-3.5">
          <div className="col-span-2">
            <Label htmlFor="lead-subject">Assunto</Label>
            <input
              id="lead-subject"
              type="text"
              value={form.subject}
              onChange={(event) => update('subject', event.target.value)}
              className={cn(inputClass, 'mt-1.5')}
              placeholder="Assunto do negócio"
            />
          </div>

          <div>
            <Label htmlFor="lead-status">Status</Label>
            <LeadStatusSelect
              id="lead-status"
              value={form.statusExibido}
              onChange={(status) =>
                onChange({ ...form, statusExibido: status, statusToApi: statusToApi[status] })
              }
              className="mt-1.5"
            />
          </div>

          <div>
            <Label>Responsável</Label>
            <div className="mt-1.5 flex h-9 items-center gap-1.5 text-[14px] text-ink">
              <span className="flex size-5 shrink-0 items-center justify-center rounded bg-sage-fill-2 text-[11px] font-semibold text-sage-deep">
                {getInitials(ownerName)}
              </span>
              <span className="truncate">{ownerName}</span>
            </div>
          </div>

          <div>
            <Label htmlFor="lead-value">Valor estimado</Label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[13px] text-ink-3">
                R$
              </span>
              <input
                id="lead-value"
                type="number"
                min={0}
                step="0.01"
                value={Number.isFinite(form.estimatedValue) ? form.estimatedValue : 0}
                onChange={(event) => update('estimatedValue', Number(event.target.value) || 0)}
                className={cn(inputClass, 'tabular pl-8 text-right font-medium')}
              />
            </div>
          </div>

          <div>
            <Label htmlFor="lead-company">Empresa</Label>
            <div className="relative mt-1.5">
              <select
                id="lead-company"
                value={form.companyId ?? ''}
                onChange={(event) =>
                  update('companyId', event.target.value === '' ? null : Number(event.target.value))
                }
                className={cn(inputClass, 'appearance-none pr-7')}
              >
                <option value="">Sem empresa</option>
                {companies.map((company) => (
                  <option key={company.id} value={company.id}>
                    {company.name}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-3"
                aria-hidden
              />
            </div>
          </div>

          <div>
            <Label>Criado em</Label>
            <p className="tabular mt-1.5 flex h-9 items-center text-[14px] text-ink">{formatDate(lead.created_at)}</p>
          </div>
          <div>
            <Label>Atualizado em</Label>
            <p className="tabular mt-1.5 flex h-9 items-center text-[14px] text-ink">
              {formatDate(lead.updated_at ?? lead.created_at)}
            </p>
          </div>

          <div className="col-span-2">
            <Label htmlFor="lead-description">Descrição</Label>
            <textarea
              id="lead-description"
              rows={4}
              value={form.description}
              onChange={(event) => update('description', event.target.value)}
              placeholder="Contexto do negócio, próximos passos..."
              className={cn(inputClass, 'mt-1.5 h-auto resize-none py-2 leading-5')}
            />
          </div>

          <div>
            <Label htmlFor="lead-name">Nome</Label>
            <input
              id="lead-name"
              type="text"
              value={form.name}
              onChange={(event) => update('name', event.target.value)}
              className={cn(inputClass, 'mt-1.5')}
            />
          </div>
          <div>
            <Label htmlFor="lead-email">E-mail</Label>
            <input
              id="lead-email"
              type="email"
              value={form.email}
              onChange={(event) => update('email', event.target.value)}
              className={cn(inputClass, 'mt-1.5')}
            />
          </div>
          <div>
            <Label htmlFor="lead-phone">Telefone</Label>
            <input
              id="lead-phone"
              type="tel"
              value={form.phone}
              onChange={(event) => update('phone', event.target.value)}
              className={cn(inputClass, 'tabular mt-1.5')}
              placeholder="(11) 99999-9999"
            />
          </div>
          <div>
            <Label>Valor atual</Label>
            <p className="tabular mt-1.5 flex h-9 items-center text-[14px] font-medium text-ink">
              {formatCurrency(lead.estimated_value)}
            </p>
          </div>
        </div>

        <div className="mt-[18px] border-t border-line pt-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[13px] font-semibold text-ink">Última atividade</h3>
            {activities.length > 0 ? (
              <button
                type="button"
                onClick={onShowActivities}
                className="text-[13px] font-medium text-ink-2 hover:text-ink hover:underline"
              >
                Ver as {activities.length}
              </button>
            ) : null}
          </div>

          {isLoadingDetails ? (
            <LoadingState message="Carregando atividades..." className="py-4" />
          ) : loadError ? (
            <ErrorState message={loadError} onRetry={onRetry} className="mt-2" />
          ) : recentActivities.length === 0 ? (
            <p className="mt-2 text-[13px] text-ink-3">Nenhuma atividade registrada.</p>
          ) : (
            <ul className="mt-2 flex flex-col">
              {recentActivities.map((activity) => {
                const Icon = ACTIVITY_TYPE_ICONS[activity.activity_type] ?? ACTIVITY_TYPE_ICONS.other;
                const when = activity.done_at ?? activity.created_at;
                return (
                  <li
                    key={activity.id}
                    className="flex items-start gap-2.5 border-b border-line py-2 last:border-b-0"
                  >
                    <Icon className="mt-0.5 size-[15px] shrink-0 text-ink-3" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] text-ink">
                        {ACTIVITY_TYPE_LABELS[activity.activity_type]} — {activity.description}
                      </p>
                      <p className="truncate text-[13px] text-ink-3">
                        {userName(activity.user_id) ?? 'Usuário'} · {formatTimestamp(when)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
