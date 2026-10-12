"""Recherche texte et pagination des listes."""

from datetime import datetime, timedelta

import pytest


def _candidat(client, prenom, nom, ville, metier="Boucher"):
    r = client.post("/candidats/", json={
        "prenom": prenom, "nom": nom, "email": f"{prenom}.{nom}@exemple.fr".lower(), "localisation": ville,
        "statut_disponibilite": "immédiat", "experience_annees": 3, "metier": metier,
    })
    assert r.status_code == 201, r.text


def _noms(reponse):
    assert reponse.status_code == 200, reponse.text
    return [f"{x['prenom']} {x['nom']}" for x in reponse.json()]


@pytest.fixture()
def vivier(client):
    _candidat(client, "Jean", "Dupont", "Pau")
    _candidat(client, "Paul", "Girard", "Tarbes", metier="Serveur")
    _candidat(client, "Julie", "Dupuis", "Pau", metier="Serveur")
    return client


def test_sans_recherche_tout_est_liste(vivier):
    assert len(_noms(vivier.get("/candidats/"))) == 3


def test_recherche_par_nom_sans_tenir_compte_de_la_casse(vivier):
    assert _noms(vivier.get("/candidats/", params={"recherche": "DUPONT"})) == ["Jean Dupont"]


def test_chaque_mot_doit_correspondre(vivier):
    assert _noms(vivier.get("/candidats/", params={"recherche": "tarbes serveur"})) == ["Paul Girard"]
    assert _noms(vivier.get("/candidats/", params={"recherche": "pau boucher"})) == ["Jean Dupont"]
    assert _noms(vivier.get("/candidats/", params={"recherche": "dup pau"})) == ["Jean Dupont", "Julie Dupuis"]


def test_recherche_sans_resultat(vivier):
    assert _noms(vivier.get("/candidats/", params={"recherche": "zzz"})) == []


def test_les_jokers_sont_cherches_tels_quels(vivier):
    assert _noms(vivier.get("/candidats/", params={"recherche": "%"})) == []
    assert _noms(vivier.get("/candidats/", params={"recherche": "_"})) == []


def test_recherche_et_pagination_se_combinent(vivier):
    premiere = _noms(vivier.get("/candidats/", params={"recherche": "dup", "limit": 1}))
    suivante = _noms(vivier.get("/candidats/", params={"recherche": "dup", "limit": 1, "skip": 1}))
    assert premiere == ["Jean Dupont"] and suivante == ["Julie Dupuis"]


def test_recherche_interimaires(client):
    for prenom, nom, ville in (("Nadia", "Benali", "Pau"), ("Hugo", "Perret", "Tarbes")):
        r = client.post("/interimaires/", json={
            "prenom": prenom, "nom": nom, "email": f"{prenom}@exemple.fr".lower(), "localisation": ville,
        })
        assert r.status_code == 201, r.text
    assert _noms(client.get("/interimaires/", params={"recherche": "tarbes"})) == ["Hugo Perret"]


def test_recherche_entreprises(client):
    for nom, secteur in (("Boucherie Lafont", "Alimentaire"), ("Garage Moulin", "Automobile")):
        r = client.post("/entreprises-utilisatrices/", json={
            "nom": nom, "secteur": secteur, "email_contact": f"contact@{nom.split()[1].lower()}.fr",
        })
        assert r.status_code == 201, r.text
    trouvees = client.get("/entreprises-utilisatrices/", params={"recherche": "automobile"}).json()
    assert [e["nom"] for e in trouvees] == ["Garage Moulin"]


def test_recherche_missions_par_metier_ou_entreprise(client):
    ids = {}
    for nom in ("Boucherie Lafont", "Garage Moulin"):
        ids[nom] = client.post("/entreprises-utilisatrices/", json={
            "nom": nom, "email_contact": f"{nom.split()[1].lower()}@exemple.fr",
        }).json()["id_entreprise"]
    debut = datetime(2026, 11, 2, 8) + timedelta(0)
    for metier, entreprise in (("Boucher", "Boucherie Lafont"), ("Mécanicien", "Garage Moulin")):
        r = client.post("/missions/", json={
            "id_entreprise": ids[entreprise], "metier": metier, "localisation": "Pau",
            "date_debut": debut.isoformat(), "date_fin": (debut + timedelta(days=4)).isoformat(), "nombre_postes": 1,
        })
        assert r.status_code == 201, r.text

    par_metier = client.get("/missions/", params={"recherche": "mécanicien"}).json()
    par_entreprise = client.get("/missions/", params={"recherche": "lafont"}).json()
    assert [x["metier"] for x in par_metier] == ["Mécanicien"]
    assert [x["metier"] for x in par_entreprise] == ["Boucher"]
    combine = client.get("/missions/", params={"recherche": "pau", "statut": "ajoutee"}).json()
    assert len(combine) == 2
