# Vyra (livré pour Work 2000)

Vyra est le nom du logiciel ; Work 2000 est son premier client (voir « Nom et marque » dans docs/ARCHITECTURE.md). Plateforme d'aide à l'intérim : sourcing et matching explicable de candidats, intérimaires, missions et planning, avec à terme un agent IA (il propose, un humain valide). API FastAPI + SQLAlchemy dans `apps/api`, serveur MCP dans `apps/mcp`.

L'utilisateur veut un code **très propre, facile à comprendre et à modifier par quelqu'un qui reprend le projet**, y compris si le workflow change. Le guide de reprise est [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) : le lire avant de modifier le code et le tenir à jour.

## Qualité du code

- Une règle, un endroit : pas de valeur ni de règle recopiée. Les listes de valeurs sont dans `apps/api/app/valeurs.py`.
- Routeurs fins (valider, appeler, répondre) ; la logique réutilisable va dans `services/` ou un module métier.
- Noms et messages en français, noms clairs, docstring courte qui dit *pourquoi* et les limites ; pas de code mort ni de vérifications inutiles.
- Données sensibles (RIB, numéro de sécu) : jamais en clair dans une réponse ou un journal.
- Tout changement de comportement a son test. Avant de commiter : `ruff check .` et `pytest -q` dans `apps/api`, et `alembic check` si les modèles ont changé.
- Interface (`apps/web`) : `npm run typecheck`, `npm run lint`, `npm test` et `npm run build` doivent passer. Les couleurs viennent des variables de `brand/tokens.css`, dont les valeurs de Vyra sont dans `apps/web/src/styles/vyra.css` (jamais de couleur codée en dur ailleurs) ; un état n'est jamais indiqué par la couleur seule (icône et libellé).
- Un changement de schéma = une migration + `docs/DICTIONNAIRE_DONNEES.md`, `docs/MLD.md`, `docs/schema.sql`.
- Signaler honnêtement les limites connues (dans la docstring du module et dans « Pièges connus » d'ARCHITECTURE.md) plutôt que de les laisser implicites.

## Cahier de bord

Tenir à jour [docs/CAHIER_DE_BORD.md](docs/CAHIER_DE_BORD.md) à chaque lot de travail : date, ce qui a été fait, décisions, questions ouvertes, commits concernés. Ajouter l'entrée en haut du journal (la plus récente d'abord) et mettre à jour « État actuel » et « Questions ouvertes ». Le faire **avant** de commiter, pour que l'entrée parte avec le travail.
