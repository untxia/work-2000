import { useEffect, useId, useRef, type ReactNode } from 'react'

interface Props {
  titre: string
  onFermer: () => void
  children: ReactNode
}

/** Dialogue modal basé sur l'élément <dialog> : focus piégé, fermeture par Échap ou clic à l'extérieur. */
export function Modal({ titre, onFermer, children }: Props) {
  const dialogue = useRef<HTMLDialogElement>(null)
  const idTitre = useId()

  useEffect(() => {
    const element = dialogue.current
    if (element && !element.open) element.showModal()
  }, [])

  return (
    <dialog
      ref={dialogue}
      className="modal"
      aria-labelledby={idTitre}
      onClose={onFermer}
      onClick={(e) => e.target === dialogue.current && dialogue.current?.close()}
    >
      <h2 id={idTitre}>{titre}</h2>
      {children}
    </dialog>
  )
}
