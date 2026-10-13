/**
 * Marque de l'application.
 *
 * - le produit s'appelle Vyra ;
 * - le client pour lequel il est déployé est affiché à côté (aujourd'hui Work 2000). Un autre client =
 *   une autre valeur de `VITE_CLIENT_NOM` au moment de la construction (voir docs/DEPLOIEMENT.md).
 *   Le logo image n'existe que pour Work 2000 ; pour un autre client, son nom s'affiche en texte.
 */

export const PRODUIT = 'Vyra'
export const CLIENT: string = import.meta.env.VITE_CLIENT_NOM ?? 'Work 2000'
export const CLIENT_A_UN_LOGO = CLIENT === 'Work 2000'
