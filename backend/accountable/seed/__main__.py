"""`npm run seed` (python -m accountable.seed): reset the local copy's SQLite file to the sample
data (S1). It never touches the shared app's data in Supabase (Concern 21)."""

from __future__ import annotations

import argparse
import os
import sys
from collections.abc import Mapping

from ..config import Settings
from ..db import make_engine
from .loader import reset

PROMPT = "This deletes all your data and loads the sample data. Type yes to continue: "
REFUSAL = (
    "DATABASE_URL is set, so this could reach the team's data in Supabase. npm run seed resets "
    "only the local copy: run it again without DATABASE_URL."
)


def _confirmed(ask) -> bool:
    try:
        answer = ask(PROMPT)
    except EOFError:
        answer = ""
    return answer.strip() == "yes"


def main(
    argv: list[str] | None = None,
    ask=input,
    settings: Settings | None = None,
    environ: Mapping[str, str] | None = None,
) -> int:
    parser = argparse.ArgumentParser(
        prog="python -m accountable.seed",
        description="Reset the local copy to the sample data.",
    )
    parser.add_argument("--yes", action="store_true", help="skip the confirmation (for tests)")
    args = parser.parse_args(argv)

    environ = os.environ if environ is None else environ
    settings = settings or Settings.local(environ)
    if environ.get("DATABASE_URL") or settings.is_postgres:
        print(REFUSAL)
        return 1
    if not args.yes and not _confirmed(ask):
        print("Nothing changed.")
        return 1

    engine = make_engine(settings)
    try:
        reset(engine)
    finally:
        engine.dispose()
    print(f"Done. {settings.db_path} now holds the sample data.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
