/** Compteurs affichés à côté d'une entrée du menu (valeurs lues dans Layout). */
export type Compteur = 'propositions' | 'messages' | 'echeances' | 'signalements' | 'veille' | 'demandes'

export interface EntreeMenu {
  vers: string
  libelle: string
  /** Lettre du raccourci « g puis lettre » (voir hooks/useRaccourcis.ts). */
  raccourci: string
  compteur?: Compteur
  admin?: boolean
}

/**
 * Les écrans de l'application. Une seule liste : elle alimente le menu, la recherche globale (Ctrl+K)
 * et les raccourcis clavier. Ajouter un écran = une ligne ici (et la route dans App.tsx).
 */
export const ENTREES: EntreeMenu[] = [
  { vers: '/planning', libelle: 'Planning', raccourci: 'p' },
  { vers: '/tableau-de-bord', libelle: 'Tableau de bord', raccourci: 'd' },
  { vers: '/a-valider', libelle: 'À valider', raccourci: 'v', compteur: 'propositions' },
  { vers: '/messages', libelle: 'Messages', raccourci: 'm', compteur: 'messages' },
  { vers: '/echeances', libelle: 'Échéances', raccourci: 'e', compteur: 'echeances' },
  { vers: '/signalements', libelle: 'Signalements', raccourci: 'l', compteur: 'signalements' },
  { vers: '/releves', libelle: 'Relevés d\'heures', raccourci: 'h' },
  { vers: '/demandes', libelle: 'Demandes', raccourci: 'b', compteur: 'demandes' },
  { vers: '/vigilance', libelle: 'Veille de l\'agent', raccourci: 'z', compteur: 'veille' },
  { vers: '/missions', libelle: 'Missions', raccourci: 'o' },
  { vers: '/interimaires', libelle: 'Intérimaires', raccourci: 'i' },
  { vers: '/candidats', libelle: 'Candidats', raccourci: 'c' },
  { vers: '/entreprises', libelle: 'Entreprises', raccourci: 's' },
  { vers: '/perimetres', libelle: 'Périmètres', raccourci: 'r' },
  { vers: '/envois', libelle: 'Envois', raccourci: 'n' },
  { vers: '/conformite', libelle: 'Conformité', raccourci: 'f' },
  { vers: '/utilisateurs', libelle: 'Utilisateurs', raccourci: 'u', admin: true },
  { vers: '/parametres', libelle: 'Paramètres', raccourci: 'a' },
]
