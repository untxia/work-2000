"""Scénarios de bout en bout : matching, blocages critiques, RGPD."""


def envoi_body(monde, **extra):
    return {
        "id_candidat": monde["candidat"]["id_candidat"],
        "id_entreprise": monde["entreprise"]["id_entreprise"],
        "id_perimetre": monde["perimetre"]["id_perimetre"],
        **extra,
    }


def test_health(client):
    assert client.get("/health").json() == {"status": "ok"}


def test_matching_parfait_avec_breakdown(client, monde):
    pid = monde["perimetre"]["id_perimetre"]
    r = client.get(f"/perimetres/{pid}/candidats-match")
    assert r.status_code == 200
    (c,) = r.json()
    assert c["score"] == 100.0
    assert set(c["criteres"]) == {"Localisation", "Disponibilité", "Expérience", "Compétences", "Métier"}
    assert sum(v["poids"] for v in c["criteres"].values()) == 100


def test_competence_obligatoire_manquante_donne_zero_pour_ce_critere(client, monde):
    comp2 = client.post("/competences/", json={"nom": "Découpe"}).json()
    pid = monde["perimetre"]["id_perimetre"]
    client.post(f"/perimetres/{pid}/competences",
                json={"id_competence": comp2["id_competence"], "obligatoire": True})
    r = client.get(f"/perimetres/{pid}/candidats-match", params={"seuil": 0})
    assert r.json()[0]["criteres"]["Compétences"]["obtenu"] == 0


def test_actualiser_scores_persiste_les_criteres(client, monde):
    pid = monde["perimetre"]["id_perimetre"]
    for _ in range(2):  # idempotent : pas de doublons au second passage
        r = client.post(f"/perimetres/{pid}/actualiser-scores")
        assert r.status_code == 202
        assert r.json()["nombre_matchings"] == 1

    from app import models as m
    db = client.Session()
    assert db.query(m.Matching).count() == 1
    assert db.query(m.MatchingCritere).count() == 5


def test_envoi_nominal_puis_doublon_bloque(client, monde):
    r = client.post("/envois-profil/", json=envoi_body(monde))
    assert r.status_code == 201, r.text
    assert r.json()["statut"] == "en_attente"
    assert r.json()["score"] == 100.0
    assert "consentement" in r.json()["log_rgpd"]

    r2 = client.post("/envois-profil/", json=envoi_body(monde))
    assert r2.status_code == 409
    assert "déjà envoyé" in r2.json()["detail"]


def test_envoi_bloque_si_interdiction(client, monde):
    cid = monde["candidat"]["id_candidat"]
    r = client.post(f"/candidats/{cid}/interdictions",
                    json={"id_entreprise": monde["entreprise"]["id_entreprise"], "raison": "conflit"})
    assert r.status_code == 201
    assert client.post(f"/candidats/{cid}/interdictions",
                       json={"id_entreprise": monde["entreprise"]["id_entreprise"]}).status_code == 409

    r = client.post("/envois-profil/", json=envoi_body(monde))
    assert r.status_code == 409
    assert "interdit" in r.json()["detail"]

    iid = client.get(f"/candidats/{cid}/interdictions").json()[0]["id_interdiction"]
    assert client.delete(f"/candidats/{cid}/interdictions/{iid}").status_code == 204
    assert client.post("/envois-profil/", json=envoi_body(monde)).status_code == 201


def test_envoi_bloque_si_entreprise_refuse(client, monde):
    eid = monde["entreprise"]["id_entreprise"]
    assert client.post(f"/entreprises-utilisatrices/{eid}/refuser", json={"motif": "complet"}).status_code == 200
    r = client.post("/envois-profil/", json=envoi_body(monde))
    assert r.status_code == 409
    assert "refuse" in r.json()["detail"]


def test_envoi_bloque_sans_consentement(client, monde):
    cid = monde["candidat"]["id_candidat"]
    client.patch(f"/candidats/{cid}", json={"consentement_envoi": False})
    assert client.post("/envois-profil/", json=envoi_body(monde)).status_code == 403


def test_envoi_bloque_si_score_insuffisant(client, monde):
    cid = monde["candidat"]["id_candidat"]
    client.patch(f"/candidats/{cid}", json={
        "statut_disponibilite": "indisponible", "localisation": "Lille",
        "experience_annees": 0, "metier": "Maçon", "code_rome": "F1703",
    })
    r = client.post("/envois-profil/", json=envoi_body(monde))
    assert r.status_code == 422
    assert "Score insuffisant" in r.json()["detail"]


def test_suivi_statut_envoi(client, monde):
    eid = client.post("/envois-profil/", json=envoi_body(monde)).json()["id_envoi"]
    r = client.patch(f"/envois-profil/{eid}", json={"statut": "accepte"})
    assert r.json()["statut"] == "accepte"
    assert "statut -> accepte" in r.json()["log_rgpd"]
    assert client.patch(f"/envois-profil/{eid}", json={"statut": "nimporte"}).status_code == 422
    assert len(client.get("/envois-profil/", params={"statut": "accepte"}).json()) == 1


def test_droit_a_l_oubli_anonymise_et_exclut_du_matching(client, monde):
    cid = monde["candidat"]["id_candidat"]
    pid = monde["perimetre"]["id_perimetre"]
    assert client.delete(f"/candidats/{cid}").status_code == 204
    assert client.get(f"/candidats/{cid}").status_code == 404
    assert client.get(f"/perimetres/{pid}/candidats-match", params={"seuil": 0}).json() == []
    # l'email est libéré et anonymisé : on peut recréer un candidat avec la même adresse
    r = client.post("/candidats/", json={"prenom": "A", "nom": "B", "email": "jean@example.com", "localisation": "Pau"})
    assert r.status_code == 201


def test_email_candidat_unique(client, monde):
    r = client.post("/candidats/", json={"prenom": "A", "nom": "B", "email": "jean@example.com", "localisation": "Pau"})
    assert r.status_code == 409


def test_perimetre_inconnu(client):
    assert client.get("/perimetres/999").status_code == 404
    assert client.get("/perimetres/999/candidats-match").status_code == 404


def test_suppression_perimetre_en_cascade(client, monde):
    pid = monde["perimetre"]["id_perimetre"]
    client.post(f"/perimetres/{pid}/actualiser-scores")
    assert client.delete(f"/perimetres/{pid}").status_code == 204
    assert client.get(f"/perimetres/{pid}").status_code == 404


def test_envoi_renvoie_les_noms_pour_l_affichage(client, monde):
    envoi = client.post("/envois-profil/", json=envoi_body(monde)).json()
    assert envoi["candidat_nom"] == "Jean Dupont"
    assert envoi["entreprise_nom"] == "Boucherie Martin"
    (liste,) = client.get("/envois-profil/").json()
    assert liste["candidat_nom"] == "Jean Dupont"
