from fastapi import APIRouter, Depends, Query
from app.services.companies import CompanyService
from app.schemas.companies import CompanyCreate, CompanyResponse, CompanyUpdate
from app.schemas.leads import LeadResponse
from app.schemas.activities import ActivityResponse
from app.api.deps import get_current_user
from app.models.users import UserDB
from app.api.deps import get_db
from sqlalchemy.orm import Session


router_companies = APIRouter(prefix="/companies", tags=["companies"])

def get_company_service(db: Session = Depends(get_db)):
    return CompanyService(db)

@router_companies.post(
    "/create",
    response_model=CompanyResponse,
    summary="Cria uma nova empresa",
    description="Cria uma empresa associada ao usuário autenticado.",
)
def create_company(
    data: CompanyCreate,
    service: CompanyService = Depends(get_company_service),
    current_user: UserDB = Depends(get_current_user),
):

    return service.create_company(current_user, data)

@router_companies.get(
    "",
    response_model=list[CompanyResponse],
    summary="Lista todas as empresas",
    description=(
        "Retorna empresas. Por padrao so as ativas; use status=all|active|inactive ou "
        "include_inactive=true. Filtros opcionais: sector e company_status (status comercial)."
    ),
)
def get_all_companies(
    status: str = Query(default="active", pattern="^(active|inactive|all)$"),
    include_inactive: bool = Query(default=False),
    sector: str | None = Query(default=None, description="Filtra por setor (case-insensitive)"),
    company_status: str | None = Query(
        default=None,
        pattern="^(prospect|active|negotiation|inactive|churned)$",
        description="Status comercial da empresa",
    ),
    service: CompanyService = Depends(get_company_service),
    current_user: UserDB = Depends(get_current_user),
):

    return service.get_all_companies(
        current_user,
        status=status,
        include_inactive=include_inactive,
        sector=sector,
        company_status=company_status,
    )


@router_companies.get(
    "/sectors",
    response_model=list[str],
    summary="Setores cadastrados",
    description="Lista os setores distintos ja cadastrados nas empresas (para o filtro da tela).",
)
def list_company_sectors(
    service: CompanyService = Depends(get_company_service),
    current_user: UserDB = Depends(get_current_user),
):
    return service.list_sectors(current_user)


@router_companies.get(
    "/{company_id}/leads",
    response_model=list[LeadResponse],
    summary="Leads de uma empresa",
    description=(
        "Retorna os leads ativos vinculados a empresa. admin/manager veem todos; "
        "sales ve apenas os leads da propria carteira."
    ),
)
def get_company_leads(
    company_id: int,
    service: CompanyService = Depends(get_company_service),
    current_user: UserDB = Depends(get_current_user),
):
    return service.get_company_leads(current_user, company_id)


@router_companies.get(
    "/{company_id}/activities",
    response_model=list[ActivityResponse],
    summary="Atividades de uma empresa",
    description=(
        "Retorna as ultimas atividades dos leads da empresa (mais recentes primeiro). "
        "admin/manager veem todas; sales apenas as atividades de leads da propria carteira."
    ),
)
def get_company_activities(
    company_id: int,
    limit: int | None = Query(default=None, ge=1, le=100),
    service: CompanyService = Depends(get_company_service),
    current_user: UserDB = Depends(get_current_user),
):
    return service.get_company_activities(current_user, company_id, limit=limit)


@router_companies.patch(
    "/update/{company_id}",
    response_model=CompanyResponse,
    summary="Atualiza uma empresa",
    description="Atualiza os dados da empresa do usuário autenticado.",
)
def update_company(
    company_id: int,
    data: CompanyUpdate,
    service: CompanyService = Depends(get_company_service),
    current_user: UserDB = Depends(get_current_user),
):

    return service.update_company(current_user, company_id, data)

@router_companies.delete(
    "/delete/{company_id}",
    response_model=CompanyResponse,
    summary="Remove uma empresa",
    description="Remove a empresa do usuário autenticado pelo ID.",
)
def delete_company(
    company_id: int,
    service: CompanyService = Depends(get_company_service),
    current_user: UserDB = Depends(get_current_user),
):

    return service.delete_company(current_user, company_id)
