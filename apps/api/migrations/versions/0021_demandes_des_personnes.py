"""demandes des personnes

Revision ID: 0021
Revises: 0020
"""
from alembic import op
import sqlalchemy as sa


revision = '0021'
down_revision = '0020'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table('demande_acompte',
    sa.Column('id_demande', sa.Integer(), nullable=False),
    sa.Column('id_interimaire', sa.Integer(), nullable=False),
    sa.Column('montant_euros', sa.Integer(), nullable=False),
    sa.Column('statut', sa.String(length=20), server_default='en_attente', nullable=False),
    sa.Column('demande_le', sa.DateTime(), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
    sa.Column('traite_le', sa.DateTime(), nullable=True),
    sa.Column('traite_par', sa.String(length=254), nullable=True),
    sa.Column('motif_refus', sa.String(length=200), nullable=True),
    sa.CheckConstraint("statut IN ('en_attente','accordee','refusee')", name='ck_acompte_statut'),
    sa.CheckConstraint('montant_euros > 0', name='ck_acompte_montant'),
    sa.ForeignKeyConstraint(['id_interimaire'], ['interimaire.id_interimaire'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id_demande')
    )
    op.create_index('ix_acompte_statut', 'demande_acompte', ['statut'], unique=False)
    op.create_table('message_agence',
    sa.Column('id_message', sa.Integer(), nullable=False),
    sa.Column('id_interimaire', sa.Integer(), nullable=False),
    sa.Column('contenu', sa.Text(), nullable=False),
    sa.Column('envoye_le', sa.DateTime(), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
    sa.Column('traite_le', sa.DateTime(), nullable=True),
    sa.Column('traite_par', sa.String(length=254), nullable=True),
    sa.ForeignKeyConstraint(['id_interimaire'], ['interimaire.id_interimaire'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id_message')
    )
    op.create_index(op.f('ix_message_agence_id_interimaire'), 'message_agence', ['id_interimaire'], unique=False)
    op.create_index('ix_message_agence_traite', 'message_agence', ['traite_le'], unique=False)


def downgrade() -> None:
    op.drop_index('ix_message_agence_traite', table_name='message_agence')
    op.drop_index(op.f('ix_message_agence_id_interimaire'), table_name='message_agence')
    op.drop_table('message_agence')
    op.drop_index('ix_acompte_statut', table_name='demande_acompte')
    op.drop_table('demande_acompte')
