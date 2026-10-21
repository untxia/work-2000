import { useState, type FormEvent } from 'react'
import { changerMotDePasse } from '../../api/auth'
import { modifierMonProfil } from '../../api/moi'
import type { Canal } from '../../api/types'
import { ChampMotDePasse } from '../../components/ChampMotDePasse'
import { ErrorBanner } from '../../components/ErrorBanner'
import { CANAUX, LIBELLES_CANAL } from '../../lib/libelles'
import { useEspace } from './EspaceContexte'

/** Changement du mot de passe : l'ancien, puis le nouveau (10 caractères au moins). */
function MotDePasse() {
  const [ancien, setAncien] = useState('')
  const [nouveau, setNouveau] = useState('')
  const [erreur, setErreur] = useState<Error>()
  const [fait, setFait] = useState(false)

  async function changer(e: FormEvent) {
    e.preventDefault()
    setErreur(undefined)
    setFait(false)
    try {
      await changerMotDePasse(ancien, nouveau)
      setAncien('')
      setNouveau('')
      setFait(true)
    } catch (err) {
      setErreur(err as Error)
    }
  }

  return (
    <section className="card" aria-labelledby="titre-mdp">
      <h2 id="titre-mdp">Mot de passe</h2>
      <form onSubmit={changer}>
        {erreur && <ErrorBanner error={erreur} />}
        {fait && <div className="info" role="status">✔ Votre mot de passe est changé.</div>}
        <ChampMotDePasse id="mdp-actuel" libelle="Mot de passe actuel" autoComplete="current-password" value={ancien} onChange={setAncien} />
        <ChampMotDePasse id="mdp-nouveau" libelle="Nouveau mot de passe (10 caractères au moins)" autoComplete="new-password" minLength={10} value={nouveau} onChange={setNouveau} />
        <button type="submit" className="btn">
          Changer le mot de passe
        </button>
      </form>
    </section>
  )
}

/**
 * Mon profil : mes coordonnées, mon canal habituel, mon consentement à être contacté (que je peux retirer à tout
 * moment) et mon mot de passe. L'email est celui de mon compte : pour le changer, contactez l'agence.
 */
export function MonProfilPage() {
  const { profil, recharger } = useEspace()
  const interimaire = profil.type === 'interimaire'
  const [telephone, setTelephone] = useState(profil.telephone ?? '')
  const [localisation, setLocalisation] = useState(profil.localisation ?? '')
  const [canal, setCanal] = useState<Canal | ''>(profil.canal_prefere ?? '')
  const [permis, setPermis] = useState(profil.permis_conduire ?? '')
  const [disponibilite, setDisponibilite] = useState(profil.statut_disponibilite ?? '')
  const [consentement, setConsentement] = useState(profil.consentement)
  const [erreur, setErreur] = useState<Error>()
  const [fait, setFait] = useState(false)

  async function enregistrer(e: FormEvent) {
    e.preventDefault()
    setErreur(undefined)
    setFait(false)
    try {
      await modifierMonProfil({
        telephone,
        localisation,
        ...(canal ? { canal_prefere: canal } : {}),
        consentement,
        ...(interimaire ? { permis_conduire: permis } : { statut_disponibilite: disponibilite }),
      })
      setFait(true)
      recharger()
    } catch (err) {
      setErreur(err as Error)
    }
  }

  return (
    <>
      <h1>Mon profil</h1>
      <section className="card" aria-labelledby="titre-coordonnees-perso">
        <h2 id="titre-coordonnees-perso">Mes coordonnées</h2>
        <form onSubmit={enregistrer}>
          {erreur && <ErrorBanner error={erreur} />}
          {fait && <div className="info" role="status">✔ Vos informations sont enregistrées.</div>}
          <p className="muted small">
            {profil.prenom} {profil.nom} · {profil.email} (pour changer d'adresse email, contactez votre agence)
          </p>
          <div className="grille2">
            <div className="champ">
              <label htmlFor="profil-telephone">Téléphone</label>
              <input id="profil-telephone" type="text" maxLength={30} value={telephone} onChange={(e) => setTelephone(e.target.value)} />
            </div>
            <div className="champ">
              <label htmlFor="profil-ville">Ville</label>
              <input id="profil-ville" type="text" maxLength={120} value={localisation} onChange={(e) => setLocalisation(e.target.value)} />
            </div>
            <div className="champ">
              <label htmlFor="profil-canal">Comment vous contacter de préférence</label>
              <select id="profil-canal" value={canal} onChange={(e) => setCanal(e.target.value as Canal | '')}>
                <option value="">Sans préférence</option>
                {CANAUX.map((c) => (
                  <option key={c} value={c}>
                    {LIBELLES_CANAL[c]}
                  </option>
                ))}
              </select>
            </div>
            {interimaire ? (
              <div className="champ">
                <label htmlFor="profil-permis">Permis de conduire</label>
                <input id="profil-permis" type="text" maxLength={20} placeholder="B" value={permis} onChange={(e) => setPermis(e.target.value)} />
              </div>
            ) : (
              <div className="champ">
                <label htmlFor="profil-dispo">Ma disponibilité</label>
                <input id="profil-dispo" type="text" maxLength={50} placeholder="immédiate, sous une semaine…" value={disponibilite} onChange={(e) => setDisponibilite(e.target.value)} />
              </div>
            )}
          </div>
          <label className="choix">
            <input type="checkbox" checked={consentement} onChange={(e) => setConsentement(e.target.checked)} />
            J'accepte que mon agence me contacte par mail, SMS ou WhatsApp pour des missions. Je peux le retirer à tout moment.
          </label>
          <button type="submit" className="btn">
            Enregistrer
          </button>
        </form>
      </section>
      <MotDePasse />
    </>
  )
}
