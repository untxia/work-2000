"""échéances légales : DPAE et contrats d'une affectation

Revision ID: 0006
Revises: 0005
"""
import sqlalchemy as sa
from alembic import op

revision = '0006'
down_revision = '0005'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table('obligation_contrat',
    sa.Column('id_obligation', sa.Integer(), nullable=False),
    sa.Column('id_affectation', sa.Integer(), nullable=False),
    sa.Column('type_obligation', sa.String(length=40), nullable=False),
    sa.Column('echeance', sa.DateTime(), nullable=False),
    sa.Column('statut', sa.String(length=20), nullable=False),
    sa.Column('valide_le', sa.DateTime(), nullable=True),
    sa.Column('valide_par', sa.String(length=254), nullable=True),
    sa.Column('transmis_le', sa.DateTime(), nullable=True),
    sa.Column('reference', sa.String(length=120), nullable=True),
    sa.Column('cree_le', sa.DateTime(), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
    sa.CheckConstraint("type_obligation IN ('dpae','contrat_mission','contrat_mise_a_disposition')", name='ck_obligation_type'),
    sa.CheckConstraint("statut IN ('a_faire','valide','transmis','annule')", name='ck_obligation_statut'),
    sa.ForeignKeyConstraint(['id_affectation'], ['affectation.id_affectation'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id_obligation'),
    sa.UniqueConstraint('id_affectation', 'type_obligation', name='uq_obligation_affectation_type')
    )
    op.create_index('ix_obligation_statut_echeance', 'obligation_contrat', ['statut', 'echeance'], unique=False)


def downgrade() -> None:
    op.drop_index('ix_obligation_statut_echeance', table_name='obligation_contrat')
    op.drop_table('obligation_contrat')
