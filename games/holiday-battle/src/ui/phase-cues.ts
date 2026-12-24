import type { CueId } from "@opg/ui";
import type { BattleHostView } from "../state";

type Phase = BattleHostView["phase"];

export interface BattleMoment {
  phase: Phase;
  round: number;
}

const phaseCues = {
  draw: "marker",
  pitch: "boing",
  vote: "tape",
  reveal: "slam",
} satisfies Record<Phase, CueId>;

/** Don't replay the current phase when the TV reloads or when player-state packets arrive. */
export function battlePhaseCue(previous: BattleMoment | null, next: BattleMoment): CueId | null {
  if (!previous || (previous.phase === next.phase && previous.round === next.round)) return null;
  return phaseCues[next.phase];
}
