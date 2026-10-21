"""Missions et planning : proposition, validation humaine, chevauchements."""

import pytest

DEBUT = "2026-11-02T08:00:00"
FIN = "2026-11-06T17:00:00"


@pytest.fixture()
def planning(client, monde):
    eid = monde["entreprise"]["id_entreprise"]
    mission = client.post("/missions/", json={
        "id_entreprise": eid, "id_perimetre": monde["perimetre"]["id_perimetre"],
        "metier": "Boucher", "localisation": "Pau", "date_debut": DEBUT, "date_fin": FIN,
    })
    assert mission.status_code == 201, mission.text
    interim = client.post("/interimaires/", json={
        "prenom": "Paul", "nom": "Girard", "email": "paul@exemple.fr", "consentement_contact": True,
    }).json()
    return {"mission": mission.json(), "interim": interim, "entreprise": monde["entreprise"]}


def proposer(client, planning, **extra):
    return client.post(
        f"/missions/{planning['mission']['id_mission']}/affectations",
        json={"id_interimaire": planning["interim"]["id_interimaire"], **extra},
    )


def test_mission_valide_ses_donnees(client, monde):
    base = {"id_entreprise": monde["entreprise"]["id_entreprise"], "metier": "X", "localisation": "Pau"}
    r = client.post("/missions/", json={**base, "date_debut": FIN, "date_fin": DEBUT})
    assert r.status_code == 422
    r = client.post("/missions/", json={**base, "id_entreprise": 999, "date_debut": DEBUT, "date_fin": FIN})
    assert r.status_code == 404
    r = client.post("/missions/", json={**base, "date_debut": DEBUT, "date_fin": FIN, "nombre_postes": 0})
    assert r.status_code == 422


def test_proposition_puis_validation_humaine(client, planning):
    r = proposer(client, planning, origine="agent")
    assert r.status_code == 201, r.text
    a = r.json()
    assert a["statut"] == "propose" and a["origine"] == "agent"
    assert a["debut"] == DEBUT and a["fin"] == FIN  # créneau par défaut = toute la mission

    # une proposition n'occupe pas encore le planning, mais elle y figure
    iid = planning["interim"]["id_interimaire"]
    (item,) = client.get(f"/interimaires/{iid}/planning").json()
    assert item["statut"] == "propose" and item["entreprise"] == "Boucherie Martin"

    v = client.post(f"/affectations/{a['id_affectation']}/valider")
    assert v.status_code == 200, v.text
    assert v.json()["statut"] == "valide" and v.json()["valide_le"]
    # le dossier est vide : l'alerte remonte sans bloquer
    assert "Donnée manquante : RIB" in v.json()["alertes"]
    assert client.post(f"/affectations/{a['id_affectation']}/valider").status_code == 409


def test_validation_met_a_jour_le_dernier_contact(client, planning):
    from app import models as m
    iid = planning["interim"]["id_interimaire"]
    avant = client.Session().get(m.Interimaire, iid).date_dernier_contact
    a = proposer(client, planning).json()
    client.post(f"/affectations/{a['id_affectation']}/valider")
    assert client.Session().get(m.Interimaire, iid).date_dernier_contact >= avant


def test_un_interimaire_ne_peut_pas_etre_valide_sur_deux_creneaux_qui_se_chevauchent(client, planning, monde):
    autre = client.post("/missions/", json={
        "id_entreprise": monde["entreprise"]["id_entreprise"], "metier": "Boucher", "localisation": "Pau",
        "date_debut": "2026-11-05T08:00:00", "date_fin": "2026-11-09T17:00:00",
    }).json()
    a1 = proposer(client, planning).json()
    a2 = client.post(f"/missions/{autre['id_mission']}/affectations",
                     json={"id_interimaire": planning["interim"]["id_interimaire"]}).json()
    assert client.post(f"/affectations/{a1['id_affectation']}/valider").status_code == 200
    r = client.post(f"/affectations/{a2['id_affectation']}/valider")
    assert r.status_code == 409
    assert "déjà pris" in r.json()["detail"]
    # annuler le premier libère le créneau
    client.post(f"/affectations/{a1['id_affectation']}/annuler")
    assert client.post(f"/affectations/{a2['id_affectation']}/valider").status_code == 200


def test_creneau_hors_mission_ou_incoherent_refuse(client, planning):
    assert proposer(client, planning, debut="2026-10-01T08:00:00").status_code == 422
    assert proposer(client, planning, debut="2026-11-03T08:00:00", fin="2026-11-03T08:00:00").status_code == 422


def test_doublon_de_proposition_refuse(client, planning):
    assert proposer(client, planning).status_code == 201
    assert proposer(client, planning).status_code == 409


def test_postes_limites(client, planning):
    second = client.post("/interimaires/", json={
        "prenom": "Léa", "nom": "Roux", "email": "lea@exemple.fr"}).json()
    a1 = proposer(client, planning).json()
    a2 = client.post(f"/missions/{planning['mission']['id_mission']}/affectations",
                     json={"id_interimaire": second["id_interimaire"]}).json()
    assert client.post(f"/affectations/{a1['id_affectation']}/valider").status_code == 200
    r = client.post(f"/affectations/{a2['id_affectation']}/valider")
    assert r.status_code == 409 and "postes" in r.json()["detail"]


def test_interimaires_disponibles_exclut_les_occupes(client, planning):
    mid = planning["mission"]["id_mission"]
    assert [d["id_interimaire"] for d in client.get(f"/missions/{mid}/interimaires-disponibles").json()] == [
        planning["interim"]["id_interimaire"]]
    a = proposer(client, planning).json()
    client.post(f"/affectations/{a['id_affectation']}/valider")
    assert client.get(f"/missions/{mid}/interimaires-disponibles").json() == []


def test_statuts_de_mission_et_annulation_en_cascade(client, planning):
    mid = planning["mission"]["id_mission"]
    a = proposer(client, planning).json()
    client.post(f"/affectations/{a['id_affectation']}/valider")

    assert client.patch(f"/missions/{mid}", json={"statut": "annulee"}).status_code == 200
    assert client.get(f"/affectations/{a['id_affectation']}").json()["statut"] == "annule"
    # une mission annulée ne revient pas en arrière et n'accepte plus d'affectation
    assert client.patch(f"/missions/{mid}", json={"statut": "ajoutee"}).status_code == 409
    assert proposer(client, planning).status_code == 409


def test_mission_finie_ne_peut_plus_etre_annulee(client, planning):
    mid = planning["mission"]["id_mission"]
    assert client.patch(f"/missions/{mid}", json={"statut": "finie"}).status_code == 200
    assert client.patch(f"/missions/{mid}", json={"statut": "annulee"}).status_code == 409


def test_filtre_par_statut(client, planning):
    assert len(client.get("/missions/", params={"statut": "ajoutee"}).json()) == 1
    assert client.get("/missions/", params={"statut": "finie"}).json() == []
    assert client.get("/missions/", params={"statut": "n_importe"}).status_code == 422


def test_modifier_dates_incoherentes_refuse(client, planning):
    mid = planning["mission"]["id_mission"]
    r = client.patch(f"/missions/{mid}", json={"date_fin": "2026-10-01T00:00:00"})
    assert r.status_code == 422


def test_interimaire_supprime_ne_peut_plus_etre_propose(client, planning):
    iid = planning["interim"]["id_interimaire"]
    client.delete(f"/interimaires/{iid}")
    assert proposer(client, planning).status_code == 404


def test_noms_et_alertes_pour_l_affichage(client, planning):
    mission = client.get(f"/missions/{planning['mission']['id_mission']}").json()
    assert mission["entreprise_nom"] == "Boucherie Martin"
    a = proposer(client, planning, origine="agent").json()
    assert a["interimaire_nom"] == "Paul Girard"
    assert a["mission_metier"] == "Boucher"
    assert a["entreprise_nom"] == "Boucherie Martin"
    assert "Donnée manquante : RIB" in a["alertes"]


def test_liste_des_propositions_a_valider(client, planning):
    a = proposer(client, planning, origine="agent").json()
    (en_attente,) = client.get("/affectations/", params={"statut": "propose"}).json()
    assert en_attente["id_affectation"] == a["id_affectation"]
    assert en_attente["origine"] == "agent"

    client.post(f"/affectations/{a['id_affectation']}/valider")
    assert client.get("/affectations/", params={"statut": "propose"}).json() == []
    assert len(client.get("/affectations/", params={"statut": "valide"}).json()) == 1
    assert client.get("/affectations/", params={"statut": "nimporte"}).status_code == 422


def test_un_interimaire_deja_propose_n_est_plus_disponible_pour_la_mission(client, planning):
    mid = planning["mission"]["id_mission"]
    a = proposer(client, planning).json()
    assert client.get(f"/missions/{mid}/interimaires-disponibles").json() == []

    client.post(f"/affectations/{a['id_affectation']}/annuler")  # annulé : de nouveau proposable
    assert len(client.get(f"/missions/{mid}/interimaires-disponibles").json()) == 1


def test_alertes_en_libelles_lisibles(client, planning):
    a = proposer(client, planning).json()
    assert "Pièce manquante : pièce d'identité" in a["alertes"]
    assert "Donnée manquante : numéro de sécurité sociale" in a["alertes"]
    assert not any("piece_identite" in texte or "numero_secu" in texte for texte in a["alertes"])


def test_valider_plusieurs_propositions_d_un_clic(client, planning, monde):
    autre_interim = client.post("/interimaires/", json={
        "prenom": "Léa", "nom": "Roux", "email": "lea@exemple.fr", "consentement_contact": True,
    }).json()
    mission = planning["mission"]["id_mission"]
    a1 = proposer(client, planning).json()
    a2 = client.post(f"/missions/{mission}/affectations", json={"id_interimaire": autre_interim["id_interimaire"]}).json()
    client.patch(f"/missions/{mission}", json={"nombre_postes": 2})

    r = client.post("/affectations/valider-lot", json={"ids": [a1["id_affectation"], a2["id_affectation"], 999]})
    assert r.status_code == 200, r.text
    corps = r.json()
    assert {a["id_affectation"] for a in corps["validees"]} == {a1["id_affectation"], a2["id_affectation"]}
    assert all(a["statut"] == "valide" for a in corps["validees"])
    assert [x["id_affectation"] for x in corps["refusees"]] == [999]


def test_en_lot_chaque_proposition_est_jugee_seule(client, planning, monde):
    # Même personne sur deux missions qui se chevauchent : la première passe, la seconde est refusée avec sa raison.
    autre = client.post("/missions/", json={
        "id_entreprise": monde["entreprise"]["id_entreprise"], "metier": "Boucher", "localisation": "Pau",
        "date_debut": "2026-11-05T08:00:00", "date_fin": "2026-11-09T17:00:00",
    }).json()
    a1 = proposer(client, planning).json()
    a2 = client.post(f"/missions/{autre['id_mission']}/affectations",
                     json={"id_interimaire": planning["interim"]["id_interimaire"]}).json()

    corps = client.post("/affectations/valider-lot", json={"ids": [a1["id_affectation"], a2["id_affectation"]]}).json()
    assert [a["id_affectation"] for a in corps["validees"]] == [a1["id_affectation"]]
    assert len(corps["refusees"]) == 1 and "déjà pris" in corps["refusees"][0]["raison"]

    # déjà validée : refusée, sans rien changer
    de_nouveau = client.post("/affectations/valider-lot", json={"ids": [a1["id_affectation"]]}).json()
    assert de_nouveau["validees"] == [] and "déjà" in de_nouveau["refusees"][0]["raison"]


def test_valider_en_lot_exige_au_moins_une_proposition(client):
    assert client.post("/affectations/valider-lot", json={"ids": []}).status_code == 422
