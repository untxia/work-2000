"""Modèles de messages (cahier des charges, section 3.2)."""

TEMPLATES = {
    "confirmation_candidat": (
        "Bonjour {prenom},\n\n"
        "Êtes-vous disponible pour une mission de {metier} chez {entreprise} à {localisation} ?\n\n"
        "Merci de confirmer rapidement.\n\nCordialement,\nWork 2000"
    ),
    "notification_entreprise": (
        "Bonjour,\n\n"
        "Nous vous proposons le candidat suivant pour votre mission :\n\n"
        "Nom: {nom_candidat}\nMétier: {metier}\nExpérience: {experience} ans\n"
        "Score de matching: {score}%\n\n"
        "Merci de confirmer la réception.\n\nCordialement,\nWork 2000"
    ),
    "aucun_candidat": (
        "Bonjour,\n\n"
        "Malgré tous nos efforts, nous n'avons pas pu trouver de candidat "
        "correspondant à votre mission de {metier} à {localisation}.\n\n"
        "Nous continuerons nos recherches et vous recontacterons rapidement.\n\n"
        "Cordialement,\nWork 2000"
    ),
}


def rendre(template_id: str, **valeurs: object) -> str:
    """Remplit un modèle ; lève KeyError si le modèle ou une variable est inconnu."""
    return TEMPLATES[template_id].format(**valeurs)
