import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { chargerApercu, type Apercu } from '../features/apercu/chargeurs'
import { lireCarte } from '../features/apercu/carte'
import { PanneauApercu } from '../features/apercu/PanneauApercu'
import { apercuAutorise } from '../session/accessibilite'

/** Délai de survol avant d'agrandir : évite l'effet « clignotant » quand on traverse une liste. */
const DELAI_MS = 380

/** Éléments sur lesquels un clic garde son sens propre (lien, bouton, champ…) : pas d'ouverture de fiche. */
const INTERACTIFS = 'a, button, input, select, textarea, label, summary, [role="button"]'

interface Etat {
  cle: string
  apercu?: Apercu
  erreur: boolean
  origine: { x: number; y: number }
}

/**
 * Sur les cartes qui portent `data-apercu` (voir features/apercu/carte.ts) :
 * - passer dessus, ou y mettre le focus au clavier, agrandit le détail complet au centre de l'écran ;
 * - cliquer ailleurs que sur un lien ou un bouton ouvre la fiche, avec la transition « carte qui s'ouvre ».
 * Un seul écouteur sur la zone ; rien sur écran tactile (le toucher ouvre directement la fiche).
 */
export function ApercuSurvol({ zone }: { zone: () => HTMLElement | null }) {
  const [etat, setEtat] = useState<Etat>()
  const navigate = useNavigate()
  const minuteur = useRef<ReturnType<typeof setTimeout>>(undefined)
  const courant = useRef<string>(undefined)

  useEffect(() => {
    const racine = zone()
    if (!racine) return

    const fermer = () => {
      clearTimeout(minuteur.current)
      courant.current = undefined
      setEtat(undefined)
    }

    const ouvrir = (carte: HTMLElement) => {
      if (!apercuAutorise()) return
      const decrite = lireCarte(carte.dataset.apercu)
      if (!decrite) return
      const cle = `${decrite.type}:${decrite.id}`
      if (courant.current === cle) return
      clearTimeout(minuteur.current)
      minuteur.current = setTimeout(() => {
        courant.current = cle
        const r = carte.getBoundingClientRect()
        const origine = { x: r.left + r.width / 2, y: r.top + r.height / 2 }
        setEtat({ cle, erreur: false, origine })
        chargerApercu(decrite.type, decrite.id).then(
          (apercu) => {
            if (courant.current === cle) setEtat({ cle, apercu, erreur: false, origine })
          },
          () => {
            if (courant.current === cle) setEtat({ cle, erreur: true, origine })
          },
        )
      }, DELAI_MS)
    }

    const carteDe = (cible: EventTarget | null) =>
      (cible as Element | null)?.closest?.<HTMLElement>('[data-apercu]') ?? null

    const surEntree = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      const carte = carteDe(e.target)
      if (carte) ouvrir(carte)
    }
    const surSortie = (e: PointerEvent) => {
      const carte = carteDe(e.target)
      if (!carte) return
      // on reste sur la même carte (passage d'un élément interne à un autre) : rien à fermer
      if (carte.contains(e.relatedTarget as Node | null)) return
      fermer()
    }
    const surFocus = (e: FocusEvent) => {
      const carte = carteDe(e.target)
      if (carte) ouvrir(carte)
    }
    const surPerteFocus = (e: FocusEvent) => {
      const carte = carteDe(e.target)
      if (carte && !carte.contains(e.relatedTarget as Node | null)) fermer()
    }
    const surTouche = (e: KeyboardEvent) => {
      if (e.key === 'Escape') fermer()
    }
    const surClic = (e: MouseEvent) => {
      const carte = carteDe(e.target)
      const cible = e.target as Element
      if (!carte || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      if (cible.closest(INTERACTIFS)) return
      const vers = carte.dataset.vers
      if (!vers) return
      fermer()
      // La carte devient le titre de la fiche : le navigateur l'anime de l'une à l'autre.
      carte.style.setProperty('view-transition-name', 'carte-ouverte')
      navigate(vers, { viewTransition: true })
    }

    racine.addEventListener('pointerover', surEntree)
    racine.addEventListener('pointerout', surSortie)
    racine.addEventListener('focusin', surFocus)
    racine.addEventListener('focusout', surPerteFocus)
    racine.addEventListener('click', surClic)
    window.addEventListener('keydown', surTouche)
    return () => {
      clearTimeout(minuteur.current)
      racine.removeEventListener('pointerover', surEntree)
      racine.removeEventListener('pointerout', surSortie)
      racine.removeEventListener('focusin', surFocus)
      racine.removeEventListener('focusout', surPerteFocus)
      racine.removeEventListener('click', surClic)
      window.removeEventListener('keydown', surTouche)
    }
    // `zone` est recréé à chaque rendu : la zone observée ne change pas pendant la vie du cadre.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigate])

  if (!etat) return null
  return <PanneauApercu apercu={etat.apercu} erreur={etat.erreur} origine={etat.origine} />
}
