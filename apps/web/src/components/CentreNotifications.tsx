import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { NavLink } from 'react-router-dom'
import type { useATraiter } from '../hooks/useATraiter'

type ATraiter = ReturnType<typeof useATraiter>

/** Nombre de lignes montrées par rubrique ; le reste est derrière le lien « Tout voir ». */
const PAR_RUBRIQUE = 3

interface Rubrique {
  cle: string
  titre: string
  vers: string
  lignes: string[]
  total: number
}

function rubriques({ propositions, messages, echeances, relances, signalements, nombreDeSignalements, veille, demandes }: ATraiter): Rubrique[] {
  return [
    {
      cle: 'propositions',
      titre: 'Propositions à valider',
      vers: '/a-valider',
      lignes: propositions.map((a) => `${a.interimaire_nom} · ${a.mission_metier} chez ${a.entreprise_nom}`),
      total: propositions.length,
    },
    {
      cle: 'messages',
      titre: 'Messages à valider',
      vers: '/messages',
      lignes: messages.map((m) => `Pour ${m.destinataire_nom}${m.objet ? ` : ${m.objet}` : ''}`),
      total: messages.length,
    },
    {
      cle: 'echeances',
      titre: 'Échéances à faire',
      vers: '/echeances',
      lignes: echeances.map((o) => o.libelle),
      total: echeances.length,
    },
    {
      cle: 'signalements',
      titre: 'Signalements des intérimaires',
      vers: '/signalements',
      lignes: [
        ...signalements.pieces_a_verifier.map((p) => `${p.interimaire_nom} a déposé une pièce`),
        ...signalements.empechements.map((e) => `${e.interimaire_nom} ne peut pas venir : ${e.metier} chez ${e.entreprise}`),
        ...signalements.absences_a_traiter.map((x) => `${x.interimaire_nom} est absent·e sur une mission validée`),
      ],
      total: nombreDeSignalements,
    },
    {
      cle: 'veille',
      titre: "Veille de l'agent",
      vers: '/vigilance',
      lignes: veille.map((c) => `${c.libelle} : ${c.titre}`),
      total: veille.length,
    },
    {
      cle: 'demandes',
      titre: 'Demandes des intérimaires',
      vers: '/demandes',
      lignes: [`${demandes} acompte${demandes > 1 ? 's' : ''} ou message${demandes > 1 ? 's' : ''} à traiter`],
      total: demandes,
    },
    {
      cle: 'relances',
      titre: 'Messages à relancer',
      vers: '/messages',
      lignes: relances.map((m) => `${m.destinataire_nom} n'a pas répondu`),
      total: relances.length,
    },
  ].filter((r) => r.total > 0)
}

/**
 * Cloche de l'en-tête : tout ce qui attend l'utilisateur, par rubrique, avec le chemin pour le traiter.
 * Les données viennent de `useATraiter` (Layout), elles ne sont pas rechargées ici.
 * Le panneau est rendu dans le `body` : l'en-tête coupe ce qui dépasse (`overflow: hidden`) et son flou
 * d'arrière-plan piégerait un panneau « fixed » ; il se place sous la cloche d'après sa position à l'écran.
 */
export function CentreNotifications({ donnees }: { donnees: ATraiter }) {
  const [ouvert, setOuvert] = useState(false)
  const [droite, setDroite] = useState({ top: 0, right: 0 })
  const bouton = useRef<HTMLButtonElement>(null)
  const panneau = useRef<HTMLDivElement>(null)
  const liste = rubriques(donnees)
  const total = liste.reduce((somme, r) => somme + r.total, 0)

  useEffect(() => {
    if (!ouvert) return
    const fermerSiExterieur = (e: MouseEvent) => {
      const cible = e.target as Node
      if (!panneau.current?.contains(cible) && !bouton.current?.contains(cible)) setOuvert(false)
    }
    const fermer = () => setOuvert(false)
    window.addEventListener('resize', fermer)
    const fermerSurEchap = (e: KeyboardEvent) => e.key === 'Escape' && setOuvert(false)
    document.addEventListener('mousedown', fermerSiExterieur)
    document.addEventListener('keydown', fermerSurEchap)
    return () => {
      document.removeEventListener('mousedown', fermerSiExterieur)
      window.removeEventListener('resize', fermer)
      document.removeEventListener('keydown', fermerSurEchap)
    }
  }, [ouvert])

  return (
    <div className="centre-notifications">
      <button
        ref={bouton}
        type="button"
        className="cloche"
        aria-expanded={ouvert}
        aria-label={total > 0 ? `Notifications : ${total} à traiter` : 'Notifications : rien à traiter'}
        onClick={() => {
          const place = bouton.current?.getBoundingClientRect()
          if (place) setDroite({ top: place.bottom + 8, right: Math.max(8, window.innerWidth - place.right) })
          setOuvert((v) => !v)
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" className="icone">
          <path d="M6 9a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9z" />
          <path d="M10 19a2 2 0 0 0 4 0" />
        </svg>
        {total > 0 && <span className="pastille-cloche">{total > 99 ? '99+' : total}</span>}
      </button>
      {ouvert &&
        createPortal(
        <div className="panneau-notifications" ref={panneau} style={droite} role="region" aria-label="À traiter">
          {liste.length === 0 && <p className="muted">✔ Rien à traiter pour le moment.</p>}
          {liste.map((r) => (
            <section key={r.cle}>
              <h3>
                {r.titre} <span className="compteur">{r.total}</span>
              </h3>
              <ul>
                {r.lignes.slice(0, PAR_RUBRIQUE).map((ligne, i) => (
                  <li key={i}>{ligne}</li>
                ))}
              </ul>
              <NavLink to={r.vers} viewTransition onClick={() => setOuvert(false)}>
                Tout voir ›
              </NavLink>
            </section>
          ))}
        </div>,
          document.body,
        )}
    </div>
  )
}
