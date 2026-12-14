"""`npm run seed` (python -m accountable.seed): reset the database to the sample data (S1)."""

from __future__ import annotations

import argparse
import sys

from ..config import Settings
from ..db import make_engine
from .loader import reset

PROMPT = "This deletes all your data and loads the sample data. Type yes to continue: "


def main(argv: list[str] | None = None, ask=input) -> int:
    parser = argparse.ArgumentParser(
        prog="python -m accountable.seed", description="Reset the database to the sample data."
    )
    parser.add_argument("--yes", action="store_true", help="skip the confirmation (for tests)")
    args = parser.parse_args(argv)

    settings = Settings.from_env()
    if not args.yes:
        try:
            answer = ask(PROMPT)
        except EOFError:
            answer = ""
        if answer.strip() != "yes":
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
