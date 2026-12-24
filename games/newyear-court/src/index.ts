import { inputMs, revealMs, type BattlePromptContent, type GameContext, type GameDefinition, type Rng } from "@opg/sdk";
import type { PlayerId } from "@opg/protocol";
import { courtActionSchema, type CourtAction, type CourtHostView, type CourtPlayerView, type CourtState, type Pair, type Replacement } from "./state";
export { courtActionSchema, courtHostViewSchema, courtPlayerViewSchema } from "./state";
export type { CourtAction, CourtHostView, CourtPlayerView, CourtState } from "./state";

type Ctx = GameContext<BattlePromptContent>;
const CLAIM_MS = 26_000;
const DEBATE_MS = 35_000;
const TWIST_MS = 25_000;
// The hub's party pace pauses after reveal; normal pace retains a short ceremony.
const REVEAL_MS = 15_000;
const POINTS = 100;
const FIRST_FALLBACK = "Оливье обязано получить собственный паспорт";
const FALLBACKS = [
  FIRST_FALLBACK, "Мандаринам надо платить за аренду стола",
  "После полуночи все тосты должны быть в стихах", "Ёлка имеет право выбирать гостей",
  "Праздничный холодильник должен работать по расписанию", "Снеговики должны получить отпуск летом",
  "Дед Мороз обязан проходить собеседование", "На новогоднем столе нужен отдельный трон для шубы",
];
const FALLBACK_WORDS = ["пельмень", "самовар", "мандарин", "табуретка", "снеговик"];
function pairOf(s: CourtState): Pair | null { return s.schedule[s.position] ?? null; }
function isSpeaker(s: CourtState, id: PlayerId): boolean { const p = pairOf(s); return p !== null && (p.left === id || p.right === id); }
function juryOf(s: CourtState): PlayerId[] { return s.playerIds.filter(id => !isSpeaker(s, id)); }
function clean(text: string): string { return text.trim().replace(/\s+/gu, " "); }
function tokens(text: string): RegExpMatchArray[] { return [...text.matchAll(/[\p{L}\p{N}]+(?:[-‑][\p{L}\p{N}]+)*/gu)]; }
export function wordsOf(text: string): string[] { return tokens(text).map(m => m[0]); }
export function wordChoices(text:string){return tokens(text).map((match,index)=>({word:match[0],offset:match.index,index}));}
export function replaceWord(text: string, value: Replacement): string | null {
  const match = tokens(text)[value.index];
  const word = clean(value.word);
  if (!match || match.index === undefined || !/^[\p{L}\p{N}]+(?:[-‑][\p{L}\p{N}]+)*$/u.test(word) || word.length > 28 || word.toLocaleLowerCase("ru") === match[0].toLocaleLowerCase("ru")) return null;
  return text.slice(0, match.index) + word + text.slice(match.index + match[0].length);
}
export function setup(ctx: Ctx): CourtState {
  const ids = ctx.players.map(p => p.id);
  const ring = ctx.rng.shuffle(ids);
  const fallback = ctx.rng.shuffle(FALLBACKS);
  const schedule: Pair[] = ring.flatMap((id, i) => {
    const next = ring[(i + 1) % ring.length];
    const statement = fallback[i];
    return next === undefined || statement === undefined || ring.length < 3 ? [] : [{ number: i + 1, left: id, right: next, fallback: statement }];
  });
  return { phase: "claim", playerIds: ids, schedule, position: 0, claims: {}, replacements: {}, claim: null, modified: null, selectedReplacement: null, claimBy: null, twistBy: null, leans: {}, first: {}, scores: Object.fromEntries(ids.map(id => [id, 0])), earned: null, deadline: schedule.length ? ctx.now + inputMs(CLAIM_MS, ctx) : null, finished: !schedule.length };
}
function startPair(s: CourtState, ctx: Ctx): CourtState {
  let position = s.position + 1;
  while (position < s.schedule.length) {
    const p = s.schedule[position];
    if (p && s.playerIds.includes(p.left) && s.playerIds.includes(p.right)) break;
    position++;
  }
  if (position >= s.schedule.length) return { ...s, finished: true, deadline: null };
  return { ...s, position, phase: "claim", claims: {}, replacements: {}, claim: null, modified: null, selectedReplacement: null, claimBy: null, twistBy: null, leans: {}, first: {}, earned: null, deadline: ctx.now + inputMs(CLAIM_MS, ctx) };
}
function chooseClaim(s: CourtState, ctx: Ctx): CourtState {
  const proposals = juryOf(s).flatMap(id => s.claims[id] ? [{ id, text: s.claims[id] }] : []);
  const picked = proposals.length ? ctx.rng.pick(proposals) : null;
  return { ...s, phase: "debate1", claim: picked?.text ?? pairOf(s)?.fallback ?? FIRST_FALLBACK, claimBy: picked?.id ?? null, leans: {}, deadline: ctx.now + inputMs(DEBATE_MS, ctx) };
}
function fallbackTwist(claim: string): Replacement {
  const word = FALLBACK_WORDS.find(candidate => replaceWord(claim, { index: 0, word: candidate }) !== null);
  return { index: 0, word: word ?? "конфетти" };
}
function twistCandidate(s: CourtState, id: PlayerId, claim: string) {
  const r = s.replacements[id];
  if (!r) return [];
  const changed = replaceWord(claim, r);
  return changed === null ? [] : [{ id, r, changed }];
}
function chooseTwist(s: CourtState, ctx: Ctx): CourtState {
  const claim = s.claim ?? FIRST_FALLBACK;
  const candidates = juryOf(s).flatMap(id => twistCandidate(s, id, claim));
  const chosen = candidates.length ? ctx.rng.pick(candidates) : null;
  const r = chosen?.r ?? fallbackTwist(claim);
  const modified = chosen?.changed ?? replaceWord(claim, r) ?? claim;
  return { ...s, phase: "debate2", modified, selectedReplacement: r, twistBy: chosen?.id ?? null, leans: {}, deadline: ctx.now + inputMs(DEBATE_MS, ctx) };
}
function result(s: CourtState, ctx: Ctx): CourtState {
  const pair = pairOf(s);
  if (!pair) return { ...s, finished: true, deadline: null };
  const earned = { left: 0, right: 0 };
  for (const id of juryOf(s)) {
    for (const value of [s.first[id] ?? 0, s.leans[id] ?? 0]) {
      if (value < 0) earned.left += Math.abs(value) * POINTS;
      if (value > 0) earned.right += value * POINTS;
    }
  }
  return { ...s, phase: "reveal", earned, scores: { ...s.scores, [pair.left]: (s.scores[pair.left] ?? 0) + earned.left, [pair.right]: (s.scores[pair.right] ?? 0) + earned.right }, deadline: ctx.now + revealMs(REVEAL_MS, ctx) };
}
export function onDeadline(s: CourtState, ctx: Ctx): CourtState {
  if (s.finished) return s;
  switch (s.phase) {
    case "claim": return chooseClaim(s, ctx);
    case "debate1": return { ...s, phase: "twist", first: { ...s.leans }, deadline: ctx.now + inputMs(TWIST_MS, ctx) };
    case "twist": return chooseTwist(s, ctx);
    case "debate2": return result(s, ctx);
    case "reveal": return startPair(s, ctx);
  }
  return s;
}
function settle(s: CourtState, ctx: Ctx): CourtState {
  if (s.phase !== "claim" && s.phase !== "twist") return s;
  const ready = juryOf(s).every(id => s.phase === "claim" ? s.claims[id] !== undefined : s.replacements[id] !== undefined);
  return ready ? onDeadline(s, ctx) : s;
}
function submitClaim(s: CourtState, id: PlayerId, text: string, ctx: Ctx): CourtState {
  if (s.phase !== "claim" || s.claims[id] !== undefined) return s;
  const value = clean(text);
  if (value.length < 5 || value.length > 100 || wordsOf(value).length < 2) return s;
  return settle({ ...s, claims: { ...s.claims, [id]: value } }, ctx);
}
function submitTwist(s: CourtState, id: PlayerId, a: Replacement, ctx: Ctx): CourtState {
  if (s.phase !== "twist" || s.claim === null || s.replacements[id] !== undefined || replaceWord(s.claim, a) === null) return s;
  return settle({ ...s, replacements: { ...s.replacements, [id]: { index: a.index, word: clean(a.word) } } }, ctx);
}
function submitLean(s: CourtState, id: PlayerId, a: Extract<CourtAction,{type:"lean"}>): CourtState {
  if (s.phase !== a.phase || !Number.isInteger(a.value) || a.value < -2 || a.value > 2 || s.leans[id] === a.value) return s;
  return { ...s, leans: { ...s.leans, [id]: a.value } };
}
function validAction(s:CourtState,id:PlayerId,a:CourtAction):boolean {return !s.finished && s.playerIds.includes(id) && pairOf(s)?.number===a.round;}
export function onAction(s: CourtState, id: PlayerId, a: CourtAction, ctx: Ctx): CourtState {
  if (!validAction(s,id,a)) return s;
  if (a.type === "next") return s.phase === "reveal" && ctx.vipId === id ? startPair(s, ctx) : s;
  if (!juryOf(s).includes(id)) return s;
  switch(a.type){
    case "claim": return submitClaim(s,id,a.text,ctx);
    case "twist": return submitTwist(s,id,a,ctx);
    case "lean": return submitLean(s,id,a);
  }
  return s;
}
function without<T>(r: Record<PlayerId, T>, id: PlayerId) { const out = { ...r }; delete out[id]; return out; }
export function onPlayerRemoved(s: CourtState, id: PlayerId, ctx: Ctx): CourtState {
  const next = { ...s, playerIds: s.playerIds.filter(p => p !== id), scores: without(s.scores,id), claims: without(s.claims,id), replacements: without(s.replacements,id), leans: without(s.leans,id), first: without(s.first,id) };
  if (next.playerIds.length < 3) return { ...next, finished: true, deadline: null };
  if (s.phase !== "reveal" && isSpeaker(s,id)) return startPair(next,ctx);
  return settle(next,ctx);
}
function doneIds(s:CourtState):PlayerId[]{
  if(s.phase==="claim")return Object.keys(s.claims);
  if(s.phase==="twist")return Object.keys(s.replacements);
  return [];
}
function roleOf(s:CourtState,id:PlayerId):CourtPlayerView["role"]{
  const p=pairOf(s);
  if(p?.left===id)return "left";
  if(p?.right===id)return "right";
  return s.playerIds.includes(id)?"jury":"observer";
}
export function hostView(s: CourtState): CourtHostView {
  const p = pairOf(s); const reveal = s.phase === "reveal";
  return { phase: s.phase, pair: p ? { number:p.number, left:p.left,right:p.right } : null, roundCount:s.schedule.length, jury:juryOf(s), doneIds:doneIds(s), claim:s.claim, modified:s.modified, words:s.claim?wordsOf(s.claim):[], leans:s.leans, first:reveal ? s.first : null, scores:s.scores, earned:reveal?s.earned:null, claimBy:reveal?s.claimBy:null, twistBy:reveal?s.twistBy:null, selectedReplacement:s.selectedReplacement };
}
export function playerView(s: CourtState, id: PlayerId): CourtPlayerView {
  const role=roleOf(s,id);
  // The host's and players' live leaning values are intentionally public; unpublished
  // claims and twists are never in the shared view (only the owner's own submission).
  return { ...hostView(s), role, myClaim:s.claims[id]??null,myTwist:s.replacements[id]??null,myLean:s.leans[id]??0 };
}
function botTwist(view:CourtPlayerView,round:number):CourtAction|null{
  const claim=view.claim;
  if(view.myTwist!==null||claim===null)return null;
  const word=FALLBACK_WORDS.find(w=>replaceWord(claim,{index:0,word:w})!==null);
  return word?{type:"twist",round,index:0,word}:null;
}
function bot(view: CourtPlayerView,rng:Rng): CourtAction|null {
  const p=view.pair;if(!p||view.role!=="jury")return null;
  if(view.phase==="claim"&&!view.myClaim)return { type:"claim",round:p.number,text:rng.pick(FALLBACKS) };
  if(view.phase==="twist")return botTwist(view,p.number);
  if((view.phase==="debate1"||view.phase==="debate2")&&view.myLean===0)return {type:"lean",phase:view.phase,round:p.number,value:rng.pick([-2,-1,1,2])};
  return null;
}
export const newyearCourt: GameDefinition<CourtState,CourtAction,CourtHostView,CourtPlayerView,BattlePromptContent>={ id:"newyear-court",name:"Новогодний суд",blurb:"Два оратора защищают абсурдное утверждение. Присяжные меняют одно слово — и весь спор переворачивается.",minPlayers:3,maxPlayers:8,minutes:11,contentKind:"battle-prompts",itemsNeeded:()=>1,setup,actionSchema:courtActionSchema,onAction,onDeadline,onPlayerRemoved,onPlayersChanged:settle,nextDeadline:s=>s.deadline,nextAfterMs:s=>s.phase==="reveal"?0:null,hostView,playerView,isOver:s=>s.finished,scores:s=>s.scores,bot,canReact:s=>s.phase==="reveal",noTv:false };
