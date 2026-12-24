import { stripJpegMetadata } from "../jpeg";
import { KITBITZ_JPEG } from "./fixtures/kitbitz-jpeg";
import { DEFAULT_ROOM_OPTIONS, type HostRoomView, type PlayerRoomView, type PlayerSummary } from "@opg/protocol";
import { createRng, type BattlePromptContent, type GameContext } from "@opg/sdk";
import { faceFrenzy, hostView, onAction, onDeadline, playerView, setup } from "../index";
import type { FaceState } from "../state";

const players: PlayerSummary[] = ["Ваня", "Наташа", "Саша", "Полина", "Серёжа"].map((name, i) => ({ id: `p${i}`, name, avatar: (["cat", "blob", "star", "robot", "toast"] as const)[i] ?? "star", connected: true, isVip: i === 0, crowns: 0, waitingForNextGame: false }));
const { id, name, blurb, minPlayers, maxPlayers, minutes } = faceFrenzy;
const ctx: GameContext<BattlePromptContent> = {
  players, connectedIds: players.map((p) => p.id), rng: createRng(31), now: 1735689600000,
  content: { kind: "battle-prompts", items: [
    { id: "face1", prompt: "", challenge: "Кто первым заметит, что ёлку нарядил кот?" },
    { id: "face2", prompt: "", challenge: "Кого поймали с последним мандарином в три часа ночи?" },
  ] },
};
const edit = setup(ctx);
const sample = stripJpegMetadata(KITBITZ_JPEG);
const vote = players.reduce((s, p) => onAction(s, p.id, p.id === "p0" && sample ? { type: "chunk", turn: 1, consent: true, uploadId: "fixture123", total: sample.length, offset: 0, data: sample } : { type: "avatar", turn: 1 }, ctx), edit);
const firstPair = vote.schedule[0] ?? ["p0", "p1"];
const juror = vote.players.find((p) => !firstPair.includes(p)) ?? "p2";
const oneVote = onAction(vote, juror, { type: "vote", round: 1, pick: firstPair[0] }, ctx);
const reveal = onDeadline(oneVote, ctx);
let final = reveal;
for (let i = 0; i < 12 && final.phase !== "final-edit"; i++) final = onDeadline(final, ctx);
const finalists = final.finalists;
const finalVote = finalists.reduce((s, who) => onAction(s, who, { type: "keep", turn: 2 }, ctx), final);
const finalJuror = finalVote.players.find((p) => !finalists.includes(p)) ?? "p2";
const finalReveal = onDeadline(onAction(finalVote, finalJuror, { type: "vote", round: finalVote.schedule.length + 1, pick: finalists[0] ?? "p0" }, ctx), ctx);
const highlights = onDeadline(finalReveal, ctx);

function base(state: FaceState) {
  return { code: "BCDF", phase: "in-game" as const, lobbyScreen: "pick" as const, players,
    vipId: "p0", locked: false, selectedGameId: id, packs: [], games: [{ id, name, blurb, minPlayers, maxPlayers, minutes, noTv: false, hasQuick: false, hasContentInLanguage: true }],
    lastResult: null, serverNow: ctx.now, sharedScreen: true, hostConnected: true, contentLanguage: "ru" as const, options: DEFAULT_ROOM_OPTIONS,
    game: { id, view: hostView(state), stage: null, deadline: state.deadline, timerStartedAt: null, canReact: state.phase.endsWith("reveal") || state.phase === "highlights" },
  };
}
function tv(state: FaceState, label: string) {
  const view = hostView(state); const room: HostRoomView = { ...base(state), role: "host" }; return { label, surface: "host" as const, view, room };
}
function phone(state: FaceState, who: string, label: string) {
  const view = playerView(state, who); const b = base(state); const room: PlayerRoomView = { ...b, role: "player", you: who, game: { ...b.game, view } }; return { label, surface: "phone" as const, view, room };
}

export const faceFrenzyPreviews = [
  tv(edit, "TV: studio"), phone(edit, "p0", "Phone: distort"),
  { ...phone(edit, "p0", "Phone: paint"), steps: [{ press: "[data-face-mode='paint']" }] },
  { ...phone(edit, "p0", "Phone: stickers"), steps: [{ press: "[data-face-mode='sticker']" }] },
  phone(onAction(edit, "p0", { type: "avatar", turn: 1 }, ctx), "p0", "Phone: submitted"),
  tv(vote, "TV: duel"), phone(vote, juror, "Phone: vote"), phone(vote, firstPair[0], "Phone: contestant"),
  phone(oneVote, juror, "Phone: vote accepted"), tv(reveal, "TV: reveal"), phone(reveal, juror, "Phone: reveal"),
  tv(final, "TV: final retouch"), phone(final, finalists[0] ?? "p0", "Phone: final retouch"), phone(final, finalJuror, "Phone: wait final"),
  tv(finalVote, "TV: final vote"), phone(finalVote, finalJuror, "Phone: final vote"), tv(finalReveal, "TV: final reveal"), phone(finalReveal, finalJuror, "Phone: final reveal"),
  tv(highlights, "TV: highlights"), phone(highlights, finalJuror, "Phone: highlights"),
  tv(onAction(edit, "p0", { type: "avatar", turn: 1 }, ctx), "TV: portrait ready"),
  tv(onDeadline(vote, ctx), "TV: no votes"),
  tv(onDeadline(onAction(oneVote, vote.players.find((p) => p !== juror && !firstPair.includes(p)) ?? "p2", { type: "vote", round: 1, pick: firstPair[1] }, ctx), ctx), "TV: tie"),
];
