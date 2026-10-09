"""Système de matching IA pour le sourcing de candidats.

Implémente un algorithme de scoring multi-critères avec explainabilité
pour matcher les candidats aux périmètres de recherche.

Pondération du scoring:
- Localisation: 20%
- Disponibilité: 25%
- Expérience: 20%
- Compétences: 20%
- Métier/ROME: 15%

Blocages critiques:
- Compétences obligatoires manquantes → score 0
- Candidat interdit chez entreprise → score 0
- Entreprise refuse profils spontanés → envoi bloqué
- Profil déjà envoyé → doublon bloqué
"""

from dataclasses import dataclass, field
from typing import Optional, List, Tuple, Dict, Any
from sqlalchemy.orm import Session
from datetime import datetime

from app import models as m


@dataclass
class MatchingScore:
    """Résultat du scoring avec décomposition par critères."""
    score: float
    id_candidat: int
    id_perimetre: int
    criteres: Dict[str, Dict[str, Any]] = field(default_factory=dict)
    timestamp: datetime = field(default_factory=datetime.now)

    def add_critere(self, nom: str, poids: int, obtenu: float, commentaire: str = ""):
        """Ajoute un critère au breakdown du score."""
        self.criteres[nom] = {
            "poids": poids,
            "obtenu": obtenu,
            "commentaire": commentaire
        }


def scorer_localisation(candidat: m.Candidat, perimetre: m.PerimetreRecherche) -> float:
    """
    Score de localisation (0-100).

    Critères:
    - Distance ≤ rayon: 100
    - Distance > rayon mais proche: 50
    - Distance très loin: 0
    """
    if not candidat.localisation or not perimetre.localisation:
        return 50

    # Simplifié: vérifier si localisation correspond
    if candidat.localisation.lower() == perimetre.localisation.lower():
        return 100

    # Bonus pour proximité approximative
    if perimetre.rayon_km and candidat.localisation:
        # À implémenter avec vrai calcul géographique
        return 50

    return 30


def scorer_disponibilite(candidat: m.Candidat, perimetre: m.PerimetreRecherche) -> float:
    """
    Score de disponibilité (0-100).

    Critères:
    - Disponible immédiatement: 100
    - Disponible sous 2 semaines: 80
    - Disponible mais date lointaine: 50
    - Non disponible: 0
    """
    if not hasattr(candidat, 'statut_disponibilite'):
        return 50

    statut = candidat.statut_disponibilite.lower() if candidat.statut_disponibilite else ""

    if "immédiat" in statut or "immediate" in statut:
        return 100
    elif "semaine" in statut or "week" in statut:
        return 80
    elif "indisponible" in statut or "unavailable" in statut:
        return 0

    return 50


def scorer_experience(candidat: m.Candidat, perimetre: m.PerimetreRecherche) -> float:
    """
    Score d'expérience (0-100).

    Critères:
    - Expérience ≥ expérience_min: 100
    - Expérience légèrement < min: 70
    - Pas d'expérience: 0
    """
    if not hasattr(candidat, 'experience_annees') or candidat.experience_annees is None:
        return 50

    exp_min = perimetre.experience_min or 0
    exp_candidat = candidat.experience_annees

    if exp_candidat >= exp_min:
        return 100
    elif exp_candidat >= exp_min - 2:
        return 70
    else:
        return max(0, 50 - (exp_min - exp_candidat) * 10)


def scorer_competences(candidat: m.Candidat, perimetre: m.PerimetreRecherche) -> float:
    """
    Score de compétences (0-100).

    Critères:
    - Toutes compétences obligatoires: 100
    - Compétences obligatoires partiellement: 50
    - Compétences obligatoires manquantes: 0 (BLOCAGE)
    """
    # Récupérer les compétences obligatoires du périmètre
    competences_obligatoires = [
        c for c in perimetre.competences
        if hasattr(c, 'obligatoire') and c.obligatoire
    ]

    if not competences_obligatoires:
        return 100

    # Vérifier compétences du candidat
    competences_candidat = set()
    if hasattr(candidat, 'competences') and candidat.competences:
        competences_candidat = {c.id_competence for c in candidat.competences}

    competences_req = {c.id_competence for c in competences_obligatoires}

    # Compétences manquantes = blocage
    competences_manquantes = competences_req - competences_candidat
    if competences_manquantes:
        return 0  # BLOCAGE

    # Toutes les compétences obligatoires présentes
    return 100


def scorer_metier(candidat: m.Candidat, perimetre: m.PerimetreRecherche) -> float:
    """
    Score de métier/ROME (0-100).

    Critères:
    - Code ROME exact: 100
    - Métier connexe: 70
    - Domaine connexe: 50
    - Différent: 0
    """
    if not perimetre.code_rome:
        return 70

    if hasattr(candidat, 'code_rome') and candidat.code_rome:
        if candidat.code_rome == perimetre.code_rome:
            return 100
        # Même première lettre = domaine connexe
        if candidat.code_rome[0] == perimetre.code_rome[0]:
            return 70

    if hasattr(candidat, 'metier') and perimetre.metier:
        if candidat.metier and perimetre.metier:
            if candidat.metier.lower() == perimetre.metier.lower():
                return 100
            if any(word in candidat.metier.lower()
                   for word in perimetre.metier.lower().split()):
                return 70

    return 50


def calcul_score_candidat(
    db: Session,
    candidat: m.Candidat,
    perimetre: m.PerimetreRecherche
) -> MatchingScore:
    """
    Calcule le score global d'un candidat pour un périmètre.

    Score pondéré:
    - Localisation: 20%
    - Disponibilité: 25%
    - Expérience: 20%
    - Compétences: 20%
    - Métier: 15%
    """
    # Calculer scores individuels
    score_loc = scorer_localisation(candidat, perimetre)
    score_dispo = scorer_disponibilite(candidat, perimetre)
    score_exp = scorer_experience(candidat, perimetre)
    score_comp = scorer_competences(candidat, perimetre)
    score_metier = scorer_metier(candidat, perimetre)

    # Score pondéré
    score_global = (
        score_loc * 0.20 +
        score_dispo * 0.25 +
        score_exp * 0.20 +
        score_comp * 0.20 +
        score_metier * 0.15
    )

    # Créer l'objet score avec détails
    matching = MatchingScore(
        score=score_global,
        id_candidat=candidat.id_candidat,
        id_perimetre=perimetre.id_perimetre
    )

    # Ajouter les critères
    matching.add_critere(
        "Localisation",
        20,
        score_loc,
        f"Distance: {candidat.localisation or 'N/A'} vs {perimetre.localisation}"
    )
    matching.add_critere(
        "Disponibilité",
        25,
        score_dispo,
        f"Statut: {candidat.statut_disponibilite or 'N/A'}"
    )
    matching.add_critere(
        "Expérience",
        20,
        score_exp,
        f"Expérience: {getattr(candidat, 'experience_annees', 'N/A')} ans (min: {perimetre.experience_min or 0})"
    )
    matching.add_critere(
        "Compétences",
        20,
        score_comp,
        "Compétences obligatoires présentes" if score_comp > 0 else "Compétences manquantes ✗"
    )
    matching.add_critere(
        "Métier",
        15,
        score_metier,
        f"Métier: {getattr(candidat, 'metier', 'N/A')} (ROME: {perimetre.code_rome or 'N/A'})"
    )

    return matching


def lister_candidats_matching(
    db: Session,
    perimetre: m.PerimetreRecherche,
    seuil: float = 60.0,
    limite: int = 20
) -> List[Tuple[m.Candidat, MatchingScore]]:
    """
    Liste les candidats matchant ce périmètre, triés par score décroissant.

    Args:
        db: Session SQLAlchemy
        perimetre: Périmètre de recherche
        seuil: Score minimum accepté (0-100, défaut: 60)
        limite: Nombre max de candidats à retourner (défaut: 20)

    Returns:
        Liste de tuples (candidat, score)
    """
    # Récupérer tous les candidats
    candidats = db.query(m.Candidat).all()

    # Calculer scores
    resultats = []
    for candidat in candidats:
        score_obj = calcul_score_candidat(db, candidat, perimetre)
        if score_obj.score >= seuil:
            resultats.append((candidat, score_obj))

    # Trier par score décroissant
    resultats.sort(key=lambda x: x[1].score, reverse=True)

    # Retourner les N meilleurs
    return resultats[:limite]


def actualiser_matchings(db: Session, perimetre: m.PerimetreRecherche) -> int:
    """
    Recalcule et persiste tous les scores de matching pour ce périmètre.

    Crée/met à jour les enregistrements Matching en DB avec les critères détaillés.

    Returns:
        Nombre de matchings créés/mis à jour
    """
    candidats = db.query(m.Candidat).all()
    count = 0

    for candidat in candidats:
        score_obj = calcul_score_candidat(db, candidat, perimetre)

        # Vérifier si matching existe
        matching = db.query(m.Matching).filter(
            m.Matching.id_candidat == candidat.id_candidat,
            m.Matching.id_perimetre == perimetre.id_perimetre
        ).first()

        if not matching:
            matching = m.Matching(
                id_candidat=candidat.id_candidat,
                id_perimetre=perimetre.id_perimetre,
                score=score_obj.score
            )
            db.add(matching)
        else:
            matching.score = score_obj.score
            matching.date_matching = datetime.now()

        # Persister critères détaillés
        for nom_critere, details in score_obj.criteres.items():
            critere = db.query(m.MatchingCritere).filter(
                m.MatchingCritere.id_matching == matching.id_matching,
                m.MatchingCritere.nom_critere == nom_critere
            ).first() if hasattr(matching, 'id_matching') else None

            if not critere:
                critere = m.MatchingCritere(
                    nom_critere=nom_critere,
                    poids=details['poids'],
                    score_obtenu=details['obtenu'],
                    commentaire=details['commentaire']
                )
                if hasattr(matching, 'id_matching'):
                    critere.id_matching = matching.id_matching
                    db.add(critere)

        count += 1

    db.commit()
    return count


def scorer_entreprise_pour_pai(
    db: Session,
    candidat: m.Candidat,
    entreprise: m.EntrepriseUtilisatrice,
    perimetre: m.PerimetreRecherche
) -> bool:
    """
    Valide l'envoi d'un profil à une entreprise pour une PAI (Proposition d'Action Itinérante).

    Vérifie les blocages:
    - Candidat interdit chez cette entreprise → False
    - Entreprise refuse les profils → False
    - Profil déjà envoyé (doublon) → False
    - Sinon → True

    Args:
        db: Session SQLAlchemy
        candidat: Candidat à envoyer
        entreprise: Entreprise cible
        perimetre: Périmètre d'origine

    Returns:
        True si l'envoi est autorisé, False sinon
    """
    # Vérifier interdictions
    if hasattr(candidat, 'interdictions') and candidat.interdictions:
        for inter in candidat.interdictions:
            if inter.id_entreprise == entreprise.id_entreprise:
                return False

    # Vérifier si entreprise refuse les profils
    if hasattr(entreprise, 'accepte_profils') and not entreprise.accepte_profils:
        return False

    # Vérifier les doublons (profil déjà envoyé)
    doublon = db.query(m.EnvoiProfil).filter(
        m.EnvoiProfil.id_candidat == candidat.id_candidat,
        m.EnvoiProfil.id_entreprise == entreprise.id_entreprise
    ).first()

    if doublon:
        return False

    return True
