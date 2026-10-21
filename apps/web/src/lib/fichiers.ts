/** Fichiers que la personne peut déposer : mêmes limites que l'API (services/espace.py), qui reste juge. */
export const TAILLE_MAX_FICHIER = 3 * 1024 * 1024
export const TYPES_ACCEPTES = ['application/pdf', 'image/jpeg', 'image/png']

/** Message à montrer si le fichier est refusé d'avance, sinon `null` (l'API refait la vérification sur le contenu). */
export function problemeDeFichier(fichier: { size: number; type: string }): string | null {
  if (fichier.size === 0) return 'Le fichier est vide.'
  if (fichier.size > TAILLE_MAX_FICHIER) return `Fichier trop gros : ${TAILLE_MAX_FICHIER / (1024 * 1024)} Mo au plus.`
  if (!TYPES_ACCEPTES.includes(fichier.type)) return 'Format refusé : envoyez un PDF, une photo JPEG ou une image PNG.'
  return null
}

/** Contenu du fichier en base64, comme l'attend l'API. */
export function lireEnBase64(fichier: Blob): Promise<string> {
  return new Promise((resolu, rejete) => {
    const lecteur = new FileReader()
    lecteur.onload = () => resolu(String(lecteur.result).split(',')[1] ?? '')
    lecteur.onerror = () => rejete(new Error('Lecture du fichier impossible : réessayez.'))
    lecteur.readAsDataURL(fichier)
  })
}

/** « 1,4 Mo », « 230 Ko » : la taille d'un fichier pour la lecture. */
export function formaterTaille(octets: number): string {
  if (octets >= 1024 * 1024) return `${(octets / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`
  return `${Math.max(1, Math.round(octets / 1024))} Ko`
}
