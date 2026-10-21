"""comptes du personnel : rôles interimaire et candidat, liés à leur fiche

Revision ID: 0013
Revises: 0012
"""
import sqlalchemy as sa
from alembic import op

revision = '0013'
down_revision = '0012'
branch_labels = None
depends_on = None

ROLES = ('admin', 'recruteur', 'lecteur', 'interimaire', 'candidat')
LIEN = (
    "(role = 'interimaire' AND id_interimaire IS NOT NULL AND id_candidat IS NULL)"
    " OR (role = 'candidat' AND id_candidat IS NOT NULL AND id_interimaire IS NULL)"
    " OR (role IN ('admin','recruteur','lecteur') AND id_interimaire IS NULL AND id_candidat IS NULL)"
)


def upgrade() -> None:
    with op.batch_alter_table('utilisateur') as batch:
        batch.drop_constraint('ck_utilisateur_role', type_='check')
        batch.add_column(sa.Column('id_interimaire', sa.Integer(), nullable=True))
        batch.add_column(sa.Column('id_candidat', sa.Integer(), nullable=True))
        batch.create_foreign_key('fk_utilisateur_interimaire', 'interimaire', ['id_interimaire'], ['id_interimaire'], ondelete='CASCADE')
        batch.create_foreign_key('fk_utilisateur_candidat', 'candidat', ['id_candidat'], ['id_candidat'], ondelete='CASCADE')
        batch.create_unique_constraint('uq_utilisateur_interimaire', ['id_interimaire'])
        batch.create_unique_constraint('uq_utilisateur_candidat', ['id_candidat'])
        batch.create_check_constraint('ck_utilisateur_role', "role IN (" + ",".join(repr(r) for r in ROLES) + ")")
        batch.create_check_constraint('ck_utilisateur_lien', LIEN)


def downgrade() -> None:
    with op.batch_alter_table('utilisateur') as batch:
        batch.drop_constraint('ck_utilisateur_lien', type_='check')
        batch.drop_constraint('ck_utilisateur_role', type_='check')
        batch.drop_constraint('uq_utilisateur_candidat', type_='unique')
        batch.drop_constraint('uq_utilisateur_interimaire', type_='unique')
        batch.drop_constraint('fk_utilisateur_candidat', type_='foreignkey')
        batch.drop_constraint('fk_utilisateur_interimaire', type_='foreignkey')
        batch.drop_column('id_candidat')
        batch.drop_column('id_interimaire')
        batch.create_check_constraint('ck_utilisateur_role', "role IN ('admin','recruteur','lecteur')")
