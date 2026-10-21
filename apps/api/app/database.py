"""Moteur SQLAlchemy et session par requête."""

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from sqlalchemy.pool import NullPool

from app.config import settings


def options_moteur(url: str, sans_pool: bool) -> dict:
    """Options du moteur selon la base et l'hébergement.

    - SQLite (développement, tests) : accès depuis plusieurs fils ;
    - PostgreSQL : pas de requêtes préparées côté client, qui échouent derrière un pooler en mode transaction
      (Supabase, port 6543) ;
    - `sans_pool` (hébergement sans processus durable) : une connexion par requête, le pooler de la base gère le reste.
    """
    options: dict = {"pool_pre_ping": True}
    if url.startswith("sqlite"):
        options["connect_args"] = {"check_same_thread": False}
    else:
        options["connect_args"] = {"prepare_threshold": None}
    if sans_pool:
        options["poolclass"] = NullPool
        del options["pool_pre_ping"]
    return options


engine = create_engine(settings.database_url, **options_moteur(settings.database_url, settings.database_sans_pool))
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
