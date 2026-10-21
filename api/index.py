"""Point d'entrée de Vercel : l'API Vyra, servie sous /api.

Vercel appelle ce fichier pour toute adresse /api/... (voir vercel.json). L'interface web et l'API partagent ainsi
la même adresse : pas de CORS à régler. L'API elle-même (apps/api) ne change pas ; elle est seulement montée sous
le préfixe /api, comme le fait le serveur de développement de l'interface.
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "apps" / "api"))

from fastapi import FastAPI  # noqa: E402

from app.main import app as api_vyra  # noqa: E402

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
app.mount("/api", api_vyra)
