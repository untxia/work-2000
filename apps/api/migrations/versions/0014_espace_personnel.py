"""espace personnel : réponse de l'intérimaire, pièces déposées (fichier chiffré), origine des indisponibilités

Revision ID: 0014
Revises: 0013
"""
import sqlalchemy as sa
from alembic import op

revision = '0014'
down_revision = '0013'
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table('affectation') as batch:
        batch.add_column(sa.Column('reponse_interimaire', sa.String(length=20), server_default='en_attente', nullable=False))
        batch.add_column(sa.Column('reponse_le', sa.DateTime(), nullable=True))
        batch.add_column(sa.Column('reponse_motif', sa.String(length=200), nullable=True))
        batch.create_check_constraint('ck_affectation_reponse', "reponse_interimaire IN ('en_attente','accepte','refuse')")
    with op.batch_alter_table('document_interimaire') as batch:
        batch.add_column(sa.Column('verification', sa.String(length=20), server_default='verifie', nullable=False))
        batch.add_column(sa.Column('nom_fichier', sa.String(length=255), nullable=True))
        batch.add_column(sa.Column('type_mime', sa.String(length=100), nullable=True))
        batch.add_column(sa.Column('taille', sa.Integer(), nullable=True))
        batch.add_column(sa.Column('contenu', sa.LargeBinary(), nullable=True))
        batch.create_check_constraint('ck_document_verification', "verification IN ('verifie','a_verifier','refuse')")
    with op.batch_alter_table('indisponibilite') as batch:
        batch.add_column(sa.Column('origine', sa.String(length=20), server_default='agence', nullable=False))
        batch.create_check_constraint('ck_indisponibilite_origine', "origine IN ('agence','interimaire')")


def downgrade() -> None:
    with op.batch_alter_table('indisponibilite') as batch:
        batch.drop_constraint('ck_indisponibilite_origine', type_='check')
        batch.drop_column('origine')
    with op.batch_alter_table('document_interimaire') as batch:
        batch.drop_constraint('ck_document_verification', type_='check')
        batch.drop_column('contenu')
        batch.drop_column('taille')
        batch.drop_column('type_mime')
        batch.drop_column('nom_fichier')
        batch.drop_column('verification')
    with op.batch_alter_table('affectation') as batch:
        batch.drop_constraint('ck_affectation_reponse', type_='check')
        batch.drop_column('reponse_motif')
        batch.drop_column('reponse_le')
        batch.drop_column('reponse_interimaire')
