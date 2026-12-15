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
    assert corps["par_categorie"] == {"dossiers": 0, "contrats": 0, "rgpd": 0, "planning": 0, "demandes": 0}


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


# ---- visite médicale, habilitations, 48 heures, période d'essai, récapitulatif par mail ----


def test_repere_une_habilitation_perimee_pendant_une_mission(client):
    debut = datetime.now() + timedelta(days=3)
    iid = _interimaire(client, "Ana")
    _dossier_complet(client, iid)
    _valider(client, _mission(client, _entreprise(client), debut, duree=timedelta(days=5)), iid)
    client.post(f"/interimaires/{iid}/documents", json={"type_document": "visite_medicale"})
    expire = _iso(debut + timedelta(days=1))
    client.post(f"/interimaires/{iid}/documents", json={"type_document": "caces", "date_expiration": expire})
    (c,) = _constats(client, "habilitation_perimee")
    assert c["detail"].startswith("CACES valable jusqu'au") and c["important"] is True
    # la même pièce n'est pas signalée une seconde fois comme « expire bientôt »
    assert _constats(client, "piece_expire_bientot") == []
    assert _constats(client, "visite_medicale_absente") == []


def test_repere_une_visite_medicale_absente_avant_une_mission(client):
    iid = _interimaire(client, "Ana")
    _dossier_complet(client, iid)
    _valider(client, _mission(client, _entreprise(client), datetime.now() + timedelta(days=2)), iid)
    (c,) = _constats(client, "visite_medicale_absente")
    assert c["id_cible"] == iid


def test_repere_plus_de_48_heures_dans_la_semaine(client):
    entreprise = _entreprise(client)
    iid = _interimaire(client, "Ana")
    _dossier_complet(client, iid)
    lundi = (datetime.now() + timedelta(days=14)).replace(hour=6, minute=0, second=0)
    lundi -= timedelta(days=lundi.weekday())
    mission = _mission(client, entreprise, lundi, duree=timedelta(days=6))
    for jour in range(5):  # 5 créneaux de 10 h 30 = 52 h 30
        _valider(client, mission, iid, debut=lundi + timedelta(days=jour), duree=timedelta(hours=10, minutes=30))
    (c,) = _constats(client, "duree_hebdo_depassee")
    assert "52 h de travail" in c["detail"] or "53 h de travail" in c["detail"]


def test_repere_la_fin_de_la_periode_d_essai(client):
    from app.services import vigilance

    assert vigilance.jours_d_essai(timedelta(days=10)) == 2
    assert vigilance.jours_d_essai(timedelta(days=45)) == 3
    assert vigilance.jours_d_essai(timedelta(days=90)) == 5
    iid = _interimaire(client, "Ana")
    _dossier_complet(client, iid)
    # mission de 10 jours commencée le lundi 23 novembre 2026 : 2 jours travaillés d'essai, jusqu'au mardi 24
    lundi = datetime(2026, 11, 23, 8, 0)
    _valider(client, _mission(client, _entreprise(client), lundi, duree=timedelta(days=10)), iid)
    with client.Session() as db:
        types = lambda quand: [c.type for c, _ in vigilance.constats(db, quand)]  # noqa: E731
        assert "fin_periode_essai" in types(datetime(2026, 11, 23, 12, 0))
        assert "fin_periode_essai" not in types(datetime(2026, 11, 26, 12, 0))  # l'essai est fini


def test_le_recapitulatif_part_par_mail_aux_administrateurs(client, monkeypatch):
    from app.services import comptes, fournisseurs

    envoyes = []

    class FauxMail:
        def envoyer(self, canal, adresse, objet, contenu):
            envoyes.append((adresse, objet, contenu))

    monkeypatch.setattr(fournisseurs, "fournisseur_pour", lambda canal: FauxMail())
    entreprise = _entreprise(client)
    with client.Session() as db:
        comptes.creer_utilisateur(db, email="chef@x.fr", nom="Chef", mot_de_passe="motdepasse-long", role="admin")
    jeton = client.post("/auth/connexion", json={"email": "chef@x.fr", "mot_de_passe": "motdepasse-long"}).json()["jeton"]
    entete = {"Authorization": f"Bearer {jeton}"}

    # rien d'urgent : pas de mail
    r = client.post("/agent/vigilance/recapitulatif", headers=entete).json()
    assert r["envoye"] is False and r["points"] == 0 and envoyes == []

    client.post(
        "/missions/",
        headers=entete,
        json={
            "id_entreprise": entreprise["id_entreprise"],
            "metier": "Cariste",
            "localisation": "Pau",
            "date_debut": _iso(datetime.now() + timedelta(hours=20)),
            "date_fin": _iso(datetime.now() + timedelta(hours=28)),
        },
    )
    r = client.post("/agent/vigilance/recapitulatif", headers=entete).json()
    assert r["envoye"] is True and r["points"] == 1 and r["destinataires"] == ["chef@x.fr"]
    ((adresse, objet, contenu),) = envoyes
    assert adresse == "chef@x.fr" and "1 point(s) urgent(s)" in objet
    assert "Planning" in contenu and "Proposer ou valider des intérimaires" in contenu


def test_le_recapitulatif_dit_pourquoi_le_mail_n_est_pas_parti(client):
    from app.services import comptes

    _mission(client, _entreprise(client), datetime.now() + timedelta(hours=20))
    with client.Session() as db:
        comptes.creer_utilisateur(db, email="chef@x.fr", nom="Chef", mot_de_passe="motdepasse-long", role="admin")
    jeton = client.post("/auth/connexion", json={"email": "chef@x.fr", "mot_de_passe": "motdepasse-long"}).json()["jeton"]
    r = client.post("/agent/vigilance/recapitulatif", headers={"Authorization": f"Bearer {jeton}"}).json()
    assert r["envoye"] is False and r["raison"].startswith("Envoi impossible")



# ---- corrections de la relecture -----------------------------------------------------------------------------------


def test_une_habilitation_remplacee_ne_compte_plus(client):
    iid = _interimaire(client, "Ana")
    _dossier_complet(client, iid)
    _valider(client, _mission(client, _entreprise(client), datetime.now() + timedelta(days=3)), iid)
    client.post(f"/interimaires/{iid}/documents", json={"type_document": "visite_medicale"})
    vieux = _iso(datetime.now() - timedelta(days=400))
    client.post(f"/interimaires/{iid}/documents", json={"type_document": "caces", "date_expiration": vieux,
                                                         "date_reception": _iso(datetime.now() - timedelta(days=800))})
    client.post(f"/interimaires/{iid}/documents", json={"type_document": "caces",
                                                         "date_expiration": _iso(datetime.now() + timedelta(days=900))})
    assert _constats(client, "habilitation_perimee") == []


def test_une_seule_fin_d_essai_par_contrat_meme_en_creneaux_journaliers(client):
    from app.services import vigilance

    iid = _interimaire(client, "Ana")
    _dossier_complet(client, iid)
    lundi = datetime(2026, 11, 23, 8, 0)
    mission = _mission(client, _entreprise(client), lundi, duree=timedelta(days=20))
    for jour in range(5):
        _valider(client, mission, iid, debut=lundi + timedelta(days=jour), duree=timedelta(hours=7))
    with client.Session() as db:
        types = [c.type for c, _ in vigilance.constats(db, datetime(2026, 11, 23, 12, 0))]
    assert types.count("fin_periode_essai") == 1


def test_les_48_heures_comptent_aussi_les_creneaux_deja_faits_de_la_semaine(client):
    from app.services import vigilance

    iid = _interimaire(client, "Ana")
    _dossier_complet(client, iid)
    lundi = datetime(2026, 11, 23, 6, 0)
    mission = _mission(client, _entreprise(client), lundi, duree=timedelta(days=6))
    for jour in range(5):  # 5 × 10 h 30 = 52 h 30
        _valider(client, mission, iid, debut=lundi + timedelta(days=jour), duree=timedelta(hours=10, minutes=30))
    with client.Session() as db:
        jeudi_soir = datetime(2026, 11, 26, 20, 0)  # lundi, mardi, mercredi et jeudi sont déjà faits
        types = [c.type for c, _ in vigilance.constats(db, jeudi_soir)]
    assert "duree_hebdo_depassee" in types


def test_un_meme_point_n_apprend_qu_une_fois(client):
    _mission(client, _entreprise(client), datetime.now() + timedelta(days=4))
    (c,) = _constats(client, "mission_non_pourvue")
    client.post("/agent/vigilance/avis", json={"cle": c["cle"], "type": c["type"], "avis": "utile"})
    (une_fois,) = _constats(client, "mission_non_pourvue")
    for _ in range(5):
        client.post("/agent/vigilance/avis", json={"cle": c["cle"], "type": c["type"], "avis": "utile"})
    (apres,) = _constats(client, "mission_non_pourvue")
    assert apres["score"] == une_fois["score"] > c["score"]


def test_une_obligation_legale_ne_se_masque_pas(client):
    iid = _interimaire(client, "Ana")
    debut = datetime.now() - timedelta(days=5)
    _valider(client, _mission(client, _entreprise(client), debut, duree=timedelta(days=10)), iid)
    (c,) = _constats(client, "dpae_bloquee")
    assert c["masquable"] is False and c["urgence"] == "urgent"
    r = client.post("/agent/vigilance/avis", json={"cle": c["cle"], "type": c["type"], "avis": "inutile"})
    assert r.status_code == 409
    assert len(_constats(client, "dpae_bloquee")) == 1


def test_le_mail_des_urgences_ne_nomme_personne(client):
    from app.services import vigilance

    iid = _interimaire(client, "Zoe")
    debut = datetime.now() - timedelta(days=5)
    _valider(client, _mission(client, _entreprise(client), debut, duree=timedelta(days=10)), iid)
    with client.Session() as db:
        urgents = [(c, n) for c, n in vigilance.constats(db) if n >= vigilance.SEUIL_URGENT]
        texte = vigilance.texte_du_recapitulatif(urgents)
    assert urgents and "Zoe" not in texte and "Lafont" not in texte
    assert "DPAE bloquée" in texte
