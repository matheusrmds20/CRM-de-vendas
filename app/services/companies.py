from app.repositories.activities import ActivityRepository
from app.repositories.companies import CompanyRepository
from app.repositories.leads import LeadsRepository
from sqlalchemy.orm import Session
from app.models.companies import StatusCompany
from app.schemas.companies import CompanyCreate, CompanyUpdate
from app.api.exceps import ItemNotFoundError, ItemAlreadyExistsError, BadRequestError, NoPermissionError
from app.utils.permissions import can_manage_manager, can_view_all_leads

class CompanyService:
    def __init__(self, db: Session):
        self.repository = CompanyRepository(db)
        self.leads_repository = LeadsRepository(db)
        self.activities_repository = ActivityRepository(db)

    def create_company(self, user, data: CompanyCreate):
        company_already_exists = self.repository.get_company_by_cnpj(data.cnpj)

        if company_already_exists:
            raise ItemAlreadyExistsError("Company já existe")

        if not can_manage_manager(user):
            raise NoPermissionError("Voce nao tem permissao para executar essa acao")

        data.name = data.name.lower()
        if data.sector is not None:
            data.sector = data.sector.lower()

        new_company = self.repository.create_company(data)

        return new_company

    def get_all_companies(
        self,
        user,
        status: str = "active",
        include_inactive: bool = False,
        sector: str | None = None,
        company_status: str | None = None,
    ):
        """Lista empresas.

        - status: "active" (padrao), "inactive" ou "all".
        - include_inactive=True equivale a status="all" (compatibilidade).
        - sector: filtra por setor (qualquer empresa, case-insensitive).
        - company_status: status comercial (prospect|active|negotiation|inactive|churned).
        """
        if include_inactive and status == "active":
            status = "all"
        if status not in ("active", "inactive", "all"):
            raise BadRequestError("Filtro de status invalido (use active, inactive ou all)")

        parsed_status = None
        if company_status is not None:
            try:
                parsed_status = StatusCompany(company_status.lower())
            except ValueError:
                raise BadRequestError(
                    "Filtro de status comercial invalido (use prospect, active, negotiation, inactive ou churned)"
                )

        return self.repository.get_all_companies(
            status=status, sector=sector, company_status=parsed_status
        )

    def list_sectors(self, user) -> list[str]:
        """Setores distintos disponiveis para o filtro (ordenados alfabeticamente)."""
        return self.repository.list_sectors()

    def _get_company_or_404(self, company_id: int):
        company = self.repository.get_company_by_id(company_id)
        if not company:
            raise ItemNotFoundError("Nenhum company encontrado")
        return company

    def _scope_user_id(self, user) -> int | None:
        """admin/manager veem todos os leads da empresa; sales so os proprios."""
        return None if can_view_all_leads(user) else user.id

    def get_company_leads(self, user, company_id: int):
        """Leads ativos da empresa. sales recebe apenas os leads da propria carteira."""
        self._get_company_or_404(company_id)
        return self.leads_repository.get_leads_by_company(
            company_id, user_id=self._scope_user_id(user)
        )

    def get_company_activities(self, user, company_id: int, limit: int | None = None):
        """Ultimas atividades dos leads da empresa (mais recentes primeiro)."""
        self._get_company_or_404(company_id)
        return self.activities_repository.get_activities_by_company(
            company_id, limit=limit, user_id=self._scope_user_id(user)
        )

    def update_company(self, user, company_id: int, data: CompanyUpdate):
        company = self.repository.get_company_by_id(company_id)

        if not company:
            raise ItemNotFoundError("Nenhum company encontrado")

        if not can_manage_manager(user):
            raise NoPermissionError("Voce nao tem permissao para executar essa acao")

        for field, value in data.model_dump(exclude_unset=True).items():
            # is_active=False e um valor valido; so None (campo ausente/null) e ignorado.
            # Excecao: sector=None limpa o setor (campo presente no payload).
            if value is None and field != "sector":
                continue
            if field == "sector" and value is not None:
                value = value.lower()
            setattr(company, field, value)

        updated_company = self.repository.update_company(company)

        return updated_company

    def delete_company(self, user, company_id: int):
        company = self.repository.get_company_by_id(company_id)

        if not company:
            raise ItemNotFoundError("Nenhum company encontrado")

        if not can_manage_manager(user):
            raise NoPermissionError("Voce nao tem permissao para executar essa acao")

        if self.leads_repository.count_by_company_id(company_id) > 0:
            raise BadRequestError("Existem leads vinculados a esta empresa")

        to_delete = self.repository.delete_company(company)

        return to_delete