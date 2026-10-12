"""Intérimaires : données sensibles chiffrées, dossier, droit à l'oubli."""

import pytest
from sqlalchemy import text

from app import crypto, validation

IBAN = "FR7630006000011234567890189"


def nir_valide(corps13="1841276451089"):
    return corps13 + f"{validation.cle_nir(corps13):02d}"


def creer(client, **extra):
    corps = {"prenom": "Paul", "nom": "Girard", "email": "paul@exemple.fr", **extra}
    return client.post("/interimaires/", json=corps)


def test_validation_iban_et_nir():
    assert validation.iban_valide(IBAN)
    assert validation.iban_valide("fr76 3000 6000 0112 3456 7890 189")
    assert not validation.iban_valide("FR7630006000011234567890188")
    assert validation.nir_valide(nir_valide())
    assert not validation.nir_valide("1841276451089" + "00")
    # Corse : 2A et 2B comptent comme 19 et 18 pour la clé
    corse = "184122A123456"
    assert validation.nir_valide(corse + f"{validation.cle_nir(corse):02d}")


def test_creation_masque_et_ne_renvoie_jamais_la_valeur(client):
    r = creer(client, rib=IBAN, numero_secu=nir_valide(), canal_prefere="whatsapp", permis_conduire="B")
    assert r.status_code == 201, r.text
    corps = r.json()
    assert corps["rib_masque"] == "**** 0189"
    assert corps["numero_secu_masque"].startswith("**** ")
    assert IBAN not in r.text and nir_valide() not in r.text
    assert "rib" not in corps and "numero_secu" not in corps
    assert corps["canal_prefere"] == "whatsapp"


def test_valeurs_chiffrees_en_base(client):
    creer(client, rib=IBAN, numero_secu=nir_valide())
    brut = client.Session().execute(text("SELECT rib, numero_secu FROM interimaire")).one()
    assert IBAN not in brut[0] and nir_valide() not in brut[1]
    assert brut[0].startswith("gAAAA")  # jeton Fernet
    # et déchiffrées correctement par l'application
    from app import models as m
    i = client.Session().query(m.Interimaire).one()
    assert i.rib == IBAN and i.numero_secu == nir_valide()


@pytest.mark.parametrize("champ,valeur", [("rib", "FR7630006000011234567890188"), ("numero_secu", "123")])
def test_donnee_sensible_invalide_refusee(client, champ, valeur):
    r = creer(client, **{champ: valeur})
    assert r.status_code == 422


def test_sans_cle_de_chiffrement_503_mais_sans_donnee_sensible_ok(client, monkeypatch):
    monkeypatch.setattr(crypto, "_cle", lambda: None)
    assert creer(client, email="a@exemple.fr").status_code == 201
    r = creer(client, email="b@exemple.fr", rib=IBAN)
    assert r.status_code == 503
    assert "WORK2000_ENCRYPTION_KEY" in r.json()["detail"]


def test_email_unique_et_lien_candidat(client, monde):
    cid = monde["candidat"]["id_candidat"]
    assert creer(client, id_candidat=cid).status_code == 201
    assert creer(client, email="autre@exemple.fr", id_candidat=cid).status_code == 409
    assert creer(client).status_code == 409
    assert creer(client, email="x@exemple.fr", id_candidat=999).status_code == 404


def test_consentement_horodate(client):
    iid = creer(client, consentement_contact=True).json()["id_interimaire"]
    from app import models as m
    assert client.Session().get(m.Interimaire, iid).date_consentement is not None


def test_dossier_manquants_puis_complet(client):
    iid = creer(client, permis_conduire="B").json()["id_interimaire"]
    d = client.get(f"/interimaires/{iid}/dossier").json()
    assert d["complet"] is False
    assert d["donnees_manquantes"] == ["rib", "numero_secu"]
    assert d["documents_manquants"] == ["piece_identite", "justificatif_rib", "attestation_secu", "permis_conduire"]

    client.patch(f"/interimaires/{iid}", json={"rib": IBAN, "numero_secu": nir_valide()})
    for t in ("piece_identite", "justificatif_rib", "attestation_secu", "permis_conduire"):
        assert client.post(f"/interimaires/{iid}/documents", json={"type_document": t}).status_code == 201
    assert client.get(f"/interimaires/{iid}/dossier").json()["complet"] is True


def test_document_expire_signale(client):
    iid = creer(client).json()["id_interimaire"]
    client.post(f"/interimaires/{iid}/documents",
                json={"type_document": "piece_identite", "date_expiration": "2020-01-01T00:00:00"})
    d = client.get(f"/interimaires/{iid}/dossier").json()
    assert d["documents_expires"] == ["piece_identite"]
    assert "piece_identite" not in d["documents_manquants"]


def test_document_type_inconnu_refuse_et_suppression(client):
    iid = creer(client).json()["id_interimaire"]
    assert client.post(f"/interimaires/{iid}/documents", json={"type_document": "selfie"}).status_code == 422
    did = client.post(f"/interimaires/{iid}/documents", json={"type_document": "piece_identite"}).json()["id_document"]
    assert client.delete(f"/interimaires/{iid}/documents/{did}").status_code == 204
    assert client.delete(f"/interimaires/{iid}/documents/{did}").status_code == 404


def test_droit_a_l_oubli_anonymise_et_efface_les_donnees_sensibles(client):
    iid = creer(client, rib=IBAN, numero_secu=nir_valide(), telephone="0600000000").json()["id_interimaire"]
    client.post(f"/interimaires/{iid}/documents", json={"type_document": "piece_identite"})
    assert client.delete(f"/interimaires/{iid}").status_code == 204
    assert client.get(f"/interimaires/{iid}").status_code == 404
    brut = client.Session().execute(
        text("SELECT prenom, email, telephone, rib, numero_secu FROM interimaire")
    ).one()
    assert brut[0] == "Anonyme" and brut[1].endswith("@anonyme.invalid")
    assert brut[2] is None and brut[3] is None and brut[4] is None
    assert client.Session().execute(text("SELECT COUNT(*) FROM document_interimaire")).scalar() == 0
    assert creer(client).status_code == 201  # l'adresse est libérée


def test_canal_prefere_sur_candidat_et_entreprise(client, monde):
    cid = monde["candidat"]["id_candidat"]
    eid = monde["entreprise"]["id_entreprise"]
    assert client.patch(f"/candidats/{cid}", json={"canal_prefere": "sms"}).json()["canal_prefere"] == "sms"
    r = client.patch(f"/entreprises-utilisatrices/{eid}", json={"canal_prefere": "email"})
    assert r.json()["canal_prefere"] == "email"
    assert client.patch(f"/candidats/{cid}", json={"canal_prefere": "pigeon"}).status_code == 422
