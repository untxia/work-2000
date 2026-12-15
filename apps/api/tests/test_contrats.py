"""Contrats de mission (génération, signature par code reçu par mail) et coffre-fort.

Ce qui compte : on ne génère qu'à partir d'une formalité validée, un contrat signé ne bouge plus, le code est limité
(essais, durée, renvoi), et une personne ne voit que ses propres contrats et documents.
"""

import base64
import re
from datetime import timedelta

import pytest

from app import crypto, heure
from app import models as m
from app.services import comptes, fournisseurs, rgpd, signature
from tests import aide

PDF = b"%PDF-1.4 bulletin de paie de test"
CORPS = {"motif_recours": "accroissement_activite", "qualification": "Boucher qualifié", "remuneration_horaire": "13.50"}


@pytest.fixture(autouse=True)
def _essais_remis_a_zero():
    comptes.reinitialiser_essais()


@pytest.fixture()
def agence(client):
    return aide.connecter_agence(client)


@pytest.fixture()
def mails(monkeypatch):
    """Les mails envoyés (adresse, texte) au lieu de partir vraiment."""
    envoyes = []

    class Faux:
        def envoyer(self, canal, adresse, objet, contenu):
            envoyes.append((adresse, contenu))

    monkeypatch.setattr(signature.fournisseurs, "fournisseur_pour", lambda canal: Faux())
    return envoyes


def _code(mails) -> str:
    return re.search(r"\b(\d{6})\b", mails[-1][1]).group(1)


@pytest.fixture()
def monde(client, agence):
    """Ana et Ben ont chacun un créneau validé demain, donc une formalité « contrat de mission »."""
    entreprise = aide.creer_entreprise(client, agence, adresse="12 rue du Marché, Pau")
    debut = (heure.maintenant() + timedelta(days=1)).replace(hour=8, minute=0, second=0, microsecond=0)
    mission = aide.creer_mission(client, agence, entreprise, debut)
    gens = {}
    for prenom in ("Ana", "Ben"):
        iid, email = aide.creer_interimaire(client, agence, prenom)
        creneau = aide.creneau_valide(client, agence, mission, iid, debut, debut + timedelta(hours=8), pause_minutes=30)
        obligations = client.get("/obligations/", headers=agence).json()
        obligation = next(
            o for o in obligations if o["type_obligation"] == "contrat_mission" and o["id_affectation"] == creneau
        )
        gens[prenom] = {
            "id": iid, "email": email, "obligation": obligation["id_obligation"],
            "entetes": aide.ouvrir_l_espace(client, agence, iid, email),
        }
    return gens


def _generer(client, agence, personne, **corps):
    client.post(f"/obligations/{personne['obligation']}/valider", headers=agence)
    r = client.put(f"/contrats/obligation/{personne['obligation']}", json={**CORPS, **corps}, headers=agence)
    assert r.status_code == 200, r.text
    return r.json()


# --- génération ---------------------------------------------------------------------------------------------------------


def test_le_contrat_se_genere_a_partir_d_une_formalite_validee(client, agence, monde):
    ana = monde["Ana"]
    refuse = client.put(f"/contrats/obligation/{ana['obligation']}", json=CORPS, headers=agence)
    assert refuse.status_code == 409 and "Validez d'abord" in refuse.json()["detail"]

    contrat = _generer(client, agence, ana)
    assert contrat["statut"] == "a_signer"
    for attendu in ("Ana Test", "Boucherie Lafont", "12 rue du Marché, Pau", "Boucher qualifié", "13,50 euros",
                    "Accroissement temporaire d'activité", "30 minutes de pause"):
        assert attendu in contrat["contenu"]


def test_la_formalite_indique_l_etat_de_son_contrat(client, agence, monde, mails):
    ana = monde["Ana"]

    def formalite():
        return next(o for o in client.get("/obligations/", headers=agence).json() if o["id_obligation"] == ana["obligation"])

    assert formalite()["contrat_statut"] is None
    contrat = _generer(client, agence, ana)
    assert (formalite()["contrat_statut"], formalite()["id_contrat"]) == ("a_signer", contrat["id_contrat"])
    client.post(f"/moi/contrats/{contrat['id_contrat']}/code", headers=ana["entetes"])
    client.post(f"/moi/contrats/{contrat['id_contrat']}/signer", json={"code": _code(mails)}, headers=ana["entetes"])
    assert formalite()["contrat_statut"] == "signe"


def test_seul_le_contrat_de_mission_est_genere(client, agence, monde):
    toutes = client.get("/obligations/", headers=agence).json()
    dpae = next(o for o in toutes if o["type_obligation"] == "dpae")
    r = client.put(f"/contrats/obligation/{dpae['id_obligation']}", json=CORPS, headers=agence)
    assert r.status_code == 409


@pytest.mark.parametrize(
    "corps",
    [
        {"motif_recours": "remplacement"},
        {"qualification": "  "},
        {"remuneration_horaire": "0"},
        {"remuneration_horaire": "900"},
    ],
)
def test_un_contrat_incoherent_est_refuse(client, agence, monde, corps):
    ana = monde["Ana"]
    client.post(f"/obligations/{ana['obligation']}/valider", headers=agence)
    r = client.put(f"/contrats/obligation/{ana['obligation']}", json={**CORPS, **corps}, headers=agence)
    assert r.status_code == 422


def test_un_remplacement_nomme_la_personne_remplacee(client, agence, monde):
    contrat = _generer(client, agence, monde["Ana"], motif_recours="remplacement", salarie_remplace="Paul Martin")
    assert "Remplacement d'un salarié absent (Paul Martin)" in contrat["contenu"]


def test_un_lecteur_ne_genere_ni_n_annule(client, agence, monde):
    contrat = _generer(client, agence, monde["Ana"])
    lecteur = aide.connecter_agence(client, "lecteur@agence.fr", role="lecteur")
    assert client.put(f"/contrats/obligation/{monde['Ana']['obligation']}", json=CORPS, headers=lecteur).status_code == 403
    assert client.post(f"/contrats/{contrat['id_contrat']}/annuler", headers=lecteur).status_code == 403
    assert client.get(f"/contrats/{contrat['id_contrat']}", headers=lecteur).status_code == 200


def test_on_peut_regenerer_tant_que_ce_n_est_pas_signe_et_l_ancien_code_ne_sert_plus(client, agence, monde, mails):
    ana = monde["Ana"]
    contrat = _generer(client, agence, ana)
    client.post(f"/moi/contrats/{contrat['id_contrat']}/code", headers=ana["entetes"])
    ancien = _code(mails)

    nouveau = _generer(client, agence, ana, remuneration_horaire="15")
    assert nouveau["id_contrat"] == contrat["id_contrat"] and "15,00 euros" in nouveau["contenu"]
    r = client.post(f"/moi/contrats/{contrat['id_contrat']}/signer", json={"code": ancien}, headers=ana["entetes"])
    assert r.status_code == 422


def test_la_liste_des_contrats_se_filtre_par_statut(client, agence, monde):
    _generer(client, agence, monde["Ana"])
    assert len(client.get("/contrats?statut=a_signer", headers=agence).json()) == 1
    assert client.get("/contrats?statut=signe", headers=agence).json() == []


# --- signature ----------------------------------------------------------------------------------------------------------


def test_la_personne_signe_avec_le_code_recu_par_mail(client, agence, monde, mails):
    ana = monde["Ana"]
    contrat = _generer(client, agence, ana)
    url = f"/moi/contrats/{contrat['id_contrat']}"

    assert client.post(f"{url}/code", headers=ana["entetes"]).status_code == 204
    assert mails[-1][0] == ana["email"]
    r = client.post(f"{url}/signer", json={"code": _code(mails)}, headers=ana["entetes"])
    assert r.status_code == 200, r.text
    assert r.json()["statut"] == "signe" and r.json()["signe_le"] is not None

    obligation = next(o for o in client.get("/obligations/", headers=agence).json()
                      if o["id_obligation"] == ana["obligation"])
    assert obligation["statut"] == "transmis"
    assert "Signé électroniquement" in obligation["reference"]
    texte = client.get(f"{url}/telecharger", headers=ana["entetes"])
    assert "Signé électroniquement le" in texte.text and contrat["empreinte"] in texte.text
    assert texte.headers["x-content-type-options"] == "nosniff"


def test_le_code_n_est_pas_garde_en_clair(client, agence, monde, mails):
    ana = monde["Ana"]
    contrat = _generer(client, agence, ana)
    client.post(f"/moi/contrats/{contrat['id_contrat']}/code", headers=ana["entetes"])
    with client.Session() as db:
        enregistre = db.get(m.Contrat, contrat["id_contrat"]).code_hash
    assert _code(mails) not in enregistre and len(enregistre) == 64


def test_un_code_faux_est_refuse_puis_le_contrat_se_bloque_apres_cinq_essais(client, agence, monde, mails):
    ana = monde["Ana"]
    contrat = _generer(client, agence, ana)
    url = f"/moi/contrats/{contrat['id_contrat']}"
    client.post(f"{url}/code", headers=ana["entetes"])
    bon = _code(mails)
    faux = "000000" if bon != "000000" else "111111"

    for _ in range(signature.ESSAIS_MAX):
        assert client.post(f"{url}/signer", json={"code": faux}, headers=ana["entetes"]).status_code == 422
    bloque = client.post(f"{url}/signer", json={"code": bon}, headers=ana["entetes"])
    assert bloque.status_code == 409 and "nouveau code" in bloque.json()["detail"]
    assert client.get(url, headers=ana["entetes"]).json()["statut"] == "a_signer"


def test_un_nouveau_code_remet_les_essais_a_zero(client, agence, monde, mails):
    ana = monde["Ana"]
    contrat = _generer(client, agence, ana)
    url = f"/moi/contrats/{contrat['id_contrat']}"
    client.post(f"{url}/code", headers=ana["entetes"])
    for _ in range(signature.ESSAIS_MAX):
        client.post(f"{url}/signer", json={"code": "000000"}, headers=ana["entetes"])
    with client.Session() as db:  # le délai de renvoi est passé
        db.get(m.Contrat, contrat["id_contrat"]).code_envoye_le = heure.maintenant() - timedelta(minutes=2)
        db.commit()
    assert client.post(f"{url}/code", headers=ana["entetes"]).status_code == 204
    assert client.post(f"{url}/signer", json={"code": _code(mails)}, headers=ana["entetes"]).status_code == 200


def test_un_code_ne_se_renvoie_pas_deux_fois_de_suite(client, agence, monde, mails):
    ana = monde["Ana"]
    contrat = _generer(client, agence, ana)
    url = f"/moi/contrats/{contrat['id_contrat']}/code"
    assert client.post(url, headers=ana["entetes"]).status_code == 204
    assert client.post(url, headers=ana["entetes"]).status_code == 409
    assert len(mails) == 1


def test_un_code_expire_est_refuse(client, agence, monde, mails):
    ana = monde["Ana"]
    contrat = _generer(client, agence, ana)
    url = f"/moi/contrats/{contrat['id_contrat']}"
    client.post(f"{url}/code", headers=ana["entetes"])
    with client.Session() as db:
        db.get(m.Contrat, contrat["id_contrat"]).code_expire_le = heure.maintenant() - timedelta(seconds=1)
        db.commit()
    r = client.post(f"{url}/signer", json={"code": _code(mails)}, headers=ana["entetes"])
    assert r.status_code == 422 and "expiré" in r.json()["detail"]


def test_sans_code_demande_on_ne_signe_pas(client, agence, monde):
    ana = monde["Ana"]
    contrat = _generer(client, agence, ana)
    r = client.post(f"/moi/contrats/{contrat['id_contrat']}/signer", json={"code": "123456"}, headers=ana["entetes"])
    assert r.status_code == 422 and "Demandez d'abord" in r.json()["detail"]


@pytest.mark.parametrize("code", ["12345", "1234567", "abcdef", ""])
def test_un_code_mal_forme_est_refuse(client, agence, monde, code):
    contrat = _generer(client, agence, monde["Ana"])
    r = client.post(
        f"/moi/contrats/{contrat['id_contrat']}/signer", json={"code": code}, headers=monde["Ana"]["entetes"]
    )
    assert r.status_code == 422


def test_un_contrat_signe_ne_change_plus(client, agence, monde, mails):
    ana = monde["Ana"]
    contrat = _generer(client, agence, ana)
    url = f"/moi/contrats/{contrat['id_contrat']}"
    client.post(f"{url}/code", headers=ana["entetes"])
    client.post(f"{url}/signer", json={"code": _code(mails)}, headers=ana["entetes"])

    assert client.put(f"/contrats/obligation/{ana['obligation']}", json=CORPS, headers=agence).status_code == 409
    assert client.post(f"/contrats/{contrat['id_contrat']}/annuler", headers=agence).status_code == 409
    assert client.post(f"{url}/code", headers=ana["entetes"]).status_code == 409


def test_un_contrat_modifie_apres_generation_ne_se_signe_pas(client, agence, monde, mails):
    ana = monde["Ana"]
    contrat = _generer(client, agence, ana)
    url = f"/moi/contrats/{contrat['id_contrat']}"
    client.post(f"{url}/code", headers=ana["entetes"])
    with client.Session() as db:
        db.get(m.Contrat, contrat["id_contrat"]).contenu += " clause ajoutée en douce"
        db.commit()
    assert client.post(f"{url}/signer", json={"code": _code(mails)}, headers=ana["entetes"]).status_code == 409


def test_un_contrat_annule_disparait_de_l_espace_de_la_personne(client, agence, monde):
    ana = monde["Ana"]
    contrat = _generer(client, agence, ana)
    assert client.post(f"/contrats/{contrat['id_contrat']}/annuler", headers=agence).status_code == 200
    assert client.get("/moi/contrats", headers=ana["entetes"]).json() == []
    assert client.post(f"/moi/contrats/{contrat['id_contrat']}/code", headers=ana["entetes"]).status_code == 404


def test_si_le_mail_ne_part_pas_rien_n_est_enregistre(client, agence, monde, monkeypatch):
    class Casse:
        def envoyer(self, *args):
            raise fournisseurs.ErreurEnvoi("panne")

    monkeypatch.setattr(signature.fournisseurs, "fournisseur_pour", lambda canal: Casse())
    ana = monde["Ana"]
    contrat = _generer(client, agence, ana)
    assert client.post(f"/moi/contrats/{contrat['id_contrat']}/code", headers=ana["entetes"]).status_code == 503
    with client.Session() as db:
        assert db.get(m.Contrat, contrat["id_contrat"]).code_hash is None


def test_une_personne_ne_voit_ni_ne_signe_le_contrat_d_une_autre(client, agence, monde, mails):
    contrat = _generer(client, agence, monde["Ana"])
    ben = monde["Ben"]["entetes"]
    url = f"/moi/contrats/{contrat['id_contrat']}"
    assert client.get("/moi/contrats", headers=ben).json() == []
    for methode, chemin, corps in (
        ("get", url, None), ("get", f"{url}/telecharger", None), ("post", f"{url}/code", None),
        ("post", f"{url}/signer", {"code": "123456"}),
    ):
        r = getattr(client, methode)(chemin, headers=ben, **({"json": corps} if corps else {}))
        assert r.status_code == 404, chemin
    assert mails == []


def test_les_routes_de_contrats_sont_fermees_selon_le_role(client, agence, monde):
    contrat = _generer(client, agence, monde["Ana"])
    assert client.get("/contrats", headers=monde["Ana"]["entetes"]).status_code == 403
    assert client.get("/moi/contrats", headers=agence).status_code == 403
    assert client.get(f"/contrats/{contrat['id_contrat']}").status_code in (200, 401)


# --- coffre-fort --------------------------------------------------------------------------------------------------------


def _deposer(client, agence, id_interimaire, octets=PDF, **extra):
    corps = {
        "categorie": "bulletin_paie", "libelle": "Bulletin de paie - novembre 2026", "nom_fichier": "paie.pdf",
        "contenu": base64.b64encode(octets).decode(), **extra,
    }
    return client.post(f"/interimaires/{id_interimaire}/coffre", json=corps, headers=agence)


def test_l_agence_depose_un_bulletin_que_la_personne_retrouve(client, agence, monde):
    ana = monde["Ana"]
    r = _deposer(client, agence, ana["id"])
    assert r.status_code == 201, r.text
    id_document = r.json()["id_document"]
    assert r.json()["depose_par"] == "agent@agence.fr"

    liste = client.get("/moi/coffre", headers=ana["entetes"]).json()
    assert [d["libelle"] for d in liste] == ["Bulletin de paie - novembre 2026"]
    fichier = client.get(f"/moi/coffre/{id_document}/fichier", headers=ana["entetes"])
    assert fichier.content == PDF and fichier.headers["content-type"] == "application/pdf"
    assert fichier.headers["x-content-type-options"] == "nosniff"
    assert client.get(f"/interimaires/{ana['id']}/coffre/{id_document}/fichier", headers=agence).content == PDF


def test_le_fichier_du_coffre_est_chiffre_en_base(client, agence, monde):
    _deposer(client, agence, monde["Ana"]["id"])
    with client.Session() as db:
        brut = db.query(m.DocumentCoffre).one().contenu
    assert brut != PDF and crypto.dechiffrer_octets(brut) == PDF


def test_une_personne_ne_voit_pas_le_coffre_d_une_autre(client, agence, monde):
    id_document = _deposer(client, agence, monde["Ana"]["id"]).json()["id_document"]
    ben = monde["Ben"]["entetes"]
    assert client.get("/moi/coffre", headers=ben).json() == []
    assert client.get(f"/moi/coffre/{id_document}/fichier", headers=ben).status_code == 404


def test_un_fichier_qui_n_est_pas_un_pdf_ou_une_image_est_refuse(client, agence, monde):
    assert _deposer(client, agence, monde["Ana"]["id"], octets=b"MZ\x90 executable").status_code == 422
    assert _deposer(client, agence, monde["Ana"]["id"], contenu="pas du base64 !").status_code == 422


def test_le_coffre_est_ferme_au_personnel_et_le_depot_aux_lecteurs(client, agence, monde):
    ana = monde["Ana"]
    assert client.get(f"/interimaires/{ana['id']}/coffre", headers=ana["entetes"]).status_code == 403
    lecteur = aide.connecter_agence(client, "lecteur@agence.fr", role="lecteur")
    assert _deposer(client, lecteur, ana["id"]).status_code == 403


def test_l_agence_retire_un_document_du_coffre(client, agence, monde):
    ana = monde["Ana"]
    id_document = _deposer(client, agence, ana["id"]).json()["id_document"]
    assert client.delete(f"/interimaires/{ana['id']}/coffre/{id_document}", headers=agence).status_code == 204
    assert client.get("/moi/coffre", headers=ana["entetes"]).json() == []
    assert client.delete(f"/interimaires/{ana['id']}/coffre/{id_document}", headers=agence).status_code == 404


def test_un_document_ne_s_atteint_pas_par_la_fiche_d_une_autre_personne(client, agence, monde):
    id_document = _deposer(client, agence, monde["Ana"]["id"]).json()["id_document"]
    r = client.get(f"/interimaires/{monde['Ben']['id']}/coffre/{id_document}/fichier", headers=agence)
    assert r.status_code == 404


# --- droit à l'oubli ----------------------------------------------------------------------------------------------------


def test_l_effacement_vide_le_coffre_et_les_contrats_non_signes_mais_garde_les_contrats_signes(
    client, agence, monde, mails
):
    ana = monde["Ana"]
    contrat = _generer(client, agence, ana)
    client.post(f"/moi/contrats/{contrat['id_contrat']}/code", headers=ana["entetes"])
    client.post(
        f"/moi/contrats/{contrat['id_contrat']}/signer", json={"code": _code(mails)}, headers=ana["entetes"]
    )
    ben = monde["Ben"]
    _generer(client, agence, ben)
    _deposer(client, agence, ana["id"])
    _deposer(client, agence, ben["id"])

    with client.Session() as db:
        for iid in (ana["id"], ben["id"]):
            rgpd.anonymiser_interimaire(db.get(m.Interimaire, iid))
        db.commit()
        assert db.query(m.DocumentCoffre).count() == 0
        restants = db.query(m.Contrat).all()
        assert [c.statut for c in restants] == ["signe"]
