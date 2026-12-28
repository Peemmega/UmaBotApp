// Static race data bundled with the web app (see scripts/export_races.py). Loaded on
// demand as its own hashed chunk, so the browser downloads it once per release.
export function loadRaces() {
  return import("./races.json").then((module) => module.default);
}
