import type { Affectation } from '../api/types'

/** Avis de la personne depuis son espace personnel, en toutes lettres ; rien tant qu'elle n'a pas répondu. */
export function ReponseInterimaire({ affectation: a }: { affectation: Pick<Affectation, 'reponse_interimaire' | 'reponse_motif'> }) {
  if (a.reponse_interimaire === 'accepte') return <span className="badge ok">✔ Confirmé par la personne</span>
  if (a.reponse_interimaire === 'refuse') {
    return <span className="badge ko">✖ Ne peut pas{a.reponse_motif ? ` : ${a.reponse_motif}` : ''}</span>
  }
  return null
}
