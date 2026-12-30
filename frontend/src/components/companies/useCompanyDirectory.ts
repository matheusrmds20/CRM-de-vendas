import { useEffect, useMemo, useState } from 'react';
import { companiesService } from '../../services/companies.service';
import { usersService } from '../../services/users.service';
import type { ActivityApiResponse, ActivityTypeApi } from '../../services/activities.service';
import type { UserResponse } from '../../services/auth.service';
import { leadDisplayStatus, type LeadRecord } from '../leads/lead-types';
import { formatShortDateTime } from './company-format';

export interface CompanyLeadRow extends LeadRecord {
  /** Etapa exibida (uma das seis do funil, 1:1 com a API). */
  stage: string;
}

export interface CompanyActivityRow {
  id: number;
  type: ActivityTypeApi;
  typeLabel: string;
  description: string;
  author: string;
  when: string;
}

const ACTIVITY_TYPE_LABELS: Record<ActivityTypeApi, string> = {
  call: 'Ligação',
  meeting: 'Reunião',
  email: 'E-mail enviado',
  whatsapp: 'WhatsApp',
  other: 'Outro',
};

/** Quantidade de atividades carregadas no painel da empresa. */
const COMPANY_ACTIVITIES_LIMIT = 20;

export interface CompanyDirectory {
  userName: (id: number | null | undefined) => string | undefined;
}

/**
 * Nomes de usuário usados nos painéis de empresa (autor das atividades).
 * Carregados uma vez e compartilhados.
 */
export function useCompanyDirectory(): CompanyDirectory {
  const [users, setUsers] = useState<UserResponse[]>([]);

  useEffect(() => {
    let isMounted = true;

    usersService
      .getAll()
      .then((data) => {
        if (isMounted) setUsers(data);
      })
      .catch((error) => console.warn('Não foi possível carregar usuários:', error));

    return () => {
      isMounted = false;
    };
  }, []);

  const userName = (id: number | null | undefined) =>
    id === null || id === undefined ? undefined : users.find((u) => u.id === id)?.username;

  return { userName };
}

export interface CompanyDirectoryData {
  leads: CompanyLeadRow[];
  activities: CompanyActivityRow[];
  isLoading: boolean;
  /** Falha ao carregar leads/atividades da empresa selecionada. */
  leadsError: string | null;
}

/**
 * Leads e atividades da empresa selecionada: duas chamadas por empresa
 * (`GET /companies/{id}/leads` e `GET /companies/{id}/activities`) no lugar
 * de carregar todos os leads e uma chamada de atividades por lead.
 *
 * A API já restringe o escopo: o vendedor (`sales`) só recebe os leads da
 * própria carteira e as atividades desses leads.
 */
export function useCompanyLeads(
  companyId: number | null,
  reloadToken: number,
  userName: (id: number | null | undefined) => string | undefined,
): CompanyDirectoryData {
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [activities, setActivities] = useState<ActivityApiResponse[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [leadsError, setLeadsError] = useState<string | null>(null);

  useEffect(() => {
    if (companyId === null) {
      setLeads([]);
      setActivities([]);
      setLeadsError(null);
      setIsLoading(false);
      return;
    }

    let isMounted = true;
    setIsLoading(true);
    setLeadsError(null);

    Promise.all([
      companiesService.getLeads(companyId),
      companiesService.getActivities(companyId, COMPANY_ACTIVITIES_LIMIT),
    ])
      .then(([leadData, activityData]) => {
        if (!isMounted) return;
        setLeads(leadData.map((lead) => ({ ...lead, user_id: lead.user_id ?? null })));
        setActivities(activityData);
      })
      .catch(() => {
        if (!isMounted) return;
        setLeadsError('Não foi possível carregar os leads das empresas.');
        setLeads([]);
        setActivities([]);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [companyId, reloadToken]);

  const leadRows = useMemo<CompanyLeadRow[]>(
    () => leads.map((lead) => ({ ...lead, stage: leadDisplayStatus(lead) })),
    [leads],
  );

  const activityRows = useMemo<CompanyActivityRow[]>(
    () =>
      activities.map((activity) => {
        const when = activity.done_at ?? activity.created_at;
        return {
          id: activity.id,
          type: activity.activity_type,
          typeLabel: ACTIVITY_TYPE_LABELS[activity.activity_type] ?? 'Outro',
          description: activity.description,
          author: userName(activity.user_id) ?? 'Usuário',
          when: formatShortDateTime(when),
        };
      }),
    [activities, userName],
  );

  return { leads: leadRows, activities: activityRows, isLoading, leadsError };
}
