"""Anonymat des profils proposés aux entreprises.

Quand on propose un candidat à une entreprise, le message ne doit contenir **aucune information qui l'identifie** :
ni nom, ni prénom, ni email, ni téléphone. Le modèle (`templates.py`, `notification_entreprise`) est déjà
anonyme ; ce contrôle protège aussi le cas où le texte a été modifié à la main avant l'envoi.

Limite : le contrôle cherche les données connues de la personne (nom, prénom, email, téléphone) dans l'objet et le
texte. Il ne détecte pas une description qui permettrait de la reconnaître autrement (par exemple « le boucher de
la rue de la Gare »).
"""

import re

from app import models as m

#: Un nom plus court (« Li », « Al ») donnerait trop de faux positifs.
LONGUEUR_MIN = 3


def _formes(candidat: m.Candidat) -> list[tuple[str, str]]:
    """Couples (intitulé, valeur) des informations qui identifient le candidat."""
    formes = [
        ("son nom", candidat.nom),
        ("son prénom", candidat.prenom),
        ("son email", candidat.email),
        ("son téléphone", candidat.telephone),
    ]
    return [(i, v.strip()) for i, v in formes if v and len(v.strip()) >= LONGUEUR_MIN]


def informations_personnelles(candidat: m.Candidat, *textes: str | None) -> list[str]:
    """Intitulés des informations identifiantes du candidat qui apparaissent dans les textes (liste vide : anonyme)."""
    texte = "\n".join(t for t in textes if t)
    trouvees = []
    for intitule, valeur in _formes(candidat):
        # mot entier, sans tenir compte de la casse ; le téléphone est comparé sans espaces ni points
        if intitule == "son téléphone":
            chiffres = re.sub(r"\D", "", valeur)
            if len(chiffres) >= 6 and chiffres in re.sub(r"\D", "", texte):
                trouvees.append(intitule)
        elif re.search(rf"(?<!\w){re.escape(valeur)}(?!\w)", texte, re.IGNORECASE):
            trouvees.append(intitule)
    return trouvees


def reference_profil(id_envoi: int) -> str:
    """Référence communiquée à l'entreprise : opaque, sans lien avec l'identifiant du candidat."""
    return f"P-{id_envoi:05d}"
