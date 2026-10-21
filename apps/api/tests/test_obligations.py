"""DPAE et contrats : échéances calculées, validation humaine, transmission."""

from datetime import datetime

import pytest

from app.services import obligations

# lundi 2 novembre 2026, 8 h : début de mission
DEBUT = datetime(2026, 11, 2, 8, 0)
FIN = datetime(2026, 11, 6, 17, 0)
IBAN = "FR7630006000011234567890189"
NIR = "184127645108946"  # 15 chiffres, clé de contrôle valide pour 1841276451089


@pytest.fixture()
def affectation(client):
    entreprise = client.post("/entreprises-utilisatrices/", json={"nom": "Lafont", "email_contact": "rh@lafont.fr"}).json()
    mission = client.post("/missions/", json={
        "id_entreprise": entreprise["id_entreprise"], "metier": "Boucher", "localisation": "Pau",
        "date_debut": DEBUT.isoformat(), "date_fin": FIN.isoformat(),
    }).json()
    interim = client.post("/interimaires/", json={
        "prenom": "Marc", "nom": "Lacaze", "email": "marc@exemple.fr", "numero_secu": NIR,
    })
    assert interim.status_code == 201, interim.text
    a = client.post(f"/missions/{mission['id_mission']}/affectations",
                    json={"id_interimaire": interim.json()["id_interimaire"]}).json()
    return {"id": a["id_affectation"], "interimaire": interim.json()["id_interimaire"], "mission": mission}


def _lister(client, **params):
    return client.get("/obligations/", params=params).json()


def test_jours_ouvrables_sautent_le_week_end():
    vendredi = datetime(2026, 11, 6, 9, 0)
    assert obligations.jours_ouvrables_apres(vendredi, 2) == datetime(2026, 11, 10, 23, 59, 59)  # mardi
    lundi = datetime(2026, 11, 2, 8, 0)
    assert obligations.jours_ouvrables_apres(lundi, 2) == datetime(2026, 11, 4, 23, 59, 59)  # mercredi


def test_rien_avant_la_validation_de_l_affectation(client, affectation):
    assert _lister(client) == []


def test_la_validation_cree_les_trois_formalites_avec_leur_echeance(client, affectation):
    client.post(f"/affectations/{affectation['id']}/valider")
    par_type = {o["type_obligation"]: o for o in _lister(client)}
    assert set(par_type) == {"dpae", "contrat_mission", "contrat_mise_a_disposition"}
    assert par_type["dpae"]["echeance"] == DEBUT.isoformat()
    assert par_type["contrat_mission"]["echeance"] == "2026-11-04T23:59:59"
    assert all(o["statut"] == "a_faire" for o in par_type.values())
    assert par_type["dpae"]["interimaire_nom"] == "Marc Lacaze"
    assert par_type["dpae"]["entreprise_nom"] == "Lafont"
    # triées par échéance : la DPAE (début de mission) passe avant les contrats
    assert _lister(client)[0]["type_obligation"] == "dpae"


def test_delai_en_retard_bientot_ou_dans_les_delais(client, affectation):
    client.post(f"/affectations/{affectation['id']}/valider")
    assert {o["delai"] for o in _lister(client)} <= {"en_retard", "bientot", "dans_les_delais"}

    from app import models as m
    with client.Session() as db:
        dpae = db.query(m.ObligationContrat).filter_by(type_obligation="dpae").one()
        contrat = db.query(m.ObligationContrat).filter_by(type_obligation="contrat_mission").one()
        # dates fixes : le résultat ne dépend pas du jour où le test tourne
        assert obligations.delai(dpae, datetime(2026, 10, 20)) == "dans_les_delais"
        assert obligations.delai(dpae, datetime(2026, 11, 1, 8, 0)) == "bientot"  # moins de 2 jours avant
        assert obligations.delai(dpae, datetime(2026, 11, 2, 9, 0)) == "en_retard"  # le début est passé
        assert obligations.delai(contrat, datetime(2026, 11, 5)) == "en_retard"
        dpae.statut = "transmis"
        assert obligations.delai(dpae, datetime(2030, 1, 1)) == "traite"


def test_validation_humaine_puis_transmission(client, affectation):
    client.post(f"/affectations/{affectation['id']}/valider")
    contrat = next(o for o in _lister(client) if o["type_obligation"] == "contrat_mission")
    oid = contrat["id_obligation"]

    # on ne peut pas transmettre avant d'avoir validé
    assert client.post(f"/obligations/{oid}/transmettre", json={}).status_code == 409

    v = client.post(f"/obligations/{oid}/valider").json()
    assert v["statut"] == "valide" and v["valide_par"] and v["valide_le"]
    assert client.post(f"/obligations/{oid}/valider").status_code == 409

    t = client.post(f"/obligations/{oid}/transmettre", json={"reference": "CM-2026-014"}).json()
    assert t["statut"] == "transmis" and t["reference"] == "CM-2026-014" and t["delai"] == "traite"


def test_dpae_refusee_sans_numero_de_securite_sociale(client, affectation):
    from app import models as m
    client.post(f"/affectations/{affectation['id']}/valider")
    client.patch(f"/interimaires/{affectation['interimaire']}", json={"numero_secu": None})
    dpae = next(o for o in _lister(client) if o["type_obligation"] == "dpae")
    r = client.post(f"/obligations/{dpae['id_obligation']}/valider")
    assert r.status_code == 409 and "numéro de sécurité sociale" in r.json()["detail"]
    with client.Session() as db:
        assert db.get(m.Interimaire, affectation["interimaire"]).numero_secu is None


def test_filtre_par_statut(client, affectation):
    client.post(f"/affectations/{affectation['id']}/valider")
    assert len(_lister(client, statut="a_faire")) == 3
    assert _lister(client, statut="transmis") == []
    assert client.get("/obligations/", params={"statut": "nimporte"}).status_code == 422


def test_annuler_l_affectation_annule_les_formalites_non_transmises(client, affectation):
    client.post(f"/affectations/{affectation['id']}/valider")
    contrat = next(o for o in _lister(client) if o["type_obligation"] == "contrat_mission")
    client.post(f"/obligations/{contrat['id_obligation']}/valider")
    client.post(f"/obligations/{contrat['id_obligation']}/transmettre", json={})

    client.post(f"/affectations/{affectation['id']}/annuler")
    statuts = {o["type_obligation"]: o["statut"] for o in _lister(client)}
    assert statuts == {"dpae": "annule", "contrat_mission": "transmis", "contrat_mise_a_disposition": "annule"}


def test_annuler_la_mission_annule_les_formalites(client, affectation):
    client.post(f"/affectations/{affectation['id']}/valider")
    client.patch(f"/missions/{affectation['mission']['id_mission']}", json={"statut": "annulee"})
    assert {o["statut"] for o in _lister(client)} == {"annule"}


def test_la_validation_de_l_affectation_est_idempotente(client, affectation):
    client.post(f"/affectations/{affectation['id']}/valider")
    assert client.post(f"/affectations/{affectation['id']}/valider").status_code == 409
    assert len(_lister(client)) == 3


def test_la_formalite_renvoie_la_mission_pour_le_lien(client, affectation):
    client.post(f"/affectations/{affectation['id']}/valider")
    assert {o["id_mission"] for o in _lister(client)} == {affectation["mission"]["id_mission"]}


def test_valider_plusieurs_formalites_d_un_clic(client, affectation):
    client.post(f"/affectations/{affectation['id']}/valider")
    ids = [o["id_obligation"] for o in _lister(client)]
    assert len(ids) == 3

    r = client.post("/obligations/valider-lot", json={"ids": ids + [ids[0], 999]})  # un doublon et un inconnu
    assert r.status_code == 200
    corps = r.json()
    assert {o["id_obligation"] for o in corps["validees"]} == set(ids)
    assert all(o["statut"] == "valide" for o in corps["validees"])
    assert [x["id_obligation"] for x in corps["refusees"]] == [999]

    # déjà validées : rien ne change, chacune est refusée avec sa raison
    de_nouveau = client.post("/obligations/valider-lot", json={"ids": ids}).json()
    assert de_nouveau["validees"] == []
    assert len(de_nouveau["refusees"]) == 3 and all("déjà" in x["raison"] for x in de_nouveau["refusees"])


def test_en_lot_une_dpae_impossible_ne_bloque_pas_les_autres(client, affectation):
    sans_secu = client.post("/interimaires/", json={"prenom": "Paul", "nom": "Girard", "email": "paul@exemple.fr"}).json()
    mission = client.post("/missions/", json={
        "id_entreprise": affectation["mission"]["id_entreprise"], "metier": "Boucher", "localisation": "Pau",
        "date_debut": DEBUT.isoformat(), "date_fin": FIN.isoformat(),
    }).json()
    autre = client.post(
        f"/missions/{mission['id_mission']}/affectations", json={"id_interimaire": sans_secu["id_interimaire"]}
    ).json()
    client.post(f"/affectations/{affectation['id']}/valider")
    client.post(f"/affectations/{autre['id_affectation']}/valider")
    toutes = _lister(client)
    assert len(toutes) == 6

    corps = client.post("/obligations/valider-lot", json={"ids": [o["id_obligation"] for o in toutes]}).json()
    assert len(corps["validees"]) == 5
    assert len(corps["refusees"]) == 1 and "numéro de sécurité sociale" in corps["refusees"][0]["raison"]


def test_valider_en_lot_exige_au_moins_une_formalite(client):
    assert client.post("/obligations/valider-lot", json={"ids": []}).status_code == 422
