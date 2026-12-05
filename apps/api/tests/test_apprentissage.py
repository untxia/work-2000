"""L'agent apprend seul des décisions humaines : poids ajustés, une fois par décision, classement toujours explicable."""

from app import models as m
from app.services import apprentissage

DEBUT = "2026-11-02T08:00:00"
FIN = "2026-11-06T17:00:00"


def _entreprise(client, nom="Lafont"):
    return client.post("/entreprises-utilisatrices/", json={"nom": nom, "email_contact": f"rh@{nom}.fr"}).json()


def _mission(client, entreprise, metier="Boucher", ville="Pau", debut=DEBUT, fin=FIN, postes=1):
    return client.post("/missions/", json={
        "id_entreprise": entreprise["id_entreprise"], "metier": metier, "localisation": ville,
        "date_debut": debut, "date_fin": fin, "nombre_postes": postes,
    }).json()


def _interimaire(client, prenom, **extra):
    corps = {"prenom": prenom, "nom": prenom, "email": f"{prenom.lower()}@x.fr", "consentement_contact": True, **extra}
    return client.post("/interimaires/", json=corps).json()["id_interimaire"]


def _proposer(client, mission, iid):
    return client.post(f"/missions/{mission['id_mission']}/affectations", json={"id_interimaire": iid}).json()


def _etat(client):
    return {c["code"]: c for c in client.get("/agent/apprentissage").json()["criteres"]}


def test_sans_rien_appris_les_poids_sont_ceux_de_depart(client):
    etat = client.get("/agent/apprentissage").json()
    assert etat["total"] == 0 and etat["derniere"] is None
    poids = {code: c["poids"] for code, c in _etat(client).items()}
    assert poids["ville"] == 40 and poids["dossier"] == 30 and poids["contact"] == 20 and poids["canal"] == 10
    assert poids["entreprise"] == poids["metier"] == poids["fiable"] == 0


def test_valider_apprend_et_renforce_les_criteres_presents(client):
    entreprise = _entreprise(client)
    iid = _interimaire(client, "Alice", localisation="Pau", canal_prefere="sms")
    a = _proposer(client, _mission(client, entreprise), iid)
    assert client.post(f"/affectations/{a['id_affectation']}/valider").status_code == 200

    etat = client.get("/agent/apprentissage").json()
    assert etat["decisions"] == {"validee": 1} and etat["total"] == 1 and etat["derniere"]
    criteres = _etat(client)
    assert criteres["ville"]["poids"] > 40 and criteres["canal"]["poids"] > 10
    assert criteres["ville"]["observations"] == 1
    # « dossier » n'était pas présent : il ne bouge pas
    assert criteres["dossier"]["poids"] == 30 and criteres["dossier"]["observations"] == 0


def test_refuser_une_proposition_baisse_les_criteres_presents(client):
    entreprise = _entreprise(client)
    iid = _interimaire(client, "Alice", localisation="Pau")
    a = _proposer(client, _mission(client, entreprise), iid)
    client.post(f"/affectations/{a['id_affectation']}/annuler")
    assert client.get("/agent/apprentissage").json()["decisions"] == {"refusee": 1}
    assert _etat(client)["ville"]["poids"] < 40


def test_annuler_une_mission_deja_validee_n_apprend_rien(client):
    entreprise = _entreprise(client)
    iid = _interimaire(client, "Alice", localisation="Pau")
    a = _proposer(client, _mission(client, entreprise), iid)
    client.post(f"/affectations/{a['id_affectation']}/valider")
    client.post(f"/affectations/{a['id_affectation']}/annuler")
    assert client.get("/agent/apprentissage").json()["decisions"] == {"validee": 1}


def test_une_absence_est_apprise_comme_un_mauvais_choix(client):
    entreprise = _entreprise(client)
    iid = _interimaire(client, "Alice", localisation="Pau")
    a = _proposer(client, _mission(client, entreprise), iid)
    client.post(f"/affectations/{a['id_affectation']}/valider")
    client.post(f"/affectations/{a['id_affectation']}/signaler-absence", json={"motif": "Malade", "remplacer": False})
    assert client.get("/agent/apprentissage").json()["decisions"] == {"validee": 1, "absence": 1}


def test_une_decision_n_est_apprise_qu_une_fois(client):
    entreprise = _entreprise(client)
    iid = _interimaire(client, "Alice", localisation="Pau")
    a = _proposer(client, _mission(client, entreprise), iid)
    client.post(f"/affectations/{a['id_affectation']}/valider")
    avant = _etat(client)["ville"]["poids"]
    with client.Session() as db:
        affectation = db.get(m.Affectation, a["id_affectation"])
        assert apprentissage.apprendre(db, affectation, "validee") is False
        db.commit()
    assert _etat(client)["ville"]["poids"] == avant


def test_apprend_de_l_historique_existant_sans_doublon(client):
    entreprise = _entreprise(client)
    iid = _interimaire(client, "Alice", localisation="Pau")
    a = _proposer(client, _mission(client, entreprise), iid)
    client.post(f"/affectations/{a['id_affectation']}/valider")
    # on repart de zéro, puis l'agent rejoue ce qui existe
    assert client.post("/agent/apprentissage/reinitialiser").json()["total"] == 0
    assert _etat(client)["ville"]["poids"] == 40
    assert client.post("/agent/apprentissage/rejouer").json()["decisions"] == {"validee": 1}
    appris = _etat(client)["ville"]["poids"]
    assert appris > 40
    assert client.post("/agent/apprentissage/rejouer").json()["total"] == 1
    assert _etat(client)["ville"]["poids"] == appris


def test_la_reponse_de_l_interimaire_est_apprise(client):
    entreprise = _entreprise(client)
    iid = _interimaire(client, "Alice", localisation="Pau")
    a = _proposer(client, _mission(client, entreprise), iid)
    with client.Session() as db:
        affectation = db.get(m.Affectation, a["id_affectation"])
        affectation.reponse_interimaire = "refuse"
        db.commit()
    client.post("/agent/apprentissage/rejouer")
    assert client.get("/agent/apprentissage").json()["decisions"] == {"reponse_refusee": 1}


def test_l_agent_prefere_ensuite_ceux_qui_sont_deja_venus_chez_l_entreprise(client):
    """Une habitude de l'agence (reprendre les gens déjà venus) devient un critère qui compte, et se lit dans le motif."""
    entreprise = _entreprise(client)
    habitue = _interimaire(client, "Habitue", localisation="Lille")
    nouveau = _interimaire(client, "Nouveau", localisation="Lille")
    # historique : l'habitué a déjà travaillé ici (mission passée validée)
    passee = _mission(client, entreprise, debut="2026-09-01T08:00:00", fin="2026-09-05T17:00:00")
    client.post(f"/affectations/{_proposer(client, passee, habitue)['id_affectation']}/valider")
    # l'agence valide, mission après mission, la reprise de ceux déjà venus chez cette entreprise
    for n in range(8):
        debut, fin = f"2026-10-{2 + n:02d}T08:00:00", f"2026-10-{2 + n:02d}T17:00:00"
        mission = _mission(client, entreprise, debut=debut, fin=fin)
        client.post(f"/affectations/{_proposer(client, mission, habitue)['id_affectation']}/valider")
    assert _etat(client)["entreprise"]["poids"] > 5

    cible = _mission(client, entreprise, debut="2026-12-01T08:00:00", fin="2026-12-04T17:00:00")
    propositions = client.post(f"/missions/{cible['id_mission']}/propositions-automatiques", json={"nombre": 2}).json()
    assert [p["id_interimaire"] for p in propositions] == [habitue, nouveau]
    assert "a déjà travaillé chez cette entreprise" in propositions[0]["motif"]
    assert "chez cette entreprise" not in propositions[1]["motif"]


def test_les_poids_restent_bornes(client):
    entreprise = _entreprise(client)
    iid = _interimaire(client, "Alice", localisation="Pau")
    for n in range(40):
        debut = f"2027-01-{1 + n % 28:02d}T08:00:00"
        fin = f"2027-01-{1 + n % 28:02d}T17:00:00"
        a = _proposer(client, _mission(client, entreprise, debut=debut, fin=fin), iid)
        client.post(f"/affectations/{a['id_affectation']}/annuler")
    poids = [c["poids"] for c in _etat(client).values()]
    assert all(apprentissage.PLANCHER <= p <= apprentissage.PLAFOND for p in poids)


def test_rejouer_et_reinitialiser_sont_reserves_aux_administrateurs(client):
    from app.services import comptes

    with client.Session() as db:
        comptes.creer_utilisateur(db, email="lec@x.fr", nom="Lec", mot_de_passe="motdepasse-long", role="lecteur")
        comptes.creer_utilisateur(db, email="adm@x.fr", nom="Adm", mot_de_passe="motdepasse-long", role="admin")
    jeton = lambda email: client.post(  # noqa: E731
        "/auth/connexion", json={"email": email, "mot_de_passe": "motdepasse-long"}
    ).json()["jeton"]
    lecteur = {"Authorization": f"Bearer {jeton('lec@x.fr')}"}
    admin = {"Authorization": f"Bearer {jeton('adm@x.fr')}"}
    assert client.get("/agent/apprentissage", headers=lecteur).status_code == 200
    assert client.post("/agent/apprentissage/rejouer", headers=lecteur).status_code == 403
    assert client.post("/agent/apprentissage/reinitialiser", headers=lecteur).status_code == 403
    assert client.post("/agent/apprentissage/rejouer", headers=admin).status_code == 200



def test_le_rejeu_n_invente_pas_de_refus_pour_un_creneau_valide_puis_annule(client):
    entreprise = _entreprise(client)
    iid = _interimaire(client, "Alice", localisation="Pau")
    a = _proposer(client, _mission(client, entreprise), iid)
    client.post(f"/affectations/{a['id_affectation']}/valider")
    client.post(f"/affectations/{a['id_affectation']}/annuler")
    client.post("/agent/apprentissage/reinitialiser")
    assert client.post("/agent/apprentissage/rejouer").json()["decisions"] == {}
