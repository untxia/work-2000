"""intérimaires, documents, missions, affectations (planning) et canal habituel

Revision ID: 0002
Revises: 0001
"""
import sqlalchemy as sa
from alembic import op

revision = '0002'
down_revision = '0001'
branch_labels = None
depends_on = None

CANAL_CK = "canal_prefere IS NULL OR canal_prefere IN ('email','sms','whatsapp')"


def upgrade() -> None:
    # Canal habituel sur les contacts existants
    with op.batch_alter_table('candidat') as batch:
        batch.add_column(sa.Column('canal_prefere', sa.String(length=20), nullable=True))
        batch.create_check_constraint('ck_candidat_canal_prefere', CANAL_CK)
    with op.batch_alter_table('entreprise_utilisatrice') as batch:
        batch.add_column(sa.Column('canal_prefere', sa.String(length=20), nullable=True))
        batch.create_check_constraint('ck_entreprise_canal_prefere', CANAL_CK)

    op.create_table('interimaire',
    sa.Column('id_interimaire', sa.Integer(), nullable=False),
    sa.Column('id_candidat', sa.Integer(), nullable=True),
    sa.Column('prenom', sa.String(length=100), nullable=False),
    sa.Column('nom', sa.String(length=100), nullable=False),
    sa.Column('email', sa.String(length=254), nullable=False),
    sa.Column('telephone', sa.String(length=30), nullable=True),
    sa.Column('localisation', sa.String(length=120), nullable=True),
    sa.Column('canal_prefere', sa.String(length=20), nullable=True),
    sa.Column('consentement_contact', sa.Boolean(), nullable=False),
    sa.Column('date_consentement', sa.DateTime(), nullable=True),
    sa.Column('permis_conduire', sa.String(length=20), nullable=True),
    sa.Column('rib', sa.Text(), nullable=True),
    sa.Column('numero_secu', sa.Text(), nullable=True),
    sa.Column('date_dernier_contact', sa.DateTime(), nullable=False),
    sa.Column('cree_le', sa.DateTime(), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
    sa.Column('supprime_le', sa.DateTime(), nullable=True),
    sa.CheckConstraint(CANAL_CK, name='ck_interimaire_canal_prefere'),
    sa.ForeignKeyConstraint(['id_candidat'], ['candidat.id_candidat'], ondelete='SET NULL'),
    sa.PrimaryKeyConstraint('id_interimaire'),
    sa.UniqueConstraint('email'),
    sa.UniqueConstraint('id_candidat')
    )
    op.create_table('document_interimaire',
    sa.Column('id_document', sa.Integer(), nullable=False),
    sa.Column('id_interimaire', sa.Integer(), nullable=False),
    sa.Column('type_document', sa.String(length=30), nullable=False),
    sa.Column('date_reception', sa.DateTime(), nullable=False),
    sa.Column('date_expiration', sa.DateTime(), nullable=True),
    sa.Column('commentaire', sa.Text(), nullable=True),
    sa.CheckConstraint("type_document IN ('piece_identite','justificatif_rib','attestation_secu','permis_conduire')", name='ck_document_type'),
    sa.ForeignKeyConstraint(['id_interimaire'], ['interimaire.id_interimaire'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id_document')
    )
    op.create_table('mission',
    sa.Column('id_mission', sa.Integer(), nullable=False),
    sa.Column('id_entreprise', sa.Integer(), nullable=False),
    sa.Column('id_perimetre', sa.Integer(), nullable=True),
    sa.Column('metier', sa.String(length=120), nullable=False),
    sa.Column('localisation', sa.String(length=120), nullable=False),
    sa.Column('date_debut', sa.DateTime(), nullable=False),
    sa.Column('date_fin', sa.DateTime(), nullable=False),
    sa.Column('nombre_postes', sa.Integer(), nullable=False),
    sa.Column('statut', sa.String(length=20), nullable=False),
    sa.Column('cree_le', sa.DateTime(), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
    sa.CheckConstraint('date_fin >= date_debut', name='ck_mission_dates'),
    sa.CheckConstraint("statut IN ('ajoutee','en_cours','finie','annulee')", name='ck_mission_statut'),
    sa.CheckConstraint('nombre_postes >= 1', name='ck_mission_postes'),
    sa.ForeignKeyConstraint(['id_entreprise'], ['entreprise_utilisatrice.id_entreprise'], ),
    sa.ForeignKeyConstraint(['id_perimetre'], ['perimetre_recherche.id_perimetre'], ondelete='SET NULL'),
    sa.PrimaryKeyConstraint('id_mission')
    )
    op.create_index('ix_mission_statut_debut', 'mission', ['statut', 'date_debut'], unique=False)
    op.create_table('affectation',
    sa.Column('id_affectation', sa.Integer(), nullable=False),
    sa.Column('id_mission', sa.Integer(), nullable=False),
    sa.Column('id_interimaire', sa.Integer(), nullable=False),
    sa.Column('debut', sa.DateTime(), nullable=False),
    sa.Column('fin', sa.DateTime(), nullable=False),
    sa.Column('statut', sa.String(length=20), nullable=False),
    sa.Column('origine', sa.String(length=20), nullable=False),
    sa.Column('valide_le', sa.DateTime(), nullable=True),
    sa.Column('cree_le', sa.DateTime(), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
    sa.CheckConstraint('fin > debut', name='ck_affectation_creneau'),
    sa.CheckConstraint("statut IN ('propose','valide','annule')", name='ck_affectation_statut'),
    sa.CheckConstraint("origine IN ('manuel','agent')", name='ck_affectation_origine'),
    sa.ForeignKeyConstraint(['id_interimaire'], ['interimaire.id_interimaire'], ),
    sa.ForeignKeyConstraint(['id_mission'], ['mission.id_mission'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id_affectation'),
    sa.UniqueConstraint('id_mission', 'id_interimaire', 'debut', name='uq_affectation_creneau')
    )
    op.create_index('ix_affectation_interimaire_debut', 'affectation', ['id_interimaire', 'debut'], unique=False)


def downgrade() -> None:
    op.drop_index('ix_affectation_interimaire_debut', table_name='affectation')
    op.drop_table('affectation')
    op.drop_index('ix_mission_statut_debut', table_name='mission')
    op.drop_table('mission')
    op.drop_table('document_interimaire')
    op.drop_table('interimaire')
    with op.batch_alter_table('entreprise_utilisatrice') as batch:
        batch.drop_constraint('ck_entreprise_canal_prefere', type_='check')
        batch.drop_column('canal_prefere')
    with op.batch_alter_table('candidat') as batch:
        batch.drop_constraint('ck_candidat_canal_prefere', type_='check')
        batch.drop_column('canal_prefere')
