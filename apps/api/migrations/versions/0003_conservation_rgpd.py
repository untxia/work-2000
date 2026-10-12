"""conservation des données : date du dernier contact des candidats et prévenance de suppression

Revision ID: 0003
Revises: 0002
"""
import sqlalchemy as sa
from alembic import op

revision = '0003'
down_revision = '0002'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Les candidats existants reçoivent la date du jour : leur dernier contact réel est inconnu,
    # on évite donc toute suppression immédiate (choix prudent).
    with op.batch_alter_table('candidat') as batch:
        batch.add_column(sa.Column('date_dernier_contact', sa.DateTime(),
                                   server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False))
        batch.add_column(sa.Column('prevenu_le', sa.DateTime(), nullable=True))
    with op.batch_alter_table('interimaire') as batch:
        batch.add_column(sa.Column('prevenu_le', sa.DateTime(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table('interimaire') as batch:
        batch.drop_column('prevenu_le')
    with op.batch_alter_table('candidat') as batch:
        batch.drop_column('prevenu_le')
        batch.drop_column('date_dernier_contact')
