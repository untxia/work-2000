"""Relevés d'heures : ce que la personne a réellement fait sur un créneau validé, et la validation de ces heures.

Le circuit, sur le modèle des plateformes d'intérim :
1. la personne (ou l'agence pour elle) **saisit** ses heures réelles après le créneau ;
2. l'entreprise cliente (ou l'agence) les **valide**, ou les **conteste** avec un motif ;
3. un relevé contesté se **ressaisit** : il repasse à « saisi » et le motif est effacé.

Seul un relevé validé est exporté pour la paie. Un relevé validé ne change plus : pour le corriger, l'agence le
conteste d'abord (elle ne peut contester qu'un relevé « saisi », donc elle doit passer par une nouvelle saisie).

Limites connues : un relevé couvre un créneau, pas une semaine (une personne qui a cinq créneaux fait cinq relevés) ;
aucune règle de paie n'est appliquée (heures supplémentaires, majorations, indemnités) : on ne compte que les minutes
travaillées, pauses déduites.
"""

from datetime import datetime, timedelta

from app import models as m

#: Un relevé ne dépasse pas cette durée (au-delà, c'est presque sûrement une erreur de saisie).
DUREE_MAX = timedelta(hours=14)
#: Les heures saisies restent proches du créneau prévu : au plus cet écart avant le début et après la fin.
ECART_MAX = timedelta(hours=12)
MOTIF_MAX = 200


class ReleveInvalide(ValueError):
    """Les heures saisies sont incohérentes ; le message est destiné à la personne qui les a saisies (erreur 422)."""


class ReleveBloque(ValueError):
    """L'action n'est pas possible dans l'état actuel du relevé ou du créneau (erreur 409)."""


def minutes_travaillees(debut: datetime, fin: datetime, pause_minutes: int) -> int:
    """Durée travaillée en minutes, pause déduite."""
    return int((fin - debut).total_seconds() // 60) - pause_minutes


def minutes(releve: m.ReleveHeures) -> int:
    return minutes_travaillees(releve.debut, releve.fin, releve.pause_minutes)


def releve_possible(a: m.Affectation, maintenant: datetime) -> bool:
    """Un relevé se saisit sur un créneau **validé** qui a commencé."""
    return a.statut == "valide" and a.debut <= maintenant


def saisir(
    a: m.Affectation, debut: datetime, fin: datetime, pause_minutes: int, par: str, maintenant: datetime
) -> m.ReleveHeures:
    """Crée ou remplace le relevé du créneau (le renvoie ; l'appelant l'ajoute à la session et valide la transaction).

    Remplacer un relevé « saisi » ou « contesté » est permis ; un relevé « validé » ne change plus.
    """
    if a.statut != "valide":
        raise ReleveBloque("Seul un créneau validé par l'agence peut avoir un relevé d'heures")
    if a.debut > maintenant:
        raise ReleveBloque("Ce créneau n'a pas encore commencé")
    existant = a.releve
    if existant is not None and existant.statut == "valide":
        raise ReleveBloque("Ce relevé est validé : il ne peut plus être modifié")
    if fin <= debut:
        raise ReleveInvalide("La fin doit être après le début")
    if fin > maintenant:
        raise ReleveInvalide("Les heures ne peuvent pas être dans le futur")
    if fin - debut > DUREE_MAX:
        raise ReleveInvalide("Un relevé ne peut pas dépasser 14 heures : vérifiez les heures")
    if pause_minutes < 0 or pause_minutes >= (fin - debut).total_seconds() // 60:
        raise ReleveInvalide("La pause doit être plus courte que la durée du relevé")
    if debut < a.debut - ECART_MAX or fin > a.fin + ECART_MAX:
        raise ReleveInvalide("Ces heures sont trop éloignées du créneau prévu : vérifiez les dates")

    releve = existant if existant is not None else m.ReleveHeures(affectation=a)
    releve.debut, releve.fin, releve.pause_minutes = debut, fin, pause_minutes
    releve.statut, releve.saisi_par, releve.saisi_le = "saisi", par, maintenant
    releve.valide_par = releve.valide_le = releve.motif_contestation = None
    return releve


def valider(releve: m.ReleveHeures, par: str, maintenant: datetime) -> None:
    """Valide les heures (par l'entreprise cliente ou l'agence) : elles ne changent plus."""
    if releve.statut == "valide":
        raise ReleveBloque("Ce relevé est déjà validé")
    if releve.statut == "conteste":
        raise ReleveBloque("Ce relevé est contesté : il faut d'abord qu'il soit ressaisi")
    releve.statut, releve.valide_par, releve.valide_le = "valide", par, maintenant


def contester(releve: m.ReleveHeures, motif: str) -> None:
    """Conteste les heures : la personne devra les ressaisir (le motif lui est montré)."""
    if releve.statut == "valide":
        raise ReleveBloque("Ce relevé est déjà validé : il ne peut plus être contesté")
    if releve.statut == "conteste":
        raise ReleveBloque("Ce relevé est déjà contesté")
    texte = motif.strip()
    if not texte:
        raise ReleveInvalide("Indiquez ce qui ne va pas dans ces heures")
    releve.statut = "conteste"
    releve.motif_contestation = texte[:MOTIF_MAX]
    releve.valide_par = releve.valide_le = None
