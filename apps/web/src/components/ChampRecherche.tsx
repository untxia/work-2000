import { useEffect, useState } from 'react'

/** Délai d'attente après la dernière frappe avant de lancer la recherche. */
const DELAI_MS = 300

interface Props {
  id: string
  libelle: string
  placeholder?: string
  /** Texte de départ (une vue enregistrée) ; changer de `key` pour le rappliquer. */
  initial?: string
  onChange: (texte: string) => void
}

/** Champ de recherche : `onChange` n'est appelé qu'une fois la saisie terminée, pas à chaque touche. */
export function ChampRecherche({ id, libelle, placeholder, initial = '', onChange }: Props) {
  const [texte, setTexte] = useState(initial)

  useEffect(() => {
    const minuteur = setTimeout(() => onChange(texte), DELAI_MS)
    return () => clearTimeout(minuteur)
    // `onChange` est recréé à chaque rendu de la page : seule la saisie relance le délai.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texte])

  return (
    <div className="champ">
      <label htmlFor={id}>{libelle}</label>
      <input id={id} type="search" value={texte} placeholder={placeholder} onChange={(e) => setTexte(e.target.value)} />
    </div>
  )
}
