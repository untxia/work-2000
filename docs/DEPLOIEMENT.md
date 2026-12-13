# Déploiement et exploitation

Guide pour mettre Work 2000 en service et le garder en état. Le développement local est décrit dans le [README](../README.md) et le [guide de reprise](ARCHITECTURE.md).

## Ce qui tourne

| Service | Rôle | Port (lié à 127.0.0.1) |
|---|---|---|
| `db` | PostgreSQL 16, données dans le volume `pgdata` | interne |
| `api` | API FastAPI ; applique les migrations au démarrage | 8000 |
| `web` | Interface (nginx) ; relaie `/api` vers l'API | 8080 |

`docker compose up -d --build` démarre les trois. **HTTPS n'est pas inclus** : il faut un reverse proxy devant `web`.

## Réglages (fichier `.env`, jamais commité)

Copier `.env.example` en `.env`. Obligatoires en production :

| Variable | Rôle | À savoir |
|---|---|---|
| `POSTGRES_PASSWORD` | mot de passe de la base | |
| `WORK2000_JWT_SECRET` | signe les jetons de connexion | le changer déconnecte tout le monde |
| `WORK2000_ENCRYPTION_KEY` | chiffre RIB et numéro de sécurité sociale | **à sauvegarder à part de la base** : la perdre ou la changer rend ces données illisibles |

Facultatifs : `WORK2000_API_KEY` (clé de service pour le serveur MCP), `APP_URL_PUBLIQUE` (adresse de l'interface, pour le lien « mot de passe oublié »), `MESSAGERIE_FOURNISSEUR`, `SMTP_*` (mails) et `BREVO_*` (mails, SMS, WhatsApp : voir « Messagerie avec Brevo » dans ARCHITECTURE.md), `RGPD_RETENTION_JOURS`, `RGPD_PREAVIS_JOURS`, `SEUIL_ENVOI`, `AGENT_PROPOSITION_AUTO`. Générer un secret : `python -c "import secrets; print(secrets.token_urlsafe(32))"`.

## Première mise en service

```bash
cp .env.example .env            # puis renseigner les secrets
docker compose up -d --build
curl http://127.0.0.1:8000/health        # {"status":"ok"}
docker compose exec api python -m app.services.comptes creer-admin \
    --email vous@exemple.fr --nom "Votre Nom"
```

Ouvrir `http://127.0.0.1:8080`, se connecter, puis créer les autres comptes depuis l'écran **Utilisateurs**.

## HTTPS

Placer un reverse proxy (Caddy, Traefik, nginx…) devant `127.0.0.1:8080` avec un certificat. Exemple Caddy :

```
work2000.exemple.fr {
    reverse_proxy 127.0.0.1:8080
}
```

L'API n'a pas besoin d'être exposée : l'interface la joint par `/api`.

## Sauvegardes

À mettre en place **avant** de saisir de vraies données.

| Quoi | Comment | Fréquence conseillée |
|---|---|---|
| Base | `docker compose exec -T db pg_dump -U work2000 work2000 > sauvegarde.sql` | quotidienne, copie hors serveur |
| Clé de chiffrement | stockée dans un gestionnaire de secrets, **pas** avec la base | une fois, à chaque changement |
| Restauration | tester au moins une fois : `psql -U work2000 work2000 < sauvegarde.sql` | avant la mise en service |

Une sauvegarde de la base sans la clé de chiffrement ne permet pas de relire RIB et numéros de sécurité sociale.

## Tâches planifiées

La suppression à 2 ans ne se lance pas seule. Planifier (cron du serveur, par exemple une fois par semaine) :

```bash
# simulation : liste ce qui serait supprimé, ne modifie rien
docker compose exec -T api python -m app.services.rgpd
# exécution : anonymise les personnes dont la prévenance est échue
docker compose exec -T api python -m app.services.rgpd --executer
```

Récapitulatif des urgences de la veille de l'agent, par mail aux administrateurs (par exemple chaque matin à 7 h ; il faut un fournisseur de mail, `MESSAGERIE_FOURNISSEUR`) :

```bash
docker compose exec -T api python -m app.services.vigilance
```

Recommandation pour la suppression : commencer par la simulation, vérifier la liste dans l'écran **Conformité**, puis passer à `--executer` quand le circuit de prévenance est rodé. Les prévenances elles-mêmes se préparent dans **Conformité** et se valident dans **Messages**.

## Mises à jour

```bash
git pull
docker compose up -d --build        # reconstruit ; les migrations s'appliquent au démarrage de l'API
```

Faire une sauvegarde avant. Les migrations descendent aussi (`alembic downgrade`), mais certaines suppriment des colonnes : ne pas compter dessus comme sauvegarde.

## Surveillance

- `GET /health` : l'API répond et la base est joignable.
- Journaux : `docker compose logs -f api`.
- Dans l'application : compteurs « À valider », « Messages » et « Échéances » du menu, écran **Conformité**.

## Démonstration en ligne (Vercel + Supabase)

Une démonstration tourne sur `https://vyra-demo.vercel.app`, avec des **données fictives** uniquement. Ce n'est pas la mise en production : les vraies données personnelles attendent le choix de l'hébergeur final.

- **Interface et API** : un seul projet Vercel (`vyra-demo`, relié au dépôt GitHub, chaque envoi sur `main` redéploie). `vercel.json` construit l'interface (`apps/web`) et l'API (`api/index.py`, qui monte l'API sous `/api`). La fonction est placée à Paris (`cdg1`), à côté de la base.
- **Base** : projet Supabase `vyra-demo` (Paris). L'API s'y connecte par le pooler en mode transaction (port 6543) avec un rôle dédié `vyra_api` ; le schéma vient de `schema.sql`, `alembic_version` est à `0011`, et la sécurité par ligne est activée sur toutes les tables (seul `vyra_api` y a accès, la clé publique de Supabase ne lit rien).
- **Mode test** : `vercel.json` pose `VYRA_MODE_TEST=1` : la démonstration s'ouvre **sans formulaire de connexion**, en administrateur, pour la faire essayer ; un bandeau le rappelle en haut de chaque page. Pour remettre la connexion : retirer la section `env` de `vercel.json` et redéployer. À couper avant toute vraie donnée.
- **Heure** : l'API calcule toujours à l'heure de Paris (`app/heure.py`), quel que soit le réglage du serveur (Vercel est en UTC).
- **Réglages** (variables Vercel, type secret) : `APP_ENV`, `DATABASE_URL`, `DATABASE_SANS_POOL=1`, `WORK2000_JWT_SECRET`, `WORK2000_ENCRYPTION_KEY`, `MESSAGERIE_FOURNISSEUR=journal` (rien ne part).
- **Migrations** : pas appliquées au démarrage (fonction sans état). Après un changement de schéma, appliquer la nouvelle migration à la base avant le déploiement (`alembic upgrade head` avec `DATABASE_URL` de la base).
- **Données de démonstration** : `apps/api/scripts/peupler_demo.py --url https://vyra-demo.vercel.app/api --cle <jeton de connexion>`.
- **Dépendances** : `requirements.txt` à la racine est une copie de celui de l'API (Vercel ne suit pas les `-r`) ; un test vérifie qu'ils restent identiques.

Limites : démarrage à froid d'environ 2 secondes sur la première requête ; pas de tâche planifiée (purge RGPD) ; messages en simulation.

## Avant de saisir de vraies données personnelles

À faire ou décider (détail dans [SECURITY.md](../SECURITY.md)) :

- Mode test coupé (`VYRA_MODE_TEST` absent) : sinon n'importe qui entre en administrateur.
- HTTPS en place ; sauvegardes testées ; clé de chiffrement sauvegardée à part.
- Définition du « dernier contact » et durée de conservation des traces d'envoi confirmées ([cahier de bord](CAHIER_DE_BORD.md), questions ouvertes).
- Délais légaux de la DPAE et des contrats confirmés par le service juridique.
- Compte Brevo ouvert si SMS et WhatsApp sont utilisés (clé d'API, expéditeur SMS, numéro WhatsApp Business validé par Meta, modèles approuvés) ; sinon seuls les mails partent.
- Registre de traitement RGPD et information des personnes : hors du périmètre de l'application.
