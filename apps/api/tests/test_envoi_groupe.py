"""Envoi groupé : plusieurs destinataires, aperçu, suggestions de l'agent, envoi immédiat."""

from datetime import datetime, timedelta

import pytest

from app.config import settings

DEBUT = datetime(2026, 11, 2, 8)


@pytest.fixture()
def journal():
    """Fournisseur « journal » : les envois réussissent sans rien envoyer pour de vrai."""
    avant = settings.messagerie_fournisseur
    object.__setattr__(settings, "messagerie_fournisseur", "journal")
    yield
    object.__setattr__(settings, "messagerie_fournisseur", avant)


def _interimaire(client, prenom, ville="Pau", consentement=True, **extra):
    r = client.post("/interimaires/", json={
        "prenom": prenom, "nom": "Test", "email": f"{prenom.lower()}@exemple.fr", "telephone": "0600000000",
        "localisation": ville, "consentement_contact": consentement, **extra,
    })
    assert r.status_code == 201, r.text
    return r.json()["id_interimaire"]


def _mission(client):
    e = client.post("/entreprises-utilisatrices/", json={"nom": "Boucherie Lafont", "email_contact": "rh@lafont.fr"})
    r = client.post("/missions/", json={
        "id_entreprise": e.json()["id_entreprise"], "metier": "Boucher", "localisation": "Pau",
        "date_debut": DEBUT.isoformat(), "date_fin": (DEBUT + timedelta(days=4)).isoformat(), "nombre_postes": 2,
    })
    return r.json()["id_mission"]


def _dest(*ids):
    return [{"type": "interimaire", "id": i} for i in ids]


def test_plusieurs_destinataires_un_message_chacun(client):
    a, b, c = (_interimaire(client, p) for p in ("Ana", "Ben", "Chloé"))
    r = client.post("/messages/", json={"destinataires": _dest(a, b, c), "contenu": "Réunion lundi 9h"})
    assert r.status_code == 201
    assert [x["destinataire_nom"] for x in r.json()] == ["Ana Test", "Ben Test", "Chloé Test"]
    assert {x["statut"] for x in r.json()} == {"a_valider"}


def test_un_doublon_dans_la_selection_n_envoie_qu_un_message(client):
    a = _interimaire(client, "Ana")
    r = client.post("/messages/", json={"destinataires": _dest(a, a), "contenu": "Bonjour"})
    assert len(r.json()) == 1


def test_envoi_immediat_a_plusieurs(client, journal):
    a, b = _interimaire(client, "Ana"), _interimaire(client, "Ben")
    r = client.post("/messages/", json={"destinataires": _dest(a, b), "contenu": "Bonjour", "valider": True})
    assert r.status_code == 201
    assert [x["statut"] for x in r.json()] == ["envoye", "envoye"]
    assert client.get("/messages/", params={"statut": "a_valider"}).json() == []


def test_un_echec_n_arrete_pas_les_autres(client, journal):
    ok = _interimaire(client, "Ana")
    sans_consentement = _interimaire(client, "Ben", consentement=False)
    r = client.post("/messages/", json={
        "destinataires": _dest(sans_consentement, ok), "contenu": "Bonjour", "valider": True,
    })
    statuts = {x["destinataire_nom"]: x for x in r.json()}
    assert statuts["Ana Test"]["statut"] == "envoye"
    assert statuts["Ben Test"]["statut"] == "echec"
    assert "consentement" in statuts["Ben Test"]["erreur"]


def test_les_informations_de_la_mission_remplissent_le_modele(client):
    a = _interimaire(client, "Ana")
    id_mission = _mission(client)
    r = client.post("/messages/", json={
        "destinataires": _dest(a), "modele": "annonce_mission", "id_mission": id_mission,
    })
    assert r.status_code == 201, r.text
    message = r.json()[0]
    assert "Boucher" in message["contenu"] and "Boucherie Lafont" in message["contenu"]
    assert "02/11/2026" in message["contenu"]
    with client.Session() as db:
        from app import models as m

        assert db.get(m.Message, message["id_message"]).id_mission == id_mission


def test_mission_inconnue(client):
    a = _interimaire(client, "Ana")
    r = client.post("/messages/", json={"destinataires": _dest(a), "modele": "annonce_mission", "id_mission": 999})
    assert r.status_code == 404


def test_apercu_ne_cree_rien_et_signale_les_non_contactables(client):
    a = _interimaire(client, "Ana")
    b = _interimaire(client, "Ben", consentement=False)
    id_mission = _mission(client)
    r = client.post("/messages/apercu", json={
        "destinataires": _dest(a, b), "modele": "annonce_mission", "id_mission": id_mission,
    })
    assert r.status_code == 200, r.text
    corps = r.json()
    assert corps["nombre"] == 2
    assert corps["destinataire_nom"] == "Ana Test"
    assert corps["contenu"].startswith("Bonjour Ana,")
    assert corps["non_contactables"] == ["Ben Test"]
    assert client.get("/messages/").json() == []


def test_apercu_sans_texte_refuse(client):
    a = _interimaire(client, "Ana")
    assert client.post("/messages/apercu", json={"destinataires": _dest(a)}).status_code == 422


def test_suggestions_de_l_agent_classees_et_expliquees(client):
    pau = _interimaire(client, "Ana", ville="Pau", canal_prefere="sms")
    tarbes = _interimaire(client, "Ben", ville="Tarbes")
    id_mission = _mission(client)
    r = client.get("/messages/suggestions", params={"id_mission": id_mission})
    assert r.status_code == 200
    corps = r.json()
    assert [s["id"] for s in corps] == [pau, tarbes]
    assert "points" not in corps[0]  # le classement reste interne : seules les raisons en mots sont montrées
    assert any("habite Pau" in raison for raison in corps[0]["raisons"])
    assert all(s["type"] == "interimaire" for s in corps)


def test_suggestions_excluent_les_personnes_sans_consentement(client):
    _interimaire(client, "Ana", consentement=False)
    id_mission = _mission(client)
    assert client.get("/messages/suggestions", params={"id_mission": id_mission}).json() == []


# ---- lots : un texte partagé, relu et validé en une fois ---------------------------------------------


def test_plusieurs_destinataires_forment_un_lot_une_seule_personne_non(client):
    a, b = _interimaire(client, "Ana"), _interimaire(client, "Ben")
    seul = client.post("/messages/", json={"destinataires": _dest(a), "contenu": "Bonjour {prenom}"}).json()
    assert seul[0]["id_lot"] is None

    groupe = client.post("/messages/", json={"destinataires": _dest(a, b), "contenu": "Bonjour {prenom}"}).json()
    assert groupe[0]["id_lot"] is not None
    assert groupe[0]["id_lot"] == groupe[1]["id_lot"]
    # chacun reçoit son prénom
    assert [x["contenu"] for x in groupe] == ["Bonjour Ana", "Bonjour Ben"]
    assert groupe[0]["lot_contenu"] == "Bonjour {prenom}"


def test_un_modele_a_plusieurs_est_personnalise_pour_chacun(client):
    a, b = _interimaire(client, "Ana"), _interimaire(client, "Ben")
    id_mission = _mission(client)
    r = client.post("/messages/", json={"destinataires": _dest(a, b), "modele": "annonce_mission", "id_mission": id_mission})
    assert r.status_code == 201, r.text
    assert r.json()[0]["contenu"].startswith("Bonjour Ana,")
    assert r.json()[1]["contenu"].startswith("Bonjour Ben,")
    assert "{prenom}" not in r.json()[0]["contenu"]


def test_modifier_le_lot_reecrit_chaque_message_pas_encore_parti(client, journal):
    a, b, c = (_interimaire(client, p) for p in ("Ana", "Ben", "Chloé"))
    msgs = client.post("/messages/", json={"destinataires": _dest(a, b, c), "contenu": "Salut {prenom}"}).json()
    id_lot = msgs[0]["id_lot"]
    # Ana est déjà partie : elle ne doit plus changer
    client.post(f"/messages/{msgs[0]['id_message']}/valider")

    r = client.patch(f"/messages/lots/{id_lot}", json={"contenu": "Réunion lundi, {prenom} !", "canal": "sms"})
    assert r.status_code == 200, r.text
    par_nom = {x["destinataire_nom"]: x for x in r.json()}
    assert par_nom["Ana Test"]["contenu"] == "Salut Ana"  # déjà envoyé : inchangé
    assert par_nom["Ben Test"]["contenu"] == "Réunion lundi, Ben !"
    assert par_nom["Chloé Test"]["contenu"] == "Réunion lundi, Chloé !"
    assert par_nom["Ben Test"]["canal"] == "sms"


def test_lot_introuvable(client):
    assert client.patch("/messages/lots/999", json={"contenu": "x"}).status_code == 404


def test_refuser_plusieurs_messages_d_un_coup(client):
    a, b = _interimaire(client, "Ana"), _interimaire(client, "Ben")
    msgs = client.post("/messages/", json={"destinataires": _dest(a, b), "contenu": "Bonjour"}).json()
    r = client.post("/messages/refuser-lot", json={"ids": [x["id_message"] for x in msgs]})
    assert [x["statut"] for x in r.json()] == ["refuse", "refuse"]


def test_l_annonce_d_une_mission_a_plusieurs_est_un_lot(client):
    _interimaire(client, "Ana")
    _interimaire(client, "Ben")
    id_mission = _mission(client)
    r = client.post(f"/missions/{id_mission}/annonce", json={})
    assert r.status_code == 201
    messages = [client.get(f"/messages/{i}").json() for i in r.json()["ids_messages"]]
    assert len({m["id_lot"] for m in messages}) == 1 and messages[0]["id_lot"] is not None
