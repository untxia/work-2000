# Sécurité

## Signaler une vulnérabilité

Écrire à chrisdach64@gmail.com avec une description et les étapes de reproduction. Ne pas ouvrir d'issue publique pour une faille. Merci de ne pas utiliser de vraies données de candidats dans votre démonstration.

## Ce qui est en place

- **Comptes et rôles** : connexion par email et mot de passe, jeton signé (JWT) de durée limitée, trois rôles (administrateur, recruteur, lecture seule) appliqués sur toutes les routes sauf `/health` et la connexion. Règles : [apps/api/app/security.py](apps/api/app/security.py).
- **Mots de passe** : hachés avec scrypt et un sel aléatoire, 10 caractères minimum, message d'erreur identique pour un compte inconnu ou un mauvais mot de passe, blocage de 15 minutes après 5 échecs. Le lien « mot de passe oublié » est signé avec une clé distincte de celle des jetons de connexion et lié à l'empreinte du mot de passe actuel.
- **Clé de service** (`WORK2000_API_KEY`, facultative) pour les automatismes comme le serveur MCP : droits de recruteur, comparaison à temps constant.
- **En `APP_ENV=production`** : démarrage refusé sans `WORK2000_JWT_SECRET` ni `WORK2000_ENCRYPTION_KEY`, aucun accès ouvert, Swagger désactivé, conteneur non-root, port lié à `127.0.0.1`.
- **Données sensibles** : RIB et numéro de sécurité sociale des intérimaires chiffrés en base (Fernet) et jamais renvoyés en clair.
- Validation des entrées par Pydantic, requêtes SQL paramétrées par SQLAlchemy.
- **Droit à l'oubli** : suppression logique avec anonymisation, sur demande ou après 2 ans sans contact avec prévenance préalable.
- Un profil n'est envoyé qu'avec le consentement du candidat ; chaque envoi et chaque changement de statut gardent une trace avec l'auteur (`envoi_profil.log_rgpd`).
- Rien ne part sans clic de validation humain (messages, affectations, suppression définitive réservée aux administrateurs).
- Secrets uniquement en variables d'environnement (`.env` ignoré par Git).

## Ce qui n'est pas encore en place

À traiter avant d'exposer l'application avec de vraies données personnelles :

- **Rotation de la clé de chiffrement** : changer `WORK2000_ENCRYPTION_KEY` rend le RIB et le numéro de sécurité sociale illisibles. Perdre la clé a le même effet : la sauvegarder à part.
- **Chiffrement des emails et téléphones** (ou chiffrement du volume de la base).
- **Limitation de débit par IP** : le blocage après échecs de connexion est en mémoire d'un seul processus ; une limitation au niveau du reverse proxy reste à prévoir.
- **Révocation de jeton** : un jeton reste valable jusqu'à son expiration (8 heures par défaut), sauf désactivation du compte, qui est immédiate. Pas de jeton de rafraîchissement.
- **Double authentification** (non faite). La réinitialisation de mot de passe par mail existe (lien d'une heure, à usage unique, 3 demandes par heure et par mail, sans indice sur l'existence du compte) ; un administrateur peut aussi définir un nouveau mot de passe.
- **Table d'audit RGPD** dédiée et non modifiable (aujourd'hui un champ texte par envoi) et durée de conservation des traces d'envoi.
- **HTTPS** : à fournir par un reverse proxy devant l'API et l'interface.
- **Sauvegardes** PostgreSQL automatisées.
