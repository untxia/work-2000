# Charte graphique — Work 2000

Les valeurs de référence sont dans [brand/tokens.css](../brand/tokens.css) (variables CSS, thème clair et sombre). Le logo est dans [brand/](../brand/).

## Positionnement

Work 2000 est un outil de travail quotidien pour des recruteurs d'agences d'intérim : l'interface doit être **claire, dense en information et rassurante**. La couleur sert à guider et à signaler un état, pas à décorer. Le ton est direct et professionnel, en français, sans jargon. Signature de marque : **« au cœur de l'emploi »**.

## Logo

| Fichier | Usage |
|---|---|
| [logo.png](../brand/logo.png) | logo complet sur fond clair (238 × 135 px) |
| [logo-on-navy.png](../brand/logo-on-navy.png) | logo complet en blanc sur fond bleu marine `#263163` (553 × 256 px) : thème sombre, pieds de page, présentations |
| [logo-mark.png](../brand/logo-mark.png) | losange « W » seul, fond transparent (256 × 256 px) : avatar, icône d'application |
| [favicon.ico](../brand/favicon.ico) | favicon 16, 32 et 48 px, tiré du losange |
| [apple-touch-icon.png](../brand/apple-touch-icon.png) | icône d'écran d'accueil iOS (180 × 180 px) |

Le logo se compose d'un losange bleu portant un « W » italique, du nom **WORK·2000** (capitales arrondies, point médian orange) et de la signature **« au cœur de l'emploi »**.

- Zone de protection : au moins la largeur du « W » du losange autour du logo.
- Taille minimale : 120 px de large avec la signature ; en dessous, utiliser le losange seul.
- Ne pas déformer, recolorer ni ajouter d'effet.
- Thème clair : `logo.png`. Thème sombre ou fond marine : `logo-on-navy.png` (ne jamais poser `logo.png` directement sur un fond sombre).
- **Limite :** ce sont des PNG. Pour l'impression ou les écrans haute densité, il faudra les fichiers vectoriels (SVG, AI ou PDF) ; ne pas agrandir les PNG.

## Couleurs

Les trois couleurs de marque sont relevées sur le logo. Les variantes « texte » sont des versions assombries, nécessaires pour atteindre le contraste AA.

### Thème clair

| Rôle | Jeton | Hex | Contraste |
|---|---|---|---|
| Primaire — marine du logo (boutons, titres) | `--w2k-primary` | `#203060` | 12,7:1 sur blanc |
| Texte sur primaire | `--w2k-on-primary` | `#FFFFFF` | 12,7:1 |
| Secondaire — liens, éléments interactifs | `--w2k-secondary` | `#1B6AA5` | 5,8:1 sur blanc |
| Bleu exact du logo (aplats, illustrations) | `--w2k-secondary-logo` | `#2078B8` | 4,7:1 sur blanc |
| Accent — texte et icônes | `--w2k-accent` | `#B8480F` | 5,3:1 sur blanc |
| Orange exact du logo (décor uniquement) | `--w2k-accent-logo` | `#D95B16` | 3,9:1 : **jamais pour du texte** |
| Fond de page | `--w2k-bg` | `#F7F9FC` | — |
| Surface (cartes) | `--w2k-surface` | `#FFFFFF` | — |
| Bordure | `--w2k-border` | `#CBD5E1` | — |
| Texte | `--w2k-text` | `#0F1B3D` | 16,0:1 sur le fond |
| Texte secondaire | `--w2k-text-muted` | `#4A5775` | 6,8:1 sur le fond |
| Succès | `--w2k-success` | `#15803D` | 5,0:1 sur blanc |
| Alerte | `--w2k-warning` | `#B45309` | 5,0:1 sur blanc |
| Danger | `--w2k-danger` | `#B91C1C` | 6,5:1 sur blanc |
| Information | `--w2k-info` | `#1D4ED8` | 6,7:1 sur blanc |

### Thème sombre

Fond `#0A1226`, surface `#121C36`, texte `#E6ECF7` (15,7:1), texte secondaire `#9AA8C4` (7,8:1), primaire `#8FA4E0` (7,6:1), secondaire `#7DB8E8` (8,8:1), accent `#FF8A4C` (8,0:1), succès `#4ADE80`, alerte `#FBBF24`, danger `#F87171` (6,7:1), information `#93C5FD`. Le texte sur un bouton primaire passe en `#0A1226`.

Le thème suit la préférence du système ; l'attribut `data-theme="light"` ou `"dark"` sur `<html>` force un thème.

### Règles d'usage

- Une seule couleur primaire par écran pour l'action principale ; l'orange sert de touche d'accent, pas de fond.
- **Ne jamais coder un état par la couleur seule** : ajouter une icône et un libellé (« Compétences manquantes », pas seulement une pastille rouge).
- Score de matching : **≥ 80** succès, **60 à 79** alerte, **< 60** danger (sous le seuil d'envoi de 60). Afficher toujours la valeur chiffrée.
- Un blocage (interdiction, refus, doublon, absence de consentement) s'affiche en danger avec sa raison en toutes lettres.

## Typographie

Le nom de marque est composé en capitales arrondies dans une police propre au logo, dont le fichier source n'est pas disponible : l'interface utilise donc une police sans empattement lisible, sans chercher à l'imiter. Le « W » du losange est en italique à empattements.

| Usage | Police | Repli |
|---|---|---|
| Interface | Inter (400, 500, 600, 700) | system-ui, Segoe UI, Roboto |
| Données (identifiants, codes ROME, scores) | JetBrains Mono (400, 500) | ui-monospace, Consolas |

Échelle : 12 / 14 / 16 (corps) / 20 / 24 / 32 px. Interligne 1,5 pour le texte, 1,25 pour les titres. Titres en 600 ou 700, jamais en majuscules continues (sauf le nom de marque). Chiffres tabulaires (`font-variant-numeric: tabular-nums`) dans les tableaux et les scores.

## Espacement, formes, élévation

- Grille de 4 px : 4, 8, 12, 16, 24, 32.
- Rayons : 6 px (champs, boutons), 10 px (cartes), 16 px (modales). Le losange du logo peut inspirer les icônes et illustrations (angles marqués), mais pas les composants courants.
- Ombres légères et rares (`--w2k-shadow-sm` pour les cartes, `--w2k-shadow-md` pour les menus et modales) ; privilégier une bordure fine.

## Composants

| Composant | Règle |
|---|---|
| Bouton primaire | fond marine, texte `on-primary`, rayon 6 px, hauteur 40 px (36 px en dense) ; zone cliquable ≥ 44 × 44 px sur mobile |
| Bouton secondaire | bordure marine, fond transparent |
| Bouton destructeur | fond danger ; toujours précédé d'une confirmation (ex. supprimer un périmètre) |
| Lien | `--w2k-secondary`, souligné au survol et au focus |
| Champ de saisie | bordure `--w2k-border`, libellé visible au-dessus (pas de placeholder seul), message d'erreur sous le champ en danger avec icône |
| Carte candidat | surface, bordure fine, score en haut à droite, détail des critères dépliable |
| Détail du score | un critère par ligne : nom, poids, barre de progression, valeur, commentaire (exigence d'explicabilité de l'AI Act) |
| Badge de statut | `en_attente` neutre, `envoye` information, `lu` information, `accepte` succès, `rejete` danger |

## Accessibilité

- Tous les couples de couleurs de texte respectent le ratio WCAG 2.1 AA (4,5:1).
- Focus clavier toujours visible (`--w2k-focus`), ordre de tabulation logique.
- Cibles tactiles d'au moins 44 px, mise en page utilisable dès 360 px de large.
- Respecter `prefers-reduced-motion` : pas d'animation essentielle ; transitions de 150 ms maximum.

## Ton rédactionnel

- Vouvoiement, phrases courtes, verbes d'action : « Créer un périmètre », « Envoyer le profil ».
- Messages d'erreur : dire ce qui s'est passé et quoi faire. Exemple : « Envoi impossible : ce profil a déjà été envoyé à cette entreprise. »
- Vocabulaire fixe : *périmètre*, *candidat*, *entreprise utilisatrice*, *envoi de profil*, *score de matching*.
