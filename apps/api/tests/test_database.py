"""Options du moteur de base de données selon la base et l'hébergement."""

from sqlalchemy.pool import NullPool

from app.database import options_moteur


def test_sqlite_autorise_plusieurs_fils():
    options = options_moteur("sqlite:///./x.db", sans_pool=False)
    assert options["connect_args"] == {"check_same_thread": False}
    assert "poolclass" not in options


def test_postgresql_n_utilise_pas_les_requetes_preparees():
    options = options_moteur("postgresql+psycopg://u:p@hote/base", sans_pool=False)
    assert options["connect_args"] == {"prepare_threshold": None}
    assert options["pool_pre_ping"] is True


def test_hebergement_sans_processus_durable_se_passe_du_pool():
    options = options_moteur("postgresql+psycopg://u:p@hote/base", sans_pool=True)
    assert options["poolclass"] is NullPool
