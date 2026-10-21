import type { Mission } from '../../api/types'
import { couleurTheme } from '../../lib/couleurs'
import { formatPeriode } from '../../lib/format'
import { dureeMinutes, formaterDuree } from './creneaux'

/** Ce qui se saisit pour un créneau : mission (« poste »), horaires, pause et note. */
export interface DonneesCreneau {
  /** Identifie le bloc dans la liste (la position change quand on en supprime un). */
  cle: number
  idMission: string
  debut: string
  fin: string
  pause: string
  note: string
}

interface Props {
  donnees: DonneesCreneau
  /** Missions ouvertes le jour choisi : les « postes » proposés. */
  missions: Mission[]
  onChange: (modification: Partial<DonneesCreneau>) => void
  onCreerPoste: () => void
  /** Présent quand il y a plusieurs créneaux : retire celui-ci. */
  onSupprimer?: () => void
}

/**
 * Un créneau de travail dans le formulaire d'ajout : horaires (avec pause et durée), poste, notes. Le trait de
 * couleur à gauche est celui du thème du poste choisi.
 */
export function BlocCreneau({ donnees, missions, onChange, onCreerPoste, onSupprimer }: Props) {
  const mission = missions.find((m) => String(m.id_mission) === donnees.idMission)
  const pause = donnees.pause === '' ? 0 : Number(donnees.pause)
  const duree = dureeMinutes(donnees.debut, donnees.fin, pause)
  const id = `creneau-${donnees.cle}`

  return (
    <section className="bloc-creneau" style={{ ['--couleur' as string]: mission ? couleurTheme(mission.entreprise_secteur) : 'var(--w2k-primary)' }}>
      {onSupprimer && (
        <button type="button" className="supprimer-bloc" aria-label="Retirer ce créneau" title="Retirer ce créneau" onClick={onSupprimer}>
          ×
        </button>
      )}

      <div className="ligne-creneau">
        <span className="etiquette" id={`${id}-horaires`}>
          Horaires
        </span>
        <div className="champs-horaires" role="group" aria-labelledby={`${id}-horaires`}>
          <input type="time" aria-label="Début" required value={donnees.debut} onChange={(e) => onChange({ debut: e.target.value })} />
          <span aria-hidden="true">–</span>
          <input type="time" aria-label="Fin" required value={donnees.fin} onChange={(e) => onChange({ fin: e.target.value })} />
          <label className="champ-pause">
            <span>Pause (min.)</span>
            <input
              type="number"
              min={0}
              max={480}
              inputMode="numeric"
              value={donnees.pause}
              onChange={(e) => onChange({ pause: e.target.value })}
            />
          </label>
          <div className="duree-creneau">
            <span>Durée du créneau</span>
            <b>{duree === null ? '—' : formaterDuree(duree)}</b>
          </div>
        </div>
      </div>
      {duree === null && (
        <p className="erreur-champ" role="alert">
          <span aria-hidden="true">✖</span> Vérifiez les horaires : la pause doit être plus courte que le créneau.
        </p>
      )}

      <div className="ligne-creneau">
        <label className="etiquette" htmlFor={`${id}-poste`}>
          Poste
        </label>
        <div className="champ-poste">
          <select id={`${id}-poste`} value={donnees.idMission} onChange={(e) => onChange({ idMission: e.target.value })}>
            <option value="">Choisir un poste…</option>
            {missions.map((m) => (
              <option key={m.id_mission} value={m.id_mission}>
                {m.metier} · {m.entreprise_nom}
              </option>
            ))}
          </select>
          {mission && (
            <p className="small muted" style={{ margin: 0 }}>
              {mission.localisation} · {formatPeriode(mission.date_debut, mission.date_fin)}
            </p>
          )}
          <button type="button" className="lien-bouton" onClick={onCreerPoste}>
            Créer un poste
          </button>
        </div>
      </div>

      <div className="ligne-creneau">
        <label className="etiquette" htmlFor={`${id}-note`}>
          Notes
        </label>
        <textarea
          id={`${id}-note`}
          rows={2}
          maxLength={500}
          placeholder="Ajouter une note"
          value={donnees.note}
          onChange={(e) => onChange({ note: e.target.value })}
        />
      </div>
    </section>
  )
}
