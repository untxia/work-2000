"""Modèles de messages (cahier des charges, section 3.2).

Pour ajouter un modèle : l'ajouter dans MODELES avec son libellé, son objet (mails) et son corps.
Les variables sont les noms entre accolades ; l'interface les déduit de `variables()`.
`prenom` et `nom` (ou `nom` seul pour une entreprise) sont remplis automatiquement avec le destinataire.
"""

from dataclasses import dataclass
from string import Formatter


@dataclass(frozen=True)
class Modele:
    libelle: str
    objet: str
    corps: str


MODELES: dict[str, Modele] = {
    "confirmation_candidat": Modele(
        "Demande de disponibilité à un candidat",
        "Êtes-vous disponible pour une mission ?",
        "Bonjour {prenom},\n\n"
        "Êtes-vous disponible pour une mission de {metier} chez {entreprise} à {localisation} ?\n\n"
        "Merci de confirmer rapidement.\n\nCordialement,\nWork 2000",
    ),
    # Profil ANONYME : ni nom, ni prénom, ni coordonnées de la personne (elle n'est pas encore engagée avec
    # l'entreprise). Seule une référence interne permet de la retrouver ; voir aussi le contrôle d'anonymat
    # à l'envoi (services/anonymat.py).
    "notification_entreprise": Modele(
        "Proposition de profil à une entreprise (anonyme)",
        "Proposition de profil {reference}",
        "Bonjour,\n\n"
        "Nous vous proposons un profil pour votre mission :\n\n"
        "Référence : {reference}\nMétier : {metier}\nExpérience : {experience}\n"
        "Disponibilité : {disponibilite}\nCompétences : {competences}\n\n"
        "Pour donner suite, indiquez-nous simplement la référence du profil.\n\n"
        "Cordialement,\nWork 2000",
    ),
    "aucun_candidat": Modele(
        "Aucun candidat trouvé",
        "Votre demande de mission",
        "Bonjour,\n\n"
        "Malgré tous nos efforts, nous n'avons pas pu trouver de candidat "
        "correspondant à votre mission de {metier} à {localisation}.\n\n"
        "Nous continuerons nos recherches et vous recontacterons rapidement.\n\n"
        "Cordialement,\nWork 2000",
    ),
    "mission_validee": Modele(
        "Mission confirmée à un intérimaire",
        "Votre mission est confirmée",
        "Bonjour {prenom},\n\n"
        "Votre mission de {metier} chez {entreprise} à {localisation} est confirmée "
        "du {debut} au {fin}.\n\nCordialement,\nWork 2000",
    ),
    "annonce_mission": Modele(
        "Annonce d'une mission disponible",
        "Mission disponible : {metier}",
        "Bonjour {prenom},\n\n"
        "Une mission de {metier} est disponible chez {entreprise} à {localisation} du {debut} au {fin}.\n\n"
        "Êtes-vous intéressé(e) ? Répondez simplement à ce message.\n\nCordialement,\nWork 2000",
    ),
    "prevenance_suppression": Modele(
        "Prévenance avant suppression des données (RGPD)",
        "Suppression prochaine de vos données personnelles",
        "Bonjour {prenom},\n\n"
        "Nous n'avons pas eu de contact avec vous depuis plus de {annees} ans. Conformément à la "
        "réglementation sur la protection des données (RGPD), vos données personnelles seront "
        "supprimées de nos fichiers à partir du {date_suppression}.\n\n"
        "Si vous souhaitez rester dans notre base, répondez simplement à ce message.\n\n"
        "Cordialement,\nWork 2000",
    ),
}


def variables(modele_id: str) -> list[str]:
    """Noms des variables d'un modèle (objet et corps), dans l'ordre d'apparition."""
    modele = MODELES[modele_id]
    noms: list[str] = []
    for texte in (modele.objet, modele.corps):
        for _, nom, _, _ in Formatter().parse(texte):
            if nom and nom not in noms:
                noms.append(nom)
    return noms


def rendre(modele_id: str, **valeurs: object) -> str:
    """Remplit le corps d'un modèle ; lève KeyError si le modèle ou une variable est inconnu."""
    return MODELES[modele_id].corps.format(**valeurs)


def rendre_objet(modele_id: str, **valeurs: object) -> str:
    return MODELES[modele_id].objet.format(**valeurs)
