"""Testes de integracao das migracoes Alembic (item 9 do BACKEND.md).

Exercitam o schema real gerado pelas migracoes — nao o `Base.metadata.create_all`
dos testes HTTP — garantindo que:

- `alembic upgrade head` em banco limpo cria todo o schema esperado;
- upgrade com dados antigos preserva os registros e converte/aplica os defaults
  (enum de leads com 6 etapas, `sector`/`status` das empresas);
- downgrade converte os valores novos e devolve o schema anterior;
- re-upgrade funciona.

Usam um arquivo SQLite temporario e o `ScriptDirectory`/`command` do Alembic,
o mesmo caminho executado em `alembic upgrade head`. Marcados como `integration`.
"""
import os
import sqlite3
import uuid

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, inspect, text

pytestmark = pytest.mark.integration

ALEMBIC_INI = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "alembic.ini")
ALEMBIC_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "alembic")

# Head atual (ultimo arquivo de migracao): b4e9c1f7a2d3 (sector + status das empresas).
HEAD = "b4e9c1f7a2d3"
# Revisao anterior ao enum de 6 etapas dos leads.
BEFORE_ENUM = "f3a1c8d94e27"


@pytest.fixture()
def migration_db(tmp_path, monkeypatch):
    """Banco SQLite temporario com Config do Alembic apontando para ele."""
    db_file = tmp_path / f"migration-{uuid.uuid4().hex}.db"
    db_url = f"sqlite:///{db_file.as_posix()}"

    # env.py le settings.DATABASE_URL (get_settings com lru_cache); zera o cache
    # e aponte para o banco temporario antes de rodar as migracoes.
    monkeypatch.setenv("DATABASE_URL", db_url)
    from app.core.config import get_settings

    get_settings.cache_clear()

    config = Config(ALEMBIC_INI)
    config.set_main_option("script_location", ALEMBIC_DIR)
    config.set_main_option("sqlalchemy.url", db_url)

    yield {"url": db_url, "config": config, "file": db_file}

    get_settings.cache_clear()


def _tables(db_url: str) -> set[str]:
    engine = create_engine(db_url)
    try:
        return set(inspect(engine).get_table_names())
    finally:
        engine.dispose()


def _columns(db_url: str, table: str) -> dict[str, dict]:
    engine = create_engine(db_url)
    try:
        return {c["name"]: c for c in inspect(engine).get_columns(table)}
    finally:
        engine.dispose()


def _current_revision(db_url: str):
    engine = create_engine(db_url)
    try:
        with engine.connect() as conn:
            row = conn.execute(text("SELECT version_num FROM alembic_version")).fetchone()
            return row[0] if row else None
    finally:
        engine.dispose()


def _sql(db_url: str, statement: str, params: tuple = ()) -> list:
    con = sqlite3.connect(db_url.replace("sqlite:///", ""))
    try:
        cur = con.execute(statement, params)
        rows = cur.fetchall() if statement.lstrip().upper().startswith("SELECT") else None
        if rows is None:
            con.commit()
        return rows or []
    finally:
        con.close()


# ---------------------------------------------------------------------------
# Upgrade limpo
# ---------------------------------------------------------------------------

def test_upgrade_head_limpo_cria_schema_completo(migration_db):
    command.upgrade(migration_db["config"], "head")

    assert _current_revision(migration_db["url"]) == HEAD
    tables = _tables(migration_db["url"])
    assert {"users", "companies", "leads", "activities", "proposals"} <= tables

    # Colunas das migracoes recentes.
    assert "token_version" in _columns(migration_db["url"], "users")
    assert "sector" in _columns(migration_db["url"], "companies")
    assert "status" in _columns(migration_db["url"], "companies")


def test_upgrade_head_e_idempotente(migration_db):
    command.upgrade(migration_db["config"], "head")
    command.upgrade(migration_db["config"], "head")

    assert _current_revision(migration_db["url"]) == HEAD


# ---------------------------------------------------------------------------
# Upgrade com dados antigos (enum de leads)
# ---------------------------------------------------------------------------

def _insert_user_and_company(db_url: str) -> None:
    _sql(
        db_url,
        "INSERT INTO users (username, hashed_password, is_active, role, token_version, created_at, updated_at) "
        "VALUES ('u', 'h', 1, 'SALES', 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
    )
    _sql(
        db_url,
        "INSERT INTO companies (name, cnpj, is_active, created_at, updated_at) "
        "VALUES ('empresa antiga', '123', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
    )


def _insert_legacy_lead(db_url: str, email: str, status: str) -> None:
    _sql(
        db_url,
        "INSERT INTO leads (name, email, phone, user_id, company_id, status, subject, description, "
        "estimated_value, is_active, created_at, updated_at) "
        "VALUES ('lead', ?, '11999999999', 1, 1, ?, 'assunto', 'desc', 100, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
        (email, status),
    )


@pytest.mark.parametrize("legacy_status", ["NEW", "CONTACTED", "LOST", "WON"])
def test_upgrade_preserva_status_antigos_no_enum(migration_db, legacy_status):
    command.upgrade(migration_db["config"], BEFORE_ENUM)
    _insert_user_and_company(migration_db["url"])
    _insert_legacy_lead(migration_db["url"], "legacy@example.com", legacy_status)

    command.upgrade(migration_db["config"], "head")

    rows = _sql(migration_db["url"], "SELECT email, status FROM leads")
    assert rows == [("legacy@example.com", legacy_status)]


def test_upgrade_enum_aceita_etapas_novas_e_preserva_dados(migration_db):
    command.upgrade(migration_db["config"], BEFORE_ENUM)
    _insert_user_and_company(migration_db["url"])
    _insert_legacy_lead(migration_db["url"], "antigo@example.com", "NEW")
    _insert_legacy_lead(migration_db["url"], "ganho@example.com", "WON")

    command.upgrade(migration_db["config"], "head")

    assert _sql(migration_db["url"], "SELECT COUNT(*) FROM leads") == [(2,)]

    _insert_legacy_lead(migration_db["url"], "qualificado@example.com", "QUALIFIED")
    _insert_legacy_lead(migration_db["url"], "negociacao@example.com", "NEGOTIATION")

    statuses = {row[0] for row in _sql(migration_db["url"], "SELECT status FROM leads")}
    assert statuses == {"NEW", "WON", "QUALIFIED", "NEGOTIATION"}


def test_upgrade_coluna_status_comporta_os_seis_valores(migration_db):
    """No SQLite o Enum do SQLAlchemy e VARCHAR sem CHECK; a validacao e via Pydantic.

    No PostgreSQL o enum nativo e que rejeita valores fora da lista.
    Aqui garantimos apenas que a coluna migrada aceita todas as etapas.
    """
    command.upgrade(migration_db["config"], "head")
    _insert_user_and_company(migration_db["url"])

    for status_value in ("NEW", "CONTACTED", "QUALIFIED", "NEGOTIATION", "LOST", "WON"):
        _insert_legacy_lead(migration_db["url"], f"{status_value.lower()}@example.com", status_value)

    statuses = {row[0] for row in _sql(migration_db["url"], "SELECT status FROM leads")}
    assert statuses == {"NEW", "CONTACTED", "QUALIFIED", "NEGOTIATION", "LOST", "WON"}


# ---------------------------------------------------------------------------
# Upgrade com dados antigos (empresas: sector + status comercial)
# ---------------------------------------------------------------------------

def test_upgrade_empresa_existente_recebe_prospect_e_sector_nulo(migration_db):
    command.upgrade(migration_db["config"], BEFORE_ENUM)
    _insert_user_and_company(migration_db["url"])

    command.upgrade(migration_db["config"], "head")

    rows = _sql(migration_db["url"], "SELECT name, sector, status FROM companies")
    assert rows == [("empresa antiga", None, "PROSPECT")]


def test_upgrade_empresa_aceita_todos_os_status_comerciais(migration_db):
    command.upgrade(migration_db["config"], "head")
    _insert_user_and_company(migration_db["url"])

    for status_value in ("PROSPECT", "ACTIVE", "NEGOTIATION", "INACTIVE", "CHURNED"):
        _sql(
            migration_db["url"],
            "INSERT INTO companies (name, cnpj, is_active, sector, status, created_at, updated_at) "
            "VALUES (?, ?, 1, 'industria', ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
            (f"empresa {status_value}", f"cnpj-{status_value}", status_value),
        )

    statuses = {row[0] for row in _sql(migration_db["url"], "SELECT status FROM companies WHERE sector = 'industria'")}
    assert statuses == {"PROSPECT", "ACTIVE", "NEGOTIATION", "INACTIVE", "CHURNED"}


# ---------------------------------------------------------------------------
# Downgrade / re-upgrade
# ---------------------------------------------------------------------------

def test_downgrade_enum_converte_etapas_novas_para_contacted(migration_db):
    command.upgrade(migration_db["config"], "head")
    _insert_user_and_company(migration_db["url"])
    _insert_legacy_lead(migration_db["url"], "q@example.com", "QUALIFIED")
    _insert_legacy_lead(migration_db["url"], "n@example.com", "NEGOTIATION")
    _insert_legacy_lead(migration_db["url"], "w@example.com", "WON")
    _insert_legacy_lead(migration_db["url"], "l@example.com", "LOST")

    command.downgrade(migration_db["config"], BEFORE_ENUM)

    rows = dict(_sql(migration_db["url"], "SELECT email, status FROM leads"))
    assert rows == {
        "q@example.com": "CONTACTED",
        "n@example.com": "CONTACTED",
        "w@example.com": "WON",
        "l@example.com": "LOST",
    }
    assert _current_revision(migration_db["url"]) == BEFORE_ENUM
    # Nenhum lead perdido no downgrade.
    assert _sql(migration_db["url"], "SELECT COUNT(*) FROM leads") == [(4,)]


def test_downgrade_empresas_remove_sector_e_status(migration_db):
    command.upgrade(migration_db["config"], "head")
    _insert_user_and_company(migration_db["url"])

    command.downgrade(migration_db["config"], BEFORE_ENUM)

    columns = _columns(migration_db["url"], "companies")
    assert "sector" not in columns
    assert "status" not in columns
    # A empresa existente continua la (so perdeu as colunas novas).
    assert _sql(migration_db["url"], "SELECT name FROM companies") == [("empresa antiga",)]


def test_downgrade_total_e_reupgrade(migration_db):
    command.upgrade(migration_db["config"], "head")
    _insert_user_and_company(migration_db["url"])
    _insert_legacy_lead(migration_db["url"], "a@example.com", "QUALIFIED")

    command.downgrade(migration_db["config"], "base")
    assert _tables(migration_db["url"]) == {"alembic_version"}

    command.upgrade(migration_db["config"], "head")
    assert _current_revision(migration_db["url"]) == HEAD
    assert {"users", "companies", "leads", "activities", "proposals"} <= _tables(migration_db["url"])


# ---------------------------------------------------------------------------
# PostgreSQL: downgrade base remove os tipos enum nativos
# ---------------------------------------------------------------------------

@pytest.fixture()
def postgres_migration_db(monkeypatch):
    """Banco temporario num PostgreSQL real (TEST_DATABASE_URL); pula se nao houver."""
    test_url = os.environ.get("TEST_DATABASE_URL", "")
    if not test_url.startswith("postgres"):
        pytest.skip("TEST_DATABASE_URL nao aponta para PostgreSQL")

    from sqlalchemy import create_engine as _create_engine

    admin_url = test_url.rsplit("/", 1)[0] + "/postgres"
    admin_engine = _create_engine(admin_url, isolation_level="AUTOCOMMIT")
    db_name = f"crm_mig_test_{uuid.uuid4().hex[:8]}"
    with admin_engine.connect() as conn:
        conn.execute(text(f'DROP DATABASE IF EXISTS "{db_name}"'))
        conn.execute(text(f'CREATE DATABASE "{db_name}"'))
    admin_engine.dispose()

    db_url = test_url.rsplit("/", 1)[0] + f"/{db_name}"
    monkeypatch.setenv("DATABASE_URL", db_url)
    from app.core.config import get_settings

    get_settings.cache_clear()
    config = Config(ALEMBIC_INI)
    config.set_main_option("script_location", ALEMBIC_DIR)
    config.set_main_option("sqlalchemy.url", db_url)

    yield {"url": db_url, "config": config, "admin_url": admin_url, "name": db_name}

    get_settings.cache_clear()
    admin_engine = _create_engine(admin_url, isolation_level="AUTOCOMMIT")
    with admin_engine.connect() as conn:
        conn.execute(text(f'DROP DATABASE IF EXISTS "{db_name}"'))
    admin_engine.dispose()


def test_postgres_downgrade_base_remove_tipos_enum(postgres_migration_db):
    """No Postgres o downgrade base precisa remover os enums nativos.

    Sem isso um re-upgrade falha com `type "roles" already exists`
    (drop_table nao remove tipos enum).
    """
    db_url = postgres_migration_db["url"]
    command.upgrade(postgres_migration_db["config"], "head")

    command.downgrade(postgres_migration_db["config"], "base")

    engine = create_engine(db_url)
    try:
        with engine.connect() as conn:
            enums = [row[0] for row in conn.execute(text(
                "SELECT typname FROM pg_type WHERE typtype = 'e' "
                "AND typnamespace = 'public'::regnamespace"
            ))]
            assert enums == []
    finally:
        engine.dispose()

    # Re-upgrade no mesmo banco deve funcionar.
    command.upgrade(postgres_migration_db["config"], "head")
    assert _current_revision(db_url) == HEAD


def test_postgres_upgrade_com_dados_antigos_preserva_e_aceita_novas_etapas(postgres_migration_db):
    """Dados antigos sobrevivem ao upgrade; etapas novas passam a ser aceitas."""
    db_url = postgres_migration_db["url"]
    command.upgrade(postgres_migration_db["config"], BEFORE_ENUM)

    engine = create_engine(db_url)
    try:
        with engine.begin() as conn:
            conn.execute(text(
                "INSERT INTO users (username, hashed_password, is_active, role, token_version, created_at, updated_at) "
                "VALUES ('u1', 'h', true, 'ADMIN', 0, now(), now())"
            ))
            conn.execute(text(
                "INSERT INTO companies (name, cnpj, is_active, created_at, updated_at) "
                "VALUES ('empresa legacy', '111', true, now(), now())"
            ))
            conn.execute(text(
                "INSERT INTO leads (name, email, phone, user_id, company_id, status, subject, description, "
                "estimated_value, is_active, created_at, updated_at) "
                "VALUES ('lead', 'n@x.com', '11999999999', 1, 1, CAST('NEW' AS statusleads), 's', 'd', 10, true, now(), now())"
            ))
    finally:
        engine.dispose()

    command.upgrade(postgres_migration_db["config"], "head")

    engine = create_engine(db_url)
    try:
        with engine.connect() as conn:
            assert conn.execute(text("SELECT status FROM leads WHERE email = 'n@x.com'")).scalar() == "NEW"
            row = conn.execute(text("SELECT sector, status FROM companies WHERE name = 'empresa legacy'")).one()
            assert tuple(row) == (None, "PROSPECT")
        with engine.begin() as conn:
            conn.execute(text(
                "INSERT INTO leads (name, email, phone, user_id, company_id, status, subject, description, "
                "estimated_value, is_active, created_at, updated_at) "
                "VALUES ('lead', 'q@x.com', '11999999999', 1, 1, CAST('QUALIFIED' AS statusleads), 's', 'd', 10, true, now(), now())"
            ))
    finally:
        engine.dispose()

    engine = create_engine(db_url)
    try:
        with engine.connect() as conn:
            assert conn.execute(text("SELECT status FROM leads WHERE email = 'q@x.com'")).scalar() == "QUALIFIED"
    finally:
        engine.dispose()


def test_postgres_downgrade_converte_etapas_novas(postgres_migration_db):
    """`QUALIFIED`/`NEGOTIATION` viram `CONTACTED` no downgrade do enum."""
    db_url = postgres_migration_db["url"]
    command.upgrade(postgres_migration_db["config"], "head")

    engine = create_engine(db_url)
    try:
        with engine.begin() as conn:
            conn.execute(text(
                "INSERT INTO users (username, hashed_password, is_active, role, token_version, created_at, updated_at) "
                "VALUES ('u1', 'h', true, 'ADMIN', 0, now(), now())"
            ))
            for email, status_value in (("q@x.com", "QUALIFIED"), ("n@x.com", "NEGOTIATION"), ("w@x.com", "WON")):
                conn.execute(text(
                    "INSERT INTO leads (name, email, phone, user_id, company_id, status, subject, description, "
                    "estimated_value, is_active, created_at, updated_at) "
                    "VALUES ('lead', :e, '11999999999', 1, NULL, CAST(:s AS statusleads), 's', 'd', 10, true, now(), now())"
                ), {"e": email, "s": status_value})
    finally:
        engine.dispose()

    command.downgrade(postgres_migration_db["config"], BEFORE_ENUM)

    engine = create_engine(db_url)
    try:
        with engine.connect() as conn:
            rows = {row[0]: row[1] for row in conn.execute(text("SELECT email, status FROM leads"))}
        assert rows == {"q@x.com": "CONTACTED", "n@x.com": "CONTACTED", "w@x.com": "WON"}
    finally:
        engine.dispose()

