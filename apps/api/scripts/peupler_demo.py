"""Remplit une instance de Vyra avec des données de test réalistes, par l'API (rien n'est écrit en base à la main).

    python scripts/peupler_demo.py                       # http://127.0.0.1:8000, accès ouvert (développement)
    python scripts/peupler_demo.py --url https://... --cle <clé de service ou jeton>

Crée : 30 entreprises, 50 intérimaires (dont environ 40 % avec un dossier complet), 50 candidats, des missions
réparties sur les quatre semaines autour d'aujourd'hui avec des affectations validées ou proposées, et quelques
indisponibilités. Les données sont **déterministes** (même graine) et le script peut être relancé : les personnes et
entreprises déjà présentes sont reprises, pas dupliquées ; les missions ne sont créées que s'il y en a moins de
70 (sinon elles sont laissées telles quelles).

Réservé aux environnements de test : il écrit de fausses personnes.
"""

import argparse
import json
import random
import sys
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta

PRENOMS = [
    "Nadia", "Marc", "Julie", "Hugo", "Léa", "Paul", "Sara", "Jean", "Camille", "Thomas", "Emma", "Lucas", "Chloé",
    "Nathan", "Manon", "Louis", "Inès", "Gabriel", "Zoé", "Arthur", "Alice", "Jules", "Lola", "Adam", "Anaïs",
    "Maxime", "Clara", "Antoine", "Eva", "Théo", "Louise", "Enzo", "Jade", "Raphaël", "Nina", "Tom", "Sofia",
    "Baptiste", "Yasmine", "Romain", "Océane", "Kévin", "Margaux", "Samuel", "Lucie", "Dylan", "Amélie", "Yanis",
    "Elodie", "Mathis",
]
NOMS = [
    "Benali", "Lacaze", "Moreau", "Perret", "Roux", "Girard", "Martin", "Dupont", "Bernard", "Petit", "Durand",
    "Leroy", "Lefebvre", "Mercier", "Dupuis", "Fontaine", "Rousseau", "Blanc", "Guerin", "Muller", "Henry",
    "Garnier", "Chevalier", "Francois", "Legrand", "Gauthier", "Garcia", "Perrin", "Robin", "Clement", "Morin",
    "Nicolas", "Lambert", "Faure", "Andre", "Mercadier", "Cazenave", "Lasserre", "Dubarry", "Larrieu", "Soulé",
    "Camblong", "Etcheverry", "Duhalde", "Harambillet", "Casaubon", "Lahitte", "Pédelucq", "Bordenave", "Sarrailh",
]
VILLES = [
    "Pau", "Tarbes", "Lourdes", "Bayonne", "Biarritz", "Mont-de-Marsan", "Dax", "Orthez", "Oloron-Sainte-Marie", "Bordeaux",
]
METIERS = [
    ("Boucher", "D1101"), ("Aide boucher", "D1104"), ("Serveur", "G1803"), ("Cuisinier", "G1602"), ("Plongeur", "G1605"),
    ("Mécanicien", "I1604"), ("Carrossier", "I1606"), ("Menuisier", "H2206"), ("Électricien", "F1602"), ("Maçon", "F1703"),
    ("Peintre en bâtiment", "F1606"), ("Cariste", "N1103"), ("Préparateur de commandes", "N1103"),
    ("Chauffeur livreur", "N4105"),
    ("Agent d'entretien", "K2204"), ("Manutentionnaire", "N1105"), ("Soudeur", "H2913"), ("Plombier", "F1603"),
    ("Magasinier", "N1103"), ("Employé polyvalent", "D1106"),
]
ENTREPRISES = [
    ("Boucherie Lafont", "Boucherie"), ("Café des Arts", "Restauration"), ("Garage Moulin", "Automobile"),
    ("Menuiserie Duprat", "Menuiserie"), ("Maçonnerie Pyrénées", "Maçonnerie"), ("Logistique du Sud-Ouest", "Transport"),
    ("Hôtel Beau Rivage", "Hôtellerie"), ("Brasserie Le Gave", "Restauration"), ("Électricité Larrieu", "Électricité"),
    ("Supermarché Marché Plus", "Commerce"), ("Atelier Soudure Bayonne", "Industrie"), ("Plomberie Cazenave", "Plomberie"),
    ("Transports Etcheverry", "Transport"), ("Peinture & Décor", "Peinture"), ("Entrepôt Aquitaine", "Logistique"),
    ("Restaurant Chez Mimi", "Restauration"), ("Carrosserie du Béarn", "Automobile"),
    ("Nettoyage Express", "Services"),
    ("Charcuterie Soulé", "Boucherie"), ("Boulangerie du Pont", "Alimentaire"), ("Clinique Saint-Luc", "Santé"),
    ("Camping Les Pins", "Tourisme"), ("Domaine Viticole Jurançon", "Agriculture"), ("Usine Aéro Composites", "Industrie"),
    ("Cuisine Centrale Pau", "Restauration"), ("Fromagerie des Pyrénées", "Alimentaire"),
    ("Station Thermale Dax", "Tourisme"),
    ("Imprimerie Bordenave", "Industrie"), ("Déménagements Sarrailh", "Transport"), ("Jardinerie Les Tilleuls", "Commerce"),
]
NB_MISSIONS = 70
JOURS_SEMAINE = {5, 6}  # samedi, dimanche : pas de mission planifiée par le script


def nir_valide(prefixe13: str) -> str:
    """Numéro de sécurité sociale (15 chiffres) : 13 chiffres + clé de contrôle (97 - n mod 97)."""
    return prefixe13 + f"{97 - int(prefixe13) % 97:02d}"


class Api:
    def __init__(self, base: str, cle: str | None):
        self.base = base.rstrip("/")
        self.entetes = {"Content-Type": "application/json"}
        if cle:
            self.entetes["Authorization"] = f"Bearer {cle}"

    def appeler(self, methode: str, chemin: str, corps: dict | None = None) -> tuple[int, object]:
        requete = urllib.request.Request(
            self.base + chemin, method=methode, headers=self.entetes,
            data=json.dumps(corps).encode() if corps is not None else None,
        )
        try:
            with urllib.request.urlopen(requete, timeout=30) as reponse:
                donnees = reponse.read()
                return reponse.status, json.loads(donnees) if donnees else None
        except urllib.error.HTTPError as e:
            donnees = e.read()
            return e.code, json.loads(donnees) if donnees else None

    def creer(self, chemin: str, corps: dict) -> dict:
        statut, reponse = self.appeler("POST", chemin, corps)
        if statut >= 300:
            raise SystemExit(f"POST {chemin} a échoué ({statut}) : {reponse}")
        return reponse  # type: ignore[return-value]


def principal() -> None:
    parseur = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parseur.add_argument("--url", default="http://127.0.0.1:8000", help="adresse de l'API")
    parseur.add_argument("--cle", default=None, help="clé de service ou jeton de connexion")
    args = parseur.parse_args()

    api = Api(args.url, args.cle)
    # Un générateur par section : le résultat ne dépend pas de ce qui existe déjà (le script reste rejouable).
    graine = 2026
    aujourdhui = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)

    # ---- entreprises
    hasard = random.Random(f"{graine}-entreprises")
    liste_entreprises = api.appeler("GET", "/entreprises-utilisatrices/?limit=100")[1]
    existantes = {e["nom"]: e for e in liste_entreprises}  # type: ignore[union-attr]
    entreprises = []
    for nom, secteur in ENTREPRISES:
        if nom in existantes:
            entreprises.append(existantes[nom])
            continue
        slug = "".join(c for c in nom.lower() if c.isalnum())[:20]
        entreprises.append(api.creer("/entreprises-utilisatrices/", {
            "nom": nom, "secteur": secteur, "localisation": hasard.choice(VILLES),
            "email_contact": f"rh@{slug}.exemple.fr", "canal_prefere": hasard.choice(["email", "sms", "whatsapp"]),
        }))
    print(f"{len(entreprises)} entreprises")

    # ---- personnes : 50 intérimaires puis 50 candidats, noms et prénoms mélangés sans doublon
    couples = [(p, n) for p in PRENOMS for n in NOMS]
    random.Random(f"{graine}-noms").shuffle(couples)
    hasard = random.Random(f"{graine}-interimaires")

    interimaires = []
    for numero in range(50):
        prenom, nom = couples[numero]
        complet = numero % 5 in (0, 1)  # 40 % de dossiers complets
        corps = {
            "prenom": prenom, "nom": nom, "email": f"{prenom}.{nom}.i{numero}@test.vyra.exemple".lower(),
            "telephone": f"06{hasard.randrange(10**8):08d}", "localisation": hasard.choice(VILLES),
            "canal_prefere": hasard.choice(["email", "sms", "whatsapp"]), "consentement_contact": numero % 11 != 0,
        }
        if complet:
            corps["rib"] = "FR7630006000011234567890189"
            naissance = f"{hasard.choice('12')}{hasard.randrange(10, 99)}{hasard.randrange(1, 13):02d}64"
            corps["numero_secu"] = nir_valide(f"{naissance}{hasard.randrange(100, 999)}{hasard.randrange(100, 999)}")
        statut, reponse = api.appeler("POST", "/interimaires/", corps)
        if statut == 409:  # déjà créé lors d'un passage précédent
            liste = api.appeler("GET", f"/interimaires/?recherche={urllib.parse.quote(nom)}&limit=100")[1]
            reponse = next(i for i in liste if i["email"] == corps["email"])  # type: ignore[union-attr]
        elif statut >= 300:
            raise SystemExit(f"intérimaire refusé ({statut}) : {reponse}")
        else:
            if complet:
                for type_document in ("piece_identite", "justificatif_rib", "attestation_secu"):
                    ident = reponse["id_interimaire"]  # type: ignore[index]
                    api.creer(f"/interimaires/{ident}/documents", {"type_document": type_document})
        interimaires.append(reponse)
    print(f"{len(interimaires)} intérimaires")

    hasard = random.Random(f"{graine}-candidats")
    candidats = 0
    for numero in range(50):
        prenom, nom = couples[50 + numero]
        metier, rome = hasard.choice(METIERS)
        statut, _ = api.appeler("POST", "/candidats/", {
            "prenom": prenom, "nom": nom, "email": f"{prenom}.{nom}.c{numero}@test.vyra.exemple".lower(),
            "telephone": f"07{hasard.randrange(10**8):08d}", "localisation": hasard.choice(VILLES),
            "statut_disponibilite": hasard.choice(["immédiat", "immédiat", "sous 2 semaines", "indisponible"]),
            "experience_annees": hasard.randrange(0, 15), "metier": metier, "titre_poste": metier, "code_rome": rome,
            "consentement_envoi": numero % 7 != 0, "canal_prefere": hasard.choice(["email", "sms", "whatsapp"]),
        })
        if statut < 300:
            candidats += 1
    print(f"{candidats} candidats créés ({50 - candidats} déjà présents)")

    hasard = random.Random(f"{graine}-missions")
    deja = api.appeler("GET", "/missions/?limit=100")[1]
    if len(deja) >= NB_MISSIONS:  # type: ignore[arg-type]
        print(f"{len(deja)} missions déjà présentes : missions et indisponibilités ne sont pas recréées")  # type: ignore[arg-type]
        return
    # ---- missions : sur 4 semaines autour d'aujourd'hui, une à deux affectations chacune
    occupe: dict[int, list[tuple[datetime, datetime]]] = {}
    nb_missions = nb_valides = nb_propositions = 0
    for _ in range(NB_MISSIONS):
        entreprise = hasard.choice(entreprises)
        debut = aujourdhui + timedelta(days=hasard.randrange(-14, 21))
        while debut.weekday() in JOURS_SEMAINE:
            debut += timedelta(days=1)
        fin = debut + timedelta(days=hasard.randrange(0, 5), hours=9)
        debut = debut.replace(hour=hasard.choice([7, 8, 9, 14]))
        if fin <= debut:
            fin = debut + timedelta(hours=8)
        metier, _ = hasard.choice(METIERS)
        mission = api.creer("/missions/", {
            "id_entreprise": entreprise["id_entreprise"], "metier": metier,
            "localisation": entreprise.get("localisation") or "Pau",
            "date_debut": debut.isoformat(), "date_fin": fin.isoformat(), "nombre_postes": hasard.choice([1, 1, 2]),
        })
        nb_missions += 1
        for personne in hasard.sample(interimaires, k=hasard.choice([1, 1, 2])):
            ident = personne["id_interimaire"]
            if any(d < fin and f > debut for d, f in occupe.get(ident, [])):
                continue  # déjà pris : le script n'invente pas de chevauchement
            chemin = f"/missions/{mission['id_mission']}/affectations"
            statut, affectation = api.appeler("POST", chemin, {"id_interimaire": ident})
            if statut >= 300:
                continue
            if hasard.random() < 0.7:
                statut, _ = api.appeler("POST", f"/affectations/{affectation['id_affectation']}/valider")  # type: ignore[index]
                if statut < 300:
                    occupe.setdefault(ident, []).append((debut, fin))
                    nb_valides += 1
                    continue
            nb_propositions += 1
    print(f"{nb_missions} missions, {nb_valides} affectations validées, {nb_propositions} propositions")

    hasard = random.Random(f"{graine}-indisponibilites")
    # ---- quelques indisponibilités (congés, autre emploi), sur des jours où la personne n'est pas affectée
    nb_indispos = 0
    for personne in hasard.sample(interimaires, k=14):
        debut = aujourdhui + timedelta(days=hasard.randrange(-7, 24))
        fin = debut + timedelta(days=hasard.randrange(1, 5))
        statut, _ = api.appeler("POST", f"/interimaires/{personne['id_interimaire']}/indisponibilites", {
            "debut": debut.isoformat(), "fin": fin.isoformat(),
            "motif": hasard.choice(["Congés", "Autre emploi", "Formation"]),
        })
        nb_indispos += statut < 300
    print(f"{nb_indispos} indisponibilités")


if __name__ == "__main__":
    try:
        principal()
    except urllib.error.URLError as e:
        sys.exit(f"API injoignable : {e.reason}")
