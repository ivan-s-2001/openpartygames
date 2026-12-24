import type { CueId } from "@opg/ui";
import type { ChallengeKind, Phase } from "../state";

const PHASE_CUES = {
  intro: "sneak",
  quiz: "scratch",
  "quiz-result": "pop",
  "challenge-intro": "slam",
  challenge: "whoosh",
  "challenge-result": "slam",
  final: "sneak",
  "final-result": "pop",
} satisfies Record<Phase, CueId>;

/** Existing CC0 sound effects. The blind chime stage must stay silent once the clock starts. */
export function midnightCue(phase: Phase, challenge?: ChallengeKind, atRisk = false): CueId | null {
  if (phase === "challenge" && challenge === "clock") return null;
  if (phase === "quiz-result" && atRisk) return "buzzer";
  return PHASE_CUES[phase];
}
