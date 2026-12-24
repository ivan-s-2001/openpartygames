import { describe, expect, it } from "vitest";
import { midnightCue } from "./cues";
describe("midnight show sound effects", () => {
  it("does not give away timing during the blind clock", () => {
    expect(midnightCue("challenge", "clock")).toBeNull();
    expect(midnightCue("challenge-intro", "clock")).toBe("slam");
  });
  it("distinguishes safety from a wrong answer and invites the final race", () => {
    expect(midnightCue("quiz-result", undefined, true)).toBe("buzzer");
    expect(midnightCue("quiz-result")).toBe("pop");
    expect(midnightCue("final")).toBe("sneak");
  });
});
