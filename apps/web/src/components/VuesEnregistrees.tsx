import { useState } from 'react'

interface Props {
  /** Identifie la liste (« candidats ») : chaque liste a ses propres vues. */
  liste: string
  /** Recherche en cours, à enregistrer. */
  recherche: string
  onAppliquer: (recherche: string) => void
}

const cle = (liste: string) => `work2000.vues.${liste}`

function lire(liste: string): string[] {
  try {
    const brut = JSON.parse(localStorage.getItem(cle(liste)) ?? '[]') as unknown
    return Array.isArray(brut) ? brut.filter((v): v is string => typeof v === 'string') : []
  } catch {
    return []
  }
}

/**
 * Vues enregistrées d'une liste : des recherches qu'on refait souvent, à un clic. Mémorisées dans ce
 * navigateur (pas partagées entre utilisateurs) ; voir « Pièges connus » d'ARCHITECTURE.md.
 */
export function VuesEnregistrees({ liste, recherche, onAppliquer }: Props) {
  const [vues, setVues] = useState(() => lire(liste))
  const texte = recherche.trim()

  function enregistrer(suivantes: string[]) {
    setVues(suivantes)
    try {
      localStorage.setItem(cle(liste), JSON.stringify(suivantes))
    } catch {
      // les vues valent pour cette session seulement
    }
  }

  if (vues.length === 0 && texte === '') return null
  return (
    <div className="vues-enregistrees" role="group" aria-label="Vues enregistrées">
      {vues.map((vue) => (
        <span key={vue} className="vue-puce-groupe">
          <button type="button" className="vue-puce" aria-pressed={vue === texte} onClick={() => onAppliquer(vue)}>
            {vue}
          </button>
          <button
            type="button"
            className="vue-puce"
            aria-label={`Supprimer la vue « ${vue} »`}
            onClick={() => enregistrer(vues.filter((v) => v !== vue))}
          >
            ✖
          </button>
        </span>
      ))}
      {texte !== '' && !vues.includes(texte) && (
        <button type="button" className="vue-puce" onClick={() => enregistrer([...vues, texte])}>
          ☆ Enregistrer « {texte} »
        </button>
      )}
    </div>
  )
}
