import type { CueId } from "@opg/ui";

/** The existing licensed effects give every game a distinct arrival, while the common room uses the familiar swoosh. */
const ARRIVAL = new Map<string, CueId>([
  ["imposter", "sneak"],
  ["real-or-nah", "tape"],
  ["most-likely-to", "pop"],
  ["sketch-phone", "scratch"],
  ["doodle-bluff", "marker"],
  ["holiday-battle", "boing"],
  ["midnight-survival", "slam"],
]);

export function showCue(key: string): CueId {
  if (!key.startsWith("game:")) return "whoosh";
  return ARRIVAL.get(key.slice(5)) ?? "whoosh";
}
