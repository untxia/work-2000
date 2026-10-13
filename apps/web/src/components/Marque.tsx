import { CLIENT, CLIENT_A_UN_LOGO, PRODUIT } from '../marque'
import { LogoVyra } from './LogoVyra'
import { NomVyra } from './NomVyra'

/** Nom du produit, suivi du client pour lequel il est déployé. */
export function Marque({ grande, sansLogo }: { grande?: boolean; sansLogo?: boolean }) {
  return (
    <div className={grande ? 'marque grande' : 'marque'}>
      {!sansLogo && <LogoVyra taille={grande ? 56 : 36} />}
      <span className="marque-nom">
        <NomVyra hauteur={grande ? 34 : 20} />
        <span className="sr-only">{PRODUIT}</span>
      </span>
      <span className="marque-client">
        {CLIENT_A_UN_LOGO ? (
          <>
            <img className="w2k-logo w2k-logo--light" src="/logo.png" alt={`${CLIENT} — au cœur de l'emploi`} />
            <img className="w2k-logo w2k-logo--dark" src="/logo-sombre.png" alt={`${CLIENT} — au cœur de l'emploi`} />
          </>
        ) : (
          <span>{CLIENT}</span>
        )}
      </span>
    </div>
  )
}
