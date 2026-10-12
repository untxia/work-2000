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
