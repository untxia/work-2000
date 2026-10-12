"""Configuration de l'API, lue depuis les variables d'environnement."""

import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    env: str = os.environ.get("APP_ENV", "development")
    database_url: str = os.environ.get("DATABASE_URL", "sqlite:///./work2000.db")
    api_key: str | None = os.environ.get("WORK2000_API_KEY") or None
    cors_origins: tuple[str, ...] = tuple(
        o.strip() for o in os.environ.get("CORS_ORIGINS", "").split(",") if o.strip()
    )
    seuil_envoi: float = float(os.environ.get("SEUIL_ENVOI", "60"))
    # Secret servant à chiffrer RIB et numéro de sécurité sociale (voir app/crypto.py)
    encryption_key: str | None = os.environ.get("WORK2000_ENCRYPTION_KEY") or None
    # Conservation des données personnelles (voir app/services/rgpd.py)
    rgpd_retention_jours: int = int(os.environ.get("RGPD_RETENTION_JOURS", "730"))
    rgpd_preavis_jours: int = int(os.environ.get("RGPD_PREAVIS_JOURS", "30"))

    @property
    def is_production(self) -> bool:
        return self.env == "production"


settings = Settings()
