import { inputMs, pullInDeadline, restoreDeadline, revealMs, type BattlePromptContent, type GameContext, type GameDefinition, type Rng } from "@opg/sdk";
import type { PlayerId } from "@opg/protocol";
import { faceActionSchema, type FaceAction, type FaceHostView, type FacePlayerView, type FaceState, type Phase, type Portrait } from "./state";
import { validPortrait } from "./jpeg";
export { faceActionSchema, faceHostViewSchema, facePlayerViewSchema } from "./state";

type Ctx = GameContext<BattlePromptContent>;
const EDIT_MS = 90_000;
const FINAL_MS = 48_000;
const VOTE_MS = 18_000;
const REVEAL_MS = 14_000;
const GALLERY_MS = 24_000;
const VOTE_POINTS = 100;

export function setup(ctx: Ctx): FaceState {
  const players = ctx.players.map((p) => p.id);
  const shuffled = ctx.rng.shuffle(players);
  const prompts = ctx.rng.shuffle(ctx.content.items).slice(0, 2);
  const avatars = Object.fromEntries(ctx.players.map((p) => [p.id, p.avatar ?? "star"]));
  const portraits: Record<PlayerId, Portrait> = Object.fromEntries(Object.entries(avatars).map(([id, avatar]) => [id, { kind: "avatar", avatar }]));
  const schedule = shuffled.flatMap((id, i): [PlayerId, PlayerId][] => {
    const next = shuffled[(i + 1) % shuffled.length];
    return next === undefined || next === id ? [] : [[id, next]];
  });
  const enough = players.length >= 3 && prompts.length === 2;
  return { phase: "edit", players, avatars, portraits, pending: {}, doneIds: [], scores: Object.fromEntries(players.map((id) => [id, 0])), votes: {},
    schedule, position: 0, finalists: [], challenge: prompts[0]?.challenge ?? "", twist: prompts[1]?.challenge ?? "", usedIds: prompts.map((p) => p.id),
    finished: !enough, deadline: enough ? ctx.now + inputMs(EDIT_MS, ctx) : null };
}

function editing(state: FaceState): 1 | 2 | null { return state.phase === "edit" ? 1 : state.phase === "final-edit" ? 2 : null; }
function voting(state: FaceState): boolean { return state.phase === "vote" || state.phase === "final-vote"; }
function revealing(state: FaceState): boolean { return state.phase === "reveal" || state.phase === "final-reveal" || state.phase === "highlights"; }
function finalPhase(state: FaceState): boolean { return state.phase.startsWith("final-") || state.phase === "highlights"; }
function pair(state: FaceState): PlayerId[] {
  return finalPhase(state) ? state.finalists : state.schedule[state.position] ?? [];
}
function round(state: FaceState): number { return finalPhase(state) ? state.schedule.length + 1 : state.position + 1; }
function required(state: FaceState): PlayerId[] {
  if (editing(state) === 1) return state.players;
  if (editing(state) === 2) return state.finalists;
  if (voting(state)) return state.players.filter((id) => !pair(state).includes(id));
  return [];
}
function done(state: FaceState, id: PlayerId): boolean { return voting(state) ? state.votes[id] !== undefined : state.doneIds.includes(id); }
function phase(state: FaceState, ctx: Ctx, next: Phase, ms: number, reveal = false): FaceState {
  return { ...state, phase: next, deadline: ctx.now + (reveal ? revealMs(ms, ctx) : inputMs(ms, ctx)), pending: {}, graceRestore: undefined };
}
function counts(state: FaceState): Record<PlayerId, number> {
  const result = Object.fromEntries(pair(state).map((id) => [id, 0]));
  for (const id of Object.values(state.votes)) if (result[id] !== undefined) result[id] += 1;
  return result;
}
function best(state: FaceState): PlayerId[] {
  return [...state.players].sort((a, b) => (state.scores[b] ?? 0) - (state.scores[a] ?? 0));
}
function finalists(state: FaceState, ctx: Ctx): PlayerId[] {
  // Stable sorting after a seeded shuffle is unbiased when first-round votes are tied.
  return ctx.rng.shuffle(state.players).sort((a, b) => (state.scores[b] ?? 0) - (state.scores[a] ?? 0)).slice(0, 2);
}
function startFinal(state: FaceState, ctx: Ctx): FaceState {
  if (state.players.length < 3) return { ...state, pending: {}, deadline: null, finished: true };
  return phase({ ...state, finalists: finalists(state, ctx), doneIds: [], votes: {} }, ctx, "final-edit", FINAL_MS);
}
function nextDuel(state: FaceState, ctx: Ctx, from: number): FaceState {
  let position = from;
  while (position < state.schedule.length && !state.schedule[position]?.every((id) => state.players.includes(id))) position += 1;
  if (position === state.schedule.length) return startFinal(state, ctx);
  return phase({ ...state, position, votes: {} }, ctx, "vote", VOTE_MS);
}
function revealDuel(state: FaceState, ctx: Ctx): FaceState {
  const scores = { ...state.scores };
  const tally = counts(state);
  const final = state.phase === "final-vote";
  const most = Math.max(0, ...Object.values(tally));
  const peak = Math.max(0, ...Object.values(scores));
  for (const [id, count] of Object.entries(tally)) {
    if (scores[id] === undefined) continue;
    // In the finale the audience decides the crown. A tie shares it, no votes means the
    // previous results stay intact. First-round duels award one point unit per actual vote.
    if (final && most > 0) {
      if (count === most) scores[id] = peak + (count + 1) * VOTE_POINTS;
    } else if (!final) scores[id] += count * VOTE_POINTS;
  }
  return phase({ ...state, scores }, ctx, final ? "final-reveal" : "reveal", REVEAL_MS, true);
}
export function onDeadline(state: FaceState, ctx: Ctx): FaceState {
  if (state.finished) return state;
  switch (state.phase) {
    case "edit": return nextDuel(state, ctx, 0);
    case "vote": case "final-vote": return revealDuel(state, ctx);
    case "reveal": return nextDuel(state, ctx, state.position + 1);
    case "final-edit": return phase({ ...state, votes: {} }, ctx, "final-vote", VOTE_MS);
    case "final-reveal": return phase(state, ctx, "highlights", GALLERY_MS, true);
    case "highlights": return { ...state, pending: {}, finished: true, deadline: null };
  }
  return state;
}
function settle(state: FaceState, ctx: Ctx): FaceState {
  if (state.finished || revealing(state)) return state;
  const ids = required(state);
  if (ids.every((id) => done(state, id))) return onDeadline(state, ctx);
  const active = ids.filter((id) => ctx.connectedIds.includes(id));
  return active.length > 0 && active.every((id) => done(state, id)) ? pullInDeadline(state, ctx.now) : restoreDeadline(state, ctx.now);
}
function omit<T>(items: Record<PlayerId, T>, id: PlayerId) {
  const next = { ...items }; delete next[id]; return next;
}
function submit(state: FaceState, id: PlayerId, portrait: Portrait, ctx: Ctx): FaceState {
  return settle({ ...state, portraits: { ...state.portraits, [id]: portrait }, pending: omit(state.pending, id), doneIds: [...state.doneIds, id] }, ctx);
}
function onChunk(state: FaceState, id: PlayerId, action: Extract<FaceAction, { type: "chunk" }>, ctx: Ctx): FaceState {
  // A replaced local draft starts at offset zero; a re-sent chunk is idempotent. Never append
  // gaps or upload data from another player, round or total. Pending bytes are never in views.
  const previous = state.pending[id];
  const same = previous?.uploadId === action.uploadId;
  if (same && (previous.total !== action.total || previous.data.length !== action.offset)) return state;
  if (!same && action.offset !== 0) return state;
  const data = (same ? previous.data : "") + action.data;
  if (data.length > action.total || (data.length < action.total && data.includes("=")) || action.total % 4 !== 0) return state;
  if (data.length === action.total) {
    if (!validPortrait(data)) return state;
    return submit(state, id, { kind: "jpeg", data }, ctx);
  }
  return { ...state, pending: { ...state.pending, [id]: { uploadId: action.uploadId, total: action.total, data } } };
}
export function onAction(state: FaceState, id: PlayerId, action: FaceAction, ctx: Ctx): FaceState {
  if (state.finished || !required(state).includes(id) || done(state, id)) return state;
  if (action.type === "vote") {
    if (!voting(state) || action.round !== round(state) || !pair(state).includes(action.pick)) return state;
    return settle({ ...state, votes: { ...state.votes, [id]: action.pick } }, ctx);
  }
  if (editing(state) !== action.turn) return state;
  if (action.type === "avatar") return submit(state, id, { kind: "avatar", avatar: state.avatars[id] ?? "star" }, ctx);
  if (action.type === "keep") return submit(state, id, state.portraits[id] ?? { kind: "avatar", avatar: state.avatars[id] ?? "star" }, ctx);
  return onChunk(state, id, action, ctx);
}
export function onPlayerRemoved(state: FaceState, id: PlayerId, ctx: Ctx): FaceState {
  const next = { ...state, players: state.players.filter((p) => p !== id), avatars: omit(state.avatars, id), portraits: omit(state.portraits, id), pending: omit(state.pending, id), scores: omit(state.scores, id),
    doneIds: state.doneIds.filter((p) => p !== id), votes: revealing(state) ? state.votes : Object.fromEntries(Object.entries(omit(state.votes, id)).filter(([, p]) => p !== id)) };
  if (next.players.length < 3) return { ...next, pending: {}, deadline: null, finished: true };
  if (finalPhase(state) && state.finalists.includes(id) && state.phase !== "highlights") return startFinal(next, ctx);
  if (!finalPhase(state) && state.phase !== "edit" && pair(state).includes(id)) return nextDuel(next, ctx, state.position + 1);
  return settle({ ...next, finalists: next.finalists.filter((p) => p !== id) }, ctx);
}
function candidate(state: FaceState, id: PlayerId) { return { id, portrait: state.portraits[id] ?? { kind: "avatar" as const, avatar: state.avatars[id] ?? "star" } }; }
export function hostView(state: FaceState): FaceHostView {
  const showDuel = voting(state) || state.phase === "reveal" || state.phase === "final-reveal";
  return { phase: state.phase, challenge: finalPhase(state) ? state.twist : state.challenge, doneIds: required(state).filter((id) => done(state, id)), requiredCount: required(state).length,
    round: editing(state) === 1 ? 0 : round(state), roundCount: state.schedule.length + 1, finalists: state.finalists,
    candidates: showDuel ? pair(state).map((id) => candidate(state, id)) : [], highlight: state.phase === "highlights" ? best(state).slice(0, 3).map((id) => candidate(state, id)) : [],
    tally: state.phase === "reveal" || state.phase === "final-reveal" ? counts(state) : null, scores: state.scores };
}
export function playerView(state: FaceState, id: PlayerId): FacePlayerView {
  const turn = editing(state);
  const eligible = required(state).includes(id);
  const upload = state.pending[id];
  return { ...hostView(state), eligible, vote: state.votes[id] ?? null, own: turn && eligible ? {
    turn, avatar: state.avatars[id] ?? "star", portrait: turn === 2 ? state.portraits[id] ?? null : null, done: done(state, id), upload: upload ? { id: upload.uploadId, received: upload.data.length } : null,
  } : null };
}
function bot(view: FacePlayerView, rng: Rng): FaceAction | null {
  if (view.own && !view.own.done) return { type: "avatar", turn: view.own.turn };
  if (view.eligible && view.vote === null && view.candidates.length) return { type: "vote", round: view.round, pick: rng.pick(view.candidates).id };
  return null;
}
export const faceFrenzy: GameDefinition<FaceState, FaceAction, FaceHostView, FacePlayerView, BattlePromptContent> = {
  id: "face-frenzy", name: "Face Frenzy", blurb: "Stretch, scribble and decorate a portrait for a ridiculous party reaction, then vote.", minPlayers: 3, maxPlayers: 8, minutes: 8,
  contentKind: "battle-prompts", itemsNeeded: () => 2, usedContentIds: (state) => state.usedIds,
  setup, actionSchema: faceActionSchema, onAction, onDeadline, onPlayerRemoved, onPlayersChanged: settle,
  nextDeadline: (state) => state.deadline, nextAfterMs: (state) => revealing(state) ? 2500 : null,
  hostView, playerView, isOver: (state) => state.finished, scores: (state) => state.scores, bot, canReact: revealing,
};
