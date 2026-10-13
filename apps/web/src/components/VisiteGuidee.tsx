import { useState } from 'react'
import { Modal } from './Modal'

const CLE_VUE = 'work2000.visite.vue'

const ETAPES = [
  {
    titre: 'Bienvenue dans Vyra',
    texte: 'Vyra aide à placer les bonnes personnes sur les bonnes missions. L’agent propose, vous décidez : rien ne part et rien n’est validé sans votre clic.',
  },
  {
    titre: 'Le planning, votre point de départ',
    texte: 'Semaine ou mois, avec une couleur par entreprise et par personne. Dans le calendrier du mois, glissez un créneau sur un autre jour pour déplacer la mission.',
  },
  {
    titre: 'Valider, c’est un clic',
    texte: 'Les propositions de l’agent et les messages préparés attendent dans « À valider » et « Messages ». Après chaque validation, vous avez quelques secondes pour annuler.',
  },
  {
    titre: 'Tout trouver en deux touches',
    texte: 'Ctrl+K (ou « / ») cherche une personne, une entreprise, une mission ou un écran. « g » puis une lettre (p, m, i…) va directement à un écran. La cloche en haut rassemble ce qui attend.',
  },
] as const

/** Vrai si la visite n'a encore jamais été vue dans ce navigateur. */
export function visiteAFaire(): boolean {
  try {
    return localStorage.getItem(CLE_VUE) === null
  } catch {
    return false
  }
}

function marquerVue(): void {
  try {
    localStorage.setItem(CLE_VUE, '1')
  } catch {
    // la visite reviendra à la prochaine ouverture
  }
}

/** Premiers pas : quatre écrans courts, affichés une seule fois (« Revoir la visite » dans Paramètres). */
export function VisiteGuidee({ onFermer }: { onFermer: () => void }) {
  const [etape, setEtape] = useState(0)
  const courante = ETAPES[etape]
  const derniere = etape === ETAPES.length - 1

  function terminer() {
    marquerVue()
    onFermer()
  }

  return (
    <Modal titre={courante.titre} onFermer={terminer}>
      <p>{courante.texte}</p>
      <div className="visite-points" aria-label={`Étape ${etape + 1} sur ${ETAPES.length}`} role="img">
        {ETAPES.map((e, i) => (
          <span key={e.titre} className={i === etape ? 'actif' : ''} />
        ))}
      </div>
      <div className="modal-actions">
        <button type="button" className="btn secondaire" onClick={terminer}>
          Passer
        </button>
        {etape > 0 && (
          <button type="button" className="btn secondaire" onClick={() => setEtape(etape - 1)}>
            Précédent
          </button>
        )}
        <button type="button" className="btn" onClick={() => (derniere ? terminer() : setEtape(etape + 1))}>
          {derniere ? 'Commencer' : 'Suivant'}
        </button>
      </div>
    </Modal>
  )
}
