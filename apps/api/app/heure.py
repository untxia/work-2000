"""L'heure de Vyra : celle de Paris, quel que soit le serveur.

Toutes les dates sont stockées « naïves » (sans fuseau) et lues comme des heures de Paris : c'est ce que l'interface
envoie (l'heure affichée à l'écran) et ce que l'agence lit. Un serveur réglé sur UTC (Vercel) donnait sinon une ou deux
heures d'écart (« créneau passé », urgence à 48 h, échéances de DPAE). Utiliser `heure.maintenant()`, jamais
`datetime.now()`, et `heure.maintenant` comme valeur par défaut des colonnes de date.
"""

from datetime import datetime
from zoneinfo import ZoneInfo

PARIS = ZoneInfo("Europe/Paris")


def maintenant() -> datetime:
    """Date et heure actuelles à Paris, sans fuseau (comme celles de la base)."""
    return datetime.now(PARIS).replace(tzinfo=None)
