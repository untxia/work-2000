import os
import subprocess
import sys
from pathlib import Path

RACINE_API = Path(__file__).resolve().parents[1]


def test_api_key_requise_quand_configuree(client, monkeypatch):
    from app import security
    from app.config import Settings

    monkeypatch.setattr(security, "settings", Settings(api_key="secret"))
    assert client.get("/perimetres/").status_code == 401
    assert client.get("/perimetres/", headers={"Authorization": "Bearer faux"}).status_code == 401
    assert client.get("/perimetres/", headers={"Authorization": "Bearer secret"}).status_code == 200
    assert client.get("/health").status_code == 200  # la sonde reste publique


def _demarrer(**env):
    base = {k: v for k, v in os.environ.items() if k not in ("WORK2000_API_KEY", "WORK2000_JWT_SECRET")}
    return subprocess.run(
        [sys.executable, "-c", "import app.main"],
        cwd=RACINE_API, env={**base, "DATABASE_URL": "sqlite://", **env},
        capture_output=True, text=True,
    )


def test_production_sans_secret_de_jeton_refuse_de_demarrer():
    r = _demarrer(APP_ENV="production")
    assert r.returncode != 0
    assert "WORK2000_JWT_SECRET" in r.stderr


def test_production_avec_secret_demarre():
    assert _demarrer(APP_ENV="production", WORK2000_JWT_SECRET="x").returncode == 0


def test_sur_vercel_on_est_en_production_meme_sans_app_env(monkeypatch):
    from app.config import Settings

    monkeypatch.setenv("VERCEL", "1")
    assert Settings(env="development").is_production is True
    monkeypatch.delenv("VERCEL")
    assert Settings(env="development").is_production is False


def test_une_cle_de_service_non_ascii_est_refusee_sans_erreur(client, monkeypatch):
    from app import security
    from app.config import Settings

    monkeypatch.setattr(security, "settings", Settings(api_key="secret"))
    # un navigateur peut envoyer un octet non ASCII dans l'en-tête : c'est un refus (401), pas une erreur (500)
    entete = b"Bearer " + bytes([0xE9])
    assert client.get("/perimetres/", headers={"Authorization": entete}).status_code == 401


def test_en_mode_test_on_entre_sans_se_connecter_meme_en_production(client, monkeypatch):
    from app import security
    from app.config import Settings
    from app.services import comptes

    with client.Session() as db:
        comptes.creer_utilisateur(db, email="a@x.fr", nom="A", mot_de_passe="motdepasse-long", role="admin")
    monkeypatch.setattr(security, "settings", Settings(env="production"))
    assert client.get("/perimetres/").status_code == 401
    monkeypatch.setattr(security, "settings", Settings(env="production", mode_test=True))
    assert client.get("/perimetres/").status_code == 200
    assert client.get("/auth/moi").json()["via"] == "acces_ouvert"
