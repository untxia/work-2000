import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { chargerApercu } from '../features/apercu/chargeurs'
import { lireCarte } from '../features/apercu/carte'
import { essentiel, type Essentiel } from '../features/apercu/essentiel'
import { apercuAutorise } from '../session/accessibilite'

const DELAI_MS = 250
const LARGEUR_PX = 340
const ECART_PX = 8

interface Etat {
  cle: string
  ancre: DOMRect
  contenu?: Essentiel
  erreur: boolean
}

/**
 * Carte flottante : passer sur le nom d'une personne (élément portant `data-personne`) affiche, par-dessus la
 * page, l'essentiel à savoir sur elle, sans cliquer. Se place sous le nom, ou au-dessus s'il manque de la place.
 * Ne capte pas le pointeur. Les cartes des listes (`data-apercu`) ont leur propre aperçu agrandi : pas de doublon.
 */
export function FicheFlottante({ zone }: { zone: () => HTMLElement | null }) {
  const [etat, setEtat] = useState<Etat>()
  const minuteur = useRef<ReturnType<typeof setTimeout>>(undefined)
  const courant = useRef<string>(undefined)
  const carte = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<{ left: number; top: number }>()

  useEffect(() => {
    const racine = zone()
    if (!racine) return

    const fermer = () => {
      clearTimeout(minuteur.current)
      courant.current = undefined
      setEtat(undefined)
      setPosition(undefined)
    }

    const cibleDe = (cible: EventTarget | null) => {
      const el = (cible as Element | null)?.closest?.<HTMLElement>('[data-personne]') ?? null
      return el && !el.closest('[data-apercu]') ? el : null
    }

    const ouvrir = (el: HTMLElement) => {
      if (!apercuAutorise()) return
      const decrite = lireCarte(el.dataset.personne)
      if (!decrite) return
      const cle = `${decrite.type}:${decrite.id}`
      if (courant.current === cle) return
      clearTimeout(minuteur.current)
      minuteur.current = setTimeout(() => {
        courant.current = cle
        const ancre = el.getBoundingClientRect()
        setEtat({ cle, ancre, erreur: false })
        chargerApercu(decrite.type, decrite.id).then(
          (apercu) => {
            if (courant.current === cle) setEtat({ cle, ancre, contenu: essentiel(apercu), erreur: false })
          },
          () => {
            if (courant.current === cle) setEtat({ cle, ancre, erreur: true })
          },
        )
      }, DELAI_MS)
    }

    const surEntree = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      const el = cibleDe(e.target)
      if (el) ouvrir(el)
    }
    const surSortie = (e: PointerEvent) => {
      const el = cibleDe(e.target)
      if (el && !el.contains(e.relatedTarget as Node | null)) fermer()
    }
    const surFocus = (e: FocusEvent) => {
      const el = cibleDe(e.target)
      if (el) ouvrir(el)
    }
    const surPerteFocus = (e: FocusEvent) => {
      const el = cibleDe(e.target)
      if (el && !el.contains(e.relatedTarget as Node | null)) fermer()
    }
    const surTouche = (e: KeyboardEvent) => {
      if (e.key === 'Escape') fermer()
    }

    racine.addEventListener('pointerover', surEntree)
    racine.addEventListener('pointerout', surSortie)
    racine.addEventListener('focusin', surFocus)
    racine.addEventListener('focusout', surPerteFocus)
    window.addEventListener('keydown', surTouche)
    window.addEventListener('scroll', fermer, true)
    return () => {
      clearTimeout(minuteur.current)
      racine.removeEventListener('pointerover', surEntree)
      racine.removeEventListener('pointerout', surSortie)
      racine.removeEventListener('focusin', surFocus)
      racine.removeEventListener('focusout', surPerteFocus)
      window.removeEventListener('keydown', surTouche)
      window.removeEventListener('scroll', fermer, true)
    }
    // `zone` est recréé à chaque rendu : la zone observée ne change pas pendant la vie du cadre.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Placement : sous le nom, ou au-dessus s'il n'y a pas la place ; toujours dans l'écran.
  useLayoutEffect(() => {
    if (!etat || !carte.current) return
    const hauteur = carte.current.offsetHeight
    const { ancre } = etat
    const dessous = ancre.bottom + ECART_PX
    const top = dessous + hauteur > window.innerHeight - 8 ? Math.max(8, ancre.top - hauteur - ECART_PX) : dessous
    const left = Math.min(Math.max(8, ancre.left), Math.max(8, window.innerWidth - LARGEUR_PX - 8))
    setPosition({ left, top })
  }, [etat])

  if (!etat) return null
  const c = etat.contenu
  return (
    <div
      ref={carte}
      className="fiche-flottante"
      aria-hidden="true"
      style={{ left: position?.left ?? -9999, top: position?.top ?? -9999, width: LARGEUR_PX }}
    >
      {!c && !etat.erreur && <p className="muted small">Chargement…</p>}
      {etat.erreur && <p className="muted small">Détail indisponible pour le moment.</p>}
      {c && (
        <>
          <header>
            <b>{c.titre}</b>
            {c.sousTitre && <span className="small muted"> · {c.sousTitre}</span>}
          </header>
          <div className="apercu-pastilles">
            {c.pastilles.map((p) => (
              <span key={p.libelle} className={`badge ${p.ton}`}>
                {p.libelle}
              </span>
            ))}
          </div>
          {c.lignes.length > 0 && (
            <dl>
              {c.lignes.map(([intitule, valeur]) => (
                <div key={intitule}>
                  <dt>{intitule}</dt>
                  <dd>{valeur}</dd>
                </div>
              ))}
            </dl>
          )}
          {c.attention.length > 0 && (
            <ul>
              {c.attention.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}
