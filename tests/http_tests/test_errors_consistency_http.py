"""Testes do item 7 (BACKEND.md): consistencia de erros e validacoes.

- Todos os erros de dominio saem como `{"detail": "<string>"}` (409/403/404/400/401).
- 422 (Pydantic) tambem sai como `detail` string (+ lista em `errors`).
- `POST /leads/create` com e-mail repetido -> 409.
- `POST /companies/create` com CNPJ repetido -> 409.
- `DELETE /companies/delete/{id}` com leads -> 400 com a mensagem combinada.
- `NoPermissionError` -> 403.
"""
from fastapi import status

API_PREFIX = "/api/v1"


# ---------------------------------------------------------------------------
# Corpo de erro padronizado
# ---------------------------------------------------------------------------

def _assert_detail_string(response):
    body = response.json()
    assert isinstance(body, dict), body
    assert isinstance(body.get("detail"), str), body
    assert body["detail"].strip() != ""
    return body["detail"]


def test_error_body_404_is_detail_string(client, auth_headers):
    response = client.patch(
        f"{API_PREFIX}/companies/update/99999",
        json={"name": "Nao existe"},
        headers=auth_headers,
    )
    assert response.status_code == status.HTTP_404_NOT_FOUND
    assert _assert_detail_string(response) == "Nenhum company encontrado"


def test_error_body_403_is_detail_string(client, auth_headers_sales, http_company_payload):
    response = client.post(
        f"{API_PREFIX}/companies/create", json=http_company_payload, headers=auth_headers_sales
    )
    assert response.status_code == status.HTTP_403_FORBIDDEN
    assert _assert_detail_string(response) == "Voce nao tem permissao para executar essa acao"


def test_error_body_401_is_detail_string(client):
    response = client.get(f"{API_PREFIX}/leads")
    assert response.status_code == status.HTTP_401_UNAUTHORIZED
    assert _assert_detail_string(response)


def test_error_body_400_is_detail_string(client, auth_headers, company, owner_lead):
    response = client.delete(f"{API_PREFIX}/companies/delete/{company.id}", headers=auth_headers)
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert _assert_detail_string(response) == "Existem leads vinculados a esta empresa"


def test_error_body_422_is_detail_string_plus_errors_list(client, auth_headers_owner, http_lead_payload):
    payload = {**http_lead_payload, "email": "nao-e-email", "phone": "123"}
    response = client.post(f"{API_PREFIX}/leads/create", json=payload, headers=auth_headers_owner)
    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT

    body = response.json()
    detail = _assert_detail_string(response)
    # a mensagem tambem aparece na lista completa (compat com clientes antigos)
    assert isinstance(body.get("errors"), list) and body["errors"]
    assert any(error["msg"] == detail for error in body["errors"])


def test_error_body_422_strips_value_error_prefix(client, auth_headers):
    """Validador customizado: `Value error, CNPJ inválido` -> `CNPJ inválido`."""
    response = client.post(
        f"{API_PREFIX}/companies/create",
        json={"name": "Empresa X", "cnpj": "12.345.678/0001-99"},
        headers=auth_headers,
    )
    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT
    assert _assert_detail_string(response) == "CNPJ inválido"


def test_error_body_422_missing_field(client, auth_headers):
    response = client.post(f"{API_PREFIX}/companies/create", json={"name": "Sem CNPJ"}, headers=auth_headers)
    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT
    assert _assert_detail_string(response)


# ---------------------------------------------------------------------------
# 409 — duplicidade
# ---------------------------------------------------------------------------

def test_create_lead_with_duplicate_email_returns_409(client, auth_headers_owner, http_lead_payload):
    first = client.post(f"{API_PREFIX}/leads/create", json=http_lead_payload, headers=auth_headers_owner)
    assert first.status_code == status.HTTP_200_OK

    second = client.post(f"{API_PREFIX}/leads/create", json=http_lead_payload, headers=auth_headers_owner)
    assert second.status_code == status.HTTP_409_CONFLICT
    assert _assert_detail_string(second)


def test_create_company_with_duplicate_cnpj_returns_409(client, auth_headers, http_company_payload):
    first = client.post(f"{API_PREFIX}/companies/create", json=http_company_payload, headers=auth_headers)
    assert first.status_code == status.HTTP_200_OK

    second = client.post(f"{API_PREFIX}/companies/create", json=http_company_payload, headers=auth_headers)
    assert second.status_code == status.HTTP_409_CONFLICT
    assert _assert_detail_string(second)


def test_create_user_with_duplicate_username_returns_409(client, auth_headers, existing_user):
    payload = {
        "username": existing_user.username,
        "password": "senha-nova-123",
        "role": "sales",
        "is_active": True,
    }
    response = client.post(f"{API_PREFIX}/auth/register", json=payload, headers=auth_headers)
    assert response.status_code == status.HTTP_409_CONFLICT
    assert _assert_detail_string(response)


def test_update_user_with_duplicate_username_returns_409(client, auth_headers, existing_user, other_user_in_db):
    payload = {"username": existing_user.username, "role": "sales"}
    response = client.patch(
        f"{API_PREFIX}/users/update/{other_user_in_db.id}", json=payload, headers=auth_headers
    )
    assert response.status_code == status.HTTP_409_CONFLICT
    assert _assert_detail_string(response)


# ---------------------------------------------------------------------------
# 400 — regra de negocio (nao duplicidade)
# ---------------------------------------------------------------------------

def test_delete_company_with_leads_keeps_the_agreed_message(client, auth_headers, company, owner_lead):
    response = client.delete(f"{API_PREFIX}/companies/delete/{company.id}", headers=auth_headers)
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert response.json()["detail"] == "Existem leads vinculados a esta empresa"


def test_wrong_current_password_returns_400_with_detail(client, auth_headers_owner, owner_user):
    response = client.patch(
        f"{API_PREFIX}/users/update_password/{owner_user.id}",
        json={"current_password": "errada-123", "new_password": "87654321"},
        headers=auth_headers_owner,
    )
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert _assert_detail_string(response) == "Senha atual incorreta"


def test_login_wrong_credentials_returns_401_with_detail(client, existing_user):
    response = client.post(
        f"{API_PREFIX}/auth/login",
        data={"username": existing_user.username, "password": "senha-incorreta"},
    )
    assert response.status_code == status.HTTP_401_UNAUTHORIZED
    assert _assert_detail_string(response) == "Usuário ou senha incorreto"
