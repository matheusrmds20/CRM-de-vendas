import { useEffect, useState } from 'react';
import { companiesService, type CompanyApiResponse } from '../../services/companies.service';
import { usersService } from '../../services/users.service';
import type { UserResponse } from '../../services/auth.service';

export interface LeadDirectory {
  companies: CompanyApiResponse[];
  users: UserResponse[];
  companyById: (id: number | null) => CompanyApiResponse | undefined;
  userName: (id: number | null | undefined) => string | undefined;
}

/**
 * Empresas e usuários são usados apenas para exibir nomes (empresa do lead,
 * responsável, autor das atividades). Cada chamada tolera falha: se o usuário
 * não puder listar contas, os nomes caem para "Empresa #id"/"Usuário #id".
 */
export function useLeadDirectory(): LeadDirectory {
  const [companies, setCompanies] = useState<CompanyApiResponse[]>([]);
  const [users, setUsers] = useState<UserResponse[]>([]);

  useEffect(() => {
    let isMounted = true;

    companiesService
      .getAll()
      .then((data) => {
        if (isMounted) setCompanies(data);
      })
      .catch((error) => console.warn('Não foi possível carregar empresas:', error));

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

  return {
    companies,
    users,
    companyById: (id) => (id === null ? undefined : companies.find((c) => c.id === id)),
    userName: (id) => (id === null || id === undefined ? undefined : users.find((u) => u.id === id)?.username),
  };
}
