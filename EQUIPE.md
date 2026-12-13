# Équipe du projet : Vyra (livré pour Work 2000)

## But
Plateforme d'aide à l'intérim : sourcing et matching explicable, intérimaires, missions et planning, espace personnel des intérimaires et candidats, agent qui propose (un humain valide) et qui apprend localement, sans API ni jeton. Guide de reprise : `docs/ARCHITECTURE.md` ; journal : `docs/CAHIER_DE_BORD.md`.

## Décisions validées
- Heure de Paris pour tout le logiciel ; pièces d'identité gardées le temps de l'inscription, effacées ensuite.
- Démonstration en mode test : accès sans connexion (14/12/2026).
- L'agent propose, un humain valide ; il apprend de vos décisions et retours, sans modèle externe ni clé d'API.
- Démonstration en ligne : Vercel + Supabase (projet vyra-demo), données fictives ; hébergeur final et domaine choisis au dernier moment.
- Mails, SMS, WhatsApp : Brevo (compte à ouvrir).
- RIB, numéro de sécu et pièces déposées : chiffrés, jamais en clair dans une réponse ou un journal.

## Agents
| Agent | Mission | Livrable | Statut |
|---|---|---|---|
| relecteur (Begirale) | Relire le code ajouté depuis l'espace personnel (commit 60787d8 à d5ed350) | Rapport : 0 bloquant, 10 importants, 10 mineurs | fait, corrigé |
| securite (Atezain) | Auditer isolation des rôles, dépôts de fichiers, chiffrement, secrets, en-têtes, RGPD | Rapport : 0 critique, 6 importants, 9 mineurs, 8 points RGPD | fait, en grande partie corrigé |

## Prochaine étape
Corrections faites et testées (API 290, interface 313) ; à pousser et déployer avec l'accord de l'utilisateur. Ensuite, selon décision : compteurs d'échecs en base, mise à jour de react-router, CSP.

## Non vérifié / à décider
- Compteurs d'échecs de connexion en mémoire (inefficaces sur Vercel) : les mettre en base demande une migration.
- react-router 7.x : 2 vulnérabilités « high » (sans rendu serveur ici) ; mise à jour à valider (installation).
- Jeton de connexion encore valable après un changement de mot de passe ; pas de CSP.
- RGPD : information au dépôt des pièces, purge à planifier.
- Mode test ouvert sur la démonstration (`vercel.json`) : à couper avant toute vraie donnée.
- Durée de période d'essai et rythme du suivi médical retenus par la veille : à faire confirmer par les RH ou le service juridique.
- Envoi réel des mails : en attente du compte Brevo (la démo est en simulation).
- Tests web : ils échouent dans le terminal Bash de cette machine à cause de l'outil de condensation des sorties ; ils passent depuis PowerShell.
