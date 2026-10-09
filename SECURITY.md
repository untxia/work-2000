# Sécurité

## Signaler une vulnérabilité

Écrire à chrisdach64@gmail.com avec une description et les étapes de reproduction. Ne pas ouvrir d'issue publique pour une faille. Merci de ne pas utiliser de vraies données de candidats dans votre démonstration.

## Ce qui est en place

- Clé API (Bearer) obligatoire sur toutes les routes sauf `/health` ; comparaison à temps constant.
- En `APP_ENV=production` : démarrage refusé sans clé, Swagger désactivé, conteneur non-root, port lié à `127.0.0.1`.
- Validation des entrées par Pydantic, requêtes SQL paramétrées par SQLAlchemy.
- Droit à l'oubli : suppression logique avec anonymisation du nom, de l'email et du téléphone.
- Un profil n'est envoyé qu'avec le consentement du candidat ; chaque envoi garde une trace (`envoi_profil.log_rgpd`).
- Secrets uniquement en variables d'environnement (`.env` ignoré par Git).

## Ce qui n'est pas encore en place

À traiter avant d'exposer l'API avec de vraies données personnelles :

- **Authentification par utilisateur** (OAuth2/JWT) et **rôles** (admin, recruteur, lecteur) : aujourd'hui une seule clé partagée donne tous les droits.
- **Chiffrement** des champs email et téléphone (ou chiffrement du volume de la base).
- **Limitation de débit** par IP (à faire au niveau du reverse proxy en attendant).
- **Table d'audit RGPD** dédiée (aujourd'hui un champ texte par envoi) et durée de conservation des données.
- **HTTPS** : à fournir par un reverse proxy devant l'API.
- **Sauvegardes** PostgreSQL automatisées.
