"""Authentification par clé API (Bearer).

Si WORK2000_API_KEY n'est pas défini, l'API est ouverte (développement uniquement :
le démarrage échoue en production sans clé). OAuth2/JWT et rôles restent à faire.
"""

import hmac

from fastapi import Header, HTTPException

from app.config import settings


def require_api_key(authorization: str | None = Header(default=None)) -> None:
    if settings.api_key is None:
        return
    prefix = "Bearer "
    token = authorization[len(prefix):] if authorization and authorization.startswith(prefix) else ""
    if not hmac.compare_digest(token, settings.api_key):
        raise HTTPException(status_code=401, detail="Clé API invalide ou absente")
