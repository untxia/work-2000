"""Agent de proposition : classement explicable, jamais de validation automatique."""

from datetime import datetime, timedelta

import pytest

from app import models as m
from app.config import settings

DEBUT = "2026-11-02T08:00:00"
FIN = "2026-11-06T17:00:00"
IBAN = "FR7630006000011234567890189"
NIR = "184127645108946"


@pytest.fixture()
def mission(client):
    entreprise = client.post("/entreprises-utilisatrices/", json={"nom": "Lafont", "email_contact": "rh@lafont.fr"}).json()
    return client.post("/missions/", json={
        "id_entreprise": entreprise["id_entreprise"], "metier": "Boucher", "localisation": "Pau",
        "date_debut": DEBUT, "date_fin": FIN, "nombre_postes": 2,
    }).json()


def _interimaire(client, prenom, email, **extra):
    corps = {"prenom": prenom, "nom": prenom, "email": email, "consentement_contact": True, **extra}
    r = client.post("/interimaires/", json=corps)
    assert r.status_code == 201, r.text
    return r.json()["id_interimaire"]


def _proposer(client, mission, **corps):
    return client.post(f"/missions/{mission['id_mission']}/propositions-automatiques", json=corps)


def _dossier_complet(client, iid):
    client.patch(f"/interimaires/{iid}", json={"rib": IBAN, "numero_secu": NIR})
    for t in ("piece_identite", "justificatif_rib", "attestation_secu"):
        client.post(f"/interimaires/{iid}/documents", json={"type_document": t})


def test_propose_les_meilleurs_pour_les_postes_a_pourvoir(client, mission):
    parfait = _interimaire(client, "Alice", "a@x.fr", localisation="Pau", canal_prefere="sms")
    _dossier_complet(client, parfait)
    moyen = _interimaire(client, "Bruno", "b@x.fr", localisation="Pau")
    _interimaire(client, "Carla", "c@x.fr", localisation="Lille")

    r = _proposer(client, mission)
    assert r.status_code == 201
    propositions = r.json()
    assert [p["id_interimaire"] for p in propositions] == [parfait, moyen]  # 2 postes, du meilleur au moins bon
    assert all(p["statut"] == "propose" and p["origine"] == "agent" for p in propositions)

    motif = propositions[0]["motif"]
    assert "100 points" in motif and "habite Pau" in motif and "dossier complet" in motif
    assert "canal habituel connu" in motif


def test_ne_valide_jamais_rien(client, mission):
    _interimaire(client, "Alice", "a@x.fr", localisation="Pau")
    _proposer(client, mission)
    assert client.get("/affectations/", params={"statut": "valide"}).json() == []
    assert len(client.get("/affectations/", params={"statut": "propose"}).json()) == 1


def test_n_ecarte_pas_la_personne_sans_consentement_mais_ne_la_propose_pas(client, mission):
    _interimaire(client, "Sans", "s@x.fr", consentement_contact=False, localisation="Pau")
    assert _proposer(client, mission).json() == []


def test_exclut_les_occupes_et_ceux_deja_proposes(client, mission):
    libre = _interimaire(client, "Libre", "l@x.fr")
    pris = _interimaire(client, "Pris", "p@x.fr")
    autre = client.post("/missions/", json={
        "id_entreprise": mission["id_entreprise"], "metier": "X", "localisation": "Pau",
        "date_debut": "2026-11-03T08:00:00", "date_fin": "2026-11-05T17:00:00",
    }).json()
    a = client.post(f"/missions/{autre['id_mission']}/affectations", json={"id_interimaire": pris}).json()
    client.post(f"/affectations/{a['id_affectation']}/valider")

    ids = [p["id_interimaire"] for p in _proposer(client, mission).json()]
    assert ids == [libre]
    # un second appel ne repropose pas ceux qui le sont déjà, et le seul poste restant est pourvu par une proposition
    assert _proposer(client, mission).json() == []


def test_nombre_limite_les_propositions(client, mission):
    for i in range(3):
        _interimaire(client, f"P{i}", f"p{i}@x.fr")
    assert len(_proposer(client, mission, nombre=1).json()) == 1


def test_pas_de_proposition_sur_une_mission_terminee(client, mission):
    _interimaire(client, "Alice", "a@x.fr")
    client.patch(f"/missions/{mission['id_mission']}", json={"statut": "finie"})
    assert _proposer(client, mission).json() == []


def test_contact_recent_donne_des_points(client, mission):
    ancien = _interimaire(client, "Ancien", "an@x.fr")
    recent = _interimaire(client, "Recent", "re@x.fr")
    with client.Session() as db:
        db.get(m.Interimaire, ancien).date_dernier_contact = datetime.now() - timedelta(days=400)
        db.commit()
    ids = [p["id_interimaire"] for p in _proposer(client, mission).json()]
    assert ids == [recent, ancien]


def test_proposition_automatique_a_la_creation_si_activee(client, mission):
    _interimaire(client, "Alice", "a@x.fr", localisation="Pau")
    object.__setattr__(settings, "agent_proposition_auto", True)
    try:
        cree = client.post("/missions/", json={
            "id_entreprise": mission["id_entreprise"], "metier": "Boucher", "localisation": "Pau",
            "date_debut": "2026-12-01T08:00:00", "date_fin": "2026-12-04T17:00:00",
        }).json()
    finally:
        object.__setattr__(settings, "agent_proposition_auto", False)
    (proposition,) = client.get(f"/missions/{cree['id_mission']}/affectations").json()
    assert proposition["origine"] == "agent" and proposition["statut"] == "propose"
    assert "Proposé par l'agent" in proposition["motif"]


def test_mission_inconnue(client):
    assert client.post("/missions/999/propositions-automatiques", json={}).status_code == 404


# ---- annonce de mission et remplacement en cas d'absence (schéma du 12 octobre, version 2) ----


def test_annonce_prepare_un_message_par_personne_a_valider(client, mission):
    alice = _interimaire(client, "Alice", "a@x.fr", localisation="Pau")
    bruno = _interimaire(client, "Bruno", "b@x.fr")
    r = client.post(f"/missions/{mission['id_mission']}/annonce", json={})
    assert r.status_code == 201 and r.json()["nombre"] == 2

    messages = client.get("/messages/", params={"statut": "a_valider"}).json()
    assert {x["destinataire_id"] for x in messages} == {alice, bruno}
    assert all(x["template_id"] == "annonce_mission" and x["statut"] == "a_valider" for x in messages)
    texte = next(x for x in messages if x["destinataire_id"] == alice)
    assert "Une mission de Boucher est disponible chez Lafont à Pau" in texte["contenu"]
    assert texte["objet"] == "Mission disponible : Boucher"


def test_annonce_n_annonce_pas_deux_fois_la_meme_personne(client, mission):
    _interimaire(client, "Alice", "a@x.fr")
    mid = mission["id_mission"]
    assert client.post(f"/missions/{mid}/annonce", json={}).json()["nombre"] == 1
    assert client.post(f"/missions/{mid}/annonce", json={}).json()["nombre"] == 0


def test_annonce_respecte_le_nombre_et_ignore_ceux_sans_consentement(client, mission):
    for i in range(3):
        _interimaire(client, f"P{i}", f"p{i}@x.fr")
    _interimaire(client, "Sans", "s@x.fr", consentement_contact=False)
    assert client.post(f"/missions/{mission['id_mission']}/annonce", json={"nombre": 2}).json()["nombre"] == 2
    tous = client.post(f"/missions/{mission['id_mission']}/annonce", json={"nombre": 10}).json()
    assert tous["nombre"] == 1  # le troisième ; le quatrième n'a pas consenti


def test_annonce_partie_apres_validation(client, mission, monkeypatch):
    from app.config import settings
    object.__setattr__(settings, "messagerie_fournisseur", "journal")
    try:
        _interimaire(client, "Alice", "a@x.fr")
        client.post(f"/missions/{mission['id_mission']}/annonce", json={})
        (msg,) = client.get("/messages/", params={"statut": "a_valider"}).json()
        assert client.post(f"/messages/{msg['id_message']}/valider").json()["statut"] == "envoye"
    finally:
        object.__setattr__(settings, "messagerie_fournisseur", "aucun")


def _valider_sur_mission(client, mission, interimaire):
    a = client.post(f"/missions/{mission['id_mission']}/affectations", json={"id_interimaire": interimaire}).json()
    client.post(f"/affectations/{a['id_affectation']}/valider")
    return a["id_affectation"]


def test_absence_libere_le_creneau_et_propose_un_remplacant(client, mission):
    titulaire = _interimaire(client, "Titulaire", "t@x.fr", localisation="Pau")
    suppleant = _interimaire(client, "Suppleant", "s@x.fr", localisation="Pau")
    idaff = _valider_sur_mission(client, mission, titulaire)

    r = client.post(f"/affectations/{idaff}/signaler-absence", json={"motif": "Malade"})
    assert r.status_code == 200, r.text
    corps = r.json()
    assert corps["absente"]["statut"] == "annule" and corps["absente"]["motif_absence"] == "Malade"
    assert corps["remplacement"]["id_interimaire"] == suppleant
    assert corps["remplacement"]["statut"] == "propose" and corps["remplacement"]["origine"] == "agent"
    # le remplaçant n'est que proposé : le planning n'est pas occupé tant que personne n'a validé
    assert client.get("/affectations/", params={"statut": "valide"}).json() == []


def test_l_absent_n_est_pas_repropose_comme_remplacant(client, mission):
    seul = _interimaire(client, "Seul", "s@x.fr")
    idaff = _valider_sur_mission(client, mission, seul)
    corps = client.post(f"/affectations/{idaff}/signaler-absence", json={}).json()
    assert corps["remplacement"] is None  # personne d'autre, et l'absent ne se remplace pas lui-même


def test_absence_sans_remplacement_et_deja_annulee(client, mission):
    titulaire = _interimaire(client, "Titulaire", "t@x.fr")
    _interimaire(client, "Autre", "o@x.fr")
    idaff = _valider_sur_mission(client, mission, titulaire)
    corps = client.post(f"/affectations/{idaff}/signaler-absence", json={"remplacer": False}).json()
    assert corps["remplacement"] is None
    assert client.post(f"/affectations/{idaff}/signaler-absence", json={}).status_code == 409


def test_absence_annule_les_formalites_non_transmises(client, mission):
    titulaire = _interimaire(client, "Titulaire", "t@x.fr")
    idaff = _valider_sur_mission(client, mission, titulaire)
    client.post(f"/affectations/{idaff}/signaler-absence", json={"remplacer": False})
    assert {o["statut"] for o in client.get("/obligations/").json()} == {"annule"}


def test_mission_de_derniere_minute_signalee_sur_les_formalites(client):
    entreprise = client.post("/entreprises-utilisatrices/", json={"nom": "L", "email_contact": "l@l.fr"}).json()
    maintenant = datetime.now()
    proche = client.post("/missions/", json={
        "id_entreprise": entreprise["id_entreprise"], "metier": "X", "localisation": "Pau",
        "date_debut": (maintenant + timedelta(hours=5)).isoformat(),
        "date_fin": (maintenant + timedelta(days=1)).isoformat(),
    }).json()
    lointaine = client.post("/missions/", json={
        "id_entreprise": entreprise["id_entreprise"], "metier": "Y", "localisation": "Pau",
        "date_debut": (maintenant + timedelta(days=10)).isoformat(),
        "date_fin": (maintenant + timedelta(days=12)).isoformat(),
    }).json()
    iid = _interimaire(client, "Alice", "a@x.fr")
    for mi in (proche, lointaine):
        a = client.post(f"/missions/{mi['id_mission']}/affectations", json={"id_interimaire": iid}).json()
        client.post(f"/affectations/{a['id_affectation']}/valider")

    par_mission = {}
    for o in client.get("/obligations/").json():
        par_mission.setdefault(o["id_mission"], set()).add(o["derniere_minute"])
    assert par_mission == {proche["id_mission"]: {True}, lointaine["id_mission"]: {False}}
