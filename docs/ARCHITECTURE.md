# Architecture et guide de reprise

Pour qui reprend le code : comment il est organisé, où vivent les règles, et comment faire les changements courants. Pour le quoi et le pourquoi, voir le [cahier des charges](CAHIER_DES_CHARGES.md), le [schéma fonctionnel](SCHEMA_FONCTIONNEL.md) et le [cahier de bord](CAHIER_DE_BORD.md).

## Vue d'ensemble

```
Client (interface web, assistant IA via MCP, Tempo plus tard)
        │  HTTP + clé API
        ▼
  routers/      validation des entrées, codes HTTP, appel des règles
        │
        ├── matching_ia.py, services/    règles métier (sans HTTP)
        │
        ▼
  models.py ── SQLAlchemy ── PostgreSQL (SQLite en développement)
```

| Dossier / fichier | Rôle |
|---|---|
| `apps/api/app/main.py` | Création de l'application, gestion des erreurs, branchement des routeurs |
| `apps/api/app/config.py` | Variables d'environnement lues une fois |
| `apps/api/app/security.py` | Authentification par clé API (Bearer) |
| `apps/api/app/database.py` | Moteur et session SQLAlchemy |
| `apps/api/app/models.py` | **Tables** : une classe par table, contraintes CHECK et index |
| `apps/api/app/valeurs.py` | **Listes de valeurs** (canaux, statuts, types) : source unique |
| `apps/api/app/crypto.py` | Chiffrement des champs sensibles (RIB, numéro de sécu) |
| `apps/api/app/validation.py` | Contrôle IBAN et numéro de sécu, masquage, dates sans fuseau |
| `apps/api/app/matching_ia.py` | Scoring explicable et blocages d'envoi |
| `apps/api/app/routers/` | Une API par sujet : `perimetres`, `candidats`, `competences`, `entreprises`, `envois`, `interimaires`, `missions` |
| `apps/api/app/services/` | `dossier` (pièces manquantes), `messagerie` (envoi, **non branché**), `templates` (modèles de messages) |
| `apps/api/migrations/` | Migrations Alembic : l'historique du schéma |
| `apps/api/tests/` | Tests de bout en bout par l'API, sur SQLite en mémoire |
| `apps/mcp/server.py` | Serveur MCP : expose périmètres et matching à un assistant IA en appelant l'API |
| `apps/web/` | Interface web (voir la section dédiée plus bas) ; `Dockerfile` et `nginx.conf` pour la servir |
| `brand/`, `docs/maquettes/` | Identité visuelle et maquettes |

## Interface web (`apps/web`)

React + TypeScript + Vite. Elle ne contient **aucune règle métier** : elle affiche ce que l'API renvoie et affiche ses messages d'erreur tels quels. Une règle qui change se change dans l'API, pas ici.

```
src/
  api/          un fichier par sujet (perimetres, envois…), types.ts, client.ts
  components/   éléments partagés : Layout, Modal, ConfirmDialog, ErrorBanner, ScoreBadge…
  features/     un dossier par écran ou groupe d'écrans (perimetres, envois)
  hooks/        useAsync : chargement, erreur, rechargement
  lib/          fonctions pures : niveau de score, formats, libellés
  styles/       app.css ; les couleurs viennent de brand/tokens.css
```

| Sujet | Où |
|---|---|
| Adresse de l'API et clé d'accès | `api/client.ts` (`/api` relayé vers l'API par `vite.config.ts` en développement) |
| Un appel à l'API | une fonction dans `api/<sujet>.ts`, typée par `api/types.ts` |
| Seuils de couleur des scores | `lib/score.ts` (80 et 60, comme la charte) |
| Libellés des canaux et statuts | `lib/libelles.ts` (doivent suivre `apps/api/app/valeurs.py`) |
| Menu et routes | `components/Layout.tsx` et `App.tsx` |

**Ajouter un écran** : créer un dossier dans `features/`, ajouter les fonctions d'appel dans `api/`, ajouter la route dans `App.tsx` et l'entrée de menu dans `Layout.tsx`, puis un test à côté du composant (`*.test.tsx`).

**Changer ce que l'API renvoie** : mettre à jour `api/types.ts`. Le compilateur signale alors tous les écrans touchés.

**Conventions** : textes en français ; composants et fonctions nommés en français comme dans l'API ; pas de couleur en dur (variables `--w2k-*`) ; un état n'est jamais signalé par la couleur seule ; dialogues via `components/Modal` (élément `<dialog>` natif).

**Commandes** (depuis `apps/web`) : `npm run dev`, `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`.

**Thème** : sélecteur système, clair ou sombre dans la barre du haut (`session/theme.ts`), mémorisé dans le navigateur ; `?theme=clair` dans l'adresse l'impose.

**Limites connues** : la connexion repose sur un jeton gardé le temps de l'onglet (pas de double authentification ni de réinitialisation par mail) ; pas de tri choisi par l'utilisateur ni de compteur total (« 40 affiché(s) », pas « sur 120 ») ; les listes déroulantes d'autres écrans restent limitées aux 100 premiers éléments ; l'aperçu du message à envoyer n'est pas affiché ; les libellés des alertes viennent de l'API (`services/dossier.py`), ceux des statuts de `lib/libelles.ts`.

**Écrans** : `Échéances` (DPAE et contrats), `Candidats` (liste, fiche), `Entreprises`, `Messages` (file des messages à valider), `Conformité` (qui prévenir, qui supprimer), `À valider` (file des propositions de planning, page d'accueil), `Missions` (liste, détail avec créneaux et intérimaires disponibles), `Intérimaires` (liste, fiche avec dossier, pièces et planning), `Périmètres` (liste, détail avec candidats classés), `Envois`, `Signalements` (ce que les intérimaires ont déposé ou déclaré), `Relevés d'heures` (valider, contester, export CSV), `Demandes` (acomptes et messages des intérimaires). Le **portail entreprise** (`/portail`, hors connexion : son lien secret fait office d'accès, le jeton est lu dans le fragment `#acces=` puis passé à chaque appel par l'option `jeton` de `api/client.ts`) est une troisième application. L'**espace personnel** (`/mon-espace` : planning, heures, absences, documents, demandes, pièces, profil) est une seconde application dans la même interface, réservée aux intérimaires et candidats. Le compteur du menu se recharge à chaque changement de page.

## Où vivent les règles métier

| Règle | Endroit |
|---|---|
| Poids et notes du scoring | `matching_ia.py` (`POIDS`, `scorer_*`) |
| Blocages d'envoi (interdiction, refus, doublon) | `matching_ia.raisons_blocage` |
| Contrôles d'un envoi (consentement, blocages, seuil) et leur ordre | `routers/envois.py`, `creer_envoi` |
| Seuil d'envoi | `config.py` (`SEUIL_ENVOI`) |
| Transitions de statut d'une mission | `routers/missions.py` (`TRANSITIONS`) |
| Validation d'une affectation (chevauchement, postes) | `routers/missions.py`, `valider_affectation` |
| Pièces requises d'un intérimaire | `services/dossier.py` |
| Valeurs autorisées | `valeurs.py` |
| Relevés d'heures (saisie, validation, manquants, export) | `services/releves.py`, `routers/releves.py`, `routers/moi_releves.py` |
| Portail entreprise (lien secret, besoins, validation des heures) | `services/portail.py`, `security.exiger_entreprise`, `routers/portail.py` |
| Contrat de mission (texte, empreinte, annulation) | `services/contrats.py` (modèle de texte fixe) |
| Signature par code mail | `services/signature.py` (`envoyer_le_code`, `signer`) |
| Coffre-fort, acomptes, messages à l'agence, agenda `.ics` | `routers/coffre.py`, `routers/demandes.py`, `routers/moi_*.py`, `services/espace.py` |
| Recherche texte des listes (règle des mots, jokers) | `recherche.py` (`filtrer_par_texte`) |
| Pagination et recherche côté interface | `hooks/useListePaginee.ts` (pages de 20, « Charger plus »), `components/ChampRecherche.tsx`, `components/ChargerPlus.tsx` |
| Calendrier de la semaine, indisponibilités, modification d'une mission (interface) | `features/planning/PlanningPage.tsx`, `features/interimaires/IndisponibilitesInterimaire.tsx`, `features/missions/MissionForm.tsx` (mode modification), dates dans `lib/calendrier.ts` |
| Logo (SVG, icônes, composant, version 3D et VR) | `public/vyra-mark.svg`, `components/LogoVyra.tsx`, `components/Logo3D.tsx` ; icônes générées depuis la même marque |
| Planning au mois (grille, navigation) | `features/planning/GrilleMois.tsx`, `PlanningPage.tsx`, dates dans `lib/calendrier.ts` |
| Vue 3D du planning (blocs, pistes, caméra) | `lib/planning3d.ts` (disposition, testée), `features/planning/Planning3D.tsx` (Three.js, instances, rendu à la demande, chargé à la demande) |
| Transitions de page et carte qui s'ouvre | `components/Lien.tsx`, `styles/app.css` (View Transitions), routeur dans `main.tsx` |
| Effet relief (ombres, verre dépoli, cartes inclinées), interrupteur | `styles/relief.css`, `hooks/useInclinaison.ts`, `session/relief.ts` |
| Affichage sur téléphone (tableaux en cartes, ajout à l'écran d'accueil) | `styles/app.css` (`@media (max-width: 767px)`), `hooks/useEtiquettesTableaux.ts`, `public/manifest.webmanifest` |
| Classement, propositions, annonces et remplacement de l'agent | `services/agent.py` (points en tête de fichier ; `classer` est le point à remplacer pour un modèle de langage) |
| Absence d'un intérimaire | `routers/missions.py`, `signaler_absence` |
| Occupé, indisponible, modification d'une mission (règles du planning) | `services/planning.py` |
| Calendrier et indisponibilités | `routers/planning.py` |
| Anonymat des profils proposés aux entreprises (modèle, référence, contrôle à l'envoi) | `services/templates.py` (`notification_entreprise`), `services/anonymat.py`, `services/messagerie.py` (`_verifier_anonymat`), `routers/envois.py` |
| Rappels préparés par l'agent (contrat à signer, heures à saisir, heures à valider par l'entreprise) : modèles, délai, anti-spam, commande planifiable | `services/rappels.py` (`python -m app.services.rappels`), `services/templates.py` (`rappel_*`), `routers/agent.py` ; interface : bouton dans `features/messages/MessagesPage.tsx`, bloc « Heures et contrats en retard » du tableau de bord |
| Envoi groupé (lot : texte partagé, validation en une fois) | `services/messagerie.py` (`creer_lot`, `modifier_lot`, `rendre_pour`), `routers/messages.py` ; interface : `features/messages/CarteLot.tsx` |
| Paramètres : thème, relief, accessibilité (taille, contraste, animations, espacement) | `features/parametres/ParametresPage.tsx`, `session/accessibilite.ts` (liste des préférences), `styles/accessibilite.css` |
| Aperçu agrandi au survol d'une carte, clic pour ouvrir la fiche | `components/ApercuSurvol.tsx` (écouteur), `features/apercu/` (chargeurs par type, panneau, attributs `data-apercu` à poser sur la ligne) |
| Carte flottante sur un nom (l'essentiel, sans cliquer) | `components/FicheFlottante.tsx`, `features/apercu/essentiel.ts` ; attribut `data-personne` posé par `attributsPersonne` sur le lien du nom |
| Écran de lancement animé, page 3D et VR | `components/EcranLancement.tsx`, `styles/lancement.css`, `features/experience/ExperiencePage.tsx` |
| Icônes 3D du menu et de l'en-tête | `components/IconeMenu.tsx` (un dessin par écran, grille de 32) |
| Image de fond (floutée derrière le contenu, jamais dans l'en-tête) et photo de l'utilisateur | `session/fond.ts`, `styles/fond.css`, `public/fond/`, réglage dans `features/parametres/` |
| Date et heure en direct de l'en-tête (tuile du jour, heure, moment de la journée, semaine) | `components/DateHeure.tsx` |
| Liste des écrans (menu, recherche globale, raccourcis « g puis lettre ») | `lib/navigation.ts` (`ENTREES`) |
| Recherche globale Ctrl+K ou « / » et raccourcis clavier | `components/PaletteRecherche.tsx`, `hooks/useRaccourcis.ts` |
| Annulation pendant quelques secondes après une validation, messages de retour | `components/Notifications.tsx` (`avecAnnulation`, `informer`) ; utilisé par `features/missions/useActionsAffectation.ts`, `features/messages/MessagesPage.tsx`, `features/planning/useDeplacerMission.ts` |
| Cloche « à traiter » de l'en-tête et données associées | `components/CentreNotifications.tsx`, `hooks/useATraiter.ts` |
| Tableau de bord personnalisable (blocs, ordre, visibilité) | `features/tableau/` (`disposition.ts` : réglage mémorisé dans le navigateur) |
| Suivi des réponses : « à relancer » après 3 jours sans réponse | `lib/relance.ts` ; API `POST /messages/{id}/reponse`, colonne `message.reponse_le` |
| Ligne « non assignés » au-dessus du planning (intérimaires sans mission validée, sociétés dont une mission ouverte n'a personne) | `features/planning/nonAssignes.ts` (règle, testée) et `LigneNonAssignes.tsx` |
| Recherche du planning par type (tout, intérimaires, candidats, sociétés) | `features/planning/PlanningSemaine.tsx` (`CIBLES`) |
| Glisser-déposer d'une mission dans le calendrier du mois | `features/planning/CalendrierMois.tsx` (`onDeplacer`), `features/planning/useDeplacerMission.ts` |
| Export du planning (CSV pour Excel) et impression PDF | `lib/exportPlanning.ts`, `lib/csv.ts` ; feuille d'impression dans `styles/confort.css` |
| « + » du planning (semaine) : formulaire à deux onglets **Créneau** (horaires, pause, durée, poste, notes, autres créneaux, répétition sur les jours de la semaine, validation immédiate facultative) et **Absence** | `features/planning/CreneauDialog.tsx`, `BlocCreneau.tsx`, `OngletAbsence.tsx`, `creneaux.ts` (calculs testés) ; API `POST /missions/{id}/affectations` (`pause_minutes`, `note`) et `POST /interimaires/{id}/indisponibilites` |
| Menu de gauche qui **suit la lecture** (collant, calé sous l'en-tête) et qui se **range en icônes** ; choix retenu dans le navigateur | `components/MenuLateral.tsx`, `hooks/useMenuReduit.ts`, `hooks/useHauteurEntete.ts` ; styles `.menu` (app.css) et `.shell[data-menu="reduit"]` (confort.css) |
| Liste « À valider » sur **une seule ligne** par personne (repère ⚠ N, détail et décisions dans une petite carte au clic) | `features/missions/AValiderPage.tsx`, `DetailProposition.tsx`, `Precisions.tsx` ; `<Tableau uneLigne>` (classe `une-ligne`, styles/confort.css) ; `formatPeriodeCourte` (lib/format.ts) |
| « Tout cocher » et validation en lot avec une confirmation (échéances, propositions, messages) | `components/BarreToutCocher.tsx` ; API `POST /obligations/valider-lot`, `POST /affectations/valider-lot`, `POST /messages/valider-lot` |
| Choix « Liste / Cartes » des écrans (missions, intérimaires, candidats, entreprises, à valider), **liste par défaut**, mémorisé par écran | `hooks/usePresentation.ts`, `components/ChoixPresentation.tsx`, `components/Tableau.tsx` (classe `liste-dense`, styles/confort.css) |
| Échéances en liste avec « Tout cocher » et validation en lot (une confirmation) | `features/obligations/ObligationsPage.tsx` ; API `POST /obligations/valider-lot` |
| Vues enregistrées des listes, sélection groupée (export, message) | `components/VuesEnregistrees.tsx`, `hooks/useSelection.ts`, `components/BarreSelection.tsx` |
| Visite guidée de la première ouverture (« Revoir » dans Paramètres) | `components/VisiteGuidee.tsx` |
| États vides illustrés et squelettes de chargement | `components/EtatVide.tsx`, `components/Squelette.tsx` |
| Couleur par **thème** de société (son secteur) et par personne (avatars, pastilles, planning) ; la liste des thèmes et leurs mots-clés | `lib/couleurs.ts` (`THEMES`, `couleurTheme`, `couleurPersonne`), `components/Avatar.tsx` ; le secteur vient de l'API (`secteur` d'un créneau, `entreprise_secteur` d'une mission) |
| Peupler une base de démonstration (30 entreprises, 50 intérimaires, 50 candidats, missions) | `apps/api/scripts/peupler_demo.py` — relançable sans doublons ; `--url`, `--cle` |
| Palette Vyra (couleurs plus vives, surcharge de la charte) | `styles/vyra.css` |
| Envoi à plusieurs (aperçu, suggestions de l'agent, envoi immédiat) | `routers/messages.py` (`preparer_messages`, `apercu`, `suggerer`), `services/agent.py` (`suggerer_destinataires`, `valeurs_mission`) ; interface : `features/messages/NouveauMessageDialog.tsx` |
| Échéances de la DPAE et des contrats, délais, validation | `services/obligations.py` (délais regroupés en tête de fichier) |
| **Espace personnel** (intérimaires, candidats) : isolement des rôles (l'agence refuse le personnel, le personnel n'a que `/moi`, l'identité vient du compte jamais de l'adresse) | `security.py` (`authentifier`, `authentifier_tout_compte`, `exiger_personne`), `routers/moi.py` ; interface : `session/Session.tsx` (prop `espace`, redirection par rôle), `components/LayoutPersonnel.tsx`, `features/espace/` |
| Invitation à ouvrir son espace (compte au mot de passe inutilisable, lien de 7 jours, mail si consentement et fournisseur, sinon lien à transmettre) ; couper ou rétablir l'accès | `services/comptes.py` (`inviter`), `routers/comptes.py` (`/invitations`) ; interface : `features/espace/CarteAcces.tsx` (sur les fiches intérimaire et candidat) |
| Pièces déposées par la personne (PDF, JPEG, PNG, 3 Mo, 20 au plus, chiffrées en base) et leur contrôle (valider, refuser avec raison) | `services/espace.py`, `crypto.py` (`chiffrer_octets`), `routers/moi.py`, `routers/interimaires.py` ; interface : `features/espace/MesPiecesPage.tsx`, `lib/fichiers.ts`, `features/interimaires/DossierInterimaire.tsx` |
| Avis de la personne sur un créneau (« Je suis là », « Je ne peux pas ») et absences déclarées par elle : jamais d'annulation ni de validation automatique | `routers/moi.py` ; interface : `features/espace/MonPlanningPage.tsx`, `MesAbsencesPage.tsx`, `components/ReponseInterimaire.tsx` (côté agence) |
| Signalements à traiter (pièces à vérifier, empêchements, absences sur missions validées), calculés à la demande | `routers/signalements.py` ; interface : `features/signalements/SignalementsPage.tsx`, `api/signalements.ts`, compteur du menu, cloche et tableau de bord via `hooks/useATraiter.ts` |
| **Apprentissage de l'agent** : il ajuste seul le poids de ses critères d'après les décisions humaines (valider, refuser, absence, réponse de l'intérimaire) ; zéro jeton, aucune API ; critères et poids de départ en un seul endroit | `services/apprentissage.py` (`CRITERES`, `apprendre`, `rejouer`), `services/agent.py` (`classer`), `routers/agent.py` ; tables `agent_poids` et `agent_apprentissage` ; interface : `features/parametres/ApprentissageAgent.tsx` |
| **Veille de l'agent** : il passe tout le logiciel en revue (dossiers dont visite médicale et habilitations, contrats et formalités, RGPD, planning : absences sur mission, postes non pourvus, repos de 11 h, 48 h par semaine, fin de période d'essai) et propose une action ; il apprend de « utile / pas pertinent » ; récapitulatif des urgences par mail aux administrateurs (bouton ou tâche planifiée `python -m app.services.vigilance`). Il interroge les modules métier, il ne recopie aucune règle | `services/vigilance.py` (`TYPES`, `constats`, `donner_un_avis`), `routers/agent.py` ; table `agent_avis` ; interface : `features/vigilance/VigilancePage.tsx`, compteur du menu et cloche via `hooks/useATraiter.ts` |
| Décor de saison de l'en-tête : une scène illustrée par mois (avion ou traîneau qui tire la banderole du mois, passants qui marchent avec les accessoires du mois, véhicules, neige, feuilles, feux d'artifice, mer…), Pâques calculé ; réglage Automatique, Aucun ou un mois | textes : `lib/saisons.ts` (`SAISONS`, `saisonDu`) ; scènes : `components/saison/Scenes.tsx` ; dessins : `components/saison/` (`Personnage`, `Vehicules`, `Ambiance`) ; animations : `styles/saison.css` ; couleurs : variables `--saison-*` de `styles/vyra.css` ; réglage : `session/saison.ts` |
| **Heure** : tout est calculé à l'heure de Paris, quel que soit le serveur | `app/heure.py` (`heure.maintenant()`, jamais `datetime.now()` ; valeur par défaut des colonnes de date) |
| **Mode test** : accès sans connexion, en administrateur, pour faire essayer Vyra | `VYRA_MODE_TEST` (`config.py`, `security._acces_ouvert`), posé dans `vercel.json` pour la démonstration ; bandeau `components/BandeauModeTest.tsx` |
| Désinscription par la personne (tout effacé, compte fermé) | `routers/moi.py` (`/moi/desinscription`), règle « mission en cours » : `rgpd.relation_en_cours` ; interface : `features/espace/MonProfilPage.tsx` |
| Droits (rôles), authentification, comptes | `security.py` (dépendances `authentifier`, `exiger_admin`), `services/comptes.py`, `routers/comptes.py` |
| Anonymisation à la suppression (sur demande ou par échéance) | `services/rgpd.py` (`anonymiser_candidat`, `anonymiser_interimaire`) |
| Délai de conservation, prévenance, purge, définition du « dernier contact » | `services/rgpd.py` ; réglages `RGPD_RETENTION_JOURS` et `RGPD_PREAVIS_JOURS` |

## Changements courants

**Ajouter un champ à une table**
1. Ajouter la colonne dans `models.py`.
2. Ajouter le champ aux schémas Pydantic du routeur (`Create`, `Update`, `Out`).
3. Écrire une migration : `alembic revision --autogenerate -m "description"` (depuis `apps/api`), relire le fichier, puis `alembic upgrade head`.
4. Écrire ou compléter un test dans `tests/`.
5. Mettre à jour `docs/DICTIONNAIRE_DONNEES.md`, `docs/MLD.md`, `docs/schema.sql` si la table change.

**Ajouter une route**
1. Ajouter la fonction dans le routeur du sujet (ou créer `routers/<sujet>.py` et l'ajouter dans `main.py`).
2. Réutiliser les helpers de recherche du routeur (`_perimetre`, `trouver`, `_mission`…) pour renvoyer 404 de façon uniforme.
3. Tester, puis compléter `docs/ENDPOINTS.md`.

**Ajouter un canal, un statut ou un type de pièce**
Suivre la procédure en tête de `valeurs.py` : ajouter la valeur, écrire la migration de la contrainte CHECK, mettre à jour le dictionnaire.

**Changer ou ajouter un critère de scoring**
Voir le mode d'emploi en tête de `matching_ia.py`. Les tests vérifient que les poids totalisent 100.

**Messagerie avec Brevo (mails, SMS, WhatsApp)**
`MESSAGERIE_FOURNISSEUR=brevo` et `BREVO_CLE_API` ; chaque canal a son réglage (`BREVO_EXPEDITEUR_EMAIL`, `BREVO_EXPEDITEUR_SMS`, `BREVO_NUMERO_WHATSAPP`, détail dans `.env.example`) et n'est proposé dans l'écran Messages que s'il est rempli. Code : `FournisseurBrevo` dans `services/fournisseurs.py` ; la liste des canaux offerts vient d'une seule règle, `canaux_disponibles()`. Testé avec de faux appels HTTP (`tests/test_messagerie.py`), pas encore contre un vrai compte.

**Brancher un autre fournisseur de messagerie (SMS, WhatsApp, mail)**
Écrire une classe dans `services/fournisseurs.py` (attributs `nom` et `canaux`, méthode `envoyer` qui lève `ErreurEnvoi` en cas d'échec) et l'ajouter dans `fournisseur_pour`, puis choisir sa valeur dans `MESSAGERIE_FOURNISSEUR`. La file de messages, la validation, les échecs et le suivi des envois n'ont pas à changer.

**Brancher un modèle de langage à la place de l'agent à règles**
Remplacer `agent.classer` : même entrée (intérimaires proposables, mission), même sortie (liste de `Candidature` avec points et motif). La création des propositions, la validation humaine et l'affichage du motif ne changent pas. À décider avant : fournisseur, coût, et quelles données personnelles peuvent lui être transmises.

**Brancher Tempo ou un autre système**
Créer un module dans `services/` (un client par système externe), appelé depuis les routeurs ou un traitement planifié. Garder les règles métier dans `matching_ia.py` et `services/`, jamais dans le client externe : c'est ce qui permet de changer de système sans toucher aux règles. Décision déjà prise : l'agent IA **propose**, un humain valide, et l'on n'écrit pas directement dans Tempo.

**Changer de workflow**
Les statuts (`valeurs.py`), les transitions (`TRANSITIONS` dans `missions.py`) et les contrôles d'envoi (`creer_envoi`) sont les trois endroits à regarder ; chacun est volontairement isolé et testé.

## Conventions

- **Langue :** noms de tables, de champs, de routes et de messages d'erreur en français, sans accents dans les identifiants.
- **Une règle, un endroit** : pas de liste de valeurs ni de règle recopiée dans plusieurs fichiers.
- **Routeurs fins :** valider, appeler, répondre. Ce qui est réutilisable ou testable seul va dans `services/` ou un module métier.
- **Messages d'erreur :** dire ce qui s'est passé, en français, avec le bon code (404 introuvable, 409 conflit ou règle métier, 422 donnée invalide, 403 consentement, 503 clé de chiffrement).
- **Données sensibles :** jamais en clair dans une réponse, un journal ou un test affiché. Passer par `crypto.EncryptedString` et `validation.masquer`.
- **Suppression :** logique (`supprime_le`) avec anonymisation pour les personnes ; toujours filtrer `supprime_le IS NULL` dans les listes.
- **Dates :** naïves, en UTC, via `validation.naif` pour les entrées avec fuseau.
- **Qualité :** `ruff check .` et `pytest -q` doivent passer avant tout commit ; la CI le vérifie, ainsi que la montée et la descente des migrations sur PostgreSQL.

## Lancer, tester, migrer

Depuis `apps/api` (installation et variables d'environnement : voir le [README](../README.md)) :

```
pytest -q                                    # tests
ruff check .                                 # style
alembic upgrade head                         # appliquer les migrations
alembic revision --autogenerate -m "..."     # créer une migration
alembic check                                # modèles et migrations sont-ils alignés ?
uvicorn app.main:app --reload                # lancer l'API
python -m app.services.rgpd                    # échéances de conservation (simulation) ; --executer pour supprimer
python -m app.services.comptes creer-admin --email x --nom "Nom"   # premier administrateur
```

## Nom et marque

- **Vyra** : nom du produit (interface, manifeste d'ajout à l'écran d'accueil, titre de l'API). Source unique côté
  interface : `apps/web/src/marque.ts` (`PRODUIT`).
- **Work 2000** : premier client, affiché à côté du nom du produit (`CLIENT`, avec son logo). Pour un autre client :
  définir `VITE_CLIENT_NOM` au moment de la construction de l'interface ; son nom s'affiche alors en texte (le logo
  image n'existe que pour Work 2000).
- Les messages envoyés (mails, SMS) restent signés « Work 2000 » : ils partent au nom de l'agence cliente. Les
  signatures sont dans `services/templates.py` ; les rendre dépendantes du client sera à faire avec le second client.
- **Fichiers de la marque** : `apps/web/public/marque/` (logo horizontal couleur, fond sombre, noir, blanc, marque
  seule couleur, noir, blanc) ; icônes et manifeste dans `apps/web/public/`. Ils reprennent le même dessin que
  `components/LogoVyra.tsx` (marque), `components/NomVyra.tsx` (nom en lettres tracées) et `components/Logo3D.tsx` :
  modifier le logo = modifier ces quatre endroits (les fichiers ont été générés par un script, non conservé : les
  retoucher à la main ou régénérer depuis les composants).
- **Non renommés volontairement** : dépôt, dossiers, noms de paquets (`work2000-web`), variables d'environnement
  `WORK2000_*`, services Docker et clés du navigateur (`work2000.*`). Les renommer casserait les déploiements et les
  réglages existants ; à faire en une seule opération, avec migration, le moment venu.

## Pièges connus

- **Rappels de l'agent :** il prépare des messages `a_valider`, un humain les envoie (aucun envoi automatique). Pas de rappel de signature **pour l'entreprise** : Vyra ne génère pas le contrat de mise à disposition, les rappels client portent sur les heures à valider seulement. Le lien du portail n'est jamais renvoyé (stocké haché) : le rappel dit de le réutiliser ou de répondre pour en recevoir un nouveau. Au plus 3 rappels en 14 jours par personne, un tous les 2 jours ; à planifier avec `python -m app.services.rappels` (cron), sinon bouton « Préparer les rappels » dans Messages.
- **Clé de chiffrement :** `WORK2000_ENCRYPTION_KEY` perdue ou changée rend le RIB et le numéro de sécu illisibles ; il n'y a pas de rotation de clé.
- **Doublon d'envoi :** détecté par couple candidat/entreprise (`raisons_blocage`), alors que la base n'impose l'unicité que par triplet candidat/entreprise/périmètre. Les documents (MCD RG5 et RG6) décrivent les deux.
- **Localisation :** le scoring compare des noms de ville ; la distance réelle et le rayon ne sont pas calculés.
- **Authentification :** comptes et rôles en place ; le blocage après échecs de connexion est en mémoire d'un seul processus (plusieurs instances = compteur par instance) ; un jeton vit jusqu'à expiration sauf compte désactivé ; rotation de la clé de chiffrement non faite.
- **Réglages mémorisés dans le navigateur :** vues enregistrées des listes, blocs du tableau de bord, visite guidée déjà vue. Ils ne sont ni partagés entre utilisateurs ni conservés si le navigateur est vidé (`localStorage`) ; les rendre communs demanderait une table en base.
- **Réponses aux messages :** aucun canal entrant n'est branché ; « Marquer comme répondu » est une saisie manuelle (`message.reponse_le`), et « à relancer » en découle (3 jours, `lib/relance.ts`).
- **Annulation après action :** la validation part après 6 s (`components/Notifications.tsx`) ; fermer l'onglet pendant ce délai abandonne l'action, rien n'a été envoyé à l'API.
- **Non assignés :** la ligne lit les 100 premiers intérimaires et les 100 premières missions (comme les autres listes) ; une proposition non validée ne compte pas comme une assignation ; les candidats n'y figurent pas (ils ne sont pas affectables avant d'être intérimaires).
- **Tableaux en cartes :** sous le relief et sur téléphone, chaque ligne d'un tableau devient une carte ; un tableau qui doit rester une liste porte la classe `defilante` (échéances, planning du mois, et les écrans de liste quand l'utilisateur choisit « Liste » via `<Tableau>`). Le choix est mémorisé dans le navigateur, écran par écran, et sur téléphone la liste défile horizontalement.
- **Formulaire du « + » :** il **propose** (la validation reste dans « À valider », sauf case « Valider tout de suite »). Il n'existe que dans la semaine et pour les intérimaires. Chaque créneau (un par poste et par jour répété) est créé par un appel séparé : si l'un est refusé, les autres sont créés et le formulaire liste les refus ; le recréer reproposerait les premiers (refusés comme doublons). Pas de pièces jointes : elles demandent un espace de stockage de fichiers, pas encore décidé.
- **Glisser-déposer du planning :** souris seulement, et sur le calendrier du mois ; le déplacement décale toute la mission (toutes ses affectations). Au clavier, passer par la page de la mission. L'API refuse un déplacement en conflit avec le planning.
- **Brevo :** non essayé contre un vrai compte (testé avec de faux appels). WhatsApp exige un modèle approuvé par Meta pour le premier message à un contact ; avec `BREVO_MODELE_WHATSAPP`, c'est le texte du modèle qui part, pas le contenu écrit dans Vyra ; sans modèle, Brevo peut refuser (échec visible avec sa raison). Les réponses reçues ne sont pas lues. Les SMS sont envoyés en type `transactional` (`BREVO_TYPE_SMS`).
- **Mot de passe oublié :** le lien part par le fournisseur d'envoi configuré (`MESSAGERIE_FOURNISSEUR`) et pointe vers `APP_URL_PUBLIQUE` ; sans fournisseur ou sans cette adresse, rien ne part (la réponse de l'API ne change pas, un avertissement est journalisé). En mode `journal`, le lien est écrit dans les journaux : réservé au développement et à la démonstration. Le compteur de demandes est en mémoire d'un seul processus, comme celui des échecs de connexion.
- **Messagerie :** sans Brevo, seuls les mails (SMTP) peuvent réellement partir ; SMS et WhatsApp n'ont alors pas de fournisseur. Sans fournisseur configuré, valider un message l'enregistre en échec avec la raison.
- **SQLite et PostgreSQL :** le développement et les tests tournent sur SQLite ; la production sur PostgreSQL. Le test des migrations sur PostgreSQL est fait par la CI.
- **Pièces :** une pièce notée à la main par l'agence n'a que ses métadonnées ; une pièce déposée par la personne est un fichier **chiffré stocké en base** (3 Mo, 20 par personne) : simple et sans service en plus, mais la base grossit ; à passer sur un stockage de fichiers si le volume monte (question ouverte). Le contrôle du type se fait sur le contenu (signature PDF, JPEG, PNG), pas sur l'extension ; aucun antivirus.
- **Apprentissage de l'agent :** il apprend des préférences de l'agence (ce qu'elle valide), pas d'une vérité : un biais de l'agence devient un biais de l'agent, d'où l'écran « Ce que l'agent a appris » (Paramètres) et la remise à zéro. Les critères sont ceux de `CRITERES` : il ne comprend pas le texte libre. Au rejeu de l'historique, « contact récent » est lu à la date du rejeu. Un critère appris n'entre dans le motif d'une proposition qu'au-delà de 5 points. Le journal `agent_apprentissage` empêche d'apprendre deux fois la même décision ; le vider (« Tout oublier ») permet de réapprendre.
- **Mode test :** tant que `VYRA_MODE_TEST` est posé (aujourd'hui dans `vercel.json`), n'importe qui ayant l'adresse entre en administrateur. À retirer avant toute vraie donnée.
- **Heure :** les dates sont naïves et lues à l'heure de Paris ; la base garde ses propres valeurs par défaut (`now()`), mais l'API fournit toujours l'heure elle-même. La CI fixe `TZ=Europe/Paris` parce que les tests construisent leurs dates avec l'heure de la machine.
- **Pièces du dossier :** une seule règle (`services/dossier.py` : `dernier_depot`, `etat_piece`) pour l'agence, l'espace personnel et la veille : le **dernier dépôt** de chaque type décide, et seule une pièce **vérifiée** par l'agence rend le dossier complet (un dépôt de la personne reste « à vérifier »). Le téléchargement d'une pièce côté agence est réservé aux administrateurs et recruteurs, et tracé dans les journaux (qui, quelle pièce).
- **Production :** `settings.is_production` est vrai si `APP_ENV=production` **ou** si l'on tourne sur Vercel (variable `VERCEL`) : l'accès ouvert de développement, les docs et `openapi.json` y sont coupés même si `APP_ENV` a été oublié. En-têtes de sécurité dans `vercel.json` (pas encore de CSP : à écrire et tester avec les polices, Three.js et les photos de fond).
- **Simulation des envois :** le fournisseur « journal » n'écrit ni le contenu (il peut porter un lien de connexion) ni l'adresse complète.
- **Invitations :** le lien n'est rendu à l'agence que si le compte n'a jamais servi ; ensuite il part seulement par mail (sinon un membre de l'agence pourrait changer le mot de passe de la personne et agir à sa place).
- **Limites restantes (audit du 05/12/2026) :** compteurs d'échecs de connexion en mémoire (inefficaces sur Vercel, à mettre en base) ; un jeton de connexion reste valable jusqu'à son expiration après un changement de mot de passe ; blocage par adresse mail (un tiers peut bloquer un compte 15 min) ; pas de CSP.
- **Veille de l'agent :** la liste est recalculée à chaque appel, et l'en-tête l'appelle à chaque changement de page (compteur) : rapide pour une agence, à mettre en cache au-delà de quelques milliers de fiches. Le repos de 11 h et les 48 h par semaine ne sont vérifiés que sur les créneaux courts (moins de 14 h) : une affectation sur plusieurs jours n'a pas d'horaires journaliers. La période d'essai suit la règle générale de l'intérim (2, 3 ou 5 jours travaillés selon la durée), jours fériés ignorés : à faire confirmer. Le récapitulatif par mail n'a pas de mémoire : lancé deux fois, il renvoie les mêmes points. « Tout oublier » (apprentissage) efface aussi les avis de la veille.
- **Décor de saison :** dessins SVG animés en CSS, derrière le contenu de l'en-tête (ils passent sous les boutons sans les gêner) ; avec « animations réduites », seule la phrase du mois reste, immobile ; le choix est propre au navigateur. La largeur de la banderole est estimée d'après le nombre de caractères (un texte très long déborde un peu). Les dates de fête sont fixes par mois, sauf Pâques (calculé) ; une fête à date variable (Mardi gras, Pentecôte) n'a pas de décor propre.
- **Espace personnel :** un compte « personnel » est lié à une seule fiche (intérimaire ou candidat) ; supprimer la fiche invalide ses jetons. Le candidat n'a que son profil (pas de planning, d'absences ni de pièces). L'invitation est un lien de 7 jours qui réutilise la réinitialisation de mot de passe : si le mail ne part pas (pas de consentement ou de fournisseur), l'agence copie le lien et le transmet. Les avis « je ne peux pas » et les absences touchant une mission validée **ne changent rien** : ils remontent dans Signalements et l'agence décide. Absences déclarées par la personne : seules celles-ci sont retirables par elle.

- **Relevés, portail, contrats, coffre-fort, acomptes (lot « Armado »)** :
  - **Signature** : électronique **simple** (code à 6 chiffres envoyé par mail), pas **qualifiée** (eIDAS) ; elle prouve surtout que la personne a eu accès à sa boîte mail. Pour une valeur probante renforcée, brancher un prestataire de signature qualifiée (question ouverte).
  - **Contrat** : texte produit par un modèle fixe, **pas un PDF** ; le modèle doit être validé par un juriste avant tout usage réel ; le contrat de mise à disposition (avec l'entreprise) et la DPAE ne sont pas générés. Seul le contrat de mission l'est.
  - **RGPD** : l'effacement d'une personne vide son coffre-fort, ses messages et ses relevés, mais **garde les contrats signés** (conservation légale, durée à confirmer par le juridique) ; les acomptes restent sans identité.
  - **Acompte** : on enregistre la décision, **aucun paiement** n'est déclenché (entiers en euros, `ACOMPTE_MAX_EUROS`).
  - **Portail** : lien secret sans compte (empreinte stockée, 90 jours, révocable) : quiconque détient le lien agit au nom de l'entreprise ; à transmettre à une personne de confiance. Le lien n'est jamais renvoyé après sa création. Les envois de mail passent par le fournisseur configuré (Brevo non essayé sur un vrai compte).
  - **Agenda `.ics`** : heures locales « flottantes » (sans fuseau), importées telles quelles par le calendrier du téléphone. « Disponibilités » = les absences déjà existantes.
  - **Veille** : nouvelle catégorie « Demandes et heures » (relevé manquant ou contesté, besoin d'entreprise, contrat non signé, acompte ou message en attente) ; le texte des messages n'est jamais copié dans les constats.

Pour l'exploitation (mise en service, HTTPS, sauvegardes, tâches planifiées, mises à jour), voir [DEPLOIEMENT.md](DEPLOIEMENT.md).
