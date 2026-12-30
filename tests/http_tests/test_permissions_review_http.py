"""Item 8 do BACKEND.md: revisao pontual de permissoes.

Matriz revisada:
- Usuarios: GET /users (admin), GET /users/list/by_id/{id} (admin ou proprio),
  PATCH update_username/update_password (admin ou proprio; admin redefinir senha
  sem conhecer a atual), PATCH update/{id} (so admin), DELETE delete/{id} (so admin).
- Propostas e atividades: leitura/edicao/remocao seguem a carteira do LEAD
  (admin/manager: todos; sales: so leads proprios) — inclusive quando a proposta
  ou a atividade foi criada por outro usuario (ex.: manager) para o lead do sales.
- Auth: login form-urlencoded; troca de senha/role/username invalida tokens antigos
  (token_version).
"""
from types import SimpleNamespace

import pytest
from fastapi import status

from app.api.exceps import BadRequestError, NoPermissionError
from app.models.activities import ActivityDB, ActivityType
from app.models.leads import LeadsDB, StatusLeads
from app.models.proposals import ProposalDB
from app.models.proposals import StatusProposal as StatusProposalDB
from app.core.security import create_access_token

API_PREFIX = "/api/v1"


def _headers(user) -> dict:
    token = create_access_token(data={"sub": user.username, "ver": user.token_version})
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def owner_lead_proposal_by_manager(db_session, manager_user, owner_lead):
    """Proposta do lead do owner criada pelo manager (user_id != dono do lead)."""
    proposal = ProposalDB(
        lead_id=owner_lead.id,
        user_id=manager_user.id,
        status=StatusProposalDB.PENDING,
        value=90.0,
        sent_at=None,
    )
    db_session.add(proposal)
    db_session.commit()
    db_session.refresh(proposal)
    return proposal


@pytest.fixture()
def owner_lead_activity_by_manager(db_session, manager_user, owner_lead):
    """Atividade do lead do owner registrada pelo manager (user_id != dono do lead)."""
    activity = ActivityDB(
        lead_id=owner_lead.id,
        user_id=manager_user.id,
        description="Registrada pelo gerente",
        activity_type=ActivityType.CALL,
        done_at=None,
    )
    db_session.add(activity)
    db_session.commit()
    db_session.refresh(activity)
    return activity


@pytest.fixture()
def inactive_lead_of_owner(db_session, owner_user, company):
    lead = LeadsDB(
        name="Lead Inativo Owner",
        email="lead-inativo-owner@example.com",
        phone="11944443333",
        user_id=owner_user.id,
        company_id=company.id,
        status=StatusLeads.LOST,
        subject="Subject",
        description="Description",
        estimated_value=10.0,
        is_active=False,
    )
    db_session.add(lead)
    db_session.commit()
    db_session.refresh(lead)
    return lead


# ---------------------------------------------------------------------------
# GET /users — so admin
# ---------------------------------------------------------------------------

def test_get_users_admin_ok(client, auth_headers, owner_user):
    response = client.get(f"{API_PREFIX}/users", headers=auth_headers)
    assert response.status_code == status.HTTP_200_OK
    assert any(user["id"] == owner_user.id for user in response.json())


def test_get_users_manager_forbidden(client, auth_headers_manager):
    response = client.get(f"{API_PREFIX}/users", headers=auth_headers_manager)
    assert response.status_code == status.HTTP_403_FORBIDDEN
    assert isinstance(response.json()["detail"], str)


def test_get_users_sales_forbidden(client, auth_headers_owner):
    response = client.get(f"{API_PREFIX}/users", headers=auth_headers_owner)
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_get_users_without_token_returns_401(client):
    response = client.get(f"{API_PREFIX}/users")
    assert response.status_code == status.HTTP_401_UNAUTHORIZED


# ---------------------------------------------------------------------------
# GET /users/list/by_id/{id} — admin ou proprio
# ---------------------------------------------------------------------------

def test_get_user_by_id_self_ok(client, auth_headers_owner, owner_user):
    response = client.get(f"{API_PREFIX}/users/list/by_id/{owner_user.id}", headers=auth_headers_owner)
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["id"] == owner_user.id


def test_get_user_by_id_admin_ok_for_other(client, auth_headers, owner_user):
    response = client.get(f"{API_PREFIX}/users/list/by_id/{owner_user.id}", headers=auth_headers)
    assert response.status_code == status.HTTP_200_OK


def test_get_user_by_id_foreign_sales_forbidden(client, auth_headers_foreign, owner_user):
    response = client.get(f"{API_PREFIX}/users/list/by_id/{owner_user.id}", headers=auth_headers_foreign)
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_get_user_by_id_manager_forbidden_for_other(client, auth_headers_manager, owner_user):
    """Manager nao gerencia usuarios de terceiros (can_manage: admin ou proprio)."""
    response = client.get(f"{API_PREFIX}/users/list/by_id/{owner_user.id}", headers=auth_headers_manager)
    assert response.status_code == status.HTTP_403_FORBIDDEN


# ---------------------------------------------------------------------------
# PATCH /users/update_username/{id} — admin ou proprio
# ---------------------------------------------------------------------------

def test_update_username_self_ok(client, auth_headers_owner, owner_user):
    response = client.patch(
        f"{API_PREFIX}/users/update_username/{owner_user.id}",
        json={"username": "owner-renomeado"},
        headers=auth_headers_owner,
    )
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["username"] == "owner-renomeado"


def test_update_username_admin_for_other_ok(client, auth_headers, owner_user):
    response = client.patch(
        f"{API_PREFIX}/users/update_username/{owner_user.id}",
        json={"username": "renomeado-pelo-admin"},
        headers=auth_headers,
    )
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["username"] == "renomeado-pelo-admin"


def test_update_username_foreign_forbidden(client, auth_headers_foreign, owner_user):
    response = client.patch(
        f"{API_PREFIX}/users/update_username/{owner_user.id}",
        json={"username": "tentativa-alheia"},
        headers=auth_headers_foreign,
    )
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_update_username_manager_forbidden_for_other(client, auth_headers_manager, owner_user):
    response = client.patch(
        f"{API_PREFIX}/users/update_username/{owner_user.id}",
        json={"username": "tentativa-manager"},
        headers=auth_headers_manager,
    )
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_update_username_does_not_change_role(client, auth_headers_owner, owner_user):
    response = client.patch(
        f"{API_PREFIX}/users/update_username/{owner_user.id}",
        json={"username": "novo-nome"},
        headers=auth_headers_owner,
    )
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["role"] == owner_user.role.value


# ---------------------------------------------------------------------------
# PATCH /users/update_password/{id} — admin ou proprio
# ---------------------------------------------------------------------------

def test_update_password_self_requires_current_password(client, auth_headers_owner, owner_user):
    response = client.patch(
        f"{API_PREFIX}/users/update_password/{owner_user.id}",
        json={"current_password": "senha-errada", "new_password": "87654321"},
        headers=auth_headers_owner,
    )
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert response.json()["detail"] == "Senha atual incorreta"


def test_update_password_admin_resets_without_knowing_current(client, auth_headers, owner_user, db_session):
    """Admin redefine a senha de outro usuario sem conhecer a senha atual."""
    response = client.patch(
        f"{API_PREFIX}/users/update_password/{owner_user.id}",
        json={"current_password": "qualquer-coisa", "new_password": "nova-senha-admin"},
        headers=auth_headers,
    )
    assert response.status_code == status.HTTP_200_OK

    login = client.post(
        f"{API_PREFIX}/auth/login",
        data={"username": owner_user.username, "password": "nova-senha-admin"},
    )
    assert login.status_code == status.HTTP_200_OK


def test_update_password_admin_reset_invalidates_old_token(client, auth_headers, owner_user):
    old_token = _headers(owner_user)
    assert client.get(f"{API_PREFIX}/users/me", headers=old_token).status_code == status.HTTP_200_OK

    response = client.patch(
        f"{API_PREFIX}/users/update_password/{owner_user.id}",
        json={"current_password": "senha-desconhecida", "new_password": "nova-senha-admin"},
        headers=auth_headers,
    )
    assert response.status_code == status.HTTP_200_OK

    assert client.get(f"{API_PREFIX}/users/me", headers=old_token).status_code == status.HTTP_401_UNAUTHORIZED


def test_update_password_foreign_forbidden(client, auth_headers_foreign, owner_user):
    response = client.patch(
        f"{API_PREFIX}/users/update_password/{owner_user.id}",
        json={"current_password": "12345678", "new_password": "87654321"},
        headers=auth_headers_foreign,
    )
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_update_password_manager_forbidden_for_other(client, auth_headers_manager, owner_user):
    response = client.patch(
        f"{API_PREFIX}/users/update_password/{owner_user.id}",
        json={"current_password": "12345678", "new_password": "87654321"},
        headers=auth_headers_manager,
    )
    assert response.status_code == status.HTTP_403_FORBIDDEN


# ---------------------------------------------------------------------------
# PATCH /users/update/{id} — so admin
# ---------------------------------------------------------------------------

def test_update_user_admin_changes_role(client, auth_headers, owner_user):
    response = client.patch(
        f"{API_PREFIX}/users/update/{owner_user.id}",
        json={"username": owner_user.username, "role": "manager"},
        headers=auth_headers,
    )
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["role"] == "manager"


def test_update_user_manager_forbidden(client, auth_headers_manager, owner_user):
    response = client.patch(
        f"{API_PREFIX}/users/update/{owner_user.id}",
        json={"username": owner_user.username, "role": "manager"},
        headers=auth_headers_manager,
    )
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_update_user_sales_self_forbidden(client, auth_headers_owner, owner_user):
    """sales nao altera role nem o proprio perfil via /users/update (so admin)."""
    response = client.patch(
        f"{API_PREFIX}/users/update/{owner_user.id}",
        json={"username": owner_user.username, "role": "admin"},
        headers=auth_headers_owner,
    )
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_update_user_role_change_invalidates_old_token(client, auth_headers, owner_user):
    old_token = _headers(owner_user)
    response = client.patch(
        f"{API_PREFIX}/users/update/{owner_user.id}",
        json={"username": owner_user.username, "role": "manager"},
        headers=auth_headers,
    )
    assert response.status_code == status.HTTP_200_OK
    assert client.get(f"{API_PREFIX}/users/me", headers=old_token).status_code == status.HTTP_401_UNAUTHORIZED


def test_update_user_same_role_keeps_token(client, auth_headers, owner_user):
    old_token = _headers(owner_user)
    response = client.patch(
        f"{API_PREFIX}/users/update/{owner_user.id}",
        json={"username": owner_user.username, "role": owner_user.role.value},
        headers=auth_headers,
    )
    assert response.status_code == status.HTTP_200_OK
    assert client.get(f"{API_PREFIX}/users/me", headers=old_token).status_code == status.HTTP_200_OK


# ---------------------------------------------------------------------------
# DELETE /users/delete/{id} — so admin
# ---------------------------------------------------------------------------

def test_delete_user_admin_soft_deletes(client, auth_headers, owner_user):
    response = client.delete(f"{API_PREFIX}/users/delete/{owner_user.id}", headers=auth_headers)
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["id"] == owner_user.id


def test_delete_user_manager_forbidden(client, auth_headers_manager, owner_user):
    response = client.delete(f"{API_PREFIX}/users/delete/{owner_user.id}", headers=auth_headers_manager)
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_delete_user_self_forbidden_even_for_admin(client, auth_headers, admin_user):
    """Admin nao pode se auto-excluir (regra do ultimo admin / proprio usuario)."""
    response = client.delete(f"{API_PREFIX}/users/delete/{admin_user.id}", headers=auth_headers)
    assert response.status_code == status.HTTP_400_BAD_REQUEST


def test_delete_user_sales_cannot_delete_other(client, auth_headers_owner, foreign_user):
    """sales nao exclui usuarios (nem a si mesmo)."""
    response = client.delete(f"{API_PREFIX}/users/delete/{foreign_user.id}", headers=auth_headers_owner)
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_delete_user_sales_cannot_delete_self(client, auth_headers_owner, owner_user):
    response = client.delete(f"{API_PREFIX}/users/delete/{owner_user.id}", headers=auth_headers_owner)
    assert response.status_code == status.HTTP_403_FORBIDDEN


# ---------------------------------------------------------------------------
# Propostas — permissao pela carteira do LEAD
# ---------------------------------------------------------------------------

def test_proposal_update_owner_can_edit_proposal_created_by_manager(
    client, auth_headers_owner, owner_lead_proposal_by_manager
):
    response = client.patch(
        f"{API_PREFIX}/proposals/update/{owner_lead_proposal_by_manager.id}",
        json={"value": 120.0},
        headers=auth_headers_owner,
    )
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["value"] == 120.0


def test_proposal_delete_owner_can_delete_proposal_created_by_manager(
    client, auth_headers_owner, owner_lead_proposal_by_manager
):
    response = client.delete(
        f"{API_PREFIX}/proposals/delete/{owner_lead_proposal_by_manager.id}",
        headers=auth_headers_owner,
    )
    assert response.status_code == status.HTTP_200_OK


def test_proposal_update_manager_can_edit_owner_proposal(client, auth_headers_manager, owner_proposals):
    response = client.patch(
        f"{API_PREFIX}/proposals/update/{owner_proposals.id}",
        json={"value": 130.0},
        headers=auth_headers_manager,
    )
    assert response.status_code == status.HTTP_200_OK


def test_proposal_delete_foreign_sales_forbidden(client, auth_headers_foreign, owner_proposals):
    response = client.delete(f"{API_PREFIX}/proposals/delete/{owner_proposals.id}", headers=auth_headers_foreign)
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_proposal_update_foreign_sales_forbidden(client, auth_headers_foreign, owner_proposals):
    response = client.patch(
        f"{API_PREFIX}/proposals/update/{owner_proposals.id}",
        json={"value": 130.0},
        headers=auth_headers_foreign,
    )
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_proposal_update_admin_ok(client, auth_headers, owner_proposals):
    response = client.patch(
        f"{API_PREFIX}/proposals/update/{owner_proposals.id}",
        json={"status": "accepted"},
        headers=auth_headers,
    )
    assert response.status_code == status.HTTP_200_OK


def test_proposal_delete_admin_ok(client, auth_headers, owner_proposals):
    response = client.delete(f"{API_PREFIX}/proposals/delete/{owner_proposals.id}", headers=auth_headers)
    assert response.status_code == status.HTTP_200_OK


def test_proposals_list_foreign_lead_filter_forbidden(client, auth_headers_foreign, owner_lead):
    response = client.get(f"{API_PREFIX}/proposals?lead_id={owner_lead.id}", headers=auth_headers_foreign)
    assert response.status_code == status.HTTP_403_FORBIDDEN


# ---------------------------------------------------------------------------
# Atividades — permissao pela carteira do LEAD
# ---------------------------------------------------------------------------

def test_activity_update_owner_can_edit_activity_created_by_manager(
    client, auth_headers_owner, owner_lead_activity_by_manager
):
    response = client.patch(
        f"{API_PREFIX}/activities/update/{owner_lead_activity_by_manager.id}",
        json={"description": "Editada pelo dono do lead"},
        headers=auth_headers_owner,
    )
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["description"] == "Editada pelo dono do lead"


def test_activity_delete_owner_can_delete_activity_created_by_manager(
    client, auth_headers_owner, owner_lead_activity_by_manager
):
    response = client.delete(
        f"{API_PREFIX}/activities/delete/{owner_lead_activity_by_manager.id}",
        headers=auth_headers_owner,
    )
    assert response.status_code == status.HTTP_200_OK


def test_activity_update_manager_can_edit_owner_activity(client, auth_headers_manager, owner_activities):
    response = client.patch(
        f"{API_PREFIX}/activities/update/{owner_activities.id}",
        json={"description": "Editada pelo gerente"},
        headers=auth_headers_manager,
    )
    assert response.status_code == status.HTTP_200_OK


def test_activity_delete_foreign_sales_forbidden(client, auth_headers_foreign, owner_activities):
    response = client.delete(f"{API_PREFIX}/activities/delete/{owner_activities.id}", headers=auth_headers_foreign)
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_activity_update_foreign_sales_forbidden(client, auth_headers_foreign, owner_activities):
    response = client.patch(
        f"{API_PREFIX}/activities/update/{owner_activities.id}",
        json={"description": "Tentativa alheia"},
        headers=auth_headers_foreign,
    )
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_activity_get_by_lead_foreign_sales_forbidden(client, auth_headers_foreign, owner_lead):
    response = client.get(f"{API_PREFIX}/activities/lead_id/{owner_lead.id}", headers=auth_headers_foreign)
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_activity_get_by_lead_manager_sees_owner_activities(client, auth_headers_manager, owner_activities):
    response = client.get(f"{API_PREFIX}/activities/lead_id/{owner_activities.lead_id}", headers=auth_headers_manager)
    assert response.status_code == status.HTTP_200_OK
    assert any(activity["id"] == owner_activities.id for activity in response.json())


# ---------------------------------------------------------------------------
# Leads — leitura/escrita pela carteira
# ---------------------------------------------------------------------------

def test_leads_sales_sees_only_own(client, auth_headers_owner, owner_lead, foreign_lead):
    response = client.get(f"{API_PREFIX}/leads", headers=auth_headers_owner)
    assert response.status_code == status.HTTP_200_OK
    assert all(lead["user_id"] == owner_lead.user_id for lead in response.json())


def test_leads_manager_sees_all(client, auth_headers_manager, owner_lead, foreign_lead):
    response = client.get(f"{API_PREFIX}/leads", headers=auth_headers_manager)
    assert response.status_code == status.HTTP_200_OK
    ids = {lead["id"] for lead in response.json()}
    assert {owner_lead.id, foreign_lead.id} <= ids


def test_leads_admin_sees_all(client, auth_headers, owner_lead, foreign_lead):
    response = client.get(f"{API_PREFIX}/leads", headers=auth_headers)
    assert response.status_code == status.HTTP_200_OK
    ids = {lead["id"] for lead in response.json()}
    assert {owner_lead.id, foreign_lead.id} <= ids


def test_update_lead_manager_can_edit_owner_lead(client, auth_headers_manager, owner_lead):
    response = client.patch(
        f"{API_PREFIX}/leads/update/{owner_lead.id}",
        json={"status": "qualified"},
        headers=auth_headers_manager,
    )
    assert response.status_code == status.HTTP_200_OK


def test_delete_lead_manager_can_delete_owner_lead(client, auth_headers_manager, owner_lead):
    response = client.delete(f"{API_PREFIX}/leads/delete/{owner_lead.id}", headers=auth_headers_manager)
    assert response.status_code == status.HTTP_200_OK


# ---------------------------------------------------------------------------
# Auth — form-urlencoded e token_version
# ---------------------------------------------------------------------------

def test_login_form_urlencoded_ok(client, existing_user):
    response = client.post(
        f"{API_PREFIX}/auth/login",
        data={"username": existing_user.username, "password": "12345678"},
    )
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["token_type"] == "bearer"


def test_login_json_body_rejected(client, existing_user):
    """POST /auth/login exige form-urlencoded (OAuth2PasswordRequestForm)."""
    response = client.post(
        f"{API_PREFIX}/auth/login",
        json={"username": existing_user.username, "password": "12345678"},
    )
    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT


def test_username_rename_invalidates_old_token(client, auth_headers_owner, owner_user):
    old_token = _headers(owner_user)
    response = client.patch(
        f"{API_PREFIX}/users/update_username/{owner_user.id}",
        json={"username": "owner-renomeado"},
        headers=auth_headers_owner,
    )
    assert response.status_code == status.HTTP_200_OK
    assert client.get(f"{API_PREFIX}/users/me", headers=old_token).status_code == status.HTTP_401_UNAUTHORIZED


def test_username_rename_keeps_role_and_password(client, auth_headers_owner, owner_user):
    response = client.patch(
        f"{API_PREFIX}/users/update_username/{owner_user.id}",
        json={"username": "owner-renomeado"},
        headers=auth_headers_owner,
    )
    assert response.status_code == status.HTTP_200_OK

    login = client.post(
        f"{API_PREFIX}/auth/login",
        data={"username": "owner-renomeado", "password": "12345678"},
    )
    assert login.status_code == status.HTTP_200_OK


def test_inactive_user_cannot_use_token(client, db_session, owner_user):
    token = _headers(owner_user)
    owner_user.is_active = False
    db_session.commit()

    assert client.get(f"{API_PREFIX}/users/me", headers=token).status_code == status.HTTP_401_UNAUTHORIZED


def test_token_with_wrong_version_rejected(client, owner_user):
    token = create_access_token(data={"sub": owner_user.username, "ver": owner_user.token_version + 1})
    assert client.get(f"{API_PREFIX}/users/me", headers={"Authorization": f"Bearer {token}"}).status_code == 401


# ---------------------------------------------------------------------------
# Regras em nivel de servico (propostas/atividades pelo dono do lead)
# ---------------------------------------------------------------------------

def test_service_proposal_update_uses_lead_owner(proposal_service, owner_context, owner_lead_proposal_by_manager):
    from app.schemas.proposals import ProposalUpdate

    result = proposal_service.update_proposal(
        owner_lead_proposal_by_manager.id, owner_context, ProposalUpdate(value=99.0)
    )
    assert result.value == 99.0


def test_service_proposal_delete_uses_lead_owner(proposal_service, owner_context, owner_lead_proposal_by_manager):
    result = proposal_service.delete_proposal(owner_lead_proposal_by_manager.id, owner_context)
    assert result.id == owner_lead_proposal_by_manager.id


def test_service_activity_update_uses_lead_owner(activity_service, owner_context, owner_lead_activity_by_manager):
    from app.schemas.activities import ActivityUpdate

    result = activity_service.update_activity(
        owner_lead_activity_by_manager.id, owner_context, ActivityUpdate(description="Nova descricao")
    )
    assert result.description == "Nova descricao"


def test_service_activity_delete_uses_lead_owner(activity_service, owner_context, owner_lead_activity_by_manager):
    result = activity_service.delete_activity(owner_lead_activity_by_manager.id, owner_context)
    assert result.id == owner_lead_activity_by_manager.id


def test_service_foreign_still_forbidden_for_proposal(proposal_service, owner_context, foreign_proposal):
    from app.schemas.proposals import ProposalUpdate

    with pytest.raises(NoPermissionError):
        proposal_service.update_proposal(foreign_proposal.id, owner_context, ProposalUpdate(value=10.0))


def test_service_foreign_still_forbidden_for_activity(activity_service, owner_context, foreign_activity):
    from app.schemas.activities import ActivityUpdate

    with pytest.raises(NoPermissionError):
        activity_service.update_activity(foreign_activity.id, owner_context, ActivityUpdate(description="xx x"))


# ---------------------------------------------------------------------------
# Regras em nivel de servico (usuarios)
# ---------------------------------------------------------------------------

def test_service_delete_user_admin_ok(user_service, admin_context, owner_user):
    deleted = user_service.delete_user(admin_context, owner_user.id)
    assert deleted.id == owner_user.id
    assert deleted.is_active is False


def test_service_manager_cannot_delete_user(user_service, manager_context, owner_user):
    with pytest.raises(NoPermissionError):
        user_service.delete_user(manager_context, owner_user.id)


def test_service_self_delete_still_blocked_for_admin(user_service, admin_context, admin_user):
    with pytest.raises(BadRequestError, match="Não é possível excluir o próprio usuário"):
        user_service.delete_user(admin_context, admin_user.id)


def test_service_admin_resets_password_without_current(user_service, admin_context, owner_user):
    payload = SimpleNamespace(current_password="nao-importa", new_password="nova-senha-admin")
    updated = user_service.update_password(admin_context, payload, owner_user.id)
    assert updated.id == owner_user.id


def test_service_self_password_still_requires_current(user_service, owner_context):
    payload = SimpleNamespace(current_password="nao-importa", new_password="nova-senha-admin")
    with pytest.raises(BadRequestError, match="Senha atual incorreta"):
        user_service.update_password(owner_context, payload, owner_context.id)
