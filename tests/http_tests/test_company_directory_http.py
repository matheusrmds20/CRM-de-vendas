"""Testes do item 3 (BACKEND.md): leads e atividades por empresa.

GET /companies/{id}/leads      -> leads ativos da empresa (sales: so os proprios)
GET /companies/{id}/activities -> ultimas atividades dos leads da empresa (?limit=)
"""
import pytest
from fastapi import status

from app.models.activities import ActivityDB, ActivityType
from app.models.leads import LeadsDB, StatusLeads

API_PREFIX = "/api/v1"


@pytest.fixture()
def second_owner_lead(db_session, owner_user, company):
    lead = LeadsDB(
        name="Lead Owner 2",
        email="lead-owner-2@example.com",
        phone="11977776666",
        user_id=owner_user.id,
        company_id=company.id,
        status=StatusLeads.CONTACTED,
        subject="Subject",
        description="Description",
        estimated_value=50.0,
        is_active=True,
    )
    db_session.add(lead)
    db_session.commit()
    db_session.refresh(lead)
    return lead


@pytest.fixture()
def inactive_company_lead(db_session, owner_user, company):
    lead = LeadsDB(
        name="Lead Inativo",
        email="lead-inativo@example.com",
        phone="11955554444",
        user_id=owner_user.id,
        company_id=company.id,
        status=StatusLeads.NEW,
        subject="Subject",
        description="Description",
        estimated_value=10.0,
        is_active=False,
    )
    db_session.add(lead)
    db_session.commit()
    db_session.refresh(lead)
    return lead


@pytest.fixture()
def activities(db_session, owner_lead, foreign_lead, second_owner_lead):
    rows = [
        ActivityDB(lead_id=owner_lead.id, user_id=owner_lead.user_id, description="Primeira", activity_type=ActivityType.CALL, done_at=None),
        ActivityDB(lead_id=foreign_lead.id, user_id=foreign_lead.user_id, description="Alheia", activity_type=ActivityType.EMAIL, done_at=None),
        ActivityDB(lead_id=second_owner_lead.id, user_id=second_owner_lead.user_id, description="Segunda", activity_type=ActivityType.MEETING, done_at=None),
    ]
    db_session.add_all(rows)
    db_session.commit()
    return rows


def test_company_leads_admin_sees_all(client, auth_headers, company, owner_lead, foreign_lead, second_owner_lead):
    response = client.get(f"{API_PREFIX}/companies/{company.id}/leads", headers=auth_headers)
    assert response.status_code == status.HTTP_200_OK
    ids = {lead["id"] for lead in response.json()}
    assert ids == {owner_lead.id, foreign_lead.id, second_owner_lead.id}


def test_company_leads_manager_sees_all(client, auth_headers_manager, company, owner_lead, foreign_lead):
    response = client.get(f"{API_PREFIX}/companies/{company.id}/leads", headers=auth_headers_manager)
    assert response.status_code == status.HTTP_200_OK
    assert {lead["id"] for lead in response.json()} == {owner_lead.id, foreign_lead.id}


def test_company_leads_sales_only_own(client, auth_headers_owner, company, owner_lead, foreign_lead, second_owner_lead):
    response = client.get(f"{API_PREFIX}/companies/{company.id}/leads", headers=auth_headers_owner)
    assert response.status_code == status.HTTP_200_OK
    ids = {lead["id"] for lead in response.json()}
    assert ids == {owner_lead.id, second_owner_lead.id}
    assert all(lead["user_id"] == owner_lead.user_id for lead in response.json())


def test_company_leads_sales_without_own_leads_gets_empty(client, auth_headers_foreign, owner_lead):
    """Sales sem lead na empresa recebe lista vazia (nao 403)."""
    company_id = owner_lead.company_id
    response = client.get(f"{API_PREFIX}/companies/{company_id}/leads", headers=auth_headers_foreign)
    assert response.status_code == status.HTTP_200_OK
    assert response.json() == []


def test_company_leads_excludes_inactive_leads(client, auth_headers, company, owner_lead, inactive_company_lead):
    response = client.get(f"{API_PREFIX}/companies/{company.id}/leads", headers=auth_headers)
    assert response.status_code == status.HTTP_200_OK
    assert [lead["id"] for lead in response.json()] == [owner_lead.id]


def test_company_leads_not_found(client, auth_headers):
    response = client.get(f"{API_PREFIX}/companies/99999/leads", headers=auth_headers)
    assert response.status_code == status.HTTP_404_NOT_FOUND


def test_company_leads_unauthorized(client, company):
    response = client.get(f"{API_PREFIX}/companies/{company.id}/leads")
    assert response.status_code == status.HTTP_401_UNAUTHORIZED


def test_company_activities_admin_sees_all_newest_first(client, auth_headers, company, activities):
    response = client.get(f"{API_PREFIX}/companies/{company.id}/activities", headers=auth_headers)
    assert response.status_code == status.HTTP_200_OK
    descriptions = [a["description"] for a in response.json()]
    assert set(descriptions) == {"Primeira", "Alheia", "Segunda"}
    ids = [a["id"] for a in response.json()]
    assert ids == sorted(ids, reverse=True)


def test_company_activities_sales_only_own(client, auth_headers_owner, company, activities):
    response = client.get(f"{API_PREFIX}/companies/{company.id}/activities", headers=auth_headers_owner)
    assert response.status_code == status.HTTP_200_OK
    descriptions = {a["description"] for a in response.json()}
    assert descriptions == {"Primeira", "Segunda"}


def test_company_activities_limit(client, auth_headers, company, activities):
    response = client.get(f"{API_PREFIX}/companies/{company.id}/activities?limit=1", headers=auth_headers)
    assert response.status_code == status.HTTP_200_OK
    assert len(response.json()) == 1
    assert response.json()[0]["description"] == "Segunda"


def test_company_activities_invalid_limit_returns_422(client, auth_headers, company):
    response = client.get(f"{API_PREFIX}/companies/{company.id}/activities?limit=0", headers=auth_headers)
    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT


def test_company_activities_not_found(client, auth_headers):
    response = client.get(f"{API_PREFIX}/companies/99999/activities", headers=auth_headers)
    assert response.status_code == status.HTTP_404_NOT_FOUND


def test_company_activities_excludes_inactive_leads(client, auth_headers, db_session, company, inactive_company_lead):
    db_session.add(
        ActivityDB(lead_id=inactive_company_lead.id, user_id=inactive_company_lead.user_id, description="Orfa", activity_type=ActivityType.CALL)
    )
    db_session.commit()
    response = client.get(f"{API_PREFIX}/companies/{company.id}/activities", headers=auth_headers)
    assert response.status_code == status.HTTP_200_OK
    assert response.json() == []


def test_company_activities_for_company_without_leads(client, auth_headers, second_company):
    response = client.get(f"{API_PREFIX}/companies/{second_company.id}/activities", headers=auth_headers)
    assert response.status_code == status.HTTP_200_OK
    assert response.json() == []
