/** Un champ CSV : entre guillemets dès qu'il contient le séparateur, un guillemet ou un saut de ligne. */
function champ(valeur: string): string {
  return /[;"\n]/.test(valeur) ? `"${valeur.replaceAll('"', '""')}"` : valeur
}

/**
 * Lignes en CSV : séparateur « ; » et BOM, pour qu'Excel lise le français sans réglage. La première ligne est
 * l'en-tête. Ne jamais y mettre de donnée sensible (RIB, numéro de sécurité sociale).
 */
export function enCsv(lignes: string[][]): string {
  return '﻿' + lignes.map((l) => l.map(champ).join(';')).join('\r\n')
}

/** Télécharge un texte comme fichier (le navigateur propose de l'enregistrer). */
export function telecharger(nom: string, contenu: string, type = 'text/csv;charset=utf-8'): void {
  const adresse = URL.createObjectURL(new Blob([contenu], { type }))
  const lien = document.createElement('a')
  lien.href = adresse
  lien.download = nom
  lien.click()
  URL.revokeObjectURL(adresse)
}
