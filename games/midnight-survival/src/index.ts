import {
  inputMs, revealMs, isQuick, pullInDeadline, restoreDeadline, normalizeAnswer,
  type Fact, type FactContent, type GameContext, type GameDefinition, type Rng, type ViewContext,
} from "@opg/sdk";
import type { PlayerId, RoomOptions } from "@opg/protocol";
import { midnightActionSchema, type Challenge, type ChallengeKind, type MidnightAction, type MidnightHostView, type MidnightPlayerView, type MidnightState, type Phase, type Question } from "./state";

export { midnightHostViewSchema, midnightPlayerViewSchema, midnightActionSchema } from "./state";
export type { MidnightAction, MidnightHostView, MidnightPlayerView, MidnightState } from "./state";

type Ctx = GameContext<FactContent>;
export const TARGET_MS = 5000;
export const TOLERANCE_MS = 900;
export const ESCAPE = 12;
const NORMAL_QUIZ = 4;
const NORMAL_FINAL = 4;
const QUICK_QUIZ = 3;
const QUICK_FINAL = 3;
const QUIZ_MS = 22_000;
const CHALLENGE_MS = 16_000;
const CLOCK_MS = 10_000;
const INTRO_MS = 6_000;
const REVEAL_MS = 7_000;
const KINDS: ChallengeKind[] = ["memory", "clock", "mandarin"];
const ORNAMENTS = ["★", "●", "◆", "▲", "❄", "✿"];

function counts(options: RoomOptions | undefined) {
  return isQuick(options) ? [QUICK_QUIZ, QUICK_FINAL] as const : [NORMAL_QUIZ, NORMAL_FINAL] as const;
}

function numbers(ids: readonly PlayerId[], initial: number): Record<PlayerId, number> {
  return Object.fromEntries(ids.map((id) => [id, initial]));
}

export function questionOf(fact: Fact, rng: Rng): Question {
  const seen = new Set([fact.answer, ...fact.alternates].map(normalizeAnswer));
  const alternatives = rng.shuffle(fact.decoys).filter((d) => {
    const key = normalizeAnswer(d);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 3);
  const options = rng.shuffle([fact.answer, ...alternatives]);
  return { id: fact.id, prompt: fact.prompt, options, correct: options.indexOf(fact.answer), source: fact.source.title };
}

export function setup(ctx: Ctx): MidnightState {
  const playerIds = ctx.players.map((p) => p.id);
  const [main, final] = counts(ctx.options);
  const questions = ctx.rng.shuffle(ctx.content.items).map((fact) => questionOf(fact, ctx.rng))
    .filter((q) => q.options.length >= 3).slice(0, main + final);
  const quizCount = Math.min(main, Math.max(0, questions.length - 1));
  const challengeOrder = ctx.rng.shuffle(KINDS);
  if (quizCount > challengeOrder.length) challengeOrder.push(challengeOrder[0] ?? "memory");
  const finished = questions.length < 2;
  return {
    phase: "intro", playerIds, questions, quizCount, index: 0, challengeOrder,
    challenge: null, answers: {}, attempts: {}, flames: numbers(playerIds, 2),
    points: numbers(playerIds, 0), positions: numbers(playerIds, 0), risk: [], passed: {},
    finished, startedAt: ctx.now, deadline: finished ? null : ctx.now + revealMs(12_000, ctx),
  };
}

function begin(state: MidnightState, phase: Phase, ms: number, ctx: Ctx): MidnightState {
  return { ...state, phase, startedAt: ctx.now, deadline: ctx.now + ms, graceRestore: undefined };
}

function resultPhase(phase: Phase): boolean {
  return phase === "quiz-result" || phase === "challenge-result" || phase === "final-result";
}

function isFinal(state: MidnightState): boolean {
  return state.index >= state.quizCount;
}

function current(state: MidnightState): Question | null {
  return state.questions[state.index] ?? null;
}

function record<T>(ids: readonly PlayerId[], compute: (id: PlayerId) => T): Record<PlayerId, T> {
  return Object.fromEntries(ids.map((id) => [id, compute(id)]));
}

function answeredRight(state: MidnightState, id: PlayerId): boolean {
  return current(state)?.correct === state.answers[id] && state.answers[id] !== undefined;
}

function revealQuestion(state: MidnightState, ctx: Ctx): MidnightState {
  const right = record(state.playerIds, (id) => answeredRight(state, id));
  const points = record(state.playerIds, (id) => (state.points[id] ?? 0) + (right[id] ? 1 : 0));
  const positions = record(state.playerIds, (id) => Math.min(ESCAPE, (state.positions[id] ?? 0) + (right[id] ? 3 : 0)));
  const risk = state.playerIds.filter((id) => !right[id]);
  if (isFinal(state)) return begin({ ...state, points, positions, risk: [] }, "final-result", revealMs(REVEAL_MS, ctx), ctx);
  return begin({ ...state, points, risk }, "quiz-result", revealMs(REVEAL_MS, ctx), ctx);
}

/** Four unique permutations, with the original only visible during the memorization beat. */
function memoryChallenge(rng: Rng): Challenge {
  const cue = rng.shuffle(ORNAMENTS).slice(0, 4);
  const variants = [cue, [cue[1], cue[0], cue[2], cue[3]], [cue[0], cue[2], cue[1], cue[3]], [cue[0], cue[1], cue[3], cue[2]]];
  const truth = cue.join(" ");
  const choices = rng.shuffle(variants.map((v) => v.join(" ")));
  return { kind: "memory", cue, choices, correct: choices.indexOf(truth) };
}

function createChallenge(state: MidnightState, rng: Rng): Challenge {
  const kind = state.challengeOrder[state.index] ?? "memory";
  if (kind === "memory") return memoryChallenge(rng);
  return { kind, cue: [], choices: [], correct: -1 };
}

function introduceChallenge(state: MidnightState, ctx: Ctx): MidnightState {
  const challenge = createChallenge(state, ctx.rng);
  return begin({ ...state, challenge, attempts: {}, passed: {} }, "challenge-intro", INTRO_MS, ctx);
}

function startChallenge(state: MidnightState, ctx: Ctx): MidnightState {
  const ms = state.challenge?.kind === "clock" ? CLOCK_MS : CHALLENGE_MS;
  return begin(state, "challenge", inputMs(ms, ctx), ctx);
}

function successOf(state: MidnightState, id: PlayerId, grabbed: number): boolean {
  const attempt = state.attempts[id];
  if (attempt === undefined) return false;
  switch (state.challenge?.kind) {
    case "memory": return attempt === state.challenge.correct;
    case "clock": return Math.abs(attempt - TARGET_MS) <= TOLERANCE_MS;
    case "mandarin": return attempt === 0 || (attempt === 1 && grabbed === 1);
    case undefined: return false;
  }
  return false;
}

function challengeBonus(state: MidnightState, id: PlayerId, passed: boolean): number {
  if (!passed) return 0;
  return state.challenge?.kind === "mandarin" && state.attempts[id] === 1 ? 3 : 1;
}

function revealChallenge(state: MidnightState, ctx: Ctx): MidnightState {
  const grabbed = state.playerIds.filter((id) => state.attempts[id] === 1).length;
  const passed = record(state.playerIds, (id) => successOf(state, id, grabbed));
  const flames = record(state.playerIds, (id) => {
    const currentFlames = state.flames[id] ?? 0;
    return state.risk.includes(id) && !passed[id] ? Math.max(0, currentFlames - 1) : currentFlames;
  });
  const points = record(state.playerIds, (id) => (state.points[id] ?? 0) + challengeBonus(state, id, Boolean(passed[id])));
  return begin({ ...state, passed, flames, points }, "challenge-result", revealMs(REVEAL_MS, ctx), ctx);
}

function advance(state: MidnightState, ctx: Ctx): MidnightState {
  const index = state.index + 1;
  const escaped = isFinal(state) && state.playerIds.some((id) => (state.positions[id] ?? 0) >= ESCAPE);
  if (index >= state.questions.length || escaped) return { ...state, finished: true, deadline: null, graceRestore: undefined };
  const enteringFinal = index === state.quizCount;
  // A lantern in the previous rounds gives a head start, but even a ghost can catch up.
  const positions = enteringFinal ? record(state.playerIds, (id) => Math.min(5, Math.floor((state.points[id] ?? 0) / 2) + (state.flames[id] ?? 0))) : state.positions;
  return begin({ ...state, index, positions, answers: {}, risk: [], challenge: null, attempts: {}, passed: {} }, index >= state.quizCount ? "final" : "quiz", inputMs(QUIZ_MS, ctx), ctx);
}

export function onDeadline(state: MidnightState, ctx: Ctx): MidnightState {
  if (state.finished) return state;
  switch (state.phase) {
    case "intro": return begin(state, "quiz", inputMs(QUIZ_MS, ctx), ctx);
    case "quiz":
    case "final": return revealQuestion(state, ctx);
    case "quiz-result": return introduceChallenge(state, ctx);
    case "challenge-intro": return startChallenge(state, ctx);
    case "challenge": return revealChallenge(state, ctx);
    case "challenge-result":
    case "final-result": return advance(state, ctx);
  }
  return state;
}

function choicePhase(phase: Phase): boolean {
  return phase === "quiz" || phase === "final";
}

function done(state: MidnightState, id: PlayerId): boolean {
  return choicePhase(state.phase) ? state.answers[id] !== undefined : state.attempts[id] !== undefined;
}

function settle(state: MidnightState, ctx: Ctx): MidnightState {
  if (state.finished || (!choicePhase(state.phase) && state.phase !== "challenge")) return state;
  if (state.playerIds.every((id) => done(state, id))) return onDeadline(state, ctx);
  const connected = state.playerIds.filter((id) => ctx.connectedIds.includes(id));
  return connected.length > 0 && connected.every((id) => done(state, id))
    ? pullInDeadline(state, ctx.now)
    : restoreDeadline(state, ctx.now);
}

function answer(state: MidnightState, id: PlayerId, pick: number, ctx: Ctx): MidnightState {
  const q = current(state);
  if (!choicePhase(state.phase) || !q || pick >= q.options.length || state.answers[id] !== undefined) return state;
  return settle({ ...state, answers: { ...state.answers, [id]: pick } }, ctx);
}

function challengeAttempt(state: MidnightState, id: PlayerId, action: Exclude<MidnightAction, { type: "answer" }>, ctx: Ctx): MidnightState {
  const c = state.challenge;
  if (state.phase !== "challenge" || !c || state.attempts[id] !== undefined) return state;
  if (c.kind === "clock") {
    if (action.type !== "tap") return state;
    return settle({ ...state, attempts: { ...state.attempts, [id]: Math.max(0, ctx.now - state.startedAt) } }, ctx);
  }
  if (action.type !== "challenge") return state;
  const count = c.kind === "memory" ? c.choices.length : 2;
  if (action.pick >= count) return state;
  return settle({ ...state, attempts: { ...state.attempts, [id]: action.pick } }, ctx);
}

export function onAction(state: MidnightState, id: PlayerId, action: MidnightAction, ctx: Ctx): MidnightState {
  if (state.finished || action.round !== state.index + 1 || !state.playerIds.includes(id)) return state;
  if (state.deadline !== null && ctx.now > state.deadline) return state;
  return action.type === "answer" ? answer(state, id, action.pick, ctx) : challengeAttempt(state, id, action, ctx);
}

export function onPlayerRemoved(state: MidnightState, id: PlayerId, ctx: Ctx): MidnightState {
  return settle({ ...state, playerIds: state.playerIds.filter((p) => p !== id), risk: state.risk.filter((p) => p !== id) }, ctx);
}

function questionView(state: MidnightState): MidnightHostView["question"] {
  const q = current(state);
  if (!q) return null;
  const revealed = state.phase === "quiz-result" || state.phase === "final-result";
  if (!revealed && !choicePhase(state.phase)) return null;
  return { prompt: q.prompt, options: q.options, correct: revealed ? q.correct : null, source: revealed ? q.source : null };
}

function visibleChallenge(state: MidnightState): MidnightHostView["challenge"] {
  const c = state.challenge;
  if (!c) return null;
  return {
    kind: c.kind,
    cue: state.phase === "challenge-intro" ? c.cue : [],
    choices: state.phase === "challenge-intro" ? [] : c.choices,
    correct: state.phase === "challenge-result" && c.kind === "memory" ? c.correct : null,
    targetMs: TARGET_MS, toleranceMs: TOLERANCE_MS,
  };
}

function successView(state: MidnightState, id: PlayerId): boolean | null {
  if (state.phase === "challenge-result") return state.passed[id] ?? false;
  if (state.phase === "quiz-result" || state.phase === "final-result") return answeredRight(state, id);
  return null;
}

export function hostView(state: MidnightState): MidnightHostView {
  return {
    phase: state.phase, round: state.index + 1, quizCount: state.quizCount,
    finalRound: isFinal(state) ? state.index - state.quizCount + 1 : 0,
    finalCount: state.questions.length - state.quizCount,
    question: questionView(state), challenge: visibleChallenge(state), startedAt: state.startedAt,
    players: state.playerIds.map((id) => ({
      id, flames: state.flames[id] ?? 0, points: state.points[id] ?? 0, position: state.positions[id] ?? 0,
      risk: state.risk.includes(id), done: done(state, id), success: successView(state, id),
    })),
  };
}

export function playerView(state: MidnightState, id: PlayerId, _ctx?: ViewContext): MidnightPlayerView {
  return { ...hostView(state), you: id, myAnswer: state.answers[id] ?? null, myAttempt: state.attempts[id] ?? null };
}

function scores(state: MidnightState): Record<PlayerId, number> {
  const tally = isFinal(state) ? state.positions : state.points;
  return record(state.playerIds, (id) => (tally[id] ?? 0) * 100);
}

function bot(view: MidnightPlayerView, rng: Rng): MidnightAction | null {
  if (choicePhase(view.phase) && view.question && view.myAnswer === null) return { type: "answer", round: view.round, pick: rng.int(view.question.options.length) };
  if (view.phase !== "challenge" || !view.challenge || view.myAttempt !== null) return null;
  if (view.challenge.kind === "clock") return { type: "tap", round: view.round };
  return { type: "challenge", round: view.round, pick: rng.int(view.challenge.kind === "memory" ? view.challenge.choices.length : 2) };
}

export const midnightSurvival: GameDefinition<MidnightState, MidnightAction, MidnightHostView, MidnightPlayerView, FactContent> = {
  id: "midnight-survival", name: "Midnight Survival",
  blurb: "Answer the cursed New Year quiz, survive three strange challenges and race the ghosts to midnight.",
  minPlayers: 3, maxPlayers: 8, minutes: 8, quickMinutes: () => 6, contentKind: "facts",
  itemsNeeded: (_players, options) => counts(options).reduce((a, b) => a + b, 0),
  usedContentIds: (state) => state.questions.map((q) => q.id),
  setup, actionSchema: midnightActionSchema, onAction, onDeadline, onPlayerRemoved,
  onPlayersChanged: settle, nextDeadline: (state) => state.deadline,
  nextAfterMs: (state) => resultPhase(state.phase) || state.phase === "intro" ? 3500 : null,
  hostView, playerView, isOver: (state) => state.finished, scores, bot,
  canReact: (state) => resultPhase(state.phase),
};
