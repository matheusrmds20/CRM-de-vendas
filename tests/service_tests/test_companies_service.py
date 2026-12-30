import pytest
from app.api.exceps import ItemAlreadyExistsError, ItemNotFoundError, NoPermissionError, BadRequestError
from app.schemas.companies import CompanyUpdate

def test_create_company_success_for_admin(company_service, admin_context, company_payload):
    result = company_service.create_company(admin_context, company_payload)

    assert result.id is not None
    assert result.name == company_payload.name.lower()
    assert result.cnpj == company_payload.cnpj

def test_create_company_raises_unauthorized_for_sales_user(company_service, sales_context, company_payload):
    with pytest.raises(NoPermissionError, match="Voce nao tem permissao para executar essa acao"):
        company_service.create_company(sales_context, company_payload)

def test_create_company_raises_when_cnpj_already_exists(company_service, admin_context, duplicate_company_payload, company):
    with pytest.raises(ItemAlreadyExistsError, match="Company"):
        company_service.create_company(admin_context, duplicate_company_payload)

def test_get_all_companies_success(company_service, admin_context, all_companies):
    result = company_service.get_all_companies(admin_context)

    assert len(result) == 2
    assert [item.id for item in result] == [company.id for company in all_companies]

def test_get_all_companies_returns_empty_list_when_empty(company_service, admin_context, empty_companies_db):
    assert company_service.get_all_companies(admin_context) == []

def test_get_all_companies_allowed_for_sales_user(company_service, sales_context, all_companies):
    """Leitura de empresas e liberada para todos os perfis autenticados."""
    result = company_service.get_all_companies(sales_context)

    assert len(result) == 2
    assert [item.id for item in result] == [company.id for company in all_companies]

def test_update_company_success(company_service, admin_context, company, company_update_payload):
    result = company_service.update_company(admin_context, company.id, company_update_payload)

    assert result.id == company.id
    assert result.name == company_update_payload.name
    assert result.cnpj == company_update_payload.cnpj

def test_update_company_success_with_partial_payload(company_service, admin_context, company, company_name_update_payload):
    result = company_service.update_company(admin_context, company.id, company_name_update_payload)

    assert result.id == company.id
    assert result.name == company_name_update_payload.name
    assert result.cnpj == company.cnpj

def test_update_company_raises_when_not_found(company_service, admin_context, company_update_payload):
    with pytest.raises(ItemNotFoundError, match="Nenhum company encontrado"):
        company_service.update_company(admin_context, 9999, company_update_payload)

def test_update_company_raises_unauthorized_for_sales_user(company_service, sales_context, company, company_update_payload):
    with pytest.raises(NoPermissionError, match="Voce nao tem permissao para executar essa acao"):
        company_service.update_company(sales_context, company.id, company_update_payload)

def test_delete_company_success_for_admin(company_service, admin_context, company):
    result = company_service.delete_company(admin_context, company.id)

    assert result.id == company.id

def test_delete_company_raises_when_has_leads(company_service, admin_context, company, owner_lead):
    """Excluir empresa com leads vinculados e bloqueado."""
    with pytest.raises(BadRequestError, match="Existem leads vinculados a esta empresa"):
        company_service.delete_company(admin_context, company.id)

def test_delete_company_raises_unauthorized_for_sales_user(company_service, sales_context, company):
    with pytest.raises(NoPermissionError, match="Voce nao tem permissao para executar essa acao"):
        company_service.delete_company(sales_context, company.id)

def test_delete_company_raises_when_not_found(company_service, admin_context):
    with pytest.raises(ItemNotFoundError, match="Nenhum company encontrado"):
        company_service.delete_company(admin_context, 9999)

# --- Item 3: leads e atividades por empresa -------------------------------

def test_get_company_leads_admin_sees_all(company_service, admin_context, company, owner_lead, foreign_lead):
    result = company_service.get_company_leads(admin_context, company.id)
    assert {lead.id for lead in result} == {owner_lead.id, foreign_lead.id}

def test_get_company_leads_sales_only_own(company_service, sales_context, company, owner_lead, foreign_lead):
    """Sales so ve os leads da propria carteira; o contrato nao cria vinculo empresa->vendedor."""
    from types import SimpleNamespace
    from app.models.users import Roles

    owner_ctx = SimpleNamespace(id=owner_lead.user_id, role=Roles.SALES)
    result = company_service.get_company_leads(owner_ctx, company.id)
    assert [lead.id for lead in result] == [owner_lead.id]

def test_get_company_leads_not_found(company_service, admin_context):
    with pytest.raises(ItemNotFoundError, match="Nenhum company encontrado"):
        company_service.get_company_leads(admin_context, 9999)

def test_get_company_activities_sales_only_own(company_service, owner_activities, foreign_activity, company):
    from types import SimpleNamespace
    from app.models.users import Roles

    owner_ctx = SimpleNamespace(id=owner_activities.user_id, role=Roles.SALES)
    result = company_service.get_company_activities(owner_ctx, company.id)
    assert [a.id for a in result] == [owner_activities.id]

def test_get_company_activities_limit(company_service, admin_context, owner_activities, foreign_activity, company):
    result = company_service.get_company_activities(admin_context, company.id, limit=1)
    assert len(result) == 1
    assert result[0].id == foreign_activity.id

# --- Item 6: setor e status comercial nas empresas -------------------------

def test_create_company_defaults_to_prospect_without_sector(company_service, admin_context, company_payload):
    result = company_service.create_company(admin_context, company_payload)

    assert result.status.value == "prospect"
    assert result.sector is None

def test_create_company_normalizes_sector_to_lowercase(company_service, admin_context):
    from app.schemas.companies import CompanyCreate

    payload = CompanyCreate(name="Com Setor", cnpj="04.252.011/0001-10", sector="  Indústria  ")
    result = company_service.create_company(admin_context, payload)

    assert result.sector == "indústria"

def test_update_company_sets_sector_and_status(company_service, admin_context, company):
    from app.models.companies import StatusCompany

    payload = CompanyUpdate(sector="Comércio", status=StatusCompany.NEGOTIATION)
    result = company_service.update_company(admin_context, company.id, payload)

    assert result.sector == "comércio"
    assert result.status.value == "negotiation"

def test_update_company_clears_sector_with_explicit_null(company_service, admin_context, company):
    company.sector = "indústria"
    company_service.repository.update_company(company)

    result = company_service.update_company(admin_context, company.id, CompanyUpdate(sector=None))

    assert result.sector is None

def test_get_all_companies_filters_by_sector_and_company_status(
    company_service, admin_context, db_session
):
    from app.models.companies import CompanyDB, StatusCompany

    rows = [
        CompanyDB(name="a", cnpj="11.222.333/0001-81", sector="indústria", status=StatusCompany.ACTIVE),
        CompanyDB(name="b", cnpj="11.444.777/0001-61", sector="comércio", status=StatusCompany.ACTIVE),
        CompanyDB(name="c", cnpj="11.555.666/0001-77", sector="indústria", status=StatusCompany.CHURNED),
    ]
    db_session.add_all(rows)
    db_session.commit()

    by_sector = company_service.get_all_companies(admin_context, sector="INDÚSTRIA")
    assert {c.name for c in by_sector} == {"a", "c"}

    by_status = company_service.get_all_companies(admin_context, company_status="active")
    assert {c.name for c in by_status} == {"a", "b"}

    both = company_service.get_all_companies(admin_context, sector="indústria", company_status="churned")
    assert [c.name for c in both] == ["c"]

def test_get_all_companies_invalid_company_status_raises_bad_request(company_service, admin_context):
    with pytest.raises(BadRequestError, match="status comercial invalido"):
        company_service.get_all_companies(admin_context, company_status="invalido")

def test_list_sectors_returns_distinct_sorted(company_service, admin_context, db_session):
    from app.models.companies import CompanyDB

    rows = [
        CompanyDB(name="a", cnpj="11.222.333/0001-81", sector="indústria"),
        CompanyDB(name="b", cnpj="11.444.777/0001-61", sector="comércio"),
        CompanyDB(name="c", cnpj="11.555.666/0001-77", sector="indústria"),
        CompanyDB(name="d", cnpj="11.777.888/0001-99", sector=None),
    ]
    db_session.add_all(rows)
    db_session.commit()

    assert company_service.list_sectors(admin_context) == ["comércio", "indústria"]
