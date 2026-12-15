"""Point d'entrée de l'API Vyra.

Lancement (depuis apps/api) : uvicorn app.main:app --reload
"""

import logging

from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import StatementError

from app.config import settings
from app.crypto import CleChiffrementManquante, DonneeIllisible
from app.database import engine
from app.routers import (
    agent,
    candidats,
    coffre,
    competences,
    contrats,
    demandes,
    entreprises,
    envois,
    interimaires,
    messages,
    missions,
    moi,
    moi_coffre,
    moi_contrats,
    moi_demandes,
    moi_releves,
    obligations,
    perimetres,
    planning,
    portail,
    releves,
    rgpd,
    signalements,
)
from app.routers.comptes import connexion_router, invitations_router, profil_router, utilisateurs_router
from app.security import authentifier

if settings.is_production and not settings.jwt_secret:
    raise RuntimeError("WORK2000_JWT_SECRET est obligatoire quand APP_ENV=production")
if settings.is_production and not settings.encryption_key:
    raise RuntimeError("WORK2000_ENCRYPTION_KEY est obligatoire quand APP_ENV=production")

if settings.mode_test:
    logging.getLogger(__name__).warning("MODE TEST : accès sans connexion, en administrateur, pour tout le monde")

app = FastAPI(
    title="Vyra",
    version="1.1.0",
    description="Sourcing de candidats pour l'intérim, avec matching IA explicable, intérimaires et planning.",
    docs_url=None if settings.is_production else "/docs",
    redoc_url=None if settings.is_production else "/redoc",
    openapi_url=None if settings.is_production else "/openapi.json",
)

if settings.cors_origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_origins),
        allow_methods=["*"],
        allow_headers=["*"],
    )


@app.exception_handler(CleChiffrementManquante)
async def _cle_manquante(request: Request, exc: CleChiffrementManquante):
    return JSONResponse(
        status_code=503,
        content={"detail": "Clé de chiffrement non configurée (WORK2000_ENCRYPTION_KEY) : "
                           "impossible de lire ou d'écrire RIB et numéro de sécurité sociale"},
    )


@app.exception_handler(StatementError)
async def _erreur_enveloppee(request: Request, exc: StatementError):
    """SQLAlchemy enveloppe les erreurs levées pendant l'écriture d'un champ chiffré."""
    if isinstance(exc.orig, CleChiffrementManquante):
        return await _cle_manquante(request, exc.orig)
    raise exc


@app.exception_handler(DonneeIllisible)
async def _donnee_illisible(request: Request, exc: DonneeIllisible):
    return JSONResponse(
        status_code=500,
        content={"detail": "Donnée chiffrée illisible : la clé de chiffrement a changé depuis l'enregistrement"},
    )


for r in (
    perimetres.router, candidats.router, competences.router, entreprises.router, envois.router,
    interimaires.router, contrats.router, coffre.router, missions.router, missions.affectations_router, rgpd.router,
    messages.router, obligations.router, planning.router, planning.indisponibilites_router, signalements.router,
    agent.router, releves.router, demandes.acomptes_router, demandes.messages_router,
):
    app.include_router(r, dependencies=[Depends(authentifier)])

# La connexion est publique ; le profil exige un compte ; les comptes exigent un administrateur.
# L'espace personnel a sa propre règle d'accès (comptes du personnel seulement : voir routers/moi.py) ; le portail des
# entreprises aussi (lien secret : voir routers/portail.py).
for r in (
    connexion_router, profil_router, invitations_router, utilisateurs_router,
    moi.router, moi_releves.router, moi_contrats.router, moi_coffre.router, moi_demandes.router, portail.router,
):
    app.include_router(r)


@app.get("/health", tags=["system"])
def health():
    """Sonde de vie : vérifie aussi la connexion à la base."""
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))
    return {"status": "ok"}
