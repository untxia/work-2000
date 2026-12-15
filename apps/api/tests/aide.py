"""Aides communes aux tests des fonctions de l'espace personnel et du portail (relevés, contrats, demandes).

Chaque fonction fait ce qu'un utilisateur ferait par l'API, pour que les tests restent lisibles : on crée l'agence, une
personne avec son espace, une mission, un créneau validé.
"""

from datetime import datetime, timedelta

from app.services import comptes

MOT_DE_PASSE = "un-mot-de-passe-solide"


def connecter_agence(client, email="agent@agence.fr", role="recruteur") -> dict:
    """En-têtes d'un compte de l'agence (créé au besoin)."""
    with client.Session() as db:
        comptes.creer_utilisateur(db, email=email, nom="Agent", mot_de_passe=MOT_DE_PASSE, role=role)
    jeton = client.post("/auth/connexion", json={"email": email, "mot_de_passe": MOT_DE_PASSE}).json()["jeton"]
    return {"Authorization": f"Bearer {jeton}"}


def creer_interimaire(client, agence, prenom, **extra) -> tuple[int, str]:
    email = f"{prenom.lower()}@exemple.fr"
    corps = {"prenom": prenom, "nom": "Test", "email": email, "consentement_contact": True, **extra}
    r = client.post("/interimaires/", json=corps, headers=agence)
    assert r.status_code == 201, r.text
    return r.json()["id_interimaire"], email


def ouvrir_l_espace(client, agence, id_interimaire, email) -> dict:
    """Invite la personne, lui fait choisir son mot de passe et la connecte : ses en-têtes."""
    invitation = client.post(f"/invitations/interimaires/{id_interimaire}", headers=agence).json()
    jeton = invitation["lien"].split("jeton=")[1]
    assert client.post("/auth/reinitialiser", json={"jeton": jeton, "mot_de_passe": MOT_DE_PASSE}).status_code == 204
    connexion = client.post("/auth/connexion", json={"email": email, "mot_de_passe": MOT_DE_PASSE}).json()["jeton"]
    return {"Authorization": f"Bearer {connexion}"}


def creer_entreprise(client, agence, nom="Boucherie Lafont", **extra) -> int:
    corps = {"nom": nom, "email_contact": "rh@lafont.fr", "localisation": "Pau", **extra}
    r = client.post("/entreprises-utilisatrices/", json=corps, headers=agence)
    assert r.status_code == 201, r.text
    return r.json()["id_entreprise"]


def creer_mission(client, agence, id_entreprise, debut, jours=1, **extra) -> int:
    corps = {
        "id_entreprise": id_entreprise, "metier": "Boucher", "localisation": "Pau",
        "date_debut": debut.isoformat(), "date_fin": (debut + timedelta(days=jours)).isoformat(),
        "nombre_postes": 2, **extra,
    }
    r = client.post("/missions/", json=corps, headers=agence)
    assert r.status_code == 201, r.text
    return r.json()["id_mission"]


def creneau_valide(client, agence, id_mission, id_interimaire, debut: datetime, fin: datetime, **extra) -> int:
    """Propose puis valide un créneau : l'identifiant de l'affectation."""
    r = client.post(
        f"/missions/{id_mission}/affectations",
        json={"id_interimaire": id_interimaire, "debut": debut.isoformat(), "fin": fin.isoformat(), **extra},
        headers=agence,
    )
    assert r.status_code == 201, r.text
    id_affectation = r.json()["id_affectation"]
    v = client.post(f"/affectations/{id_affectation}/valider", headers=agence)
    assert v.status_code == 200, v.text
    return id_affectation


def hier_a(heure: int, minute: int = 0) -> datetime:
    """Hier à l'heure donnée (heure de Paris, comme l'API) : un créneau déjà fini."""
    from app import heure as paris

    return (paris.maintenant() - timedelta(days=1)).replace(hour=heure, minute=minute, second=0, microsecond=0)
