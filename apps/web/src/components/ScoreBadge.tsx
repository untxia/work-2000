import { formatScore } from '../lib/format'
import { niveauScore } from '../lib/score'

/** Score de matching : valeur chiffrée, icône et libellé (jamais la couleur seule). */
export function ScoreBadge({ score }: { score: number }) {
  const { niveau, icone, libelle } = niveauScore(score)
  return (
    <span className={`score ${niveau}`}>
      <span aria-hidden="true">{icone}</span>
      {formatScore(score)}
      <span className="sur">/100 · {libelle}</span>
    </span>
  )
}
