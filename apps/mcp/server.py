"""Serveur MCP Work 2000.

Expose l'API Work 2000 (périmètres de recherche et matching IA) comme outils MCP.
Le serveur est un simple client HTTP de l'API FastAPI : il ne touche pas à la base.

Config :
    WORK2000_API_URL  URL de l'API (défaut: http://localhost:8000)
    WORK2000_API_KEY  Clé API optionnelle, envoyée en Bearer

Lancement :
    python apps/mcp/server.py
"""

import os
from typing import Any, Optional

import httpx
from mcp.server.fastmcp import FastMCP

API_URL = os.environ.get("WORK2000_API_URL", "http://localhost:8000").rstrip("/")
API_KEY = os.environ.get("WORK2000_API_KEY")

mcp = FastMCP("work-2000")


def _appel(methode: str, chemin: str, **kwargs: Any) -> Any:
    """Appelle l'API et renvoie le JSON, ou lève une erreur lisible."""
    headers = {"Authorization": f"Bearer {API_KEY}"} if API_KEY else {}
    try:
        r = httpx.request(methode, f"{API_URL}{chemin}", headers=headers, timeout=30, **kwargs)
    except httpx.RequestError as e:
        raise RuntimeError(f"API Work 2000 injoignable ({API_URL}): {e}") from e
    if r.status_code >= 400:
        try:
            detail = r.json().get("detail", r.text)
        except ValueError:
            detail = r.text
        raise RuntimeError(f"Erreur API {r.status_code}: {detail}")
    return r.json() if r.content else {"ok": True}


@mcp.tool()
def lister_perimetres(skip: int = 0, limit: int = 10) -> Any:
    """Liste les périmètres de recherche (limit entre 1 et 100)."""
    return _appel("GET", "/perimetres/", params={"skip": skip, "limit": limit})


@mcp.tool()
def obtenir_perimetre(id_perimetre: int) -> Any:
    """Détail d'un périmètre de recherche, avec ses compétences."""
    return _appel("GET", f"/perimetres/{id_perimetre}")


@mcp.tool()
def creer_perimetre(
    localisation: str,
    metier: Optional[str] = None,
    code_rome: Optional[str] = None,
    rayon_km: Optional[int] = None,
    experience_min: Optional[int] = None,
    experience_max: Optional[int] = None,
    description: Optional[str] = None,
) -> Any:
    """Crée un périmètre de recherche (ex: metier="Boucher", code_rome="D1104", localisation="Pau")."""
    corps = {
        "localisation": localisation,
        "metier": metier,
        "code_rome": code_rome,
        "rayon_km": rayon_km,
        "experience_min": experience_min,
        "experience_max": experience_max,
        "description": description,
    }
    return _appel("POST", "/perimetres/", json=corps)


@mcp.tool()
def modifier_perimetre(
    id_perimetre: int,
    localisation: Optional[str] = None,
    metier: Optional[str] = None,
    code_rome: Optional[str] = None,
    rayon_km: Optional[int] = None,
    experience_min: Optional[int] = None,
    experience_max: Optional[int] = None,
    description: Optional[str] = None,
) -> Any:
    """Modifie les champs fournis d'un périmètre (les autres restent inchangés)."""
    corps = {
        "localisation": localisation,
        "metier": metier,
        "code_rome": code_rome,
        "rayon_km": rayon_km,
        "experience_min": experience_min,
        "experience_max": experience_max,
        "description": description,
    }
    corps = {k: v for k, v in corps.items() if v is not None}
    return _appel("PATCH", f"/perimetres/{id_perimetre}", json=corps)


@mcp.tool()
def supprimer_perimetre(id_perimetre: int) -> Any:
    """Supprime définitivement un périmètre de recherche."""
    return _appel("DELETE", f"/perimetres/{id_perimetre}")


@mcp.tool()
def ajouter_competence(id_perimetre: int, id_competence: int, obligatoire: bool = False) -> Any:
    """Lie une compétence à un périmètre. Obligatoire : un candidat sans elle a un score de 0."""
    return _appel(
        "POST",
        f"/perimetres/{id_perimetre}/competences",
        json={"id_competence": id_competence, "obligatoire": obligatoire},
    )


@mcp.tool()
def retirer_competence(id_perimetre: int, id_competence: int) -> Any:
    """Retire une compétence d'un périmètre."""
    return _appel("DELETE", f"/perimetres/{id_perimetre}/competences/{id_competence}")


@mcp.tool()
def candidats_match(id_perimetre: int, seuil: float = 60.0, limite: int = 20) -> Any:
    """Candidats triés par score de matching (0-100) pour un périmètre, avec le détail par critère.

    seuil: score minimum (0-100). limite: nombre max de candidats (1-100).
    """
    return _appel(
        "GET",
        f"/perimetres/{id_perimetre}/candidats-match",
        params={"seuil": seuil, "limite": limite},
    )


@mcp.tool()
def actualiser_scores(id_perimetre: int) -> Any:
    """Recalcule et enregistre en base les scores de tous les candidats pour un périmètre."""
    return _appel("POST", f"/perimetres/{id_perimetre}/actualiser-scores")


if __name__ == "__main__":
    mcp.run()
