/** Dégradés de marque ; la couleur d'une personne est toujours la même (calculée sur son nom). */
const DEGRADES = [
  ['#7a5cff', '#4f46e5'],
  ['#19b8ff', '#2563eb'],
  ['#ff6fa8', '#be185d'],
  ['#2fd6a0', '#0f766e'],
  ['#ffb454', '#c2410c'],
  ['#c084fc', '#7e22ce'],
] as const

/** Initiales d'un nom : première lettre du premier et du dernier mot (« Nadia Benali » → « NB »). */
export function initiales(nom: string): string {
  const mots = nom.trim().split(/\s+/).filter(Boolean)
  if (mots.length === 0) return '?'
  const premiere = mots[0][0]
  const derniere = mots.length > 1 ? mots[mots.length - 1][0] : ''
  return (premiere + derniere).toUpperCase()
}

function indice(nom: string): number {
  let somme = 0
  for (const c of nom) somme = (somme * 31 + c.charCodeAt(0)) % 9973
  return somme % DEGRADES.length
}

/** Couleur principale d'une personne (la même que sa pastille), pour un liseré ou un fond. */
export function couleurPersonne(nom: string): string {
  return DEGRADES[indice(nom)][0]
}

/** Pastille ronde d'une personne : initiales sur un dégradé. Décorative (le nom est écrit à côté). */
export function Avatar({ nom, taille = 32 }: { nom: string; taille?: number }) {
  const [de, a] = DEGRADES[indice(nom)]
  return (
    <span
      className="avatar"
      aria-hidden="true"
      style={{ width: taille, height: taille, fontSize: taille * 0.4, background: `linear-gradient(145deg, ${de}, ${a})` }}
    >
      {initiales(nom)}
    </span>
  )
}
