import os
import sys
from pathlib import Path

os.environ["DATABASE_URL"] = "sqlite://"  # base en mémoire
os.environ.pop("WORK2000_API_KEY", None)
os.environ["WORK2000_ENCRYPTION_KEY"] = "cle-de-test-uniquement"
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

from app import models  # noqa: E402,F401
from app.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture()
def client():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

    def override():
        db = Session()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override
    with TestClient(app) as c:
        c.Session = Session
        yield c
    app.dependency_overrides.clear()


@pytest.fixture()
def monde(client):
    """Un périmètre, une entreprise, une compétence et un candidat parfait."""
    perimetre = client.post("/perimetres/", json={
        "metier": "Boucher", "code_rome": "D1101", "localisation": "Pau",
        "rayon_km": 30, "experience_min": 2,
    }).json()
    entreprise = client.post("/entreprises-utilisatrices/", json={
        "nom": "Boucherie Martin", "email_contact": "rh@martin.fr",
    }).json()
    comp = client.post("/competences/", json={"nom": "Désossage"}).json()
    client.post(f"/perimetres/{perimetre['id_perimetre']}/competences",
                json={"id_competence": comp["id_competence"], "obligatoire": True})
    candidat = client.post("/candidats/", json={
        "prenom": "Jean", "nom": "Dupont", "email": "jean@example.com",
        "localisation": "Pau", "statut_disponibilite": "immédiat",
        "experience_annees": 5, "metier": "Boucher", "code_rome": "D1101",
        "consentement_envoi": True,
    }).json()
    client.post(f"/candidats/{candidat['id_candidat']}/competences/{comp['id_competence']}")
    return {"perimetre": perimetre, "entreprise": entreprise, "competence": comp, "candidat": candidat}
