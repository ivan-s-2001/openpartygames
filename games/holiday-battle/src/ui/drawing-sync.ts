import { type Doodle, type Stroke } from "@opg/sdk";
import type { BattleAction } from "../state";

function strokeMatches(a: Stroke, b: Stroke): boolean {
  return a.c === b.c && a.d === b.d && a.g === b.g && a.p.length === b.p.length && a.p.every((p, i) => p === b.p[i]);
}

/** One bounded, revision-checked action at a time. Never send more than one stroke per frame. */
export function drawingDelta(server: Doodle, desired: Doodle, revision: number): BattleAction | null {
  let index = 0;
  while (index < server.s.length && index < desired.s.length) {
    const left = server.s[index];
    const right = desired.s[index];
    if (!left || !right || !strokeMatches(left, right)) break;
    index += 1;
  }
  if (index < server.s.length) return { type: "truncate", revision, to: index };
  const stroke = desired.s[index];
  return stroke ? { type: "stroke", revision, stroke } : null;
}
