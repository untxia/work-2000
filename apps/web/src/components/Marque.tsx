import { CLIENT, CLIENT_A_UN_LOGO, PRODUIT } from '../marque'

/** Nom du produit, suivi du client pour lequel il est déployé. */
export function Marque({ grande }: { grande?: boolean }) {
  return (
    <div className={grande ? 'marque grande' : 'marque'}>
      <span className="marque-nom">{PRODUIT}</span>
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
