import { createContext, useContext } from 'react'
import type { MonProfil } from '../../api/moi'

/** Le profil de la personne connectée et le moyen de le recharger (après un dépôt de pièce, une saisie…). */
export interface Espace {
  profil: MonProfil
  recharger: () => void
}

export const ContexteEspace = createContext<Espace | null>(null)

/** À utiliser sous `<LayoutPersonnel>`. */
export function useEspace(): Espace {
  const espace = useContext(ContexteEspace)
  if (!espace) throw new Error('useEspace doit être utilisé sous <LayoutPersonnel>')
  return espace
}
