"""Veille de l'agent : il repère dossiers, formalités, RGPD et planning à traiter, et apprend de vos retours."""

from datetime import datetime, timedelta

from app import models as m

IBAN = "FR7630006000011234567890189"
NIR = "184127645108946"


def _iso(d: datetime) -> str:
    return d.replace(microsecond=0).isoformat()


def _entreprise(client):
    return client.post("/entreprises-utilisatrices/", json={"nom": "Lafont", "email_contact": "rh@lafont.fr"}).json()


def _interimaire(client, prenom, **extra):
    corps = {"prenom": prenom, "nom": "Test", "email": f"{prenom.lower()}@x.fr", "consentement_contact": True, **extra}
    return client.post("/interimaires/", json=corps).json()["id_interimaire"]


def _dossier_complet(client, iid):
    client.patch(f"/interimaires/{iid}", json={"rib": IBAN, "numero_secu": NIR})
    for t in ("piece_identite", "justificatif_rib", "attestation_secu"):
        client.post(f"/interimaires/{iid}/documents", json={"type_document": t})


def _mission(client, entreprise, debut, duree=timedelta(hours=8), postes=1):
    return client.post(
        "/missions/",
        json={
            "id_entreprise": entreprise["id_entreprise"],
            "metier": "Cariste",
            "localisation": "Pau",
            "date_debut": _iso(debut),
            "date_fin": _iso(debut + duree),
            "nombre_postes": postes,
        },
    ).json()


def _valider(client, mission, iid, debut=None, duree=timedelta(hours=8)):
    corps = {"id_interimaire": iid}
    if debut:
        corps |= {"debut": _iso(debut), "fin": _iso(debut + duree)}
    a = client.post(f"/missions/{mission['id_mission']}/affectations", json=corps).json()
    r = client.post(f"/affectations/{a['id_affectation']}/valider")
    assert r.status_code == 200, r.text
    return a


def _constats(client, type_=None):
    corps = client.get("/agent/vigilance").json()
    return [c for c in corps["constats"] if type_ is None or c["type"] == type_]


def test_rien_a_signaler_sur_une_base_vide(client):
    corps = client.get("/agent/vigilance").json()
    assert corps["constats"] == [] and corps["importants"] == 0
    assert corps["par_categorie"] == {"dossiers": 0, "contrats": 0, "rgpd": 0, "planning": 0}


def test_repere_un_dossier_incomplet_avant_une_mission(client):
    demain = datetime.now() + timedelta(days=1)
    iid = _interimaire(client, "Ana")
    _valider(client, _mission(client, _entreprise(client), demain), iid)
    (c,) = _constats(client, "dossier_avant_mission")
    assert c["cible"] == "interimaire" and c["id_cible"] == iid and c["categorie"] == "dossiers"
    assert "RIB" in c["detail"] and c["important"] is True
    assert c["action"]
    # une mission demain : plus urgent qu'un simple dossier incomplet
    assert c["score"] > 75


def test_repere_les_formalites_en_retard_et_la_dpae_bloquee(client):
    # mission commencée il y a 5 jours : DPAE et contrats sont en retard
    debut = datetime.now() - timedelta(days=5)
    iid = _interimaire(client, "Ana")
    _valider(client, _mission(client, _entreprise(client), debut, duree=timedelta(days=10)), iid)
    # pas de numéro de sécu : la DPAE ne peut pas partir
    (dpae,) = _constats(client, "dpae_bloquee")
    assert "DPAE" in dpae["detail"]
    retards = _constats(client, "formalite_en_retard")
    assert {c["detail"].split(" pour ")[0] for c in retards} == {"Contrat de mission", "Contrat de mise à disposition"}
    assert retards[0]["score"] >= 90


def test_repere_une_piece_qui_expire_bientot(client):
    iid = _interimaire(client, "Ana")
    _dossier_complet(client, iid)
    dans_dix_jours = _iso(datetime.now() + timedelta(days=10))
    client.post(
        f"/interimaires/{iid}/documents", json={"type_document": "permis_conduire", "date_expiration": dans_dix_jours}
    )
    (c,) = _constats(client, "piece_expire_bientot")
    assert "Permis de conduire expire le" in c["detail"]


def test_repere_une_absence_sur_une_mission_validee(client):
    debut = datetime.now() + timedelta(days=3)
    iid = _interimaire(client, "Ana")
    _dossier_complet(client, iid)
    mission = _mission(client, _entreprise(client), debut)
    _valider(client, mission, iid)
    with client.Session() as db:
        db.add(
            m.Indisponibilite(
                id_interimaire=iid, debut=debut - timedelta(days=1), fin=debut + timedelta(days=2), motif="Congés"
            )
        )
        db.commit()
    (c,) = _constats(client, "absence_sur_mission")
    assert c["cible"] == "mission" and c["id_cible"] == mission["id_mission"] and "Congés" in c["detail"]


def test_repere_une_mission_qui_commence_sans_tout_son_monde(client):
    _mission(client, _entreprise(client), datetime.now() + timedelta(days=1), postes=2)
    (c,) = _constats(client, "mission_non_pourvue")
    assert "2 poste(s) sur 2" in c["detail"] and c["important"] is True


def test_repere_un_repos_de_11_heures_non_respecte(client):
    entreprise = _entreprise(client)
    iid = _interimaire(client, "Ana")
    _dossier_complet(client, iid)
    soir = (datetime.now() + timedelta(days=5)).replace(hour=14, minute=0, second=0)
    mission = _mission(client, entreprise, soir, duree=timedelta(days=1, hours=10))
    _valider(client, mission, iid, debut=soir, duree=timedelta(hours=8))  # 14 h → 22 h
    _valider(
        client, mission, iid, debut=soir + timedelta(hours=14), duree=timedelta(hours=8)
    )  # lendemain 4 h : 6 h de repos
    (c,) = _constats(client, "repos_insuffisant")
    assert "6 h de repos" in c["detail"]


def test_repere_le_rgpd_a_prevenir(client):
    iid = _interimaire(client, "Ancien")
    with client.Session() as db:
        db.get(m.Interimaire, iid).date_dernier_contact = datetime.now() - timedelta(days=800)
        db.commit()
    (c,) = _constats(client, "rgpd_a_prevenir")
    assert c["categorie"] == "rgpd" and c["id_cible"] == iid


def test_pas_pertinent_masque_le_constat_et_baisse_ce_type(client):
    _mission(client, _entreprise(client), datetime.now() + timedelta(days=4))
    (c,) = _constats(client, "mission_non_pourvue")
    r = client.post("/agent/vigilance/avis", json={"cle": c["cle"], "type": c["type"], "avis": "inutile"})
    assert r.status_code == 204
    assert _constats(client, "mission_non_pourvue") == []
    with client.Session() as db:
        assert db.get(m.AgentPoids, "vigilance.mission_non_pourvue").poids < 0


def test_utile_fait_monter_ce_type_de_constat(client):
    _mission(client, _entreprise(client), datetime.now() + timedelta(days=4))
    (avant,) = _constats(client, "mission_non_pourvue")
    for _ in range(3):
        client.post("/agent/vigilance/avis", json={"cle": avant["cle"], "type": avant["type"], "avis": "utile"})
    (apres,) = _constats(client, "mission_non_pourvue")
    assert apres["score"] > avant["score"]


def test_un_avis_sur_un_type_inconnu_est_refuse(client):
    r = client.post("/agent/vigilance/avis", json={"cle": "x", "type": "inconnu", "avis": "utile"})
    assert r.status_code == 422


def test_tout_oublier_efface_aussi_les_avis(client):
    _mission(client, _entreprise(client), datetime.now() + timedelta(days=4))
    (c,) = _constats(client, "mission_non_pourvue")
    client.post("/agent/vigilance/avis", json={"cle": c["cle"], "type": c["type"], "avis": "inutile"})
    client.post("/agent/apprentissage/reinitialiser")
    assert len(_constats(client, "mission_non_pourvue")) == 1
