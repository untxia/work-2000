/**
 * Emplacement gris animé affiché pendant un chargement : la page garde sa forme au lieu de « Chargement… ».
 * Annoncé une seule fois aux lecteurs d'écran ; l'animation s'arrête avec « réduire les mouvements ».
 */
export function Squelette({ lignes = 5, libelle = 'Chargement…' }: { lignes?: number; libelle?: string }) {
  return (
    <div className="squelette" role="status" aria-label={libelle}>
      {Array.from({ length: lignes }, (_, i) => (
        <span key={i} className="squelette-ligne" style={{ ['--i' as string]: i }} />
      ))}
    </div>
  )
}
