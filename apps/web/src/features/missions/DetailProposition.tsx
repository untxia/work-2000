import type { Affectation } from '../../api/types'
import { Lien } from '../../components/Lien'
import { Modal } from '../../components/Modal'
import { formatPeriode } from '../../lib/format'
import { LIBELLES_ORIGINE } from '../../lib/libelles'
import { Precisions } from './Precisions'

interface Props {
  proposition: Affectation
  onFermer: () => void
  onValider: () => void
  onRefuser: () => void
}

/**
 * Petite carte d'une proposition de la liste « À valider » : ce que la ligne n'a pas la place d'écrire (pourquoi cette
 * proposition, ce qui reste à régulariser), avec le lien vers la fiche de la personne et les deux décisions.
 */
export function DetailProposition({ proposition: a, onFermer, onValider, onRefuser }: Props) {
  return (
    <Modal titre={a.interimaire_nom} onFermer={onFermer}>
      <p className="muted" style={{ margin: 0 }}>
        <Lien to={`/missions/${a.id_mission}`}>{a.mission_metier}</Lien> · {a.entreprise_nom}
        <br />
        {formatPeriode(a.debut, a.fin)} · proposé par {LIBELLES_ORIGINE[a.origine]}
      </p>
      <div style={{ margin: 'var(--w2k-space-4) 0' }}>
        {a.motif || a.alertes.length > 0 ? (
          <Precisions a={a} />
        ) : (
          <p className="muted small" style={{ margin: 0 }}>
            ✔ Rien à régulariser sur le dossier.
          </p>
        )}
      </div>
      <p className="small" style={{ margin: 0 }}>
        <Lien to={`/interimaires/${a.id_interimaire}`}>Ouvrir la fiche de la personne</Lien>
      </p>
      <div className="modal-actions">
        <button type="button" className="btn secondaire" onClick={onFermer}>
          Fermer
        </button>
        <button type="button" className="btn secondaire" onClick={onRefuser}>
          Refuser
        </button>
        <button type="button" className="btn" onClick={onValider}>
          Valider
        </button>
      </div>
    </Modal>
  )
}
