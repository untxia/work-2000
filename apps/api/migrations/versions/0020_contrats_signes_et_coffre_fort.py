"""contrats signes et coffre fort

Revision ID: 0020
Revises: 0019
"""
from alembic import op
import sqlalchemy as sa


revision = '0020'
down_revision = '0019'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table('document_coffre',
    sa.Column('id_document', sa.Integer(), nullable=False),
    sa.Column('id_interimaire', sa.Integer(), nullable=False),
    sa.Column('categorie', sa.String(length=20), nullable=False),
    sa.Column('libelle', sa.String(length=120), nullable=False),
    sa.Column('nom_fichier', sa.String(length=255), nullable=False),
    sa.Column('type_mime', sa.String(length=100), nullable=False),
    sa.Column('taille', sa.Integer(), nullable=False),
    sa.Column('contenu', sa.LargeBinary(), nullable=False),
    sa.Column('depose_le', sa.DateTime(), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
    sa.Column('depose_par', sa.String(length=254), nullable=False),
    sa.CheckConstraint("categorie IN ('bulletin_paie','autre')", name='ck_coffre_categorie'),
    sa.ForeignKeyConstraint(['id_interimaire'], ['interimaire.id_interimaire'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id_document')
    )
    op.create_index(op.f('ix_document_coffre_id_interimaire'), 'document_coffre', ['id_interimaire'], unique=False)
    op.create_table('contrat',
    sa.Column('id_contrat', sa.Integer(), nullable=False),
    sa.Column('id_obligation', sa.Integer(), nullable=False),
    sa.Column('statut', sa.String(length=20), server_default='a_signer', nullable=False),
    sa.Column('contenu', sa.Text(), nullable=False),
    sa.Column('empreinte', sa.String(length=64), nullable=False),
    sa.Column('code_hash', sa.String(length=64), nullable=True),
    sa.Column('code_envoye_le', sa.DateTime(), nullable=True),
    sa.Column('code_expire_le', sa.DateTime(), nullable=True),
    sa.Column('tentatives', sa.Integer(), server_default='0', nullable=False),
    sa.Column('signe_le', sa.DateTime(), nullable=True),
    sa.Column('cree_le', sa.DateTime(), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
    sa.CheckConstraint("statut IN ('a_signer','signe','annule')", name='ck_contrat_statut'),
    sa.ForeignKeyConstraint(['id_obligation'], ['obligation_contrat.id_obligation'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id_contrat'),
    sa.UniqueConstraint('id_obligation')
    )


def downgrade() -> None:
    op.drop_table('contrat')
    op.drop_index(op.f('ix_document_coffre_id_interimaire'), table_name='document_coffre')
    op.drop_table('document_coffre')
