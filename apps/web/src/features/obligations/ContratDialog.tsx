import { useState, type FormEvent } from 'react'
import { genererContrat, type ContratDetail, type MotifRecours } from '../../api/contrats'
import type { Obligation } from '../../api/obligations'
import { ErrorBanner } from '../../components/ErrorBanner'
import { Modal } from '../../components/Modal'

const MOTIFS: { valeur: MotifRecours; libelle: string }[] = [
  { valeur: 'accroissement_activite', libelle: "Accroissement temporaire d'activité" },
  { valeur: 'remplacement', libelle: "Remplacement d'un salarié absent" },
  { valeur: 'saisonnier', libelle: 'Emploi saisonnier' },
  { valeur: 'usage', libelle: "Emploi par usage" },
]

interface Props {
  obligation: Obligation
  onFermer: () => void
  onGenere: () => void
}

/**
 * Génère le contrat de mission d'une formalité validée : le texte est produit par un modèle fixe (jamais par
 * l'IA), à partir des données de la mission et de ces quelques champs. La personne le signera depuis son espace.
 * Limite : texte simple, modèle à faire valider par un juriste.
 */
export function ContratDialog({ obligation, onFermer, onGenere }: Props) {
  const [motif, setMotif] = useState<MotifRecours>('accroissement_activite')
  const [remplace, setRemplace] = useState('')
  const [qualification, setQualification] = useState(obligation.mission_metier)
  const [taux, setTaux] = useState('')
  const [erreur, setErreur] = useState<Error>()
  const [contrat, setContrat] = useState<ContratDetail>()

  async function generer(e: FormEvent) {
    e.preventDefault()
    setErreur(undefined)
    try {
      setContrat(
        await genererContrat(obligation.id_obligation, {
          motif_recours: motif,
          salarie_remplace: motif === 'remplacement' ? remplace.trim() || null : null,
          qualification: qualification.trim(),
          remuneration_horaire: taux.replace(',', '.'),
        }),
      )
      onGenere()
    } catch (err) {
      setErreur(err as Error)
    }
  }

  if (contrat) {
    return (
      <Modal titre="Contrat généré" onFermer={onFermer}>
        <p>✔ Le contrat de {obligation.interimaire_nom} est prêt : il apparaît dans son espace pour signature.</p>
        <pre className="contrat-texte">{contrat.contenu}</pre>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onFermer}>
            Fermer
          </button>
        </div>
      </Modal>
    )
  }

  return (
    <Modal titre={`Générer le contrat — ${obligation.interimaire_nom}`} onFermer={onFermer}>
      <form onSubmit={generer}>
        {erreur && <ErrorBanner error={erreur} />}
        <p>
          {obligation.mission_metier} chez {obligation.entreprise_nom}
        </p>
        <div className="champ">
          <label htmlFor="contrat-motif">Motif de recours</label>
          <select id="contrat-motif" value={motif} onChange={(e) => setMotif(e.target.value as MotifRecours)}>
            {MOTIFS.map((m) => (
              <option key={m.valeur} value={m.valeur}>
                {m.libelle}
              </option>
            ))}
          </select>
        </div>
        {motif === 'remplacement' && (
          <div className="champ">
            <label htmlFor="contrat-remplace">Nom du salarié remplacé</label>
            <input id="contrat-remplace" type="text" required value={remplace} onChange={(e) => setRemplace(e.target.value)} />
          </div>
        )}
        <div className="grille2">
          <div className="champ">
            <label htmlFor="contrat-qualification">Qualification</label>
            <input id="contrat-qualification" type="text" required value={qualification} onChange={(e) => setQualification(e.target.value)} />
          </div>
          <div className="champ">
            <label htmlFor="contrat-taux">Taux horaire brut (€)</label>
            <input id="contrat-taux" type="text" inputMode="decimal" required value={taux} onChange={(e) => setTaux(e.target.value)} />
          </div>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn secondaire" onClick={onFermer}>
            Annuler
          </button>
          <button type="submit" className="btn">
            Générer le contrat
          </button>
        </div>
      </form>
    </Modal>
  )
}
