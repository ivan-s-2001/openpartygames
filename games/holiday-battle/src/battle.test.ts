import { describe, expect, it } from "vitest";
import { createRng, createRoom, emptyDoodle, type BattlePromptContent, type GameContext } from "@opg/sdk";
import { MAX_MESSAGE_LENGTH, parseClientMessage } from "@opg/protocol";
import { battleActionSchema, battleHostViewSchema, battlePlayerViewSchema, holidayBattle, onAction, onDeadline, onPlayerRemoved, playerView, setup, hostView, requiredValue } from "./index";
import type { BattleState } from "./state";
import { drawingDelta } from "./ui/drawing-sync";
import { battlePhaseCue } from "./ui/phase-cues";

const content: BattlePromptContent = { kind: "battle-prompts", items: Array.from({ length: 16 }, (_, i) => ({ id: `card-${i}`, prompt: `character ${i}`, challenge: `challenge ${i}` })) };
const stroke = { c: 1, d: 220, g: 0, p: [150, 150, 700, 0, 0, 700, -700, 0, 0, -700] };
function ctx(n = 5): GameContext<BattlePromptContent> {
  const players = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, avatar: "star" as const }));
  return { players, connectedIds: players.map((p) => p.id), content, rng: createRng(7), now: 0 };
}
function submitted(c: GameContext<BattlePromptContent>): BattleState {
  return c.players.reduce((s, p) => onAction(s, p.id, { type: "done", revision: 0, name: p.id }, c), setup(c));
}

describe("holiday battle", () => {
  it("plays distinct TV cues only for real phase or round transitions", () => {
    const draw = { phase: "draw", round: 0 } as const;
    const pitch = { phase: "pitch", round: 1 } as const;
    const vote = { phase: "vote", round: 1 } as const;
    const reveal = { phase: "reveal", round: 1 } as const;
    expect(battlePhaseCue(null, draw)).toBeNull();
    expect(battlePhaseCue(null, reveal)).toBeNull(); // reload during a game
    expect(battlePhaseCue(draw, { ...draw })).toBeNull();
    expect(battlePhaseCue(draw, pitch)).toBe("boing");
    expect(battlePhaseCue(pitch, vote)).toBe("tape");
    expect(battlePhaseCue(vote, vote)).toBeNull();
    expect(battlePhaseCue(vote, reveal)).toBe("slam");
    expect(battlePhaseCue(reveal, { ...pitch, round: 2 })).toBe("boing");
    expect(battlePhaseCue(pitch, { ...pitch, round: 2 })).toBe("boing");
  });
  it.each([3, 4, 5, 6, 7, 8])("deals %i players exactly two unique appearances without duplicate pairs", (n) => {
    const c = ctx(n);
    const s = setup(c);
    expect(s.schedule).toHaveLength(n);
    expect(new Set(s.schedule.map((d) => d.pair[0] < d.pair[1] ? d.pair.join("/") : [d.pair[1], d.pair[0]].join("/"))).size).toBe(n);
    expect(new Set(s.dealtIds).size).toBe(n);
    expect(new Set(s.schedule.map((d) => d.challenge)).size).toBe(n);
    for (const id of s.playerIds) expect(s.schedule.filter((d) => d.pair.includes(id))).toHaveLength(2);
  });

  it("deals private prompts and accepts bounds-checked revision edits including undo", () => {
    const c = ctx();
    let s = setup(c);
    expect(hostView(s).duel).toBeNull();
    expect(playerView(s, "p0").own?.prompt).toBe(requiredValue(s.characters.p0).prompt.prompt);
    expect(JSON.stringify(playerView(s, "p0"))).not.toContain(requiredValue(s.characters.p1).prompt.prompt);
    const edit = { type: "stroke", revision: 0, stroke } as const;
    s = onAction(s, "p0", edit, c);
    expect(s.characters.p0?.doodle.s).toHaveLength(1);
    expect(onAction(s, "p0", edit, c)).toBe(s); // repeated or late frame
    expect(onAction(s, "intruder", edit, c)).toBe(s);
    s = onAction(s, "p0", { type: "truncate", revision: 1, to: 0 }, c);
    expect(s.characters.p0?.doodle.s).toHaveLength(0);
    expect(onAction(s, "p0", { type: "done", revision: 1, name: "x" }, c)).toBe(s);
    s = onAction(s, "p0", { type: "done", revision: 2, name: "   Кот " }, c);
    expect(s.characters.p0?.name).toBe("Кот");
    expect(onAction(s, "p0", { type: "stroke", revision: 2, stroke }, c)).toBe(s);
  });

  it("limits the wire to one valid stroke, even a dense stroke", () => {
    const dense = { c: 5, d: 3000, g: 1000, p: [0, 0, ...Array.from({ length: 127 }, (_, i) => i % 2 ? [-1023, -1023] : [1023, 1023]).flat()] };
    const action = { type: "stroke", revision: 64, stroke: dense };
    expect(battleActionSchema.safeParse(action).success).toBe(true);
    const raw = JSON.stringify({ t: "game-action", action });
    expect(raw.length).toBeLessThan(MAX_MESSAGE_LENGTH);
    expect(parseClientMessage(raw)).not.toBeNull();
  });

  it("cannot see rival pitch before voting, self-vote, vote twice or replay previous round", () => {
    const c = ctx();
    const s = submitted(c);
    expect(s.phase).toBe("pitch");
    const duel = requiredValue(s.schedule[s.position]);
    const [a, b] = duel.pair;
    const judge = requiredValue(s.playerIds.find((p) => !duel.pair.includes(p)));
    const round = duel.number;
    expect(onAction(s, judge, { type: "pitch", round, text: "not mine" }, c)).toBe(s);
    const one = onAction(s, a, { type: "pitch", round, text: "secret line" }, c);
    expect(JSON.stringify(hostView(one))).not.toContain("secret line");
    expect(JSON.stringify(playerView(one, b))).not.toContain("secret line");
    const two = onAction(one, b, { type: "pitch", round, text: "another" }, c);
    expect(two.phase).toBe("vote");
    expect(hostView(two).duel?.candidates[0]?.pitch).toBe("secret line");
    const vote = { type: "vote", round, pick: a } as const;
    expect(onAction(two, a, vote, c)).toBe(two);
    expect(onAction(two, judge, { ...vote, round: 99 }, c)).toBe(two);
    const accepted = onAction(two, judge, vote, c);
    expect(onAction(accepted, judge, { ...vote, pick: b }, c)).toBe(accepted);
    expect(hostView(accepted).reveal).toBeNull();
    const result = onDeadline(accepted, c);
    expect(result.phase).toBe("reveal");
    expect(result.scores[a]).toBe(100);
    expect(result.scores[b]).toBe(0);
    expect(hostView(result).reveal).toEqual({ [a]: 1, [b]: 0 });
    const next = onDeadline(result, c);
    expect(onAction(next, a, { type: "pitch", round, text: "late" }, c)).toBe(next);
  });

  it("finishes deadlines with all absent and no votes; handles kicks without scoring removed player", () => {
    const c = ctx();
    let s = setup(c);
    const no = { ...c, connectedIds: [] };
    for (let i = 0; i < 50 && !s.finished; i++) s = onDeadline(s, no);
    expect(s.finished).toBe(true);
    expect(Object.values(s.scores).every((n) => n === 0)).toBe(true);
    const pitch = submitted(c);
    const kicked = requiredValue(pitch.schedule[0]).pair[0];
    const next = onPlayerRemoved(pitch, kicked, { ...c, players: c.players.filter((p) => p.id !== kicked), connectedIds: c.connectedIds.filter((p) => p !== kicked) });
    expect(next.scores[kicked]).toBeUndefined();
    expect(next.finished || !next.schedule[next.position]?.pair.includes(kicked)).toBe(true);
  });

  it("syncs a diverging drawing through truncate then append", () => {
    const a = { v: 1 as const, s: [stroke] };
    const b = { v: 1 as const, s: [{ ...stroke, c: 3 }] };
    expect(drawingDelta(a, b, 5)).toEqual({ type: "truncate", revision: 5, to: 0 });
    expect(drawingDelta(emptyDoodle(), b, 6)).toEqual({ type: "stroke", revision: 6, stroke: b.s[0] });
    expect(drawingDelta(a, JSON.parse(JSON.stringify(a)), 7)).toBeNull();
  });

  it.each([true, false])("plays all five through RoomCore and validates views when sharedScreen=%s", (sharedScreen) => {
    let seq = 0;
    const room = createRoom({ code: "BCDF", hostToken: "host", games: [holidayBattle], seed: 11, now: 0, newToken: () => `t${++seq}`, sharedScreen });
    if (sharedScreen) room.handle({ kind: "host" }, { t: "host-hello", hostToken: "host" }, 0);
    room.setPackCatalog([{ id: "pack", name: "Battle", kind: content.kind, rating: "teen", language: "en", itemCount: 16 }], 0);
    for (let i = 0; i < 5; i++) room.handle({ kind: "anonymous" }, { t: "join", name: `Player ${i}` }, 0);
    const ids = room.playerIds();
    expect(ids).toHaveLength(5);
    room.handle({ kind: "player", playerId: requiredValue(ids[0]) }, { t: "start-game" }, 0);
    room.beginGame(content, 0);
    const rng = createRng(5);
    let now = 0, finished = false;
    const completedDuels = new Set<number>();
    for (let i = 0; i < 200; i++) {
      const h = room.hostView(now);
      if (h.phase !== "in-game") {
        finished = true; break;
      }
      const view = battleHostViewSchema.parse(requiredValue(h.game).view);
      if (view.phase === "reveal") completedDuels.add(requiredValue(view.duel).number);
      const acted = ids.some((id) => {
        const pv = battlePlayerViewSchema.parse(requiredValue(room.playerView(id, now).game).view);
        const action = holidayBattle.bot(pv, rng);
        if (!action) return false;
        room.handle({ kind: "player", playerId: id }, { t: "game-action", action }, now);
        return true;
      });
      if (!acted) {
        now = requiredValue(room.nextDeadline());
        room.tick(now);
      }
    }
    expect(finished).toBe(true);
    const result = requiredValue(room.hostView(now).lastResult);
    expect(result.completed).toBe(true);
    expect(Object.values(result.scores).reduce((sum, p) => sum + p, 0)).toBe(1500);
    expect(completedDuels.size).toBe(5);
  });
});
