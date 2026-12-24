import {
  emptyDoodle, inputMs, revealMs, pullInDeadline, restoreDeadline,
  MAX_POINTS_PER_DOODLE, MAX_STROKES_PER_DOODLE, type BattlePromptContent, type GameContext, type GameDefinition, type Rng,
} from "@opg/sdk";
import type { PlayerId } from "@opg/protocol";
import { battleActionSchema, type BattleAction, type BattleHostView, type BattlePlayerView, type BattleState, type Candidate, type Character, type Duel, type Phase } from "./state";

export type { BattleAction, BattleHostView, BattlePlayerView, BattleState } from "./state";
export { battleActionSchema, battleHostViewSchema, battlePlayerViewSchema } from "./state";

type Ctx = GameContext<BattlePromptContent>;
const DRAW_MS = 100_000;
const PITCH_MS = 24_000;
const VOTE_MS = 20_000;
const REVEAL_MS = 8_000;
const POINTS_PER_VOTE = 100;

export function requiredValue<T>(value: T | undefined | null): T {
  if (value === undefined || value === null) throw new Error("Missing required battle state");
  return value;
}

export function setup(ctx: Ctx): BattleState {
  const ids = ctx.players.map((p) => p.id);
  const items = ctx.rng.shuffle(ctx.content.items).slice(0, ids.length);
  const enough = ids.length >= 3 && items.length === ids.length;
  const characters: Record<PlayerId, Character> = {};
  const scores: Record<PlayerId, number> = {};
  ids.forEach((id, i) => {
    scores[id] = 0;
    const prompt = items[i];
    if (prompt) characters[id] = { prompt, doodle: emptyDoodle(), revision: 0, name: null };
  });
  const ring = ctx.rng.shuffle(ids);
  const challenges = ctx.rng.shuffle(items);
  // Every contestant gets exactly two duels, including odd-sized rooms.
  const schedule: Duel[] = enough ? ring.map((id, i) => ({
    number: i + 1,
    pair: [id, requiredValue(ring[(i + 1) % ring.length])],
    challenge: requiredValue(challenges[i]).challenge,
  })) : [];
  return {
    phase: "draw", playerIds: ids, characters, dealtIds: items.map((item) => item.id),
    schedule, position: 0, pitches: {}, votes: {}, scores, finished: !enough,
    deadline: enough ? ctx.now + inputMs(DRAW_MS, ctx) : null,
  };
}

function duelOf(state: BattleState): Duel | null {
  return state.schedule[state.position] ?? null;
}

function contender(state: BattleState, id: PlayerId): boolean {
  return duelOf(state)?.pair.includes(id) === true;
}

function freshPhase(state: BattleState, phase: Phase, deadline: number | null): BattleState {
  return { ...state, phase, deadline, graceRestore: undefined };
}

function startDuel(state: BattleState, ctx: Ctx, from: number): BattleState {
  let index = from;
  while (index < state.schedule.length && !state.schedule[index]?.pair.every((id) => state.playerIds.includes(id))) index += 1;
  if (index >= state.schedule.length) return { ...state, finished: true, deadline: null, graceRestore: undefined };
  return freshPhase({ ...state, position: index, pitches: {}, votes: {} }, "pitch", ctx.now + inputMs(PITCH_MS, ctx));
}

function startVote(state: BattleState, ctx: Ctx): BattleState {
  return freshPhase(state, "vote", ctx.now + inputMs(VOTE_MS, ctx));
}

function voteCounts(state: BattleState) {
  const counts: Record<string, number> = {};
  for (const id of duelOf(state)?.pair ?? []) counts[id] = 0;
  for (const pick of Object.values(state.votes)) if (counts[pick] !== undefined) counts[pick] += 1;
  return counts;
}

function reveal(state: BattleState, ctx: Ctx): BattleState {
  const scores = { ...state.scores };
  for (const [id, count] of Object.entries(voteCounts(state))) if (scores[id] !== undefined) scores[id] += count * POINTS_PER_VOTE;
  return freshPhase({ ...state, scores }, "reveal", ctx.now + revealMs(REVEAL_MS, ctx));
}

function required(state: BattleState): PlayerId[] {
  if (state.phase === "draw") return state.playerIds;
  if (state.phase === "pitch") return state.playerIds.filter((id) => contender(state, id));
  if (state.phase === "vote") return state.playerIds.filter((id) => !contender(state, id));
  return [];
}

function done(state: BattleState, id: PlayerId): boolean {
  if (state.phase === "draw") return Boolean(state.characters[id]?.name);
  if (state.phase === "pitch") return state.pitches[id] !== undefined;
  if (state.phase === "vote") return state.votes[id] !== undefined;
  return false;
}

export function onDeadline(state: BattleState, ctx: Ctx): BattleState {
  if (state.finished) return state;
  switch (state.phase) {
    case "draw": return startDuel(state, ctx, 0);
    case "pitch": return startVote(state, ctx);
    case "vote": return reveal(state, ctx);
    case "reveal": return startDuel(state, ctx, state.position + 1);
  }
  return state;
}

function settle(state: BattleState, ctx: Ctx): BattleState {
  if (state.finished || state.phase === "reveal") return state;
  const eligible = required(state);
  if (eligible.every((id) => done(state, id))) return onDeadline(state, ctx);
  const connected = eligible.filter((id) => ctx.connectedIds.includes(id));
  return connected.length > 0 && connected.every((id) => done(state, id))
    ? pullInDeadline(state, ctx.now)
    : restoreDeadline(state, ctx.now);
}

function clean(input: string): string {
  return input.trim().replace(/\s+/gu, " ");
}

type DrawAction = Extract<BattleAction, { type: "stroke" | "truncate" | "done" }>;

function editDrawing(c: Character, action: DrawAction): Character {
  switch (action.type) {
    case "done": {
      const name = clean(action.name);
      return name ? { ...c, name } : c;
    }
    case "truncate":
      return action.to < c.doodle.s.length
        ? { ...c, revision: c.revision + 1, doodle: { v: 1, s: c.doodle.s.slice(0, action.to) } }
        : c;
    case "stroke": {
      const strokes = [...c.doodle.s, action.stroke];
      if (strokes.length > MAX_STROKES_PER_DOODLE || strokes.reduce((n, s) => n + s.p.length / 2, 0) > MAX_POINTS_PER_DOODLE) return c;
      return { ...c, revision: c.revision + 1, doodle: { v: 1, s: strokes } };
    }
  }
  return c;
}

function applyDrawing(state: BattleState, id: PlayerId, action: DrawAction): BattleState {
  const c = state.characters[id];
  if (state.phase !== "draw" || c === undefined || c.name !== null || action.revision !== c.revision) return state;
  const next = editDrawing(c, action);
  return next === c ? state : { ...state, characters: { ...state.characters, [id]: next } };
}

function submitPitch(state: BattleState, id: PlayerId, text: string, ctx: Ctx): BattleState {
  if (state.phase !== "pitch" || !contender(state, id)) return state;
  const cleaned = clean(text);
  return cleaned ? settle({ ...state, pitches: { ...state.pitches, [id]: cleaned } }, ctx) : state;
}

function submitVote(state: BattleState, id: PlayerId, pick: PlayerId, ctx: Ctx): BattleState {
  if (state.phase !== "vote" || contender(state, id) || !duelOf(state)?.pair.includes(pick)) return state;
  return settle({ ...state, votes: { ...state.votes, [id]: pick } }, ctx);
}

function onDuelAction(state: BattleState, id: PlayerId, action: Extract<BattleAction, { type: "pitch" | "vote" }>, ctx: Ctx): BattleState {
  const duel = duelOf(state);
  if (!duel || state.phase === "draw" || duel.number !== action.round || done(state, id)) return state;
  return action.type === "pitch" ? submitPitch(state, id, action.text, ctx) : submitVote(state, id, action.pick, ctx);
}

export function onAction(state: BattleState, id: PlayerId, action: BattleAction, ctx: Ctx): BattleState {
  if (state.finished || !state.playerIds.includes(id)) return state;
  if (action.type === "pitch" || action.type === "vote") return onDuelAction(state, id, action, ctx);
  const next = applyDrawing(state, id, action);
  return next === state ? state : settle(next, ctx);
}

function without<T>(record: Record<PlayerId, T>, id: PlayerId) {
  const copy = { ...record };
  delete copy[id];
  return copy;
}

export function onPlayerRemoved(state: BattleState, id: PlayerId, ctx: Ctx): BattleState {
  const next = { ...state, playerIds: state.playerIds.filter((p) => p !== id), scores: without(state.scores, id) };
  // Once scored, keep the reveal frozen. Before scoring, a removed competitor cannot win.
  if (state.phase === "reveal") return next;
  if (state.phase !== "draw" && contender(state, id)) return startDuel(next, ctx, state.position + 1);
  return settle({ ...next, votes: without(state.votes, id) }, ctx);
}

function candidate(state: BattleState, id: PlayerId): Candidate {
  const c = requiredValue(state.characters[id]);
  return {
    id,
    name: c.name ?? c.prompt.prompt,
    prompt: c.prompt.prompt,
    doodle: c.doodle,
    pitch: state.phase === "pitch" ? null : state.pitches[id] ?? null,
  };
}

export function hostView(state: BattleState): BattleHostView {
  const duel = duelOf(state);
  return {
    phase: state.phase, doneIds: required(state).filter((id) => done(state, id)),
    playerCount: state.playerIds.length, roundCount: state.schedule.length,
    duel: state.phase === "draw" || duel === null ? null : {
      number: duel.number, challenge: duel.challenge, candidates: duel.pair.map((id) => candidate(state, id)),
    },
    scores: state.scores, reveal: state.phase === "reveal" ? voteCounts(state) : null,
  };
}

export function playerView(state: BattleState, id: PlayerId): BattlePlayerView {
  const mine = state.phase === "draw" ? state.characters[id] : undefined;
  return {
    ...hostView(state),
    own: mine ? { prompt: mine.prompt.prompt, doodle: mine.doodle, name: mine.name, revision: mine.revision } : null,
    isContender: state.phase !== "draw" && contender(state, id),
    eligible: required(state).includes(id),
    myPitch: state.pitches[id] ?? null,
    myVote: state.votes[id] ?? null,
  };
}

function botDraw(own: BattlePlayerView["own"], rng: Rng): BattleAction | null {
  if (!own || own.name !== null) return null;
  const { revision, doodle } = own;
  if (doodle.s.length === 0) return { type: "stroke", revision, stroke: { c: rng.int(6), d: 220, g: 0, p: [150, 150, 700, 0, 0, 700, -700, 0, 0, -700] } };
  return { type: "done", revision, name: own.prompt.slice(0, 48) };
}

function bot(view: BattlePlayerView, rng: Rng): BattleAction | null {
  if (view.phase === "draw") return botDraw(view.own, rng);
  if (!view.duel || !view.eligible) return null;
  const round = view.duel.number;
  if (view.phase === "pitch" && view.myPitch === null) return { type: "pitch", round, text: "My festive superpower!" };
  if (view.phase === "vote" && view.myVote === null) return { type: "vote", round, pick: rng.pick(view.duel.candidates).id };
  return null;
}

export const holidayBattle: GameDefinition<BattleState, BattleAction, BattleHostView, BattlePlayerView, BattlePromptContent> = {
  id: "holiday-battle", name: "Holiday Freak Battle",
  blurb: "Draw a festive misfit, pitch them in absurd duels and vote for the funniest.",
  minPlayers: 3, maxPlayers: 8, minutes: 9, contentKind: "battle-prompts",
  itemsNeeded: (count) => count,
  usedContentIds: (state) => state.dealtIds,
  setup, actionSchema: battleActionSchema, onAction, onDeadline, onPlayerRemoved,
  onPlayersChanged: settle,
  nextDeadline: (state) => state.deadline,
  nextAfterMs: (state) => state.phase === "reveal" ? 3500 : null,
  hostView, playerView, isOver: (state) => state.finished,
  scores: (state) => state.scores, bot,
  canReact: (state) => state.phase === "reveal",
  noTv: true,
};
