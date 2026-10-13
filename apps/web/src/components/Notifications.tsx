import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

/** Temps laissé pour annuler une action avant qu'elle ne parte vraiment. */
export const DELAI_ANNULATION_MS = 6000
const DUREE_INFO_MS = 4500

type Genre = 'ok' | 'erreur' | 'info'

interface Notification {
  id: number
  texte: string
  genre: Genre
  /** Présent quand l'action est encore annulable. */
  annuler?: () => void
}

interface Notifications {
  /** Affiche un message court qui disparaît seul. */
  informer: (texte: string, genre?: Genre) => void
  /**
   * Annonce l'action puis l'exécute après `DELAI_ANNULATION_MS`, sauf si l'utilisateur clique « Annuler ».
   * Limite : fermer l'onglet pendant le délai abandonne l'action (rien n'est envoyé à l'API avant la fin).
   */
  avecAnnulation: (texte: string, action: () => Promise<void> | void) => void
}

/** Sans fournisseur (tests, pages isolées) : pas de délai, l'action part tout de suite. */
const SANS_FOURNISSEUR: Notifications = {
  informer: () => undefined,
  avecAnnulation: (_texte, action) => void action(),
}

const Contexte = createContext<Notifications>(SANS_FOURNISSEUR)

export const useNotifications = () => useContext(Contexte)

const ICONES: Record<Genre, string> = { ok: '✔', erreur: '✖', info: 'ℹ' }

/**
 * Messages de retour et annulation « pendant quelques secondes » après une action. Placé dans Layout :
 * les minuteurs survivent aux changements de page.
 */
export function FournisseurNotifications({ children }: { children: ReactNode }) {
  const [liste, setListe] = useState<Notification[]>([])
  const minuteurs = useRef(new Map<number, ReturnType<typeof setTimeout>>())
  const compteur = useRef(0)

  const retirer = useCallback((id: number) => {
    clearTimeout(minuteurs.current.get(id))
    minuteurs.current.delete(id)
    setListe((courante) => courante.filter((n) => n.id !== id))
  }, [])

  const informer = useCallback(
    (texte: string, genre: Genre = 'ok') => {
      const id = ++compteur.current
      setListe((courante) => [...courante, { id, texte, genre }])
      minuteurs.current.set(id, setTimeout(() => retirer(id), DUREE_INFO_MS))
    },
    [retirer],
  )

  const avecAnnulation = useCallback(
    (texte: string, action: () => Promise<void> | void) => {
      const id = ++compteur.current
      setListe((courante) => [...courante, { id, texte, genre: 'info', annuler: () => retirer(id) }])
      minuteurs.current.set(
        id,
        setTimeout(() => {
          retirer(id)
          void action()
        }, DELAI_ANNULATION_MS),
      )
    },
    [retirer],
  )

  useEffect(() => {
    const enCours = minuteurs.current
    return () => enCours.forEach((minuteur) => clearTimeout(minuteur))
  }, [])

  const valeur = useMemo(() => ({ informer, avecAnnulation }), [informer, avecAnnulation])

  return (
    <Contexte.Provider value={valeur}>
      {children}
      <div className="notifications" role="status" aria-live="polite">
        {liste.map((n) => (
          <div key={n.id} className={`notification ${n.genre}`}>
            <span aria-hidden="true">{ICONES[n.genre]}</span>
            <span className="texte">{n.texte}</span>
            {n.annuler && (
              <>
                <button type="button" className="btn secondaire petit" onClick={n.annuler}>
                  Annuler
                </button>
                <span className="decompte" style={{ animationDuration: `${DELAI_ANNULATION_MS}ms` }} aria-hidden="true" />
              </>
            )}
          </div>
        ))}
      </div>
    </Contexte.Provider>
  )
}
