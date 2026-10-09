"""Point d'entrée de l'API Work 2000.

Lancement (depuis apps/api) : uvicorn app.main:app --reload
"""

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.config import settings
from app.database import engine
from app.routers import candidats, competences, entreprises, envois, perimetres
from app.security import require_api_key

if settings.is_production and not settings.api_key:
    raise RuntimeError("WORK2000_API_KEY est obligatoire quand APP_ENV=production")

app = FastAPI(
    title="Work 2000",
    version="1.0.0",
    description="Sourcing de candidats pour l'intérim, avec matching IA explicable.",
    docs_url=None if settings.is_production else "/docs",
    redoc_url=None if settings.is_production else "/redoc",
)

if settings.cors_origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_origins),
        allow_methods=["*"],
        allow_headers=["*"],
    )

for r in (perimetres.router, candidats.router, competences.router, entreprises.router, envois.router):
    app.include_router(r, dependencies=[Depends(require_api_key)])


@app.get("/health", tags=["system"])
def health():
    """Sonde de vie : vérifie aussi la connexion à la base."""
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))
    return {"status": "ok"}
