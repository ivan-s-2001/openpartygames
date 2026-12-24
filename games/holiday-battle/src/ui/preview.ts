import { DEFAULT_ROOM_OPTIONS, type HostRoomView, type PlayerRoomView, type PlayerSummary } from "@opg/protocol";
import { createRng, type BattlePromptContent, type GameContext } from "@opg/sdk";
import { holidayBattle, onAction, onDeadline, setup, hostView, playerView, requiredValue } from "../index";
import type { BattleState } from "../state";

const players: PlayerSummary[] = ["Ваня", "Наташа", "Саша", "Полина", "Серёжа"].map((name, i) => ({
  id: `p${i}`, name, avatar: "star", connected: true, isVip: i === 0, crowns: 0, waitingForNextGame: false,
}));
const { id, name, blurb, minPlayers, maxPlayers, minutes } = holidayBattle;
const ctx: GameContext<BattlePromptContent> = {
  players, connectedIds: players.map((p) => p.id), rng: createRng(17), now: 1735689600000,
  content: {
    kind: "battle-prompts",
    items: ["снеговик с тревожным взглядом", "ель-инфлюенсер", "мандарин-телохранитель", "гусь в носках", "пельмень с кредитом"].map((prompt, i) => ({
      id: `preview-${i}`, prompt, challenge: "Кто спасёт оливье от кота, пока все смотрят куранты?",
    })),
  },
};
const draw = setup(ctx);
let pitch = draw;
for (const player of players) {
  pitch = onAction(pitch, player.id, { type: "stroke", revision: 0, stroke: { c: 1, d: 220, g: 0, p: [150, 150, 700, 0, 0, 700, -700, 0, 0, -700] } }, ctx);
  pitch = onAction(pitch, player.id, { type: "done", revision: 1, name: requiredValue(pitch.characters[player.id]).prompt.prompt }, ctx);
}
const duel = requiredValue(pitch.schedule[0]);
let vote = pitch;
for (const playerId of duel.pair) vote = onAction(vote, playerId, { type: "pitch", round: duel.number, text: "Сделаю вид, что я ёлка. Кот побежит за гирляндой, а я спрячу салат." }, ctx);
let reveal = vote;
for (const judgePlayer of players.filter((player) => !duel.pair.includes(player.id))) reveal = onAction(reveal, judgePlayer.id, { type: "vote", round: duel.number, pick: duel.pair[0] }, ctx);
if (reveal.phase !== "reveal") reveal = onDeadline(reveal, ctx);

function roomBase(state: BattleState) {
  return {
    code: "BCDF", phase: "in-game" as const, lobbyScreen: "pick" as const,
    players, vipId: requiredValue(players[0]).id, locked: false, selectedGameId: id,
    packs: [], games: [{ id, name, blurb, minPlayers, maxPlayers, minutes, noTv: true, hasQuick: false, hasContentInLanguage: true }],
    lastResult: null, serverNow: ctx.now, sharedScreen: true, hostConnected: true,
    contentLanguage: "ru" as const, options: DEFAULT_ROOM_OPTIONS,
    game: { id, view: hostView(state), stage: null, canReact: state.phase === "reveal", deadline: state.deadline, timerStartedAt: null },
  };
}

function tv(state: BattleState, label: string) {
  const view = hostView(state);
  const room: HostRoomView = { ...roomBase(state), role: "host" };
  return { label, surface: "host" as const, view, room };
}

function phone(state: BattleState, who: string, label: string, noTv = false) {
  const view = playerView(state, who);
  const base = roomBase(state);
  const room: PlayerRoomView = { ...base, sharedScreen: !noTv, role: "player", you: who, game: { ...base.game, view, stage: noTv ? hostView(state) : null } };
  return { label, surface: "phone" as const, view, room };
}

// User input is allowed to be a single long word. The maximum-length names and pitches
// are deliberately hostile to layout, rather than a gallery that only shows short examples.
const worst: BattleState = {
  ...reveal,
  characters: Object.fromEntries(Object.entries(reveal.characters).map(([playerId, character]) => [
    playerId, { ...character, name: "ДлиннодлинноеИмячудика".repeat(3).slice(0, 48) },
  ])),
  pitches: Object.fromEntries(duel.pair.map((playerId) => [playerId, "Сверхновогодняясуперсила".repeat(7).slice(0, 140)])),
  schedule: reveal.schedule.map((item) => ({
    ...item, challenge: "Кто убедительнее всего объяснит соседям, зачем в подъезде внезапно завелись танцующие мандарины?",
  })),
};
const judge = requiredValue(players.find((p) => !duel.pair.includes(p.id))).id;
const drawDone = onAction(draw, judge, { type: "done", revision: 0, name: "Пельмень" }, ctx);
const pitchDone = onAction(pitch, duel.pair[0], { type: "pitch", round: duel.number, text: "Сделаю вид, что я ёлка." }, ctx);
const voteDone = onAction(vote, judge, { type: "vote", round: duel.number, pick: duel.pair[0] }, ctx);
const voteWithoutPitches = onDeadline(pitch, ctx);
const noVotes = onDeadline(vote, ctx);
const secondJudge = requiredValue(players.filter((p) => !duel.pair.includes(p.id))[1]).id;
const tie = onDeadline(onAction(voteDone, secondJudge, { type: "vote", round: duel.number, pick: duel.pair[1] }, ctx), ctx);

function crowdedRoster() {
  const crowdedPlayers: PlayerSummary[] = Array.from({ length: 8 }, (_, i) => ({
    ...requiredValue(players[0]), id: `p${i}`, name: `СуперЧудик${i + 1}`, isVip: i === 0,
  }));
  const view = { ...hostView(draw), playerCount: 8, doneIds: crowdedPlayers.slice(0, 5).map((player) => player.id) };
  const base = roomBase(draw);
  const room: HostRoomView = { ...base, role: "host", players: crowdedPlayers, game: { ...base.game, view } };
  return { label: "TV: eight players, long names and mixed readiness", surface: "host" as const, view, room };
}

export const holidayBattlePreviews = [
  tv(draw, "TV: Create your hero"), phone(draw, judge, "Phone: Draw"),
  tv(pitch, "TV: pitch"), phone(pitch, duel.pair[0], "Phone: pitch"), phone(pitch, judge, "Phone: jury waiting"),
  tv(vote, "TV: vote"), phone(vote, judge, "Phone: vote"), phone(vote, duel.pair[0], "Phone: contender waiting"),
  tv(reveal, "TV: reveal"), phone(reveal, judge, "Phone: reveal"),
  phone(drawDone, judge, "Phone: hero submitted"), phone(pitchDone, duel.pair[0], "Phone: pitch submitted"),
  phone(voteDone, judge, "Phone: vote submitted"), tv(voteWithoutPitches, "TV: missed pitches"),
  tv(noVotes, "TV: no votes"), tv(tie, "TV: tie"),
  phone(draw, judge, "Phone (no-TV): draw", true), phone(pitch, duel.pair[0], "Phone (no-TV): pitch", true),
  phone(vote, judge, "Phone (no-TV): vote", true), phone(reveal, judge, "Phone (no-TV): reveal", true),
  tv(worst, "TV: worst case, maximum length hero names and pitches"),
  phone(worst, judge, "Phone: worst case, maximum length hero names and pitches"),
  crowdedRoster(),
];
