"""pièces suivies par la veille : visite médicale, CACES, habilitation électrique

Revision ID: 0017
Revises: 0016
"""
from alembic import op

revision = '0017'
down_revision = '0016'
branch_labels = None
depends_on = None

AVANT = "type_document IN ('piece_identite','justificatif_rib','attestation_secu','permis_conduire')"
APRES = (
    "type_document IN ('piece_identite','justificatif_rib','attestation_secu','permis_conduire',"
    "'visite_medicale','caces','habilitation_electrique')"
)


def upgrade() -> None:
    with op.batch_alter_table('document_interimaire') as batch:
        batch.drop_constraint('ck_document_type', type_='check')
        batch.create_check_constraint('ck_document_type', APRES)


def downgrade() -> None:
    with op.batch_alter_table('document_interimaire') as batch:
        batch.drop_constraint('ck_document_type', type_='check')
        batch.create_check_constraint('ck_document_type', AVANT)
