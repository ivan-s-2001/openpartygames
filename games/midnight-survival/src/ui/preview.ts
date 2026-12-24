import { DEFAULT_ROOM_OPTIONS, type HostRoomView, type PlayerRoomView, type PlayerSummary } from "@opg/protocol";
import { createRng, type FactContent, type GameContext } from "@opg/sdk";
import { midnightSurvival, onAction, onDeadline, setup, hostView, playerView } from "../index";
import { ROOM_KINDS, type RoomKind } from "../rooms";
import type { MidnightState } from "../state";

const players: PlayerSummary[] = ["Ваня", "Наташа", "Саша", "Полина", "Серёжа", "Гирлянда", "Огонёк", "Снегурочка"].map((name, i) => ({
  id: `p${i}`, name, avatar: (["ghost","star","cat","robot","bean","toast","mushroom","sun"] as const)[i]??"ghost", connected: true, isVip: i === 0, crowns: 0, waitingForNextGame: false,
}));
const FIVE = players.slice(0, 5);
const { id, name, blurb, minPlayers, maxPlayers, minutes } = midnightSurvival;
const FACT = {
  id: "test", prompt: "Если верить «Иронии судьбы», самый быстрый способ попасть на Новый год в чужой город — сходить с друзьями в ____.",
  answer: "баню", decoys: ["ресторан", "театр", "магазин"], alternates: [],
  source: { title: "Мосфильм: «Ирония судьбы»", url: "https://www.mosfilm.ru/" },
};
const ctx: GameContext<FactContent> = {
  players: FIVE, connectedIds: FIVE.map((p) => p.id), rng: createRng(7), now: 1735689600000,
  content: { kind: "facts", items: Array.from({ length: 12 }, (_, i) => ({ ...FACT, id: `fact-${i}` })) },
};
const baseSetup=setup(ctx);
const intro: MidnightState = { ...baseSetup, challengeOrder: ["memory", "clock", "mandarin", ...ROOM_KINDS] };
const quiz = onDeadline(intro, ctx);
const quizLocked = onAction(quiz, "p0", { type: "answer", round: 1, pick: 0 }, ctx);
const mixedQuiz = onAction(quizLocked, "p1", { type: "answer", round: 1, pick: quiz.questions[0]?.correct ?? 0 }, ctx);
const quizResult = onDeadline(mixedQuiz, ctx);
const memoryIntro = onDeadline(quizResult, ctx);
const memory = onDeadline(memoryIntro, ctx);
const memoryLocked = onAction(memory, "p0", { type: "challenge", round: 1, pick: 0 }, ctx);
const memoryResult = onDeadline(memoryLocked, ctx);
const clockIntro = onDeadline({ ...quizResult, index: 1 }, ctx);
const clock = onDeadline(clockIntro, ctx);
const clockLocked = onAction(clock, "p0", { type: "tap", round: 2 }, { ...ctx, now: ctx.now + 5040 });
const clockResult = onDeadline(clockLocked, { ...ctx, now: ctx.now + 10_000 });
const mandarinIntro = onDeadline({ ...quizResult, index: 2 }, ctx);
const mandarin = onDeadline(mandarinIntro, ctx);
const mandarinLocked = onAction(mandarin, "p0", { type: "challenge", round: 3, pick: 1 }, ctx);
const mandarinResult = onDeadline(mandarinLocked, ctx);
const final = onDeadline({ ...memoryResult, index: intro.quizCount - 1, flames: { ...memoryResult.flames, p0: 0 }, points: { ...memoryResult.points, p0: 1, p1: 6, p2: 3 } }, ctx);
const finalLocked = onAction(final, "p0", { type: "final-answer", round: intro.quizCount+1, picks: [0] }, ctx);
const finalResult = onDeadline(finalLocked, ctx);
const worst = { ...quiz, playerIds: players.map((p) => p.id), flames: Object.fromEntries(players.map((p) => [p.id, 2])) };
const worstFinal = { ...finalResult, playerIds: players.map((p) => p.id), positions: Object.fromEntries(players.map((p, i) => [p.id, i + 1])) };

function roomBase(state: MidnightState, group: PlayerSummary[]) {
  return {
    code: "BCDF", phase: "in-game" as const, lobbyScreen: "pick" as const, players: group, vipId: "p0",
    locked: false, selectedGameId: id, packs: [], games: [{ id, name, blurb, minPlayers, maxPlayers, minutes, noTv: false, hasQuick: true, hasContentInLanguage: true }],
    lastResult: null, serverNow: ctx.now, sharedScreen: true, hostConnected: true, contentLanguage: "ru" as const,
    options: { ...DEFAULT_ROOM_OPTIONS, pace: "party" as const }, game: { id, view: hostView(state), stage: null, canReact: midnightSurvival.canReact?.(state) ?? false, deadline: state.phase.endsWith("result") ? null : state.deadline, timerStartedAt: null, nextAt: state.phase.endsWith("result") ? ctx.now : null },
  };
}

function tv(state: MidnightState, label: string, group = FIVE) {
  const view = hostView(state);
  const room: HostRoomView = { ...roomBase(state, group), role: "host" };
  return { label, surface: "host" as const, view, room };
}

function phone(state: MidnightState, who: string, label: string) {
  const view = playerView(state, who);
  const base = roomBase(state, FIVE);
  const room: PlayerRoomView = { ...base, role: "player", you: who, game: { ...base.game, view } };
  return { label, surface: "phone" as const, view, room };
}

const roomPreviews=ROOM_KINDS.flatMap((kind:RoomKind)=>{
 const start=onDeadline({...quizResult,challengeOrder:[kind]},ctx);
 const play=onDeadline(start,ctx);
 let acted=play;
 for(const [i,p] of FIVE.entries()){
  if(acted.phase!=="challenge")break;
  const action=kind==="gifts"?{type:"room-submit" as const,round:1,values:[i]}:midnightSurvival.bot?.(playerView(acted,p.id),createRng(i+10));
  if(action)acted=onAction(acted,p.id,action,{...ctx,now:kind==="roasted"?acted.startedAt+5000:acted.startedAt});
 }
 const result=acted.phase==="challenge-result"?acted:onDeadline(acted,ctx);
 return [tv(start,"TV: "+kind+" intro"),tv(play,"TV: "+kind+" game"),phone(play,"p0","Phone: "+kind+" guest"),phone(play,"p1","Phone: "+kind+" other role"),tv(result,"TV: "+kind+" result"),phone(result,"p0","Phone: "+kind+" verdict")];
});
export const midnightSurvivalPreviews = [
  ...roomPreviews,
  tv(intro, "TV: midnight introduction"), phone(intro, "p0", "Phone: midnight introduction"),
  tv(quiz, "TV: midnight quiz"), phone(quiz, "p0", "Phone: midnight quiz"),
  phone(quizLocked, "p0", "Phone: answer locked"), tv(quizLocked, "TV: one player ready"),
  tv(quizResult, "TV: quiz result"), phone(quizResult, "p2", "Phone: quiz risk"), phone(quizResult, "p1", "Phone: quiz safe"),
  tv(memoryIntro, "TV: memorize ornaments"), phone(memoryIntro, "p0", "Phone: memorize ornaments"),
  tv(memory, "TV: memory trial"), phone(memory, "p0", "Phone: memory trial"),
  phone(memoryLocked, "p0", "Phone: trial locked"),
  tv(memoryResult, "TV: memory verdict"), phone(memoryResult, "p0", "Phone: memory verdict"),
  tv(clockIntro, "TV: blind chimes introduction"), phone(clockIntro, "p0", "Phone: blind chimes introduction"),
  tv(clock, "TV: blind chimes"), phone(clock, "p0", "Phone: tap at five seconds"),
  phone(clockLocked, "p0", "Phone: chimes locked"),
  tv(clockResult, "TV: chimes verdict"), phone(clockResult, "p0", "Phone: chimes verdict"),
  tv(mandarinIntro, "TV: last mandarin introduction"), phone(mandarinIntro, "p0", "Phone: last mandarin introduction"),
  tv(mandarin, "TV: last mandarin"), phone(mandarin, "p0", "Phone: grab or share"),
  tv(mandarinResult, "TV: mandarin verdict"), phone(mandarinResult, "p0", "Phone: mandarin verdict"),
  tv(final, "TV: escape race"), phone(final, "p0", "Phone: ghost escape race"),
  tv(finalResult, "TV: escape race result"), phone(finalResult, "p0", "Phone: ghost result"),
  tv(worst, "TV: worst case, 8 players and long quiz", players), tv(worstFinal, "TV: worst case, 8 racers", players),
];
