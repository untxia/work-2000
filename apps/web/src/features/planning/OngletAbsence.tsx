/** Ce qui se saisit pour une absence (une indisponibilité de l'intérimaire). */
export interface DonneesAbsence {
  /** Jours au format `AAAA-MM-JJ` (celui d'un champ date). */
  du: string
  au: string
  journeeEntiere: boolean
  heureDebut: string
  heureFin: string
  motif: string
}

interface Props {
  donnees: DonneesAbsence
  onChange: (modification: Partial<DonneesAbsence>) => void
}

/**
 * Onglet « Absence » : déclarer que la personne n'est pas disponible (congé, maladie, autre) un ou plusieurs jours,
 * ou quelques heures. Les créneaux déjà validés sur cette période ne sont pas annulés : ils se traitent dans la
 * mission (« Signaler une absence »).
 */
export function OngletAbsence({ donnees, onChange }: Props) {
  return (
    <section className="bloc-creneau bloc-absence">
      <div className="ligne-creneau">
        <span className="etiquette">Période</span>
        <div className="champs-horaires">
          <label className="champ-pause">
            <span>Du</span>
            <input type="date" required value={donnees.du} onChange={(e) => onChange({ du: e.target.value, au: e.target.value > donnees.au ? e.target.value : donnees.au })} />
          </label>
          <label className="champ-pause">
            <span>Au</span>
            <input type="date" required min={donnees.du} value={donnees.au} onChange={(e) => onChange({ au: e.target.value })} />
          </label>
        </div>
      </div>

      <div className="ligne-creneau">
        <span className="etiquette">Horaires</span>
        <div className="champs-horaires">
          <label className="choix">
            <input type="checkbox" checked={donnees.journeeEntiere} onChange={(e) => onChange({ journeeEntiere: e.target.checked })} />
            Journée entière
          </label>
          {!donnees.journeeEntiere && (
            <>
              <input type="time" aria-label="Début de l'absence" required value={donnees.heureDebut} onChange={(e) => onChange({ heureDebut: e.target.value })} />
              <span aria-hidden="true">–</span>
              <input type="time" aria-label="Fin de l'absence" required value={donnees.heureFin} onChange={(e) => onChange({ heureFin: e.target.value })} />
            </>
          )}
        </div>
      </div>

      <div className="ligne-creneau">
        <label className="etiquette" htmlFor="motif-absence">
          Motif
        </label>
        <div className="champ-poste">
          <input
            id="motif-absence"
            type="text"
            maxLength={200}
            placeholder="Congés, formation, rendez-vous…"
            value={donnees.motif}
            onChange={(e) => onChange({ motif: e.target.value })}
          />
          <p className="small muted" style={{ margin: 0 }}>
            Court et facultatif. N'inscrivez aucune donnée de santé.
          </p>
        </div>
      </div>

      <p className="small muted" style={{ margin: 0 }}>
        Les créneaux déjà validés sur cette période ne sont pas annulés : traitez-les dans la mission.
      </p>
    </section>
  )
}
