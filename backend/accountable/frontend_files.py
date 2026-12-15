"""Serves the built frontend from the API's own server, for `npm start` and Render (R4, R5).

Any path outside `/api` that isn't a file gets `index.html`, so the browser's router handles
it. An unknown `/api` path stays a JSON 404.
"""

from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse

from .config import REPO_ROOT

FRONTEND_DIST = REPO_ROOT / "frontend" / "dist"
METHODS = ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"]


def _is_api(path: str) -> bool:
    return path == "api" or path.startswith("api/")


def mount_frontend(app: FastAPI, dist_dir: Path = FRONTEND_DIST) -> bool:
    """Serves `dist_dir` when it holds a build. Returns whether it did. Call after the API."""
    root = dist_dir.resolve()
    index = root / "index.html"
    if not index.is_file():
        return False

    @app.api_route("/{path:path}", methods=METHODS, include_in_schema=False)
    def frontend(path: str, request: Request) -> FileResponse:
        if _is_api(path) or request.method not in ("GET", "HEAD"):
            raise HTTPException(status_code=404, detail="Not found")
        file = (root / path).resolve()
        if path and file.is_file() and file.is_relative_to(root):
            return FileResponse(file)
        # The page is never cached, so a new deploy is picked up; its assets have hashed names.
        return FileResponse(index, headers={"Cache-Control": "no-cache"})

    return True
