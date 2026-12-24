import { isQuick, inputMs, type BattlePromptContent, type GameContext, type GameDefinition, type Rng } from "@opg/sdk";
import { decks } from "./content";
import { actionSchema, type Action, type State, type Member, type Card, type Team, type HostView, type PlayerView } from "./state";
export { mandarinHostViewSchema, mandarinPlayerViewSchema } from "./state";
type Ctx=GameContext<BattlePromptContent>;
const ROUND_MS=45_000;
const WAIT_MS=120_000;
const PER_PLAYER=4;
const getMember=(s:State,id:string)=>s.members.find(m=>m.id===id);
const started=(card:Card|undefined,now:number)=>card&&card.startedAt===null?{...card,startedAt:now}:card;
function activate(m:Member,now:number):Member {
  const first=started(m.queue[0],now);
  return first===undefined||first===m.queue[0]?m:{...m,queue:[first,...m.queue.slice(1)]};
}
export function normalized(s:State):[number,number]{
  return ([0,1] as const).map(t=>Math.round(s.members.filter(m=>m.team===t).reduce((n,m)=>n+m.points,0)/Math.max(1,s.initialSizes[t]))) as [number,number];
}
export function setup(ctx:Ctx):State {
  const ids = ctx.rng.shuffle(ctx.players.map(p=>p.id));
  const members:Member[]=ids.map((id,i)=>({id,team:(i%2) as Team,points:0,right:0,wrong:0,sent:0,queue:[]}));
  return {phase:"intro",round:0,rounds:isQuick(ctx.options)?2:3,deadline:ctx.now+WAIT_MS,finished:false,members,
    initialSizes:[members.filter(m=>m.team===0).length,members.filter(m=>m.team===1).length],roundStart:[0,0],event:null};
}
function beginRound(s:State,ctx:Ctx):State {
  const round=s.round+1;
  if(round>s.rounds) return {...s,finished:true,deadline:null};
  const cards=ctx.rng.shuffle(decks[round-1]??[]);
  const members=s.members.map((m,i)=>{
    const queue=cards.slice(i*PER_PLAYER,(i+1)*PER_PLAYER).map((c,j):Card=>({
      id:`${round}-${i}-${j}`,text:[...c.text],correct:c.correct,rev:0,startedAt:null,sentFrom:null,
    }));
    return activate({...m,queue},ctx.now);
  });
  return {...s,phase:"play",round,members,deadline:ctx.now+inputMs(ROUND_MS,ctx),roundStart:normalized(s),event:null};
}
function endRound(s:State,ctx:Ctx):State {
  return {...s,phase:"result",deadline:ctx.now+9_000};
}
export function onDeadline(s:State,ctx:Ctx):State {
  if(s.finished)return s;
  return s.phase==="play"?endRound(s,ctx):beginRound(s,ctx);
}
function settle(s:State,ctx:Ctx):State {
  return s.members.every(m=>m.queue.length===0)?endRound(s,ctx):s;
}
function replace(s:State,...members:Member[]):State{
  return {...s,members:s.members.map(m=>members.find(a=>a.id===m.id)??m)};
}
function sort(s:State,m:Member,card:Card,pick:number,ctx:Ctx):State {
  const correct=pick===card.correct;
  const speed=Math.max(0,Math.min(50,50-Math.floor((ctx.now-(card.startedAt??ctx.now))/300)));
  const points=correct?100+speed:0;
  let next=replace(s,activate({...m,queue:m.queue.slice(1),points:m.points+points,right:m.right+Number(correct),wrong:m.wrong+Number(!correct)},ctx.now));
  const sender=card.sentFrom===null?undefined:getMember(next,card.sentFrom);
  if(!correct&&sender&&sender.team!==m.team){
    next=replace(next,{...sender,points:sender.points+30});
  }
  return settle({...next,event:{id:m.id,kind:correct?"right":"wrong",points,target:null,rev:(s.event?.rev??0)+1}},ctx);
}
function pass(s:State,m:Member,card:Card,targetId:string,ctx:Ctx):State {
  const target=getMember(s,targetId);
  if(!target||target.id===m.id||card.rev!==0||!ctx.connectedIds.includes(target.id))return s;
  // A transfer is final: no loops, no answer leakage, and a duplicate packet cannot pass the next card.
  const transferred={...card,rev:1,sentFrom:m.id};
  // Keep the receiver's current card stable; the new card arrives directly after it.
  const queue=target.queue.length?[target.queue[0]!,transferred,...target.queue.slice(1)]:[transferred];
  const next=replace(s,activate({...m,queue:m.queue.slice(1),sent:m.sent+1},ctx.now),activate({...target,queue},ctx.now));
  return settle({...next,event:{id:m.id,kind:"pass",points:0,target:target.id,rev:(s.event?.rev??0)+1}},ctx);
}
export function onAction(s:State,id:string,a:Action,ctx:Ctx):State {
  if(s.finished||a.round!==s.round)return s;
  if(a.type==="next")return ctx.vipId===id&&s.phase!=="play"?onDeadline(s,ctx):s;
  if(s.phase!=="play"||(s.deadline!==null&&ctx.now>=s.deadline))return s;
  const m=getMember(s,id), card=m?.queue[0];
  if(!m||!card||card.id!==a.id||card.rev!==a.rev)return s;
  return a.type==="sort"?sort(s,m,card,a.pick,ctx):pass(s,m,card,a.target,ctx);
}
export function onPlayerRemoved(s:State,id:string,ctx:Ctx):State {
  const removed=getMember(s,id);
  if(!removed)return s;
  // Preserve already-earned team points via a non-playing ledger transfer.
  const allies=s.members.filter(m=>m.id!==id&&m.team===removed.team);
  if(!allies.length)return {...s,finished:true,deadline:null,members:s.members.filter(m=>m.id!==id)};
  const ally=allies[0]!;
  // Reassign remaining cards to a teammate, keeping both hands' active card stable.
  const updated=activate({...ally,points:ally.points+removed.points,right:ally.right+removed.right,wrong:ally.wrong+removed.wrong,queue:[...ally.queue,...removed.queue]},ctx.now);
  const next=replace({...s,members:s.members.filter(m=>m.id!==id)},updated);
  return s.phase==="play"?settle(next,ctx):next;
}
function publicCard(c:Card|undefined){return c?{id:c.id,text:c.text,rev:c.rev,sentFrom:c.sentFrom}:null;}
export function hostView(s:State):HostView{
  const teamScores=normalized(s);
  return {phase:s.phase,round:s.round,rounds:s.rounds,members:s.members.map(m=>({
    id:m.id,team:m.team,points:m.points,right:m.right,wrong:m.wrong,sent:m.sent,left:m.queue.length,
    card:publicCard(m.queue[0]),
  })),teamScores,roundScores:[teamScores[0]-s.roundStart[0],teamScores[1]-s.roundStart[1]],event:s.event};
}
export function playerView(s:State,id:string):PlayerView{
  const m=getMember(s,id);
  return {...hostView(s),you:id,card:publicCard(m?.queue[0]),canPass:m?.queue[0]?.rev===0,myTeam:m?.team??0};
}
function bot(view:PlayerView,rng:Rng):Action|null{
  const card=view.card;
  if(view.phase!=="play"||card===null)return null;
  return {type:"sort",round:view.round,id:card.id,rev:card.rev,pick:rng.int(3)};
}
export const mandarinWar:GameDefinition<State,Action,HostView,PlayerView,BattlePromptContent>={
  id:"mandarin-war",name:"Мандариновая война",blurb:"Две команды, три категории и поток праздничных карточек. Сортируйте, передавайте и открывайте портал!",
  minPlayers:4,maxPlayers:8,minutes:5,quickMinutes:()=>3,contentKind:"battle-prompts",itemsNeeded:()=>0,
  setup,actionSchema,onAction,onDeadline,onPlayerRemoved,
  nextDeadline:s=>s.deadline,nextAfterMs:s=>s.phase==="result"?1500:null,
  hostView,playerView,isOver:s=>s.finished,scores:s=>Object.fromEntries(s.members.map(m=>[m.id,normalized(s)[m.team]])),bot,canReact:s=>s.phase==="result",
};
