"""add sector and status to companies

Revision ID: b4e9c1f7a2d3
Revises: a7c2e5d10b44
Create Date: 2026-12-28 12:00:00.000000

Item 6 do BACKEND.md: campos que o design das empresas pedia (setor e status proprio).

PostgreSQL: `sector` e VARCHAR nullable; `status` e o enum nativo `statuscompany`
(valores em MAIUSCULO, pois o SQLAlchemy persiste o *name* do PyEnum). As linhas
existentes recebem o default 'PROSPECT'.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = 'b4e9c1f7a2d3'
down_revision: Union[str, Sequence[str], None] = 'a7c2e5d10b44'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

STATUS_VALUES = ('PROSPECT', 'ACTIVE', 'NEGOTIATION', 'INACTIVE', 'CHURNED')


def _is_postgres() -> bool:
    return op.get_bind().dialect.name == 'postgresql'


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('companies', sa.Column('sector', sa.String(), nullable=True))

    if _is_postgres():
        status_enum = sa.Enum(*STATUS_VALUES, name='statuscompany')
        status_enum.create(op.get_bind(), checkfirst=True)
        op.add_column(
            'companies',
            sa.Column(
                'status',
                status_enum,
                nullable=False,
                server_default='PROSPECT',
            ),
        )
        # Remove o server_default depois de preencher as linhas existentes: o
        # valor passa a ser sempre definido pelo ORM/schema.
        op.execute("ALTER TABLE companies ALTER COLUMN status DROP DEFAULT")
        return

    # SQLite: VARCHAR + CHECK (como o SQLAlchemy cria para Enum no SQLite).
    op.add_column(
        'companies',
        sa.Column(
            'status',
            sa.Enum(*STATUS_VALUES, name='statuscompany'),
            nullable=False,
            server_default='PROSPECT',
        ),
    )


def downgrade() -> None:
    """Downgrade schema."""
    if _is_postgres():
        op.drop_column('companies', 'status')
        op.execute("DROP TYPE statuscompany")
    else:
        # SQLite 3.35+ suporta DROP COLUMN; a CHECK e recriada sozinha se necessario.
        op.drop_column('companies', 'status')

    op.drop_column('companies', 'sector')
