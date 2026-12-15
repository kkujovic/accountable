"""`npm run seed` (python -m accountable.seed): reset the database in use to the sample data
(S1, R2). With DATABASE_URL set that is the team's shared data in Supabase (Concern 21)."""

from __future__ import annotations

import argparse
import sys

from ..config import Settings
from ..db import make_engine
from .loader import reset

LOCAL_PROMPT = "This deletes all your data and loads the sample data. Type yes to continue: "
SUPABASE_PROMPT = (
    "This deletes all the data in Supabase, for everyone on your team, and loads the sample "
    "data. Type yes to continue: "
)


def _confirmed(settings: Settings, ask) -> bool:
    try:
        answer = ask(SUPABASE_PROMPT if settings.is_postgres else LOCAL_PROMPT)
    except EOFError:
        answer = ""
    return answer.strip() == "yes"


def main(argv: list[str] | None = None, ask=input, settings: Settings | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="python -m accountable.seed", description="Reset the database to the sample data."
    )
    parser.add_argument("--yes", action="store_true", help="skip the confirmation (for tests)")
    args = parser.parse_args(argv)

    settings = settings or Settings.from_env()
    if not args.yes and not _confirmed(settings, ask):
        print("Nothing changed.")
        return 1

    engine = make_engine(settings)
    try:
        reset(engine)
    finally:
        engine.dispose()
    # Never print DATABASE_URL: it holds the database password.
    where = "Supabase" if settings.is_postgres else str(settings.db_path)
    print(f"Done. {where} now holds the sample data.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
