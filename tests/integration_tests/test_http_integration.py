"""Testes de integracao (HTTP) dos itens 1-9 do BACKEND.md contra o banco real.

O job ``postgres`` do CI roda ``pytest tests/integration_tests`` com
``TEST_DATABASE_URL`` apontando para PostgreSQL 16. Localmente a suite roda com
SQLite em memoria (FK habilitada). Aqui os testes usam o ``TestClient`` (guarda-chuva
``client``) e as mesmas fixtures de autenticacao dos testes HTTP, porem sobre o
engine de integracao — assim o SQL especifico do Postgres (enums nativos, datas com
timezone, Numeric) tambem e exercitado.

Cobertura pedida pelo item 9: enum novo, filtros de ``/proposals``, ``phone``,
``is_active`` de empresas e erros 409/400/403.
"""
import pytest
from fastapi import status

from app.models.leads import LeadsDB, StatusLeads
from app.models.companies import CompanyDB, StatusCompany
from app.models.proposals import ProposalDB
from app.models.proposals import StatusProposal as StatusProposalDB
from app.models.users import Roles, UserDB
from app.core.security import hash_password

pytestmark = pytest.mark.integration

API_PREFIX = "/api/v1"


@pytest.fixture()
def proposal_dataset(db_session, owner_user, foreign_user, owner_lead, foreign_lead):
    """4 propostas: 2 do lead do owner (pending/accepted) e 2 do lead do foreign (pending/rejected)."""
    rows = [
        ProposalDB(lead_id=owner_lead.id, user_id=owner_user.id, status=StatusProposalDB.PENDING, value=100.0, sent_at=None),
        ProposalDB(lead_id=owner_lead.id, user_id=owner_user.id, status=StatusProposalDB.ACCEPTED, value=300.0, sent_at=None),
        ProposalDB(lead_id=foreign_lead.id, user_id=foreign_user.id, status=StatusProposalDB.PENDING, value=50.5, sent_at=None),
        ProposalDB(lead_id=foreign_lead.id, user_id=foreign_user.id, status=StatusProposalDB.REJECTED, value=20.0, sent_at=None),
    ]
    for row in rows:
        db_session.add(row)
    db_session.commit()
    for row in rows:
        db_session.refresh(row)
    return rows


# ---------------------------------------------------------------------------
# Enum novo (item 1) — persistido no enum nativo do Postgres
# ---------------------------------------------------------------------------

def test_lead_qualified_and_negotiation_persist_no_banco(client, auth_headers_owner, owner_lead):
    for new_status in ("qualified", "negotiation"):
        response = client.patch(
            f"{API_PREFIX}/leads/update/{owner_lead.id}",
            json={"status": new_status},
            headers=auth_headers_owner,
        )
        assert response.status_code == status.HTTP_200_OK
        assert response.json()["status"] == new_status

    listing = client.get(f"{API_PREFIX}/leads", headers=auth_headers_owner).json()
    assert next(lead for lead in listing if lead["id"] == owner_lead.id)["status"] == "negotiation"


# ---------------------------------------------------------------------------
# Phone com mascara (item 4)
# ---------------------------------------------------------------------------

def test_create_lead_with_masked_phone_persists_digits(client, auth_headers_owner, http_lead_payload):
    payload = {**http_lead_payload, "email": "integration-phone@example.com", "phone": "(11) 98842-7310"}
    response = client.post(f"{API_PREFIX}/leads/create", json=payload, headers=auth_headers_owner)
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["phone"] == "11988427310"


# ---------------------------------------------------------------------------
# is_active / filtros de empresas (itens 5 e 6)
# ---------------------------------------------------------------------------

def test_company_is_active_roundtrip_and_filters(client, auth_headers, company, second_company):
    response = client.patch(
        f"{API_PREFIX}/companies/update/{company.id}",
        json={"is_active": False},
        headers=auth_headers,
    )
    assert response.status_code == status.HTTP_200_OK

    active = client.get(f"{API_PREFIX}/companies", headers=auth_headers).json()
    active_ids = {item["id"] for item in active}
    assert company.id not in active_ids
    assert second_company.id in active_ids

    everything = client.get(f"{API_PREFIX}/companies?status=all", headers=auth_headers).json()
    assert {company.id, second_company.id} <= {item["id"] for item in everything}

    inactive = client.get(f"{API_PREFIX}/companies?status=inactive", headers=auth_headers).json()
    assert {item["id"] for item in inactive} == {company.id}


def test_company_sector_and_commercial_status_filters(client, auth_headers):
    payload = {
        "name": "integration industria",
        "cnpj": "42.028.355/1187-25",
        "sector": "Indústria",
        "status": "negotiation",
    }
    created = client.post(f"{API_PREFIX}/companies/create", json=payload, headers=auth_headers)
    assert created.status_code == status.HTTP_200_OK

    filtered = client.get(
        f"{API_PREFIX}/companies?sector=indústria&company_status=negotiation",
        headers=auth_headers,
    ).json()
    assert any(item["id"] == created.json()["id"] for item in filtered)
    assert next(item for item in filtered if item["id"] == created.json()["id"])["sector"] == "indústria"


# ---------------------------------------------------------------------------
# Filtros de /proposals e /proposals/summary (item 2)
# ---------------------------------------------------------------------------

def test_proposals_filters_and_summary(client, auth_headers_manager, proposal_dataset):
    pending = client.get(f"{API_PREFIX}/proposals?status=pending", headers=auth_headers_manager)
    assert pending.status_code == status.HTTP_200_OK
    assert all(item["status"] == "pending" for item in pending.json())

    summary = client.get(f"{API_PREFIX}/proposals/summary", headers=auth_headers_manager)
    assert summary.status_code == status.HTTP_200_OK
    body = summary.json()
    assert set(body) == {"pending_count", "pending_leads", "pending_value", "accepted_value"}


def test_proposals_sales_scope_against_real_db(client, auth_headers_owner, proposal_dataset):
    response = client.get(f"{API_PREFIX}/proposals", headers=auth_headers_owner)
    assert response.status_code == status.HTTP_200_OK
    ids = {item["id"] for item in response.json()}
    # O sales so ve as propostas dos leads da propria carteira (2 do owner).
    assert len(ids) == 2
    assert all(item["lead_id"] == proposal_dataset[0].lead_id for item in response.json())


# ---------------------------------------------------------------------------
# Erros 409 / 400 / 403 (item 7 e item 8)
# ---------------------------------------------------------------------------

def test_duplicate_lead_email_returns_409(client, auth_headers_owner, http_lead_payload):
    first = client.post(f"{API_PREFIX}/leads/create", json=http_lead_payload, headers=auth_headers_owner)
    assert first.status_code == status.HTTP_200_OK

    second = client.post(f"{API_PREFIX}/leads/create", json=http_lead_payload, headers=auth_headers_owner)
    assert second.status_code == status.HTTP_409_CONFLICT
    assert isinstance(second.json()["detail"], str)


def test_delete_company_with_leads_returns_400(client, auth_headers, company, owner_lead):
    response = client.delete(f"{API_PREFIX}/companies/delete/{company.id}", headers=auth_headers)
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert response.json()["detail"] == "Existem leads vinculados a esta empresa"


def test_foreign_sales_gets_403_on_lead_and_proposal(client, auth_headers_foreign, owner_lead, owner_proposals):
    lead_response = client.patch(
        f"{API_PREFIX}/leads/update/{owner_lead.id}",
        json={"status": "contacted"},
        headers=auth_headers_foreign,
    )
    assert lead_response.status_code == status.HTTP_403_FORBIDDEN

    proposal_response = client.delete(
        f"{API_PREFIX}/proposals/delete/{owner_proposals.id}",
        headers=auth_headers_foreign,
    )
    assert proposal_response.status_code == status.HTTP_403_FORBIDDEN


def test_non_admin_cannot_delete_user(client, auth_headers_manager, owner_user):
    response = client.delete(f"{API_PREFIX}/users/delete/{owner_user.id}", headers=auth_headers_manager)
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_invalid_status_returns_422_with_detail_string(client, auth_headers_owner, http_lead_payload):
    payload = {**http_lead_payload, "email": "integration-invalid@example.com", "status": "em_contato"}
    response = client.post(f"{API_PREFIX}/leads/create", json=payload, headers=auth_headers_owner)
    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT
    assert isinstance(response.json()["detail"], str)


# ---------------------------------------------------------------------------
# Filtros de /leads: escopo por perfil (admin/manager veem tudo; sales, os proprios)
# ---------------------------------------------------------------------------

def test_leads_scope_by_role_real_db(client, auth_headers_owner, auth_headers_manager, owner_lead, foreign_lead):
    owner_ids = {lead["id"] for lead in client.get(f"{API_PREFIX}/leads", headers=auth_headers_owner).json()}
    manager_ids = {lead["id"] for lead in client.get(f"{API_PREFIX}/leads", headers=auth_headers_manager).json()}

    assert foreign_lead.id not in owner_ids
    assert owner_lead.id in owner_ids
    assert {owner_lead.id, foreign_lead.id} <= manager_ids


# ---------------------------------------------------------------------------
# Sanidade do banco de integracao: enums nativos persistem o *name* do PyEnum
# ---------------------------------------------------------------------------

def test_models_persist_enum_names(db_session, owner_user, company):
    lead = LeadsDB(
        name="enum sanity",
        email="enum-sanit@example.com",
        phone="11999999999",
        user_id=owner_user.id,
        company_id=company.id,
        status=StatusLeads.QUALIFIED,
        subject="Subject",
        description="Description",
        estimated_value=10.0,
        is_active=True,
    )
    db_session.add(lead)
    db_session.commit()
    db_session.refresh(lead)
    assert lead.status == StatusLeads.QUALIFIED

    company2 = CompanyDB(name="enum sanity", cnpj="85.308.670/0451-42", status=StatusCompany.NEGOTIATION)
    db_session.add(company2)
    db_session.commit()
    db_session.refresh(company2)
    assert company2.status == StatusCompany.NEGOTIATION

    user = UserDB(username="enum_sanity", hashed_password=hash_password("12345678"), role=Roles.MANAGER, is_active=True)
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    assert user.role == Roles.MANAGER
