import { expect, it } from "vitest";
import { showCue } from "./show-cue";
it("gives all seven shows a distinct arrival sound using bundled effects", () => {
  const games = ["imposter", "real-or-nah", "most-likely-to", "sketch-phone", "doodle-bluff", "holiday-battle", "midnight-survival"];
  expect(new Set(games.map((game) => showCue(`game:${game}`))).size).toBe(7);
  expect(showCue("lobby:pick")).toBe("whoosh");
});
