"""Configuration de l'API, lue depuis les variables d'environnement."""

import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    env: str = os.environ.get("APP_ENV", "development")
    database_url: str = os.environ.get("DATABASE_URL", "sqlite:///./work2000.db")
    # Hébergement sans processus durable (Vercel) : pas de pool de connexions côté API, le pooler de la base s'en charge
    database_sans_pool: bool = os.environ.get("DATABASE_SANS_POOL", "false").lower() in ("1", "true", "oui")
    api_key: str | None = os.environ.get("WORK2000_API_KEY") or None
    # Mode test : tout le monde entre sans se connecter, en administrateur (voir security._acces_ouvert). Seulement pour
    # faire essayer Vyra avec des données fictives : à couper (VYRA_MODE_TEST absent) avant d'y mettre de vraies données.
    mode_test: bool = os.environ.get("VYRA_MODE_TEST", "").lower() in ("1", "true", "oui")
    # Adresse publique de l'interface (https://...), pour les liens envoyés par mail (mot de passe oublié)
    url_publique: str | None = os.environ.get("APP_URL_PUBLIQUE") or None
    cors_origins: tuple[str, ...] = tuple(
        o.strip() for o in os.environ.get("CORS_ORIGINS", "").split(",") if o.strip()
    )
    seuil_envoi: float = float(os.environ.get("SEUIL_ENVOI", "60"))
    # Secret servant à chiffrer RIB et numéro de sécurité sociale (voir app/crypto.py)
    encryption_key: str | None = os.environ.get("WORK2000_ENCRYPTION_KEY") or None
    # Conservation des données personnelles (voir app/services/rgpd.py)
    rgpd_retention_jours: int = int(os.environ.get("RGPD_RETENTION_JOURS", "730"))
    rgpd_preavis_jours: int = int(os.environ.get("RGPD_PREAVIS_JOURS", "30"))
    # Messagerie : aucun | journal (simulation, rien ne part) | smtp (mails seulement) | brevo (mails, SMS, WhatsApp).
    # Voir app/services/fournisseurs.py
    messagerie_fournisseur: str = os.environ.get("MESSAGERIE_FOURNISSEUR", "aucun")
    smtp_hote: str | None = os.environ.get("SMTP_HOTE") or None
    smtp_port: int = int(os.environ.get("SMTP_PORT", "587"))
    smtp_utilisateur: str | None = os.environ.get("SMTP_UTILISATEUR") or None
    smtp_mot_de_passe: str | None = os.environ.get("SMTP_MOT_DE_PASSE") or None
    smtp_expediteur: str | None = os.environ.get("SMTP_EXPEDITEUR") or None
    # Brevo (mails, SMS, WhatsApp par une seule clé d'API). Voir app/services/fournisseurs.py
    brevo_cle_api: str | None = os.environ.get("BREVO_CLE_API") or None
    brevo_expediteur_email: str | None = os.environ.get("BREVO_EXPEDITEUR_EMAIL") or None
    #: Acompte maximal qu'une personne peut demander (en euros entiers).
    acompte_max_euros: int = int(os.environ.get("ACOMPTE_MAX_EUROS", "300"))
    #: Nom de l'agence tel qu'il figure sur les contrats générés.
    agence_nom: str = os.environ.get("AGENCE_NOM", "L'agence")
    brevo_expediteur_nom: str = os.environ.get("BREVO_EXPEDITEUR_NOM", "Vyra")
    brevo_expediteur_sms: str | None = os.environ.get("BREVO_EXPEDITEUR_SMS") or None
    brevo_type_sms: str = os.environ.get("BREVO_TYPE_SMS", "transactional")
    brevo_numero_whatsapp: str | None = os.environ.get("BREVO_NUMERO_WHATSAPP") or None
    brevo_modele_whatsapp: int | None = (
        int(os.environ["BREVO_MODELE_WHATSAPP"]) if os.environ.get("BREVO_MODELE_WHATSAPP") else None
    )
    # Comptes : secret de signature des jetons de connexion (voir app/security.py et app/services/comptes.py)
    # Agent : propose automatiquement des intérimaires à la création d'une mission (jamais de validation)
    agent_proposition_auto: bool = os.environ.get("AGENT_PROPOSITION_AUTO", "false").lower() in ("1", "true", "oui")
    jwt_secret: str | None = os.environ.get("WORK2000_JWT_SECRET") or None
    jeton_duree_heures: int = int(os.environ.get("JETON_DUREE_HEURES", "8"))

    @property
    def is_production(self) -> bool:
        # Sur Vercel (variable VERCEL posée par l'hébergeur), on est en production même si APP_ENV a été oublié :
        # l'accès ouvert de développement ne doit jamais s'y activer.
        return self.env == "production" or bool(os.environ.get("VERCEL"))


settings = Settings()
