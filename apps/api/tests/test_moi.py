"""Espace personnel (`/moi`) : profil, planning, réponses, absences et pièces d'une personne connectée.

Un point domine : une personne ne voit et ne change que ses propres données.
"""

import base64
from datetime import datetime, timedelta

import pytest

from app import models as m
from app.services import comptes

MOT_DE_PASSE = "un-mot-de-passe-solide"
IBAN = "FR7630006000011234567890189"
NIR = "184127645108946"
PDF = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n"
PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32


@pytest.fixture(autouse=True)
def _essais_remis_a_zero():
    comptes.reinitialiser_essais()


def _b64(octets: bytes) -> str:
    return base64.b64encode(octets).decode()


@pytest.fixture()
def agence(client):
    with client.Session() as db:
        comptes.creer_utilisateur(db, email="agent@agence.fr", nom="Agent", mot_de_passe=MOT_DE_PASSE, role="recruteur")
    jeton = client.post("/auth/connexion", json={"email": "agent@agence.fr", "mot_de_passe": MOT_DE_PASSE}).json()["jeton"]
    return {"Authorization": f"Bearer {jeton}"}


def _inviter_et_connecter(client, agence, chemin, id_personne, email):
    invitation = client.post(f"/invitations/{chemin}/{id_personne}", headers=agence).json()
    jeton = invitation["lien"].split("jeton=")[1]
    assert client.post("/auth/reinitialiser", json={"jeton": jeton, "mot_de_passe": MOT_DE_PASSE}).status_code == 204
    connexion = client.post("/auth/connexion", json={"email": email, "mot_de_passe": MOT_DE_PASSE}).json()["jeton"]
    return {"Authorization": f"Bearer {connexion}"}


def _interimaire(client, agence, prenom, **extra):
    email = f"{prenom.lower()}@exemple.fr"
    corps = {"prenom": prenom, "nom": "Test", "email": email, "consentement_contact": True, **extra}
    r = client.post("/interimaires/", json=corps, headers=agence)
    assert r.status_code == 201, r.text
    return r.json()["id_interimaire"], email


@pytest.fixture()
def ana(client, agence):
    """Ana, intérimaire avec son espace personnel : (identifiant, en-têtes)."""
    iid, email = _interimaire(client, agence, "Ana")
    return iid, _inviter_et_connecter(client, agence, "interimaires", iid, email)


@pytest.fixture()
def ben(client, agence):
    iid, email = _interimaire(client, agence, "Ben")
    return iid, _inviter_et_connecter(client, agence, "interimaires", iid, email)


def _mission(client, agence, debut=None, jours=3):
    debut = debut or (datetime.now() + timedelta(days=2)).replace(hour=8, minute=0, second=0, microsecond=0)
    entreprise = client.post(
        "/entreprises-utilisatrices/", json={"nom": "Boucherie Lafont", "email_contact": "rh@lafont.fr"}, headers=agence
    ).json()["id_entreprise"]
    r = client.post("/missions/", json={
        "id_entreprise": entreprise, "metier": "Boucher", "localisation": "Pau",
        "date_debut": debut.isoformat(), "date_fin": (debut + timedelta(days=jours)).isoformat(), "nombre_postes": 2,
    }, headers=agence)
    assert r.status_code == 201, r.text
    return r.json()["id_mission"], debut


def _proposer(client, agence, id_mission, iid, **extra):
    r = client.post(f"/missions/{id_mission}/affectations", json={"id_interimaire": iid, **extra}, headers=agence)
    assert r.status_code == 201, r.text
    return r.json()["id_affectation"]


def _repondre(client, entetes, id_creneau, reponse, motif=None):
    corps = {"reponse": reponse, **({"motif": motif} if motif else {})}
    return client.post(f"/moi/creneaux/{id_creneau}/reponse", json=corps, headers=entetes)


def _declarer(client, entetes, debut, fin, **extra):
    return client.post("/moi/absences", json={"debut": debut.isoformat(), "fin": fin.isoformat(), **extra}, headers=entetes)


def _etat_piece(client, entetes, type_document="piece_identite"):
    requis = client.get("/moi/documents", headers=entetes).json()["requis"]
    return {p["type_document"]: p["etat"] for p in requis}[type_document]


def _controler(client, entetes, iid, id_document, verification, commentaire=None):
    corps = {"verification": verification, **({"commentaire": commentaire} if commentaire else {})}
    return client.patch(f"/interimaires/{iid}/documents/{id_document}/verification", json=corps, headers=entetes)


def _periode(debut, jours=7):
    return {"du": (debut - timedelta(days=1)).isoformat(), "au": (debut + timedelta(days=jours)).isoformat()}


# --- accès -----------------------------------------------------------------------------------------------------------


def test_l_agence_n_entre_pas_dans_l_espace_personnel(client, agence):
    for chemin in ("/moi", "/moi/absences", "/moi/documents"):
        assert client.get(chemin, headers=agence).status_code == 403
    assert client.get("/moi").status_code == 401


def test_un_candidat_n_a_que_son_profil(client, agence):
    corps = {"prenom": "Jean", "nom": "Dupont", "email": "jean@exemple.fr", "localisation": "Pau",
             "statut_disponibilite": "immédiat", "consentement_envoi": True}
    cid = client.post("/candidats/", json=corps, headers=agence).json()["id_candidat"]
    jean = _inviter_et_connecter(client, agence, "candidats", cid, "jean@exemple.fr")

    profil = client.get("/moi", headers=jean).json()
    assert profil["type"] == "candidat" and profil["statut_disponibilite"] == "immédiat"
    modifie = client.patch("/moi/profil", json={"statut_disponibilite": "semaine", "telephone": "0600000009"}, headers=jean)
    assert modifie.json()["statut_disponibilite"] == "semaine" and modifie.json()["telephone"] == "0600000009"
    assert client.patch("/moi/profil", json={"rib": IBAN}, headers=jean).status_code == 422  # réservé aux intérimaires
    for chemin in ("/moi/planning?du=2026-11-01T00:00:00&au=2026-11-08T00:00:00", "/moi/absences", "/moi/documents"):
        assert client.get(chemin, headers=jean).status_code == 403


# --- profil -----------------------------------------------------------------------------------------------------------


def test_le_profil_dit_ce_qu_il_reste_a_completer(client, ana):
    profil = client.get("/moi", headers=ana[1]).json()
    assert profil["type"] == "interimaire" and profil["email"] == "ana@exemple.fr"
    etats = {e["code"]: e["etat"] for e in profil["a_completer"]}
    assert etats == {"rib": "manquant", "numero_secu": "manquant", "piece_identite": "manquant",
                     "justificatif_rib": "manquant", "attestation_secu": "manquant"}


def test_la_personne_complete_son_rib_et_son_numero_de_secu_sans_les_revoir_en_clair(client, ana):
    r = client.patch("/moi/profil", json={"rib": IBAN, "numero_secu": NIR, "telephone": " 0611223344 "}, headers=ana[1])
    assert r.status_code == 200, r.text
    profil = r.json()
    assert profil["rib_masque"] == "**** 0189" and profil["numero_secu_masque"] == "**** 8946"
    assert profil["telephone"] == "0611223344"
    assert IBAN not in r.text and NIR not in r.text
    assert {e["code"] for e in profil["a_completer"]} == {"piece_identite", "justificatif_rib", "attestation_secu"}


def test_un_rib_ou_un_numero_de_secu_invalide_est_refuse(client, ana):
    assert client.patch("/moi/profil", json={"rib": "FR00 0000"}, headers=ana[1]).status_code == 422
    assert client.patch("/moi/profil", json={"numero_secu": "123"}, headers=ana[1]).status_code == 422


def test_la_personne_retire_puis_redonne_son_consentement(client, ana):
    assert client.patch("/moi/profil", json={"consentement": False}, headers=ana[1]).json()["consentement"] is False
    assert client.patch("/moi/profil", json={"consentement": True}, headers=ana[1]).json()["consentement"] is True
    with client.Session() as db:
        assert db.get(m.Interimaire, ana[0]).date_consentement is not None


# --- planning et réponses -------------------------------------------------------------------------------------------


def test_chacun_ne_voit_que_son_planning(client, agence, ana, ben):
    id_mission, debut = _mission(client, agence)
    _proposer(client, agence, id_mission, ana[0], pause_minutes=30, note="Chaussures de sécurité")
    _proposer(client, agence, id_mission, ben[0])

    p = client.get("/moi/planning", params=_periode(debut), headers=ana[1]).json()
    assert len(p["creneaux"]) == 1
    c = p["creneaux"][0]
    attendu = ("Boucher", "Boucherie Lafont", "propose", "en_attente")
    assert (c["metier"], c["entreprise"], c["statut"], c["reponse"]) == attendu
    assert c["pause_minutes"] == 30 and c["note"] == "Chaussures de sécurité"
    assert len(client.get("/moi/planning", params=_periode(debut), headers=ben[1]).json()["creneaux"]) == 1


def test_le_planning_refuse_une_periode_incorrecte(client, ana):
    base = "/moi/planning?du=2026-11-01T00:00:00"
    assert client.get(base + "&au=2026-10-01T00:00:00", headers=ana[1]).status_code == 422
    assert client.get(base + "&au=2027-06-01T00:00:00", headers=ana[1]).status_code == 422


def test_la_personne_dit_si_elle_est_la_et_l_agence_le_voit(client, agence, ana):
    id_mission, debut = _mission(client, agence)
    id_creneau = _proposer(client, agence, id_mission, ana[0])

    r = _repondre(client, ana[1], id_creneau, "accepte")
    assert r.status_code == 200 and r.json()["reponse"] == "accepte"
    vu = client.get(f"/missions/{id_mission}/affectations", headers=agence).json()[0]
    assert vu["reponse_interimaire"] == "accepte" and vu["reponse_le"] is not None and vu["statut"] == "propose"

    r = _repondre(client, ana[1], id_creneau, "refuse", "  Rendez-vous médical  ")
    assert r.json()["reponse"] == "refuse" and r.json()["reponse_motif"] == "Rendez-vous médical"


def test_un_refus_sur_un_creneau_valide_n_annule_rien(client, agence, ana):
    id_mission, _ = _mission(client, agence)
    id_creneau = _proposer(client, agence, id_mission, ana[0])
    client.post(f"/affectations/{id_creneau}/valider", headers=agence)
    _repondre(client, ana[1], id_creneau, "refuse", "Empêchée")
    vu = client.get(f"/missions/{id_mission}/affectations", headers=agence).json()[0]
    assert vu["statut"] == "valide" and vu["reponse_interimaire"] == "refuse"  # l'agence est prévenue et décide


def test_on_ne_repond_pas_pour_un_autre_ni_pour_un_creneau_passe_ou_annule(client, agence, ana, ben):
    id_mission, debut = _mission(client, agence)
    id_creneau = _proposer(client, agence, id_mission, ana[0])
    assert _repondre(client, ben[1], id_creneau, "accepte").status_code == 404
    assert _repondre(client, ana[1], id_creneau, "en_attente").status_code == 422
    assert _repondre(client, ana[1], 9999, "accepte").status_code == 404

    client.post(f"/affectations/{id_creneau}/annuler", headers=agence)
    assert _repondre(client, ana[1], id_creneau, "accepte").status_code == 409

    passe, _ = _mission(client, agence, debut=datetime.now() - timedelta(days=10), jours=2)
    with client.Session() as db:  # une mission passée ne se propose pas par l'API : on l'écrit directement
        a = m.Affectation(
            id_mission=passe,
            id_interimaire=ana[0],
            debut=datetime.now() - timedelta(days=9),
            fin=datetime.now() - timedelta(days=8),
        )
        db.add(a)
        db.commit()
        id_passe = a.id_affectation
    assert _repondre(client, ana[1], id_passe, "accepte").status_code == 409


# --- absences -----------------------------------------------------------------------------------------------------------


def test_la_personne_declare_une_absence_et_l_agence_la_voit(client, agence, ana):
    debut = (datetime.now() + timedelta(days=30)).replace(hour=0, minute=0, second=0, microsecond=0)
    r = _declarer(client, ana[1], debut, debut + timedelta(days=7), motif="  Vacances  ")
    assert r.status_code == 201, r.text
    corps = r.json()
    assert corps["absence"]["origine"] == "interimaire" and corps["absence"]["retirable"] is True
    assert corps["absence"]["motif"] == "Vacances" and corps["creneaux_concernes"] == []

    liste = client.get("/moi/absences", headers=ana[1]).json()
    assert [a["motif"] for a in liste] == ["Vacances"]
    periode = {"du": debut.isoformat(), "au": (debut + timedelta(days=8)).isoformat()}
    calendrier = client.get("/planning/", params=periode, headers=agence).json()
    assert [(x["id_interimaire"], x["origine"]) for x in calendrier["indisponibilites"]] == [(ana[0], "interimaire")]


def test_une_absence_sur_une_mission_validee_la_signale_sans_l_annuler(client, agence, ana):
    id_mission, debut = _mission(client, agence)
    id_creneau = _proposer(client, agence, id_mission, ana[0])
    client.post(f"/affectations/{id_creneau}/valider", headers=agence)
    r = _declarer(client, ana[1], debut, debut + timedelta(days=1))
    assert [c["id_affectation"] for c in r.json()["creneaux_concernes"]] == [id_creneau]
    assert client.get(f"/missions/{id_mission}/affectations", headers=agence).json()[0]["statut"] == "valide"


def test_une_absence_incoherente_est_refusee(client, ana):
    maintenant = datetime.now().replace(microsecond=0)
    assert _declarer(client, ana[1], maintenant, maintenant).status_code == 422
    assert _declarer(client, ana[1], maintenant, maintenant + timedelta(days=400)).status_code == 422


def test_on_retire_ses_absences_mais_pas_celles_des_autres_ni_celles_de_l_agence(client, agence, ana, ben):
    debut = (datetime.now() + timedelta(days=5)).replace(microsecond=0)
    fin = debut + timedelta(days=1)
    mienne = _declarer(client, ana[1], debut, fin).json()["absence"]
    periode = {"debut": debut.isoformat(), "fin": fin.isoformat()}
    de_l_agence = client.post(f"/interimaires/{ana[0]}/indisponibilites", json=periode, headers=agence).json()

    assert client.delete(f"/moi/absences/{mienne['id_indisponibilite']}", headers=ben[1]).status_code == 404
    refus = client.delete(f"/moi/absences/{de_l_agence['id_indisponibilite']}", headers=ana[1])
    assert refus.status_code == 409 and "agence" in refus.json()["detail"]
    assert sorted(a["retirable"] for a in client.get("/moi/absences", headers=ana[1]).json()) == [False, True]
    assert client.delete(f"/moi/absences/{mienne['id_indisponibilite']}", headers=ana[1]).status_code == 204
    assert client.delete(f"/moi/absences/{mienne['id_indisponibilite']}", headers=ana[1]).status_code == 404


# --- pièces -----------------------------------------------------------------------------------------------------------


def _deposer(client, entetes, contenu=PDF, type_document="piece_identite", nom="identite.pdf", **extra):
    return client.post("/moi/documents", json={"type_document": type_document, "nom_fichier": nom,
                                               "contenu": _b64(contenu), **extra}, headers=entetes)


def test_la_personne_voit_les_pieces_demandees(client, ana):
    corps = client.get("/moi/documents", headers=ana[1]).json()
    assert [(p["type_document"], p["etat"]) for p in corps["requis"]] == [
        ("piece_identite", "manquant"), ("justificatif_rib", "manquant"), ("attestation_secu", "manquant")]
    assert corps["documents"] == []


def test_deposer_une_piece_la_met_a_verifier_et_l_agence_est_prevenue(client, agence, ana):
    r = _deposer(client, ana[1], nom="../../etc/passwd.exe")
    assert r.status_code == 201, r.text
    d = r.json()
    assert d["verification"] == "a_verifier" and d["taille"] == len(PDF)
    assert d["nom_fichier"] == "passwd.pdf"  # ni chemin, ni extension trompeuse : l'extension suit le vrai format

    assert _etat_piece(client, ana[1]) == "a_verifier"
    dossier = client.get(f"/interimaires/{ana[0]}/dossier", headers=agence).json()
    assert dossier["documents_a_verifier"] == ["piece_identite"]
    assert dossier["documents_manquants"] == ["justificatif_rib", "attestation_secu"]
    docs = client.get(f"/interimaires/{ana[0]}/documents", headers=agence).json()
    assert docs[0]["verification"] == "a_verifier" and docs[0]["nom_fichier"] == "passwd.pdf"


def test_le_fichier_est_chiffre_en_base_et_se_retelecharge_tel_quel(client, agence, ana):
    d = _deposer(client, ana[1], contenu=PNG, nom="photo.PNG").json()
    with client.Session() as db:
        stocke = db.get(m.DocumentInterimaire, d["id_document"]).contenu
    assert stocke != PNG and b"PNG" not in stocke

    perso = client.get(f"/moi/documents/{d['id_document']}/fichier", headers=ana[1])
    assert perso.status_code == 200 and perso.content == PNG and perso.headers["content-type"] == "image/png"
    assert perso.headers["x-content-type-options"] == "nosniff" and "attachment" in perso.headers["content-disposition"]
    agent = client.get(f"/interimaires/{ana[0]}/documents/{d['id_document']}/fichier", headers=agence)
    assert agent.status_code == 200 and agent.content == PNG


def test_un_fichier_qui_n_est_pas_un_pdf_ou_une_image_est_refuse(client, ana):
    programme = _deposer(client, ana[1], contenu=b"MZ\x90\x00 programme", nom="virus.pdf")
    assert programme.status_code == 422  # le nom annoncé ne compte pas : seul le contenu est examiné
    assert _deposer(client, ana[1], contenu=b"du texte").status_code == 422
    assert _deposer(client, ana[1], contenu=b"").status_code == 422
    corps = {"type_document": "piece_identite", "nom_fichier": "a.pdf", "contenu": "***"}
    assert client.post("/moi/documents", json=corps, headers=ana[1]).status_code == 422


def test_un_fichier_trop_gros_est_refuse(client, ana):
    gros = PDF + b"0" * (3 * 1024 * 1024)
    r = _deposer(client, ana[1], contenu=gros)
    assert r.status_code == 422 and "trop gros" in r.json()["detail"]


def test_vingt_pieces_au_plus(client, ana):
    for _ in range(20):
        assert _deposer(client, ana[1]).status_code == 201
    assert _deposer(client, ana[1]).status_code == 409


def test_l_agence_refuse_une_piece_la_personne_la_redepose_puis_l_agence_la_valide(client, agence, ana):
    d = _deposer(client, ana[1]).json()
    assert _controler(client, agence, ana[0], d["id_document"], "refuse").status_code == 422  # un refus s'explique

    _controler(client, agence, ana[0], d["id_document"], "refuse", "Photo floue, merci de la refaire")
    corps = client.get("/moi/documents", headers=ana[1]).json()
    assert _etat_piece(client, ana[1]) == "refuse"
    assert corps["documents"][0]["commentaire"] == "Photo floue, merci de la refaire"
    assert client.get(f"/interimaires/{ana[0]}/dossier", headers=agence).json()["documents_refuses"] == ["piece_identite"]

    nouveau = _deposer(client, ana[1], nom="identite2.pdf").json()
    assert _etat_piece(client, ana[1]) == "a_verifier"
    _controler(client, agence, ana[0], nouveau["id_document"], "verifie")
    assert _etat_piece(client, ana[1]) == "verifie"
    # une pièce validée ne se retire plus d'elle-même
    assert client.delete(f"/moi/documents/{nouveau['id_document']}", headers=ana[1]).status_code == 409


def test_la_personne_retire_une_piece_pas_encore_validee(client, ana):
    d = _deposer(client, ana[1]).json()
    assert client.delete(f"/moi/documents/{d['id_document']}", headers=ana[1]).status_code == 204
    assert client.get("/moi/documents", headers=ana[1]).json()["documents"] == []


def test_une_piece_expiree_est_signalee(client, ana):
    hier = (datetime.now() - timedelta(days=1)).isoformat()
    _deposer(client, ana[1], date_expiration=hier)
    assert _etat_piece(client, ana[1]) == "expire"


def test_les_pieces_d_une_personne_sont_hors_de_portee_d_une_autre(client, agence, ana, ben):
    d = _deposer(client, ana[1]).json()
    assert client.get(f"/moi/documents/{d['id_document']}/fichier", headers=ben[1]).status_code == 404
    assert client.delete(f"/moi/documents/{d['id_document']}", headers=ben[1]).status_code == 404
    assert client.get("/moi/documents", headers=ben[1]).json()["documents"] == []
    # et une personne ne passe pas par les routes de l'agence pour lire un fichier
    assert client.get(f"/interimaires/{ana[0]}/documents/{d['id_document']}/fichier", headers=ben[1]).status_code == 403
    assert _controler(client, ana[1], ana[0], d["id_document"], "verifie").status_code == 403


# --- ce que l'agence voit -----------------------------------------------------------------------------------------------


def test_l_agence_voit_les_pieces_a_verifier(client, agence, ana, ben):
    _deposer(client, ana[1])
    d = _deposer(client, ben[1], type_document="justificatif_rib", nom="rib.pdf").json()
    signalements = client.get("/signalements/", headers=agence).json()
    assert sorted(p["interimaire_nom"] for p in signalements["pieces_a_verifier"]) == ["Ana Test", "Ben Test"]

    _controler(client, agence, ben[0], d["id_document"], "verifie")
    reste = client.get("/signalements/", headers=agence).json()["pieces_a_verifier"]
    assert [p["interimaire_nom"] for p in reste] == ["Ana Test"]


def test_l_agence_voit_un_empechement_sur_une_mission_validee_mais_pas_sur_une_proposition(client, agence, ana, ben):
    id_mission, _ = _mission(client, agence)
    valide = _proposer(client, agence, id_mission, ana[0])
    propose = _proposer(client, agence, id_mission, ben[0])
    client.post(f"/affectations/{valide}/valider", headers=agence)
    _repondre(client, ana[1], valide, "refuse", "Empêchée")
    _repondre(client, ben[1], propose, "refuse")  # une proposition refusée se voit déjà dans « À valider »

    empechements = client.get("/signalements/", headers=agence).json()["empechements"]
    assert [(e["interimaire_nom"], e["motif"], e["metier"]) for e in empechements] == [("Ana Test", "Empêchée", "Boucher")]


def test_une_absence_declaree_sur_une_mission_validee_est_a_traiter(client, agence, ana, ben):
    id_mission, debut = _mission(client, agence)
    valide = _proposer(client, agence, id_mission, ana[0])
    client.post(f"/affectations/{valide}/valider", headers=agence)
    _declarer(client, ana[1], debut, debut + timedelta(days=1), motif="Congés")
    _declarer(client, ben[1], debut, debut + timedelta(days=1))  # Ben n'a aucune mission : rien à traiter

    absences = client.get("/signalements/", headers=agence).json()["absences_a_traiter"]
    resume = [(a["interimaire_nom"], a["motif"], [x["metier"] for x in a["missions"]]) for a in absences]
    assert resume == [("Ana Test", "Congés", ["Boucher"])]


def test_les_signalements_sont_reserves_a_l_agence(client, ana):
    assert client.get("/signalements/", headers=ana[1]).status_code == 403


# --- corrections de la relecture et de l'audit de sécurité -------------------------------------------------------------


def test_un_nom_de_fichier_en_ecriture_non_latine_se_retelecharge(client, agence, ana):
    iid, entetes = ana
    d = _deposer(client, entetes, nom="Pièce d’identité 日本 €.pdf").json()
    for url, qui in ((f"/moi/documents/{d['id_document']}/fichier", entetes),
                     (f"/interimaires/{iid}/documents/{d['id_document']}/fichier", agence)):
        r = client.get(url, headers=qui)
        assert r.status_code == 200 and r.content == PDF
        assert "filename*=UTF-8''" in r.headers["content-disposition"]


def test_un_compte_en_lecture_seule_ne_telecharge_pas_les_pieces(client, agence, ana):
    iid, entetes = ana
    d = _deposer(client, entetes).json()
    with client.Session() as db:
        comptes.creer_utilisateur(db, email="lec@agence.fr", nom="Lec", mot_de_passe=MOT_DE_PASSE, role="lecteur")
    jeton = client.post("/auth/connexion", json={"email": "lec@agence.fr", "mot_de_passe": MOT_DE_PASSE}).json()["jeton"]
    r = client.get(f"/interimaires/{iid}/documents/{d['id_document']}/fichier", headers={"Authorization": f"Bearer {jeton}"})
    assert r.status_code == 403


def test_une_piece_deposee_ne_complete_le_dossier_qu_une_fois_verifiee(client, agence, ana):
    iid, entetes = ana
    client.patch("/moi/profil", json={"rib": IBAN, "numero_secu": NIR}, headers=entetes)
    requis = ("piece_identite", "justificatif_rib", "attestation_secu")
    depots = [_deposer(client, entetes, type_document=t).json() for t in requis]
    assert client.get(f"/interimaires/{iid}/dossier", headers=agence).json()["complet"] is False
    for d in depots:
        _controler(client, agence, iid, d["id_document"], "verifie")
    assert client.get(f"/interimaires/{iid}/dossier", headers=agence).json()["complet"] is True


def test_le_dernier_depot_decide_pour_la_personne_comme_pour_l_agence(client, agence, ana):
    iid, entetes = ana
    premier = _deposer(client, entetes).json()
    _controler(client, agence, iid, premier["id_document"], "verifie")
    second = _deposer(client, entetes).json()
    _controler(client, agence, iid, second["id_document"], "refuse", "Photo floue")
    assert _etat_piece(client, entetes) == "refuse"
    dossier = client.get(f"/interimaires/{iid}/dossier", headers=agence).json()
    assert "piece_identite" in dossier["documents_refuses"] and dossier["complet"] is False


def test_l_activite_dans_l_espace_compte_comme_un_contact(client, ana):
    iid, entetes = ana
    with client.Session() as db:
        db.get(m.Interimaire, iid).date_dernier_contact = datetime.now() - timedelta(days=700)
        db.commit()
    client.patch("/moi/profil", json={"telephone": "0600000000"}, headers=entetes)
    with client.Session() as db:
        assert datetime.now() - db.get(m.Interimaire, iid).date_dernier_contact < timedelta(minutes=1)


def test_une_disponibilite_vide_est_refusee_proprement(client, agence):
    with client.Session() as db:
        c = m.Candidat(
            prenom="Cleo", nom="Test", email="cleo@exemple.fr", localisation="Pau", statut_disponibilite="immédiate"
        )
        db.add(c)
        db.commit()
        cid = c.id_candidat
    entetes = _inviter_et_connecter(client, agence, "candidats", cid, "cleo@exemple.fr")
    assert client.patch("/moi/profil", json={"statut_disponibilite": None}, headers=entetes).status_code == 422


def test_le_lien_d_un_compte_deja_utilise_n_est_plus_rendu_a_l_agence(client, agence, ana):
    iid, _ = ana  # Ana s'est connectée : son compte a servi
    r = client.post(f"/invitations/interimaires/{iid}", headers=agence)
    assert r.status_code == 201 and r.json()["lien"] is None


# --- désinscription ----------------------------------------------------------------------------------------------------


def test_la_personne_se_desinscrit_et_tout_est_efface(client, agence, ana):
    iid, entetes = ana
    client.patch("/moi/profil", json={"rib": IBAN, "numero_secu": NIR}, headers=entetes)
    _deposer(client, entetes)
    assert client.post("/moi/desinscription", headers=entetes).status_code == 204
    with client.Session() as db:
        i = db.get(m.Interimaire, iid)
        assert i.supprime_le is not None and i.nom == "Anonyme" and i.rib is None and i.documents == []
    # son compte ne s'ouvre plus
    assert client.get("/moi", headers=entetes).status_code == 401


def test_pas_de_desinscription_avec_une_mission_validee_a_venir(client, agence, ana):
    iid, entetes = ana
    id_mission, _ = _mission(client, agence)
    a = _proposer(client, agence, id_mission, iid)
    client.post(f"/affectations/{a}/valider", headers=agence)
    r = client.post("/moi/desinscription", headers=entetes)
    assert r.status_code == 409 and "contactez votre agence" in r.json()["detail"]
