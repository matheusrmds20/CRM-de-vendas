"""Testes HTTP das melhorias de BACKEND.md: itens 1 (enum), 2 (propostas), 4 (phone) e 5 (is_active)."""
from datetime import datetime, timedelta, timezone
from urllib.parse import quote

import pytest
from fastapi import status

from app.models.leads import StatusLeads
from app.models.proposals import ProposalDB
from app.models.proposals import StatusProposal as StatusProposalDB
from app.schemas.leads import LeadCreate, LeadUpdate

API_PREFIX = "/api/v1"


def _q(dt: datetime) -> str:
    """Serializa datetime para query string (o "+" do offset precisa ser URL-encoded)."""
    return quote(dt.isoformat())


# ---------------------------------------------------------------------------
# Item 1 — enum de status com 6 etapas
# ---------------------------------------------------------------------------

@pytest.mark.parametrize("new_status", ["qualified", "negotiation"])
def test_patch_lead_accepts_new_funnel_statuses(client, auth_headers_owner, owner_lead, new_status):
    response = client.patch(
        f"{API_PREFIX}/leads/update/{owner_lead.id}",
        json={"status": new_status},
        headers=auth_headers_owner,
    )
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["status"] == new_status

    listing = client.get(f"{API_PREFIX}/leads", headers=auth_headers_owner)
    match = next(lead for lead in listing.json() if lead["id"] == owner_lead.id)
    assert match["status"] == new_status


def test_create_lead_with_qualified_status(client, auth_headers_owner, http_lead_payload):
    payload = {**http_lead_payload, "email": "qualified@example.com", "status": "qualified"}
    response = client.post(f"{API_PREFIX}/leads/create", json=payload, headers=auth_headers_owner)
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["status"] == "qualified"


def test_create_lead_with_invalid_status_returns_422(client, auth_headers_owner, http_lead_payload):
    payload = {**http_lead_payload, "email": "invalid-status@example.com", "status": "em_contato"}
    response = client.post(f"{API_PREFIX}/leads/create", json=payload, headers=auth_headers_owner)
    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT


def test_status_enum_has_all_six_stages():
    assert [s.value for s in StatusLeads] == [
        "new", "contacted", "qualified", "negotiation", "lost", "won",
    ]


# ---------------------------------------------------------------------------
# Item 4 — phone com mascara
# ---------------------------------------------------------------------------

def test_create_lead_normalizes_masked_phone(client, auth_headers_owner, http_lead_payload):
    payload = {**http_lead_payload, "email": "masked-phone@example.com", "phone": "(11) 98842-7310"}
    response = client.post(f"{API_PREFIX}/leads/create", json=payload, headers=auth_headers_owner)
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["phone"] == "11988427310"


def test_patch_lead_normalizes_masked_phone(client, auth_headers_owner, owner_lead):
    response = client.patch(
        f"{API_PREFIX}/leads/update/{owner_lead.id}",
        json={"phone": "(21) 3333-4444"},
        headers=auth_headers_owner,
    )
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["phone"] == "2133334444"


@pytest.mark.parametrize("phone", ["(11) 123-456", "abc", "123456789012", "11 9999 8888 7777 6"])
def test_create_lead_rejects_invalid_phone(client, auth_headers_owner, http_lead_payload, phone):
    payload = {**http_lead_payload, "email": "bad-phone@example.com", "phone": phone}
    response = client.post(f"{API_PREFIX}/leads/create", json=payload, headers=auth_headers_owner)
    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT


def test_lead_schema_phone_normalization_unit():
    created = LeadCreate(
        name="Joao", email="joao@example.com", phone="(11) 98842-7310",
        subject="Assunto", estimated_value=10,
    )
    assert created.phone == "11988427310"
    updated = LeadUpdate(phone="11 98842.7310")
    assert updated.phone == "11988427310"
    assert LeadUpdate(phone=None).phone is None
    with pytest.raises(Exception):
        LeadUpdate(phone="+55 (11) 98842-7310")  # 13 digitos com DDI: fora do range 9-11


# ---------------------------------------------------------------------------
# Item 5 — is_active nas empresas
# ---------------------------------------------------------------------------

def test_get_companies_default_lists_only_active(client, auth_headers, company, second_company):
    client.patch(
        f"{API_PREFIX}/companies/update/{second_company.id}",
        json={"is_active": False},
        headers=auth_headers,
    )
    response = client.get(f"{API_PREFIX}/companies", headers=auth_headers)
    ids = [c["id"] for c in response.json()]
    assert company.id in ids
    assert second_company.id not in ids


def test_get_companies_include_inactive(client, auth_headers, company, second_company):
    client.patch(
        f"{API_PREFIX}/companies/update/{second_company.id}",
        json={"is_active": False},
        headers=auth_headers,
    )
    response = client.get(f"{API_PREFIX}/companies?include_inactive=true", headers=auth_headers)
    data = {c["id"]: c for c in response.json()}
    assert data[company.id]["is_active"] is True
    assert data[second_company.id]["is_active"] is False


def test_get_companies_status_inactive(client, auth_headers, company, second_company):
    client.patch(
        f"{API_PREFIX}/companies/update/{second_company.id}",
        json={"is_active": False},
        headers=auth_headers,
    )
    response = client.get(f"{API_PREFIX}/companies?status=inactive", headers=auth_headers)
    assert [c["id"] for c in response.json()] == [second_company.id]


def test_get_companies_status_all(client, auth_headers, company, second_company):
    client.patch(
        f"{API_PREFIX}/companies/update/{second_company.id}",
        json={"is_active": False},
        headers=auth_headers,
    )
    response = client.get(f"{API_PREFIX}/companies?status=all", headers=auth_headers)
    ids = {c["id"] for c in response.json()}
    assert {company.id, second_company.id} <= ids


def test_get_companies_invalid_status_returns_422(client, auth_headers):
    response = client.get(f"{API_PREFIX}/companies?status=foo", headers=auth_headers)
    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT


def test_reactivate_company_via_patch(client, auth_headers, company):
    client.patch(f"{API_PREFIX}/companies/update/{company.id}", json={"is_active": False}, headers=auth_headers)
    response = client.patch(
        f"{API_PREFIX}/companies/update/{company.id}", json={"is_active": True}, headers=auth_headers
    )
    assert response.status_code == status.HTTP_200_OK
    listing = client.get(f"{API_PREFIX}/companies", headers=auth_headers)
    data = {c["id"]: c for c in listing.json()}
    assert data[company.id]["is_active"] is True


def test_create_company_with_is_active_false(client, auth_headers):
    payload = {"name": "inativa", "cnpj": "42.028.355/1187-25", "is_active": False}
    response = client.post(f"{API_PREFIX}/companies/create", json=payload, headers=auth_headers)
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["is_active"] is False

    active = client.get(f"{API_PREFIX}/companies", headers=auth_headers).json()
    assert all(c["id"] != response.json()["id"] for c in active)


# ---------------------------------------------------------------------------
# Item 2 — GET /proposals e GET /proposals/summary
# ---------------------------------------------------------------------------

def _make_proposal(db_session, lead_id, user_id, proposal_status, value, created_at=None, sent_at=None):
    proposal = ProposalDB(
        lead_id=lead_id,
        user_id=user_id,
        status=proposal_status,
        value=value,
        sent_at=sent_at,
        created_at=created_at,
    )
    db_session.add(proposal)
    db_session.commit()
    db_session.refresh(proposal)
    return proposal


@pytest.fixture()
def proposal_dataset(db_session, owner_user, foreign_user, owner_lead, foreign_lead):
    """4 propostas: 2 do lead do owner (1 pending, 1 accepted) e 2 do lead do foreign (1 pending, 1 rejected)."""
    now = datetime.now(timezone.utc)
    return {
        "owner_pending": _make_proposal(db_session, owner_lead.id, owner_user.id, StatusProposalDB.PENDING, 100.0, created_at=now - timedelta(days=2)),
        "owner_accepted": _make_proposal(db_session, owner_lead.id, owner_user.id, StatusProposalDB.ACCEPTED, 300.0, created_at=now - timedelta(days=10)),
        "foreign_pending": _make_proposal(db_session, foreign_lead.id, foreign_user.id, StatusProposalDB.PENDING, 50.5, created_at=now - timedelta(days=1)),
        "foreign_rejected": _make_proposal(db_session, foreign_lead.id, foreign_user.id, StatusProposalDB.REJECTED, 20.0, created_at=now - timedelta(days=30)),
    }


def test_get_proposals_sales_sees_only_own_leads(client, auth_headers_owner, proposal_dataset):
    response = client.get(f"{API_PREFIX}/proposals", headers=auth_headers_owner)
    assert response.status_code == status.HTTP_200_OK
    ids = {p["id"] for p in response.json()}
    assert ids == {proposal_dataset["owner_pending"].id, proposal_dataset["owner_accepted"].id}


def test_get_proposals_manager_sees_all(client, auth_headers_manager, proposal_dataset):
    response = client.get(f"{API_PREFIX}/proposals", headers=auth_headers_manager)
    assert response.status_code == status.HTTP_200_OK
    assert len(response.json()) == 4


def test_get_proposals_filter_by_status(client, auth_headers_manager, proposal_dataset):
    response = client.get(f"{API_PREFIX}/proposals?status=pending", headers=auth_headers_manager)
    assert response.status_code == status.HTTP_200_OK
    ids = {p["id"] for p in response.json()}
    assert ids == {proposal_dataset["owner_pending"].id, proposal_dataset["foreign_pending"].id}
    assert all(p["status"] == "pending" for p in response.json())


def test_get_proposals_filter_by_lead_id(client, auth_headers_owner, proposal_dataset):
    lead_id = proposal_dataset["owner_pending"].lead_id
    response = client.get(f"{API_PREFIX}/proposals?lead_id={lead_id}", headers=auth_headers_owner)
    assert response.status_code == status.HTTP_200_OK
    assert {p["id"] for p in response.json()} == {
        proposal_dataset["owner_pending"].id, proposal_dataset["owner_accepted"].id,
    }


def test_get_proposals_filter_by_lead_id_foreign_returns_403(client, auth_headers_owner, proposal_dataset):
    lead_id = proposal_dataset["foreign_pending"].lead_id
    response = client.get(f"{API_PREFIX}/proposals?lead_id={lead_id}", headers=auth_headers_owner)
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_get_proposals_filter_by_period(client, auth_headers_manager, proposal_dataset):
    date_from = datetime.now(timezone.utc) - timedelta(days=7)
    response = client.get(
        f"{API_PREFIX}/proposals?from={_q(date_from)}&status=pending", headers=auth_headers_manager
    )
    assert response.status_code == status.HTTP_200_OK
    ids = {p["id"] for p in response.json()}
    assert ids == {proposal_dataset["owner_pending"].id, proposal_dataset["foreign_pending"].id}


def test_get_proposals_accepts_naive_datetime(client, auth_headers_manager, proposal_dataset):
    """Datas sem timezone (interpretadas como UTC) tambem sao aceitas."""
    naive = (datetime.now(timezone.utc) - timedelta(days=7)).replace(tzinfo=None)
    response = client.get(f"{API_PREFIX}/proposals?from={_q(naive)}", headers=auth_headers_manager)
    assert response.status_code == status.HTTP_200_OK
    ids = {p["id"] for p in response.json()}
    assert ids == {proposal_dataset["owner_pending"].id, proposal_dataset["foreign_pending"].id}


def test_get_proposals_filter_by_period_sent_at(client, auth_headers_manager, db_session, owner_user, owner_lead):
    now = datetime.now(timezone.utc)
    recent = _make_proposal(db_session, owner_lead.id, owner_user.id, StatusProposalDB.PENDING, 10.0, sent_at=now - timedelta(days=1))
    old = _make_proposal(db_session, owner_lead.id, owner_user.id, StatusProposalDB.PENDING, 10.0, sent_at=now - timedelta(days=40))
    date_from = now - timedelta(days=7)
    response = client.get(
        f"{API_PREFIX}/proposals?from={_q(date_from)}&date_field=sent_at", headers=auth_headers_manager
    )
    assert response.status_code == status.HTTP_200_OK
    ids = {p["id"] for p in response.json()}
    assert recent.id in ids
    assert old.id not in ids


def test_get_proposals_pagination(client, auth_headers_manager, proposal_dataset):
    page1 = client.get(f"{API_PREFIX}/proposals?limit=2&offset=0", headers=auth_headers_manager)
    page2 = client.get(f"{API_PREFIX}/proposals?limit=2&offset=2", headers=auth_headers_manager)
    assert page1.status_code == status.HTTP_200_OK
    assert page2.status_code == status.HTTP_200_OK
    ids1 = [p["id"] for p in page1.json()]
    ids2 = [p["id"] for p in page2.json()]
    assert len(ids1) == 2 and len(ids2) == 2
    assert set(ids1).isdisjoint(ids2)
    assert set(ids1 + ids2) == {
        proposal_dataset["owner_pending"].id,
        proposal_dataset["owner_accepted"].id,
        proposal_dataset["foreign_pending"].id,
        proposal_dataset["foreign_rejected"].id,
    }
    # Ordem: mais recentes primeiro (created_at desc)
    assert ids1 == [proposal_dataset["foreign_pending"].id, proposal_dataset["owner_pending"].id]


def test_get_proposals_invalid_range_returns_400(client, auth_headers_manager):
    now = datetime.now(timezone.utc)
    response = client.get(
        f"{API_PREFIX}/proposals?from={_q(now)}&to={_q(now - timedelta(days=1))}",
        headers=auth_headers_manager,
    )
    assert response.status_code == status.HTTP_400_BAD_REQUEST


def test_get_proposals_summary_sales(client, auth_headers_owner, proposal_dataset):
    response = client.get(f"{API_PREFIX}/proposals/summary", headers=auth_headers_owner)
    assert response.status_code == status.HTTP_200_OK
    assert response.json() == {
        "pending_count": 1,
        "pending_leads": 1,
        "pending_value": 100.0,
        "accepted_value": 300.0,
    }


def test_get_proposals_summary_manager_counts_distinct_leads(client, auth_headers_manager, proposal_dataset):
    response = client.get(f"{API_PREFIX}/proposals/summary", headers=auth_headers_manager)
    assert response.status_code == status.HTTP_200_OK
    assert response.json() == {
        "pending_count": 2,
        "pending_leads": 2,
        "pending_value": 150.5,
        "accepted_value": 300.0,
    }


def test_get_proposals_summary_period(client, auth_headers_manager, proposal_dataset):
    date_from = datetime.now(timezone.utc) - timedelta(days=7)
    response = client.get(f"{API_PREFIX}/proposals/summary?from={_q(date_from)}", headers=auth_headers_manager)
    assert response.status_code == status.HTTP_200_OK
    assert response.json() == {
        "pending_count": 2,
        "pending_leads": 2,
        "pending_value": 150.5,
        "accepted_value": 0.0,
    }


def test_get_proposals_summary_pending_leads_distinct(client, auth_headers_manager, db_session, owner_user, owner_lead, proposal_dataset):
    """Duas propostas pendentes no mesmo lead contam 1 lead e 2 propostas."""
    _make_proposal(db_session, owner_lead.id, owner_user.id, StatusProposalDB.PENDING, 25.0)
    response = client.get(f"{API_PREFIX}/proposals/summary", headers=auth_headers_manager)
    data = response.json()
    assert data["pending_count"] == 3
    assert data["pending_leads"] == 2
    assert data["pending_value"] == 175.5


def test_get_proposals_summary_matches_per_lead(client, auth_headers_owner, proposal_dataset):
    summary = client.get(f"{API_PREFIX}/proposals/summary", headers=auth_headers_owner).json()
    lead_id = proposal_dataset["owner_pending"].lead_id
    per_lead = client.get(f"{API_PREFIX}/proposals/lead_id/{lead_id}", headers=auth_headers_owner).json()
    pending = [p for p in per_lead if p["status"] == "pending"]
    assert summary["pending_count"] == len(pending)
    assert summary["pending_value"] == pytest.approx(sum(p["value"] for p in pending))
