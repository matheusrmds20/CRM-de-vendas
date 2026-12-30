"""add qualified and negotiation to statusleads

Revision ID: a7c2e5d10b44
Revises: f3a1c8d94e27
Create Date: 2026-11-15 10:00:00.000000

PostgreSQL: o enum nativo (statusleads, valores em MAIUSCULO, pois o
SQLAlchemy persiste o *name* do PyEnum) recebe os novos valores com
ALTER TYPE ... ADD VALUE. Esses valores nao podem ser usados na mesma
transacao em que foram adicionados.

SQLite: o Enum e VARCHAR + CHECK constraint; a constraint e reconstruida
com os seis valores preservando os dados existentes.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = 'a7c2e5d10b44'
down_revision: Union[str, Sequence[str], None] = 'f3a1c8d94e27'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

NEW_VALUES = ('NEW', 'CONTACTED', 'QUALIFIED', 'NEGOTIATION', 'LOST', 'WON')
OLD_VALUES = ('NEW', 'CONTACTED', 'LOST', 'WON')


def _is_postgres() -> bool:
    return op.get_bind().dialect.name == 'postgresql'


def _rebuild_sqlite_leads(values: tuple[str, ...], status_expr: str) -> None:
    """Recria leads no SQLite com um novo CHECK constraint e copia os dados."""
    bind = op.get_bind()
    old = sa.Table('leads', sa.MetaData(), autoload_with=bind)

    meta = sa.MetaData()
    # Tabelas referenciadas pelas FKs precisam existir no metadata.
    sa.Table('companies', meta, sa.Column('id', sa.Integer(), primary_key=True))
    sa.Table('users', meta, sa.Column('id', sa.Integer(), primary_key=True))

    new = sa.Table(
        'leads_tmp',
        meta,
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('name', sa.String(), nullable=False),
        sa.Column('email', sa.String(), nullable=False),
        sa.Column('phone', sa.String(), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('company_id', sa.Integer(), nullable=True),
        sa.Column('status', sa.Enum(*values, name='statusleads'), nullable=False),
        sa.Column('subject', sa.String(), nullable=False),
        sa.Column('description', sa.String(), nullable=True),
        sa.Column('estimated_value', sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column('is_active', sa.Boolean(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=True),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=True),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('email'),
        sa.ForeignKeyConstraint(['company_id'], ['companies.id']),
        sa.ForeignKeyConstraint(['user_id'], ['users.id']),
    )
    new.create(bind=bind)

    data_cols = [c.name for c in old.columns if c.name != 'status']
    bind.execute(
        sa.text(
            f"INSERT INTO leads_tmp ({', '.join(data_cols)}, status) "
            f"SELECT {', '.join(data_cols)}, {status_expr} FROM leads"
        )
    )
    op.drop_table('leads')
    op.rename_table('leads_tmp', 'leads')
    op.create_index(op.f('ix_leads_id'), 'leads', ['id'], unique=False)
    op.create_index(op.f('ix_leads_name'), 'leads', ['name'], unique=False)


def upgrade() -> None:
    """Upgrade schema."""
    if _is_postgres():
        for value in ('QUALIFIED', 'NEGOTIATION'):
            op.execute(sa.text(f"ALTER TYPE statusleads ADD VALUE IF NOT EXISTS '{value}'"))
        return

    _rebuild_sqlite_leads(NEW_VALUES, 'status')


def downgrade() -> None:
    """Downgrade schema."""
    if _is_postgres():
        # Nao existe ALTER TYPE DROP VALUE; recria o tipo sem os valores novos.
        # qualified/negotiation viram CONTACTED para nao perder o lead.
        op.execute("ALTER TABLE leads ALTER COLUMN status DROP DEFAULT")
        op.execute("ALTER TABLE leads ALTER COLUMN status TYPE text USING status::text")
        op.execute("DROP TYPE statusleads")
        op.execute("CREATE TYPE statusleads AS ENUM ('NEW', 'CONTACTED', 'LOST', 'WON')")
        op.execute("UPDATE leads SET status = 'CONTACTED' WHERE status IN ('QUALIFIED', 'NEGOTIATION')")
        op.execute("ALTER TABLE leads ALTER COLUMN status TYPE statusleads USING status::statusleads")
        return

    _rebuild_sqlite_leads(
        OLD_VALUES,
        "CASE WHEN status IN ('QUALIFIED', 'NEGOTIATION') THEN 'CONTACTED' ELSE status END",
    )
