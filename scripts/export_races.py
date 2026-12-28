"""Export the bot's race list to the web app, so the browser need not ask the bot for it.

Run after changing race presets:  python scripts/export_races.py
Use --check to fail when the web copy is out of date.
"""

import argparse
import json
import sys
from pathlib import Path

APP = Path(__file__).resolve().parents[1]
BOT = APP.parent / "UmaDnDBot"
TARGET = APP / "uma-dashboard-ui/src/data/races.json"
sys.path.insert(0, str(BOT))

from utils.race.race_catalogue import build_race_catalogue  # noqa: E402


def export_text() -> str:
    return json.dumps(build_race_catalogue(), ensure_ascii=False, separators=(",", ":")) + "\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    content = export_text()
    if args.check:
        if not TARGET.exists() or TARGET.read_text(encoding="utf-8") != content:
            raise SystemExit("The web race list differs from the bot. Run scripts/export_races.py.")
        print("Web race list matches the bot.")
    else:
        TARGET.write_text(content, encoding="utf-8", newline="\n")
        print(f"Exported {TARGET}")


if __name__ == "__main__":
    main()
