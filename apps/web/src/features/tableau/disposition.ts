/** Les blocs du tableau de bord, dans l'ordre par défaut. Ajouter un bloc = une ligne ici et son rendu dans la page. */
export const BLOCS = [
  { id: 'a-traiter', titre: 'À traiter' },
  { id: 'aujourdhui', titre: 'Au travail aujourd’hui' },
  { id: 'retards', titre: 'Heures et contrats en retard' },
  { id: 'relances', titre: 'Messages à relancer' },
  { id: 'echeances', titre: 'Échéances à faire' },
] as const

export type IdBloc = (typeof BLOCS)[number]['id']

export interface ReglageBloc {
  id: IdBloc
  visible: boolean
}

const CLE = 'work2000.tableau.blocs'
const IDS: readonly string[] = BLOCS.map((b) => b.id)

const parDefaut = (): ReglageBloc[] => BLOCS.map((b) => ({ id: b.id, visible: true }))

/**
 * Réglage mémorisé dans le navigateur. Les blocs inconnus sont ignorés et les nouveaux blocs ajoutés à la
 * fin : une mise à jour de l'application ne casse jamais un réglage ancien.
 */
export function lireDisposition(): ReglageBloc[] {
  try {
    const brut = JSON.parse(localStorage.getItem(CLE) ?? 'null') as unknown
    if (!Array.isArray(brut)) return parDefaut()
    const gardes = brut.filter(
      (b): b is ReglageBloc => typeof b?.id === 'string' && IDS.includes(b.id) && typeof b.visible === 'boolean',
    )
    const presents = new Set(gardes.map((b) => b.id))
    return [...gardes, ...parDefaut().filter((b) => !presents.has(b.id))]
  } catch {
    return parDefaut()
  }
}

export function enregistrerDisposition(disposition: ReglageBloc[]): void {
  try {
    localStorage.setItem(CLE, JSON.stringify(disposition))
  } catch {
    // le réglage vaut pour cette session seulement
  }
}

/** Échange le bloc avec son voisin (`sens` -1 vers le haut, 1 vers le bas) ; inchangé aux extrémités. */
export function deplacer(disposition: ReglageBloc[], id: IdBloc, sens: -1 | 1): ReglageBloc[] {
  const i = disposition.findIndex((b) => b.id === id)
  const j = i + sens
  if (i < 0 || j < 0 || j >= disposition.length) return disposition
  const copie = [...disposition]
  ;[copie[i], copie[j]] = [copie[j], copie[i]]
  return copie
}
