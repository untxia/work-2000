"""Planning : indisponibilités, calendrier et modification d'une mission."""

from datetime import datetime, timedelta

import pytest

DEBUT = datetime(2026, 11, 2, 8)
FIN = datetime(2026, 11, 6, 17)


def _interimaire(client, prenom, nom="Test", ville="Pau"):
    r = client.post("/interimaires/", json={
        "prenom": prenom, "nom": nom, "email": f"{prenom}.{nom}@exemple.fr".lower(),
        "localisation": ville, "consentement_contact": True,
    })
    assert r.status_code == 201, r.text
    return r.json()["id_interimaire"]


@pytest.fixture()
def entreprise(client):
    corps = {"nom": "Boucherie Lafont", "email_contact": "rh@lafont.fr", "secteur": "Boucherie"}
    r = client.post("/entreprises-utilisatrices/", json=corps)
    return r.json()["id_entreprise"]


def _mission(client, entreprise, debut=DEBUT, fin=FIN, postes=1, metier="Boucher"):
    r = client.post("/missions/", json={
        "id_entreprise": entreprise, "metier": metier, "localisation": "Pau",
        "date_debut": debut.isoformat(), "date_fin": fin.isoformat(), "nombre_postes": postes,
    })
    assert r.status_code == 201, r.text
    return r.json()["id_mission"]


def _valider(client, id_mission, id_interimaire, **creneau):
    r = client.post(f"/missions/{id_mission}/affectations", json={"id_interimaire": id_interimaire, **creneau})
    assert r.status_code == 201, r.text
    v = client.post(f"/affectations/{r.json()['id_affectation']}/valider")
    assert v.status_code == 200, v.text
    return r.json()["id_affectation"]


def _indisponible(client, id_interimaire, debut=DEBUT, fin=FIN, motif=None):
    r = client.post(f"/interimaires/{id_interimaire}/indisponibilites", json={
        "debut": debut.isoformat(), "fin": fin.isoformat(), "motif": motif,
    })
    assert r.status_code == 201, r.text
    return r.json()["id_indisponibilite"]


# ---- indisponibilités -------------------------------------------------------------------------------


def test_declarer_lister_et_supprimer_une_indisponibilite(client):
    i = _interimaire(client, "Nadia")
    ident = _indisponible(client, i, motif="Congés")
    liste = client.get(f"/interimaires/{i}/indisponibilites").json()
    assert [(x["id_indisponibilite"], x["motif"]) for x in liste] == [(ident, "Congés")]

    assert client.delete(f"/interimaires/{i}/indisponibilites/{ident}").status_code == 204
    assert client.get(f"/interimaires/{i}/indisponibilites").json() == []


def test_periode_incoherente_refusee(client):
    i = _interimaire(client, "Nadia")
    r = client.post(f"/interimaires/{i}/indisponibilites", json={
        "debut": FIN.isoformat(), "fin": DEBUT.isoformat(),
    })
    assert r.status_code == 422


def test_indisponibilite_d_une_autre_personne_introuvable(client):
    a, b = _interimaire(client, "Ana"), _interimaire(client, "Ben")
    ident = _indisponible(client, a)
    assert client.delete(f"/interimaires/{b}/indisponibilites/{ident}").status_code == 404


def test_suppression_de_la_personne_efface_ses_indisponibilites(client):
    i = _interimaire(client, "Nadia")
    _indisponible(client, i, motif="Autre emploi")
    assert client.delete(f"/interimaires/{i}").status_code == 204
    with client.Session() as db:
        from app import models as m

        assert db.query(m.Indisponibilite).count() == 0


# ---- prise en compte par l'agent, les disponibles et les alertes -------------------------------------


def test_l_agent_ne_propose_pas_une_personne_indisponible(client, entreprise):
    libre, indispo = _interimaire(client, "Libre"), _interimaire(client, "Indispo")
    _indisponible(client, indispo, DEBUT + timedelta(days=1), DEBUT + timedelta(days=2))
    id_mission = _mission(client, entreprise, postes=2)

    r = client.post(f"/missions/{id_mission}/propositions-automatiques", json={})
    assert [a["id_interimaire"] for a in r.json()] == [libre]


def test_une_indisponibilite_qui_ne_chevauche_pas_n_exclut_pas(client, entreprise):
    i = _interimaire(client, "Nadia")
    _indisponible(client, i, FIN, FIN + timedelta(days=3))  # commence quand la mission finit
    id_mission = _mission(client, entreprise)
    r = client.post(f"/missions/{id_mission}/propositions-automatiques", json={})
    assert [a["id_interimaire"] for a in r.json()] == [i]


def test_les_indisponibles_ne_sont_pas_dans_les_disponibles(client, entreprise):
    libre, indispo = _interimaire(client, "Libre"), _interimaire(client, "Indispo")
    _indisponible(client, indispo)
    id_mission = _mission(client, entreprise)
    r = client.get(f"/missions/{id_mission}/interimaires-disponibles")
    assert [x["id_interimaire"] for x in r.json()] == [libre]


def test_proposition_manuelle_sur_une_indisponibilite_donne_une_alerte(client, entreprise):
    i = _interimaire(client, "Nadia")
    _indisponible(client, i, motif="Congés")
    id_mission = _mission(client, entreprise)
    r = client.post(f"/missions/{id_mission}/affectations", json={"id_interimaire": i})
    assert r.status_code == 201
    assert any("Indisponible du 02/11/2026 au 06/11/2026 (Congés)" in a for a in r.json()["alertes"])


# ---- calendrier -----------------------------------------------------------------------------------


def test_calendrier_reunit_creneaux_et_indisponibilites(client, entreprise):
    a, b = _interimaire(client, "Ana"), _interimaire(client, "Ben")
    id_mission = _mission(client, entreprise, postes=2)
    id_valide = _valider(client, id_mission, a)
    client.post(f"/missions/{id_mission}/affectations", json={"id_interimaire": b})  # proposée
    _indisponible(client, b, DEBUT + timedelta(days=10), DEBUT + timedelta(days=12))

    r = client.get("/planning/", params={"du": datetime(2026, 11, 1).isoformat(), "au": datetime(2026, 11, 30).isoformat()})
    assert r.status_code == 200
    corps = r.json()
    statuts = {c["id_interimaire"]: c["statut"] for c in corps["creneaux"]}
    assert statuts == {a: "valide", b: "propose"}
    assert corps["creneaux"][0]["interimaire_nom"] == "Ana Test"
    assert corps["creneaux"][0]["entreprise"] == "Boucherie Lafont"
    assert corps["creneaux"][0]["id_entreprise"] == entreprise
    assert corps["creneaux"][0]["secteur"] == "Boucherie"  # le secteur donne la couleur
    assert [x["id_interimaire"] for x in corps["indisponibilites"]] == [b]
    assert id_valide in {c["id_affectation"] for c in corps["creneaux"]}


def test_calendrier_exclut_les_affectations_annulees_et_les_autres_periodes(client, entreprise):
    i = _interimaire(client, "Nadia")
    id_mission = _mission(client, entreprise)
    id_aff = _valider(client, id_mission, i)
    client.post(f"/affectations/{id_aff}/signaler-absence", json={"remplacer": False})

    r = client.get("/planning/", params={"du": datetime(2026, 11, 1).isoformat(), "au": datetime(2026, 11, 30).isoformat()})
    assert r.json()["creneaux"] == []

    _valider(client, _mission(client, entreprise, metier="Autre"), i)
    ailleurs = client.get("/planning/", params={
        "du": datetime(2027, 1, 1).isoformat(), "au": datetime(2027, 1, 8).isoformat(),
    })
    assert ailleurs.json()["creneaux"] == []


def test_calendrier_filtre_par_personne(client, entreprise):
    a, b = _interimaire(client, "Ana"), _interimaire(client, "Ben")
    id_mission = _mission(client, entreprise, postes=2)
    _valider(client, id_mission, a)
    _valider(client, id_mission, b)
    r = client.get("/planning/", params={
        "du": DEBUT.isoformat(), "au": FIN.isoformat(), "id_interimaire": b,
    })
    assert [c["id_interimaire"] for c in r.json()["creneaux"]] == [b]


@pytest.mark.parametrize(
    "du, au",
    [
        (datetime(2026, 11, 10), datetime(2026, 11, 1)),  # fin avant début
        (datetime(2026, 1, 1), datetime(2026, 12, 31)),  # plus de 93 jours
    ],
)
def test_calendrier_refuse_une_periode_incorrecte(client, du, au):
    r = client.get("/planning/", params={"du": du.isoformat(), "au": au.isoformat()})
    assert r.status_code == 422


# ---- modification d'une mission ---------------------------------------------------------------------


def test_decaler_une_mission_deplace_les_creneaux_et_les_echeances(client, entreprise):
    i = _interimaire(client, "Nadia")
    id_mission = _mission(client, entreprise)
    id_aff = _valider(client, id_mission, i)
    avant = {o["type_obligation"]: o["echeance"] for o in client.get("/obligations/").json()}

    nouveau_debut, nouvelle_fin = DEBUT + timedelta(days=14), FIN + timedelta(days=14)
    r = client.patch(f"/missions/{id_mission}", json={
        "date_debut": nouveau_debut.isoformat(), "date_fin": nouvelle_fin.isoformat(),
    })
    assert r.status_code == 200, r.text

    aff = client.get(f"/affectations/{id_aff}").json()
    assert (aff["debut"], aff["fin"]) == (nouveau_debut.isoformat(), nouvelle_fin.isoformat())
    apres = {o["type_obligation"]: o["echeance"] for o in client.get("/obligations/").json()}
    assert apres["dpae"] == nouveau_debut.isoformat()
    assert apres["dpae"] != avant["dpae"]


def test_un_creneau_partiel_ne_peut_pas_sortir_des_nouvelles_dates(client, entreprise):
    i = _interimaire(client, "Nadia")
    id_mission = _mission(client, entreprise)
    client.post(f"/missions/{id_mission}/affectations", json={
        "id_interimaire": i, "debut": DEBUT.isoformat(), "fin": (DEBUT + timedelta(days=1)).isoformat(),
    })
    r = client.patch(f"/missions/{id_mission}", json={
        "date_debut": (DEBUT + timedelta(days=2)).isoformat(), "date_fin": FIN.isoformat(),
    })
    assert r.status_code == 409
    assert "sort des nouvelles dates" in r.json()["detail"]


def test_decaler_sur_un_creneau_deja_pris_est_refuse(client, entreprise):
    i = _interimaire(client, "Nadia")
    premiere = _mission(client, entreprise)
    _valider(client, premiere, i)
    suivante = _mission(client, entreprise, FIN + timedelta(days=7), FIN + timedelta(days=11), metier="Autre")
    _valider(client, suivante, i)

    r = client.patch(f"/missions/{suivante}", json={
        "date_debut": (FIN - timedelta(days=1)).isoformat(), "date_fin": (FIN + timedelta(days=4)).isoformat(),
    })
    assert r.status_code == 409
    assert "déjà pris" in r.json()["detail"]
    # rien n'a bougé
    assert client.get(f"/missions/{suivante}").json()["date_debut"] == (FIN + timedelta(days=7)).isoformat()


def test_les_postes_ne_descendent_pas_sous_le_nombre_de_personnes_validees(client, entreprise):
    a, b = _interimaire(client, "Ana"), _interimaire(client, "Ben")
    id_mission = _mission(client, entreprise, postes=2)
    _valider(client, id_mission, a)
    _valider(client, id_mission, b)
    r = client.patch(f"/missions/{id_mission}", json={"nombre_postes": 1})
    assert r.status_code == 409
    assert client.patch(f"/missions/{id_mission}", json={"nombre_postes": 3}).status_code == 200


def test_une_mission_terminee_ne_se_modifie_plus(client, entreprise):
    id_mission = _mission(client, entreprise)
    assert client.patch(f"/missions/{id_mission}", json={"statut": "finie"}).status_code == 200
    r = client.patch(f"/missions/{id_mission}", json={"metier": "Autre"})
    assert r.status_code == 409


def test_modifier_le_metier_sans_toucher_au_planning(client, entreprise):
    i = _interimaire(client, "Nadia")
    id_mission = _mission(client, entreprise)
    _valider(client, id_mission, i)
    r = client.patch(f"/missions/{id_mission}", json={"metier": "Chef boucher", "localisation": "Tarbes"})
    assert r.status_code == 200
    assert (r.json()["metier"], r.json()["localisation"]) == ("Chef boucher", "Tarbes")


# ---- suppression d'un intérimaire ---------------------------------------------------------------------


def test_suppression_refusee_avec_une_mission_validee_a_venir(client, entreprise):
    i = _interimaire(client, "Nadia")
    debut = datetime.now() + timedelta(days=10)
    id_mission = _mission(client, entreprise, debut, debut + timedelta(days=3))
    id_aff = _valider(client, id_mission, i)

    refus = client.delete(f"/interimaires/{i}")
    assert refus.status_code == 409
    assert "mission validée en cours ou à venir" in refus.json()["detail"]

    # une fois la mission annulée par l'absence, la suppression est possible
    client.post(f"/affectations/{id_aff}/signaler-absence", json={"remplacer": False})
    assert client.delete(f"/interimaires/{i}").status_code == 204


def test_suppression_possible_avec_seulement_des_missions_passees(client, entreprise):
    i = _interimaire(client, "Nadia")
    id_mission = _mission(client, entreprise, datetime(2024, 1, 8, 8), datetime(2024, 1, 12, 17))
    _valider(client, id_mission, i)
    assert client.delete(f"/interimaires/{i}").status_code == 204


def test_la_mission_renvoie_le_secteur_de_son_entreprise(client, entreprise):
    id_mission = _mission(client, entreprise)
    assert client.get(f"/missions/{id_mission}").json()["entreprise_secteur"] == "Boucherie"


def test_un_creneau_garde_sa_pause_et_sa_note(client, entreprise):
    iid = _interimaire(client, "Ana")
    id_mission = _mission(client, entreprise)
    r = client.post(f"/missions/{id_mission}/affectations", json={
        "id_interimaire": iid, "debut": DEBUT.isoformat(), "fin": (DEBUT + timedelta(hours=8)).isoformat(),
        "pause_minutes": 30, "note": "  Apporter ses chaussures de sécurité  ",
    })
    assert r.status_code == 201, r.text
    assert r.json()["pause_minutes"] == 30 and r.json()["note"] == "Apporter ses chaussures de sécurité"


def test_un_creneau_sans_pause_ni_note_a_les_valeurs_par_defaut(client, entreprise):
    iid = _interimaire(client, "Ana")
    r = client.post(f"/missions/{_mission(client, entreprise)}/affectations", json={"id_interimaire": iid})
    assert r.json()["pause_minutes"] == 0 and r.json()["note"] is None


def test_une_pause_aussi_longue_que_le_creneau_est_refusee(client, entreprise):
    iid = _interimaire(client, "Ana")
    r = client.post(f"/missions/{_mission(client, entreprise)}/affectations", json={
        "id_interimaire": iid, "debut": DEBUT.isoformat(), "fin": (DEBUT + timedelta(hours=1)).isoformat(),
        "pause_minutes": 60,
    })
    assert r.status_code == 422 and "pause" in r.json()["detail"]
    id_mission = _mission(client, entreprise)
    trop = client.post(f"/missions/{id_mission}/affectations", json={"id_interimaire": iid, "pause_minutes": 999})
    assert trop.status_code == 422
