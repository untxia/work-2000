"""motif d'une proposition (explicabilité de l'agent)

Revision ID: 0007
Revises: 0006
"""
import sqlalchemy as sa
from alembic import op

revision = '0007'
down_revision = '0006'
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table('affectation') as batch:
        batch.add_column(sa.Column('motif', sa.Text(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table('affectation') as batch:
        batch.drop_column('motif')
