import { describe, expect, it } from "vitest";
import { createRng, type FactContent, type GameContext } from "@opg/sdk";
import { ESCAPE, TARGET_MS, midnightSurvival, onAction, onDeadline, onPlayerRemoved, playerView, setup, hostView } from "./index";
import { midnightActionSchema, midnightHostViewSchema, midnightPlayerViewSchema, type MidnightState } from "./state";

const content: FactContent = { kind: "facts", items: Array.from({ length: 16 }, (_, i) => ({
  id: `fact-${i}`, prompt: `Вопрос ${i} ____`, answer: `correct-${i}`, alternates: [], decoys: ["red", "green", "blue"],
  source: { title: "Verified example", url: "https://example.com/" },
})) };

function ctx(n = 5): GameContext<FactContent> {
  const players = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, avatar: "star" as const }));
  return { players, connectedIds: players.map((p) => p.id), content, rng: createRng(42), now: 0 };
}
function start(c: GameContext<FactContent>) {
  return onDeadline(setup(c), c);
}
function pickWrong(s: MidnightState): number {
  return ((s.questions[s.index]?.correct ?? 0) + 1) % (s.questions[s.index]?.options.length ?? 4);
}
function answerAll(s: MidnightState, c: GameContext<FactContent>, correct: boolean) {
  const choice = correct ? s.questions[s.index]?.correct ?? 0 : pickWrong(s);
  return s.playerIds.reduce((next, id) => onAction(next, id, { type: "answer", round: s.index + 1, pick: choice }, c), s);
}
function runTrial(s: MidnightState, kind: "memory" | "clock" | "mandarin", c: GameContext<FactContent>) {
  const result = answerAll({ ...s, challengeOrder: s.challengeOrder.map(() => kind) }, c, false);
  return onDeadline(onDeadline(result, c), c);
}

describe("Midnight Survival", () => {
  it.each([3,5,8])("draws unique content, begins with an intro, and keeps %i players", n => {
    const c = ctx(n);
    const s = setup(c);
    expect(s.phase).toBe("intro");
    expect(s.playerIds).toHaveLength(n);
    expect(s.questions).toHaveLength(18);
    expect(new Set(s.questions.map(q => q.id)).size).toBe(18);
    expect(new Set(s.challengeOrder).size).toBe(12);
    expect(hostView(s).question).toBeNull();
  });
  it("only exposes the answer after everyone answers; stale, duplicate and foreign actions are rejected", () => {
    const c = ctx();
    const s = start(c);
    expect(hostView(s).question?.correct).toBeNull();
    expect(hostView(s).question?.source).toBeNull();
    const correct = s.questions[0]?.correct ?? 0;
    const one = onAction(s, "p0", { type: "answer", round: 1, pick: correct }, c);
    expect(playerView(one, "p0").myAnswer).toBe(correct);
    expect(playerView(one, "p1").myAnswer).toBeNull();
    expect(onAction(one, "p0", { type: "answer", round: 1, pick: pickWrong(s) }, c)).toBe(one);
    expect(onAction(one, "p1", { type: "answer", round: 2, pick: correct }, c)).toBe(one);
    expect(onAction(one, "intruder", { type: "answer", round: 1, pick: correct }, c)).toBe(one);
    const all = answerAll(one, c, true);
    expect(all.phase).toBe("quiz-result");
    expect(all.risk).toEqual([]);
    expect(hostView(all).question?.correct).toBe(correct);
    expect(onDeadline(all, c).phase).toBe("challenge-intro");
  });
  it("memory cue and answer are never exposed at the wrong time", () => {
    const c = ctx();
    const s: MidnightState = { ...start(c), challengeOrder: ["memory"] };
    const quiz = answerAll(s, c, false);
    const intro = onDeadline(quiz, c);
    expect(hostView(intro).challenge?.cue).toHaveLength(4);
    expect(hostView(intro).challenge?.choices).toEqual([]);
    const trial = onDeadline(intro, c);
    expect(hostView(trial).challenge?.correct).toBeNull();
    expect(hostView(trial).challenge?.cue).toEqual([]);
    expect(new Set(hostView(trial).challenge?.choices).size).toBe(4);
    const right = trial.challenge?.correct ?? 0;
    const passed = onAction(trial, "p1", { type: "challenge", round: 1, pick: right }, c);
    const verdict = onDeadline(passed, c);
    expect(verdict.passed.p1).toBe(true);
    expect(verdict.flames.p1).toBe(2);
    expect(verdict.flames.p0).toBe(1);
    expect(hostView(verdict).challenge?.correct).toBe(right);
  });
  it("the clock challenge uses only server time and rejects early, late and duplicate taps", () => {
    const c = ctx();
    const trial = runTrial(start(c), "clock", c);
    const one = onAction(trial, "p0", { type: "tap", round: 1 }, { ...c, now: TARGET_MS });
    expect(one.attempts.p0).toBe(TARGET_MS);
    expect(onAction(one, "p0", { type: "tap", round: 1 }, { ...c, now: 3000 })).toBe(one);
    const two = onAction(one, "p1", { type: "tap", round: 1 }, { ...c, now: 1000 });
    const three = onAction(two, "p2", { type: "tap", round: 1 }, { ...c, now: 8000 });
    const end = onDeadline(three, { ...c, now: 11_000 });
    expect(end.passed.p0).toBe(true);
    expect(end.passed.p1).toBe(false);
    expect(end.passed.p2).toBe(false);
  });
  it("mandarin has a safe choice and a risky jackpot, conflict loses bonus and flame", () => {
    const c = ctx();
    const trial = runTrial(start(c), "mandarin", c);
    const one = onAction(trial, "p0", { type: "challenge", round: 1, pick: 1 }, c);
    const two = onAction(one, "p1", { type: "challenge", round: 1, pick: 0 }, c);
    const winner = onDeadline(two, c);
    expect(winner.points.p0).toBe(3);
    expect(winner.flames.p0).toBe(2);
    const other = onAction(two, "p2", { type: "challenge", round: 1, pick: 1 }, c);
    const clash = onDeadline(other, c);
    expect(clash.passed.p0).toBe(false);
    expect(clash.flames.p0).toBe(1);
    expect(clash.points.p1).toBe(1);
    expect(clash.flames.p1).toBe(2);
  });
  it("a ghost still answers and can catch every guest in the escape race", () => {
    const c = ctx();
    let s = start(c);
    // p0 starts as a ghost; p1 alone survives the qualifying rounds.
    s = {...s,index:s.quizCount-1,phase:"challenge-result",flames:{p0:0,p1:2,p2:0,p3:0,p4:0},points:{p0:0,p1:7,p2:0,p3:0,p4:0}};
    s = onDeadline(s,c);
    expect(s.phase).toBe("final");
    expect(s.flames.p0).toBe(0);
    expect(s.finalLeader).toBe("p1");
    for (let i=0;i<6&&!s.finished;i++){
      const right = s.questions[s.index]?.finalCorrect??[];
      const round=s.index+1;
      const limit=s.finalLeader==="p0"?2:3;
      s=onAction(s,"p0",{type:"final-answer",round,picks:right.filter(x=>x<limit)},c);
      s=onDeadline(s,c);
      s=onDeadline(s,c);
    }
    expect(s.finished).toBe(true);
    expect(s.positions.p0).toBe(ESCAPE);
    expect(midnightSurvival.scores(s).p0).toBe(1201);
    expect(s.finalLeader).toBe("p0");
  });
  it("deadlines terminate a full disconnected match, and removals cannot win", () => {
    const c = ctx();
    let s = setup(c);
    s = onPlayerRemoved(s, "p4", { ...c, players: c.players.slice(0,4), connectedIds: [] });
    for (let i=0;i<100&&!s.finished;i++) s=onDeadline(s,{...c,connectedIds:[]});
    expect(s.finished).toBe(true);
    expect(midnightSurvival.scores(s).p4).toBeUndefined();
    expect(midnightHostViewSchema.safeParse(hostView(s)).success).toBe(true);
    for(const id of s.playerIds) expect(midnightPlayerViewSchema.safeParse(playerView(s,id)).success).toBe(true);
  });
  it("validates malformed picks, round numbers and client-supplied timestamps", () => {
    expect(midnightActionSchema.safeParse({ type: "answer", round: 1, pick: 4 }).success).toBe(false);
    expect(midnightActionSchema.safeParse({ type: "tap", round: 0 }).success).toBe(false);
    expect(midnightActionSchema.parse({ type: "tap", round: 1, ms: 5000 })).toEqual({ type: "tap", round: 1 });
  });
});
