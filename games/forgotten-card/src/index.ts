import { inputMs, type CardPromptContent, type GameContext, type GameDefinition, type Rng } from "@opg/sdk";
import { actionSchema,TEMPLATES,type CardAction,type CardState,type CardHostView,type CardPlayerView,type Draft,type Card,type Phase } from "./state";
export { cardHostViewSchema,cardPlayerViewSchema } from "./state";
type Ctx=GameContext<CardPromptContent>;
const REVEAL_MS=12000;
const VOTE_MS=24000;
const WRITE_MS=75000;
const TEMPLATE_MS=60000;
const CATEGORY_MS=30000;

export function setup(ctx:Ctx):CardState {
 const ids=ctx.players.map(p=>p.id),ring=ctx.rng.shuffle(ids);
 const categoryOptions=ctx.rng.shuffle(ctx.content.items).slice(0,3);
 return {phase:"category",ids,categoryOptions,category:null,drafts:{},schedule:ring.map((id,i)=>[id,ring[(i+1)%ring.length] ?? id]),position:0,votes:{},
 scores:Object.fromEntries(ids.map(id=>[id,0])),deadline:ctx.now+inputMs(CATEGORY_MS,ctx),finished:ids.length<3||categoryOptions.length===0};
}
function pair(s:CardState):string[]{return s.schedule[s.position]??[];}
function advance(s:CardState,phase:Phase,ms:number,ctx:Ctx):CardState {
 return {...s,phase,deadline:ctx.now+ms};
}
function chooseCategory(s:CardState,id:string,ctx:Ctx):CardState {
 const category=s.categoryOptions.find(c=>c.id===id);
 return category ? advance({...s,category},"template",inputMs(TEMPLATE_MS,ctx),ctx) : s;
}
function defaultDraft():Draft{return {template:"gift",greeting:0,text:null};}
function fillTemplates(s:CardState,ctx:Ctx):CardState {
 const drafts=Object.fromEntries(s.ids.map(id=>[id,s.drafts[id]??defaultDraft()]));
 return advance({...s,drafts},"write",inputMs(WRITE_MS,ctx),ctx);
}
function pickDuel(s:CardState,start:number,ctx:Ctx):CardState {
 const pos=s.schedule.findIndex((ids,i)=>i>=start&&ids.every(id=>s.ids.includes(id)));
 if(pos<0)return advance({...s,votes:{}},"gift",REVEAL_MS,ctx);
 return advance({...s,position:pos,votes:{}},"vote",inputMs(VOTE_MS,ctx),ctx);
}
function makeCards(s:CardState,ctx:Ctx):CardState {
 const drafts=Object.fromEntries(s.ids.map(id=>{
  const d=s.drafts[id]??defaultDraft();
  return [id,{...d,text:d.text??s.category?.gift??""}];
 }));
 return pickDuel({...s,drafts},0,ctx);
}
function counts(s:CardState):Record<string,number> {
 const result=Object.fromEntries(pair(s).map((_,i)=>[`card-${i}`,0]));
 for(const pick of Object.values(s.votes))if(result[pick]!==undefined)result[pick]+=1;
 return result;
}
function reveal(s:CardState,ctx:Ctx):CardState {
 const scores={...s.scores}, tally=counts(s);
 for(const [i,id] of pair(s).entries())if(scores[id]!==undefined)scores[id]+=(tally[`card-${i}`]??0)*100;
 return advance({...s,scores},"reveal",REVEAL_MS,ctx);
}
export function onDeadline(s:CardState,ctx:Ctx):CardState {
 if(s.finished)return s;
 switch(s.phase){
  case "category":return chooseCategory(s,s.categoryOptions[0]?.id??"",ctx);
  case "template":return fillTemplates(s,ctx);
  case "write":return makeCards(s,ctx);
  case "vote":return reveal(s,ctx);
  case "reveal":return pickDuel(s,s.position+1,ctx);
  case "gift":return {...s,finished:true,deadline:null};
 }
 return s;
}
function required(s:CardState):string[]{
 if(s.phase==="template"||s.phase==="write")return s.ids;
 if(s.phase==="vote")return s.ids.filter(id=>!pair(s).includes(id));
 return [];
}
function isDone(s:CardState,id:string):boolean{
 switch(s.phase){
  case "template":return s.drafts[id]!==undefined;
  case "write":return (s.drafts[id]?.text??null)!==null;
  case "vote":return s.votes[id]!==undefined;
  case "category":case "gift":case "reveal":return false;
 }
 return false;
}
function settle(s:CardState,ctx:Ctx):CardState{
 if(!["template","write","vote"].includes(s.phase)||s.finished)return s;
 const active=required(s).filter(id=>ctx.connectedIds.includes(id));
 return active.length&&active.every(id=>isDone(s,id))?onDeadline(s,ctx):s;
}
function onTemplate(s:CardState,id:string,a:Extract<CardAction,{type:"template"}>,ctx:Ctx):CardState {
 if(s.phase!=="template"||s.drafts[id]||a.greeting>=(s.category?.greetings.length??0))return s;
 return settle({...s,drafts:{...s.drafts,[id]:{template:a.template,greeting:a.greeting,text:null}}},ctx);
}
function onWrite(s:CardState,id:string,text:string,ctx:Ctx):CardState{
 const draft=s.drafts[id];
 if(s.phase!=="write"||!draft||draft.text!==null)return s;
 return settle({...s,drafts:{...s.drafts,[id]:{...draft,text}}},ctx);
}
function onVote(s:CardState,id:string,a:Extract<CardAction,{type:"vote"}>,ctx:Ctx):CardState{
 if(s.phase!=="vote"||pair(s).includes(id)||s.votes[id]!==undefined||a.round!==s.position+1||!["card-0","card-1"].includes(a.pick))return s;
 return settle({...s,votes:{...s.votes,[id]:a.pick}},ctx);
}
export function onAction(s:CardState,id:string,a:CardAction,ctx:Ctx):CardState{
 if(s.finished||!s.ids.includes(id))return s;
 switch(a.type){
  case "category":return s.phase==="category"&&(!ctx.vipId||ctx.vipId===id)?chooseCategory(s,a.id,ctx):s;
  case "template":return onTemplate(s,id,a,ctx);
  case "write":return onWrite(s,id,a.text,ctx);
  case "vote":return onVote(s,id,a,ctx);
 }
 return s;
}
function onPlayerRemoved(s:CardState,id:string,ctx:Ctx):CardState{
 const scores={...s.scores};delete scores[id];
 const votes={...s.votes};delete votes[id];
 const next={...s,ids:s.ids.filter(p=>p!==id),scores,votes};
 if(next.phase==="vote"&&pair(next).includes(id))return pickDuel(next,next.position+1,ctx);
 return settle(next,ctx);
}
function cardFor(s:CardState,id:string,cardId:string):Card {
 const d=s.drafts[id]??defaultDraft();return {id:cardId,template:d.template,greeting:s.category?.greetings[d.greeting]??"",text:d.text??""};
}
function gifts(s:CardState):CardHostView["gifts"] {
 if(s.phase!=="gift")return [];
 const max=Math.max(0,...Object.values(s.scores));
 return s.ids.filter(id=>s.scores[id]===max).map((id,i)=>({card:cardFor(s,id,`gift-${i}`),author:id,message:s.category?.gift??""}));
}
export function hostView(s:CardState):CardHostView{
 const duel=s.phase==="vote"||s.phase==="reveal"?{
 number:s.position+1,cards:pair(s).map((id,i)=>cardFor(s,id,`card-${i}`)),
 counts:s.phase==="reveal"?counts(s):null,authors:s.phase==="reveal"?Object.fromEntries(pair(s).map((id,i)=>[`card-${i}`,id])):null}:null;
 const needed=required(s);
 return {phase:s.phase,options:s.phase==="category"?s.categoryOptions:[],category:s.category,progress:needed.filter(id=>isDone(s,id)).length,total:needed.length,roundCount:s.schedule.length,duel,gifts:gifts(s)};
}
export function playerView(s:CardState,id:string):CardPlayerView{
 return {...hostView(s),own:s.drafts[id]??null,canChooseCategory:s.phase==="category",canVote:s.phase==="vote"&&!pair(s).includes(id)&&s.ids.includes(id),myVote:s.votes[id]??null};
}
function bot(v:CardPlayerView,rng:Rng):CardAction|null{
 if(v.phase==="category"&&v.options.length)return {type:"category",id:rng.pick(v.options).id};
 if(v.phase==="template"&&!v.own)return {type:"template",template:rng.pick(TEMPLATES),greeting:0};
 if(v.phase==="write"&&v.own?.text===null)return {type:"write",text:"🎁"};
 return botVote(v,rng);
}
function botVote(v:CardPlayerView,rng:Rng):CardAction|null{
 const duel=v.duel;
 if(v.canVote&&!v.myVote&&duel&&duel.cards.length)return {type:"vote",round:duel.number,pick:rng.pick(duel.cards).id};
 return null;
}
export const forgottenCard:GameDefinition<CardState,CardAction,CardHostView,CardPlayerView,CardPromptContent>={
 id:"forgotten-card",name:"A Card with a Twist",blurb:"Choose a postcard, write the punchline, vote for the funniest.",
 minPlayers:3,maxPlayers:8,minutes:6,contentKind:"card-prompts",itemsNeeded:()=>3,usedContentIds:s=>s.categoryOptions.map(c=>c.id),
 setup,actionSchema,onAction,onDeadline,onPlayerRemoved,onPlayersChanged:settle,hostView,playerView,bot,
 nextDeadline:s=>s.deadline,nextAfterMs:s=>s.phase==="reveal"||s.phase==="gift"?5500:null,isOver:s=>s.finished,scores:s=>s.scores,canReact:s=>s.phase==="reveal"||s.phase==="gift",
};
