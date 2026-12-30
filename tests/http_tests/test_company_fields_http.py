"""Testes do item 6 (BACKEND.md): setor e status comercial nas empresas.

- `sector` (string nullable) e `status` (enum StatusCompany) em companies.
- GET /companies?status=... (is_active, item 5) continua convivendo com o
  filtro novo `company_status=prospect|active|negotiation|inactive|churned`.
- GET /companies?company_status= invalido -> 422; GET /companies/sectors ->
  setores distintos para os combos do filtro.
"""
import pytest
from fastapi import status

from app.models.companies import CompanyDB, StatusCompany
from app.schemas.companies import CompanyCreate, CompanyUpdate

API_PREFIX = "/api/v1"


@pytest.fixture()
def sector_companies(db_session):
    """3 empresas com setores/status variados (todas ativas por is_active)."""
    rows = [
        CompanyDB(
            name="industria a",
            cnpj="11.222.333/0001-81",
            sector="indústria",
            status=StatusCompany.ACTIVE,
            is_active=True,
        ),
        CompanyDB(
            name="comercio b",
            cnpj="11.444.777/0001-61",
            sector="comércio",
            status=StatusCompany.NEGOTIATION,
            is_active=True,
        ),
        CompanyDB(
            name="servicos c",
            cnpj="11.555.666/0001-77",
            sector=None,
            status=StatusCompany.PROSPECT,
            is_active=True,
        ),
    ]
    db_session.add_all(rows)
    db_session.commit()
    for row in rows:
        db_session.refresh(row)
    return rows


# ---------------------------------------------------------------------------
# Modelo / schema
# ---------------------------------------------------------------------------

def test_status_company_enum_values():
    assert [s.value for s in StatusCompany] == [
        "prospect", "active", "negotiation", "inactive", "churned",
    ]


def test_company_default_status_is_prospect(client, auth_headers):
    response = client.post(
        f"{API_PREFIX}/companies/create",
        json={"name": "sem status", "cnpj": "04.252.011/0001-10"},
        headers=auth_headers,
    )
    assert response.status_code == status.HTTP_200_OK
    data = response.json()
    assert data["status"] == "prospect"
    assert data["sector"] is None


def test_company_create_with_sector_and_status(client, auth_headers):
    payload = {
        "name": "Com Setor",
        "cnpj": "04.252.011/0001-10",
        "sector": "  Logística  ",
        "status": "active",
    }
    response = client.post(f"{API_PREFIX}/companies/create", json=payload, headers=auth_headers)
    assert response.status_code == status.HTTP_200_OK
    data = response.json()
    # service normaliza para minusculas (como name) e remove espacos das pontas
    assert data["sector"] == "logística"
    assert data["status"] == "active"


def test_company_create_with_invalid_status_returns_422(client, auth_headers):
    payload = {"name": "Status Ruim", "cnpj": "04.252.011/0001-10", "status": "em_negociacao"}
    response = client.post(f"{API_PREFIX}/companies/create", json=payload, headers=auth_headers)
    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT


def test_company_create_with_too_long_sector_returns_422(client, auth_headers):
    payload = {"name": "Setor Longo", "cnpj": "04.252.011/0001-10", "sector": "x" * 81}
    response = client.post(f"{API_PREFIX}/companies/create", json=payload, headers=auth_headers)
    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT


def test_company_schema_normalizes_blank_sector_to_none():
    company = CompanyCreate(name="Empresa X", cnpj="04.252.011/0001-10", sector="   ")
    assert company.sector is None


# ---------------------------------------------------------------------------
# GET /companies: filtros de setor e status comercial
# ---------------------------------------------------------------------------

def test_get_companies_filter_by_company_status(client, auth_headers, sector_companies):
    response = client.get(f"{API_PREFIX}/companies?company_status=active", headers=auth_headers)
    assert response.status_code == status.HTTP_200_OK
    assert [c["name"] for c in response.json()] == ["industria a"]


def test_get_companies_filter_by_sector_case_insensitive(client, auth_headers, sector_companies):
    response = client.get(f"{API_PREFIX}/companies?sector={sector_companies[0].sector.upper()}",
                          headers=auth_headers)
    assert response.status_code == status.HTTP_200_OK
    assert [c["name"] for c in response.json()] == ["industria a"]


def test_get_companies_filter_by_sector_and_company_status(client, auth_headers, sector_companies):
    response = client.get(
        f"{API_PREFIX}/companies?sector=comércio&company_status=negotiation",
        headers=auth_headers,
    )
    assert response.status_code == status.HTTP_200_OK
    assert [c["name"] for c in response.json()] == ["comercio b"]


def test_get_companies_invalid_company_status_returns_422(client, auth_headers):
    response = client.get(f"{API_PREFIX}/companies?company_status=qualquer", headers=auth_headers)
    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT


def test_get_companies_filter_combined_with_is_active(client, auth_headers, db_session, sector_companies):
    """status (is_active, item 5) e company_status (item 6) sao filtros independentes."""
    inactive = CompanyDB(
        name="ind inativa",
        cnpj="11.666.777/0001-88",
        sector="indústria",
        status=StatusCompany.ACTIVE,
        is_active=False,
    )
    db_session.add(inactive)
    db_session.commit()
    db_session.refresh(inactive)

    # por padrao (status=active) a inativa nao aparece
    response = client.get(
        f"{API_PREFIX}/companies?sector=indústria&company_status=active",
        headers=auth_headers,
    )
    assert response.status_code == status.HTTP_200_OK
    assert [c["name"] for c in response.json()] == ["industria a"]

    # status=all (is_active) + company_status=active inclui a inativa
    response = client.get(
        f"{API_PREFIX}/companies?sector=indústria&company_status=active&status=all",
        headers=auth_headers,
    )
    assert response.status_code == status.HTTP_200_OK
    assert {c["name"] for c in response.json()} == {"industria a", inactive.name}


def test_get_companies_sectors_lists_distinct_sorted(client, auth_headers, sector_companies):
    response = client.get(f"{API_PREFIX}/companies/sectors", headers=auth_headers)
    assert response.status_code == status.HTTP_200_OK
    sectors = response.json()
    assert "indústria" in sectors and "comércio" in sectors
    assert sectors == sorted(sectors)
    assert None not in sectors and "" not in sectors


def test_get_companies_sectors_requires_auth(client):
    response = client.get(f"{API_PREFIX}/companies/sectors")
    assert response.status_code == status.HTTP_401_UNAUTHORIZED


# ---------------------------------------------------------------------------
# PATCH /companies/update/{id}: alterar/limpar setor e trocar status
# ---------------------------------------------------------------------------

def test_patch_company_updates_sector_and_status(client, auth_headers, sector_companies):
    company = sector_companies[2]
    response = client.patch(
        f"{API_PREFIX}/companies/update/{company.id}",
        json={"sector": "  Serviços  ", "status": "churned"},
        headers=auth_headers,
    )
    assert response.status_code == status.HTTP_200_OK
    data = response.json()
    assert data["sector"] == "serviços"
    assert data["status"] == "churned"


def test_patch_company_clear_sector_with_explicit_null(client, auth_headers, sector_companies):
    company = sector_companies[0]
    response = client.patch(
        f"{API_PREFIX}/companies/update/{company.id}",
        json={"sector": None},
        headers=auth_headers,
    )
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["sector"] is None


def test_patch_company_without_sector_keeps_value(client, auth_headers, sector_companies):
    company = sector_companies[0]
    response = client.patch(
        f"{API_PREFIX}/companies/update/{company.id}",
        json={"name": "Indústria A Renomeada"},
        headers=auth_headers,
    )
    assert response.status_code == status.HTTP_200_OK
    data = response.json()
    assert data["sector"] == company.sector
    assert data["status"] == "active"


def test_patch_company_invalid_status_returns_422(client, auth_headers, sector_companies):
    company = sector_companies[0]
    response = client.patch(
        f"{API_PREFIX}/companies/update/{company.id}",
        json={"status": "cancelado"},
        headers=auth_headers,
    )
    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT


def test_patch_company_sector_status_forbidden_for_sales(client, auth_headers_sales, sector_companies):
    company = sector_companies[0]
    response = client.patch(
        f"{API_PREFIX}/companies/update/{company.id}",
        json={"sector": "novo", "status": "active"},
        headers=auth_headers_sales,
    )
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_company_response_exposes_sector_and_status(client, auth_headers, sector_companies):
    response = client.get(f"{API_PREFIX}/companies", headers=auth_headers)
    data = {c["id"]: c for c in response.json()}
    match = data[sector_companies[0].id]
    assert match["sector"] == "indústria"
    assert match["status"] == "active"
