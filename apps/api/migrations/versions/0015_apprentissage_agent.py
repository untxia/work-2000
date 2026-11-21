"""apprentissage de l'agent : poids des critères et journal des décisions apprises

Revision ID: 0015
Revises: 0014
"""
import sqlalchemy as sa
from alembic import op

revision = '0015'
down_revision = '0014'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'agent_poids',
        sa.Column('critere', sa.String(length=40), nullable=False),
        sa.Column('poids', sa.Float(), nullable=False),
        sa.Column('observations', sa.Integer(), server_default='0', nullable=False),
        sa.Column('mis_a_jour', sa.DateTime(), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.PrimaryKeyConstraint('critere'),
    )
    op.create_table(
        'agent_apprentissage',
        sa.Column('id_apprentissage', sa.Integer(), nullable=False),
        sa.Column('id_affectation', sa.Integer(), nullable=False),
        sa.Column('evenement', sa.String(length=20), nullable=False),
        sa.Column('appris_le', sa.DateTime(), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.CheckConstraint(
            "evenement IN ('validee','refusee','absence','reponse_acceptee','reponse_refusee')",
            name='ck_agent_apprentissage_evenement',
        ),
        sa.ForeignKeyConstraint(['id_affectation'], ['affectation.id_affectation'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id_apprentissage'),
        sa.UniqueConstraint('id_affectation', 'evenement', name='uq_agent_apprentissage'),
    )


def downgrade() -> None:
    op.drop_table('agent_apprentissage')
    op.drop_table('agent_poids')
