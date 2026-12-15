"""Signature d'un contrat par la personne : un code à 6 chiffres reçu par mail, saisi sur son espace.

Ce que l'on prouve : la personne connectée à son espace, qui a reçu le code sur son adresse mail, a validé ce texte
(empreinte sha256 gardée) à telle date. C'est une signature électronique **simple**.

Ce que l'on ne prouve pas : ce n'est ni une signature avancée ni une signature qualifiée au sens du règlement eIDAS
(pas de vérification d'identité, pas de certificat, pas d'horodatage par un tiers). Pour un contrat dont la valeur
juridique doit être maximale, il faut un prestataire certifié (Yousign, Docusign…) : à trancher avec le service juridique.

Protections : code haché (jamais en clair en base ni dans les journaux), valable 10 minutes, 5 essais, un nouveau
code au plus toutes les 60 secondes, un code ne sert qu'une fois.
"""

import hashlib
import hmac
import secrets
from datetime import datetime, timedelta

from app import heure
from app import models as m
from app.services import comptes, contrats, fournisseurs

VALIDITE_CODE = timedelta(minutes=10)
ESSAIS_MAX = 5
DELAI_RENVOI = timedelta(seconds=60)


class SignatureBloquee(ValueError):
    """La signature n'est pas possible maintenant (déjà signé, renvoi trop rapide, trop d'essais…) : erreur 409."""


class CodeInvalide(ValueError):
    """Le code saisi est faux ou expiré : erreur 422, la personne peut réessayer ou en demander un autre."""


class CodeNonEnvoye(RuntimeError):
    """Le mail n'a pas pu partir (fournisseur indisponible) : erreur 503."""


def _empreinte_du_code(contrat: m.Contrat, code: str) -> str:
    """Le code est lié à ce contrat et au secret du serveur : un code ne sert pas sur un autre contrat."""
    cle = hashlib.sha256(f"signature:{comptes.secret()}".encode()).digest()
    return hmac.new(cle, f"{contrat.id_contrat}:{code}".encode(), hashlib.sha256).hexdigest()


def _a_signer(contrat: m.Contrat) -> None:
    if contrat.statut == "signe":
        raise SignatureBloquee("Ce contrat est déjà signé")
    if contrat.statut != "a_signer":
        raise SignatureBloquee("Ce contrat n'est plus à signer")


def envoyer_le_code(contrat: m.Contrat, adresse: str, maintenant: datetime | None = None) -> None:
    """Génère un code et l'envoie par mail à la personne (renvoi limité à une fois par minute)."""
    maintenant = maintenant or heure.maintenant()
    _a_signer(contrat)
    if contrat.code_envoye_le and maintenant - contrat.code_envoye_le < DELAI_RENVOI:
        raise SignatureBloquee("Un code vient d'être envoyé : patientez une minute avant d'en demander un autre")
    code = f"{secrets.randbelow(10**6):06d}"
    texte = (
        f"Votre code pour signer votre contrat de mission : {code}\n\n"
        f"Il est valable {int(VALIDITE_CODE.total_seconds() // 60)} minutes et ne sert qu'une fois. "
        "Ne le communiquez à personne : l'agence ne vous le demandera jamais."
    )
    try:
        fournisseurs.fournisseur_pour("email").envoyer("email", adresse, "Votre code de signature", texte)
    except fournisseurs.ErreurEnvoi as e:
        raise CodeNonEnvoye("Le mail contenant le code n'a pas pu partir : réessayez dans un instant") from e
    contrat.code_hash = _empreinte_du_code(contrat, code)
    contrat.code_envoye_le, contrat.code_expire_le, contrat.tentatives = maintenant, maintenant + VALIDITE_CODE, 0


def signer(contrat: m.Contrat, code: str, maintenant: datetime | None = None) -> None:
    """Signe le contrat si le code est bon ; sinon compte l'essai (l'appelant valide la transaction dans tous les cas)."""
    maintenant = maintenant or heure.maintenant()
    _a_signer(contrat)
    if contrat.code_hash is None or contrat.code_expire_le is None:
        raise CodeInvalide("Demandez d'abord un code de signature")
    if contrat.tentatives >= ESSAIS_MAX:
        raise SignatureBloquee("Trop d'essais : demandez un nouveau code")
    if maintenant > contrat.code_expire_le:
        raise CodeInvalide("Ce code a expiré : demandez-en un nouveau")
    contrat.tentatives += 1
    if not hmac.compare_digest(_empreinte_du_code(contrat, code.strip()), contrat.code_hash):
        raise CodeInvalide("Code incorrect")
    if contrats.empreinte(contrat.contenu) != contrat.empreinte:
        raise SignatureBloquee("Le contrat a été modifié depuis sa génération : il ne peut pas être signé")
    contrat.statut, contrat.signe_le = "signe", maintenant
    contrat.code_hash = contrat.code_expire_le = None
    contrats.marquer_transmis(contrat, maintenant)
