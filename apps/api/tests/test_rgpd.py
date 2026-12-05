"""Conservation des données : prévenance puis suppression après le délai."""

from datetime import datetime, timedelta

import pytest

from app import models as m
from app.config import settings
from app.services import rgpd

JOUR = timedelta(days=1)


def _reculer(client, modele, id_, jours, **champs):
    """Simule une fiche dont le dernier contact date de `jours` jours."""
    with client.Session() as db:
        personne = db.get(modele, id_)
        personne.date_dernier_contact = datetime.now() - jours * JOUR
        for nom, valeur in champs.items():
            setattr(personne, nom, valeur)
        db.commit()


def _etat(client):
    r = client.get("/rgpd/echeances").json()
    return ([e["id"] for e in r["a_prevenir"]], [e["id"] for e in r["a_supprimer"]], r)


@pytest.fixture()
def candidat_id(client):
    corps = {"prenom": "Jean", "nom": "Dupont", "email": "jean@exemple.fr", "localisation": "Pau"}
    return client.post("/candidats/", json=corps).json()["id_candidat"]


def test_une_fiche_recente_n_est_pas_concernee(client, candidat_id):
    a_prevenir, a_supprimer, r = _etat(client)
    assert a_prevenir == [] and a_supprimer == []
    assert r["retention_jours"] == 730 and r["preavis_jours"] == 30


def test_a_prevenir_un_mois_avant_la_fin_de_la_retention(client, candidat_id):
    _reculer(client, m.Candidat, candidat_id, settings.rgpd_retention_jours - settings.rgpd_preavis_jours - 1)
    assert _etat(client)[0] == []
    _reculer(client, m.Candidat, candidat_id, settings.rgpd_retention_jours - settings.rgpd_preavis_jours + 1)
    assert _etat(client)[0] == [candidat_id]


def test_prevenance_puis_suppression_apres_le_preavis(client, candidat_id):
    _reculer(client, m.Candidat, candidat_id, settings.rgpd_retention_jours + 1)
    assert client.post("/rgpd/prevenances", json={"type": "candidat", "id": candidat_id}).status_code == 200

    # prévenu à l'instant : le préavis n'est pas écoulé, rien à supprimer
    assert _etat(client)[1] == []
    assert client.post("/rgpd/purge", params={"simuler": False}).json() == []

    # préavis écoulé : la personne est proposée, la simulation ne change rien
    _reculer(client, m.Candidat, candidat_id, settings.rgpd_retention_jours + 40,
             prevenu_le=datetime.now() - (settings.rgpd_preavis_jours + 1) * JOUR)
    assert _etat(client)[1] == [candidat_id]
    assert [e["id"] for e in client.post("/rgpd/purge").json()] == [candidat_id]
    assert client.get(f"/candidats/{candidat_id}").status_code == 200

    # exécution réelle : anonymisation
    assert [e["id"] for e in client.post("/rgpd/purge", params={"simuler": False}).json()] == [candidat_id]
    assert client.get(f"/candidats/{candidat_id}").status_code == 404
    with client.Session() as db:
        c = db.get(m.Candidat, candidat_id)
        assert c.prenom == "Anonyme" and c.email.endswith("@anonyme.invalid") and c.supprime_le
    assert _etat(client)[:2] == ([], [])


def test_prevenir_une_personne_recente_est_refuse(client, candidat_id):
    r = client.post("/rgpd/prevenances", json={"type": "candidat", "id": candidat_id})
    assert r.status_code == 409
    assert client.post("/rgpd/prevenances", json={"type": "candidat", "id": 999}).status_code == 409


def test_un_nouveau_contact_annule_la_prevenance(client, monde):
    cid = monde["candidat"]["id_candidat"]
    _reculer(client, m.Candidat, cid, settings.rgpd_retention_jours + 1)
    client.post("/rgpd/prevenances", json={"type": "candidat", "id": cid})

    r = client.post("/envois-profil/", json={
        "id_candidat": cid, "id_entreprise": monde["entreprise"]["id_entreprise"],
        "id_perimetre": monde["perimetre"]["id_perimetre"],
    })
    assert r.status_code == 201
    with client.Session() as db:
        c = db.get(m.Candidat, cid)
        assert c.prevenu_le is None
        assert datetime.now() - c.date_dernier_contact < JOUR
    assert _etat(client)[:2] == ([], [])


def test_un_interimaire_en_mission_n_est_jamais_purge(client):
    entreprise = client.post("/entreprises-utilisatrices/", json={"nom": "X", "email_contact": "x@x.fr"}).json()
    futur = datetime.now() + 10 * JOUR
    mission = client.post("/missions/", json={
        "id_entreprise": entreprise["id_entreprise"], "metier": "Boucher", "localisation": "Pau",
        "date_debut": futur.isoformat(), "date_fin": (futur + 5 * JOUR).isoformat(),
    }).json()
    iid = client.post("/interimaires/", json={"prenom": "A", "nom": "B", "email": "a@b.fr"}).json()["id_interimaire"]
    a = client.post(f"/missions/{mission['id_mission']}/affectations", json={"id_interimaire": iid}).json()
    client.post(f"/affectations/{a['id_affectation']}/valider")

    _reculer(client, m.Interimaire, iid, settings.rgpd_retention_jours + 100)
    assert _etat(client)[:2] == ([], [])  # relation en cours

    client.post(f"/affectations/{a['id_affectation']}/annuler")
    assert _etat(client)[0] == [iid]


def test_la_purge_d_un_interimaire_efface_les_donnees_sensibles(client):
    iid = client.post("/interimaires/", json={
        "prenom": "A", "nom": "B", "email": "a@b.fr", "rib": "FR7630006000011234567890189",
    }).json()["id_interimaire"]
    _reculer(client, m.Interimaire, iid, settings.rgpd_retention_jours + 40,
             prevenu_le=datetime.now() - 31 * JOUR)
    client.post("/rgpd/purge", params={"simuler": False})
    with client.Session() as db:
        i = db.get(m.Interimaire, iid)
        assert i.rib is None and i.supprime_le is not None and i.prenom == "Anonyme"


def test_la_simulation_ne_modifie_rien(client, candidat_id):
    _reculer(client, m.Candidat, candidat_id, settings.rgpd_retention_jours + 40,
             prevenu_le=datetime.now() - 31 * JOUR)
    with client.Session() as db:
        assert [e.id for e in rgpd.purger(db)] == [candidat_id]
    assert client.get(f"/candidats/{candidat_id}").status_code == 200



def test_le_droit_a_l_oubli_efface_aussi_le_compte_les_messages_et_les_notes(client):
    from app.services import comptes
    from app.services import rgpd as service

    i = client.post("/interimaires/", json={"prenom": "Lina", "nom": "Roux", "email": "lina@exemple.fr",
                                            "consentement_contact": True}).json()["id_interimaire"]
    entreprise = client.post("/entreprises-utilisatrices/", json={"nom": "Lafont", "email_contact": "rh@l.fr"}).json()
    mission = client.post("/missions/", json={"id_entreprise": entreprise["id_entreprise"], "metier": "X",
                                              "localisation": "Pau", "date_debut": "2026-11-02T08:00:00",
                                              "date_fin": "2026-11-02T17:00:00"}).json()
    with client.Session() as db:
        personne = db.get(m.Interimaire, i)
        comptes.inviter(db, personne)
        db.add(m.Affectation(id_mission=mission["id_mission"], id_interimaire=i, debut=datetime(2026, 11, 2, 8),
                             fin=datetime(2026, 11, 2, 17), note="Allergie déclarée", reponse_motif="malade"))
        db.add(m.Message(destinataire_type="interimaire", destinataire_id=i, canal="email", objet="Bonjour Lina",
                         contenu="Bonjour Lina Roux"))
        db.add(m.AgentAvis(cle=f"dossier_incomplet:interimaire:{i}:", type_constat="dossier_incomplet", avis="utile"))
        db.commit()
        service.anonymiser_interimaire(db.get(m.Interimaire, i))
        db.commit()
        compte = db.query(m.Utilisateur).filter_by(id_interimaire=i).one()
        assert compte.email.endswith("@anonyme.invalid") and compte.nom == "Anonyme" and compte.actif is False
        message = db.query(m.Message).filter_by(destinataire_id=i).one()
        assert "Lina" not in message.contenu and message.objet is None
        a = db.query(m.Affectation).filter_by(id_interimaire=i).one()
        assert a.note is None and a.reponse_motif is None
        assert db.query(m.AgentAvis).count() == 0
