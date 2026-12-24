import { inputMs,revealMs,isQuick,type DubClip,type DubClipContent,type GameContext,type GameDefinition,type Rng } from "@opg/sdk";
import { actionSchema,type DubAction,type DubHostView,type DubPlayerView,type DubState } from "./state";
export { dubHostViewSchema,dubPlayerViewSchema } from "./state";
type Ctx=GameContext<DubClipContent>;
const ROUND_COUNT=5, WRITE_MS=65000,VOTE_MS=24000,RESULT_MS=12000;
function required<T>(v:T|undefined|null):T {
 if(v===undefined||v===null)throw new Error("Missing clip");
 return v;
}
function clip(s:DubState):DubClip{return required(s.clips[s.round-1]);}
function length(s:DubState):number{return clip(s).endMs-clip(s).startMs;}
function deadline(s:DubState,phase:DubState["phase"],ctx:Ctx):number{
 switch(phase){
  case "watch":return ctx.now+length(s)+1800;
  case "write":return ctx.now+inputMs(WRITE_MS,ctx);
  case "playback":return ctx.now+length(s)+3500;
  case "vote":return ctx.now+inputMs(VOTE_MS,ctx);
  case "reveal":return ctx.now+revealMs(RESULT_MS,ctx);
 }
 return ctx.now;
}
function enter(s:DubState,phase:DubState["phase"],ctx:Ctx):DubState{return {...s,phase,deadline:deadline(s,phase,ctx)};}
export function setup(ctx:Ctx):DubState{
 const ids=ctx.players.map(p=>p.id),clips=ctx.rng.shuffle(ctx.content.items).slice(0,isQuick(ctx.options)?3:ROUND_COUNT);
 const state:DubState={phase:"watch",ids,clips,round:1,scripts:{},captions:[],current:0,votes:{},scores:Object.fromEntries(ids.map(id=>[id,0])),results:[],deadline:null,finished:ids.length<3||clips.length===0};
 return state.finished?state:enter(state,"watch",ctx);
}
function startPlayback(s:DubState,ctx:Ctx):DubState{
 const entries=ctx.rng.shuffle(s.ids.filter(id=>s.scripts[id]!==undefined));
 const captions=entries.map((author,i)=>({id:`dub-${s.round}-${i}`,author,text:s.scripts[author]??""}));
 return captions.length?enter({...s,captions,current:0},"playback",ctx):enter({...s,captions,results:[]},"reveal",ctx);
}
function nextPlayback(s:DubState,ctx:Ctx):DubState{
 if(s.current+1<s.captions.length)return enter({...s,current:s.current+1},"playback",ctx);
 return s.captions.length>1?enter(s,"vote",ctx):reveal(s,ctx);
}
function tally(s:DubState,ctx:Ctx):DubState{
 const scores={...s.scores};
 const results=s.captions.map(c=>{
  const votes=Object.values(s.votes).filter(v=>v===c.id).length,points=votes*100;
  if(scores[c.author]!==undefined)scores[c.author]=(scores[c.author]??0)+points;
  return {id:c.id,text:c.text,author:c.author,votes,points};
 });
 return enter({...s,scores,results},"reveal",ctx);
}
function reveal(s:DubState,ctx:Ctx):DubState{return tally(s,ctx);}
function nextRound(s:DubState,ctx:Ctx):DubState{
 if(s.round>=s.clips.length)return {...s,finished:true,deadline:null};
 return enter({...s,round:s.round+1,scripts:{},captions:[],current:0,votes:{},results:[]},"watch",ctx);
}
export function onDeadline(s:DubState,ctx:Ctx):DubState{
 if(s.finished)return s;
 switch(s.phase){
  case "watch":return enter(s,"write",ctx);
  case "write":return startPlayback(s,ctx);
  case "playback":return nextPlayback(s,ctx);
  case "vote":return reveal(s,ctx);
  case "reveal":return nextRound(s,ctx);
 }
 return s;
}
function canVote(s:DubState,id:string):boolean{
 return s.ids.includes(id)&&s.captions.some(c=>c.author!==id);
}
function eligible(s:DubState):string[]{
 if(s.phase==="write")return s.ids;
 if(s.phase==="vote")return s.ids.filter(id=>canVote(s,id));
 return [];
}
function isDone(s:DubState,id:string):boolean{
 return s.phase==="write"?s.scripts[id]!==undefined:s.votes[id]!==undefined;
}
function settle(s:DubState,ctx:Ctx):DubState{
 if(s.phase!=="write"&&s.phase!=="vote")return s;
 const active=eligible(s).filter(id=>ctx.connectedIds.includes(id));
 return active.length&&active.every(id=>isDone(s,id))?onDeadline(s,ctx):s;
}
function submitVote(s:DubState,id:string,pick:string,ctx:Ctx):DubState{
 const c=s.captions.find(caption=>caption.id===pick);
 if(s.phase!=="vote"||s.votes[id]!==undefined||!c||c.author===id||!canVote(s,id))return s;
 return settle({...s,votes:{...s.votes,[id]:pick}},ctx);
}
export function onAction(s:DubState,id:string,a:DubAction,ctx:Ctx):DubState{
 if(s.finished||!s.ids.includes(id)||a.round!==s.round)return s;
 if(a.type==="caption"&&s.phase==="write"&&s.scripts[id]===undefined)return settle({...s,scripts:{...s.scripts,[id]:a.text}},ctx);
 if(a.type==="vote")return submitVote(s,id,a.id,ctx);
 return s;
}
function onPlayerRemoved(s:DubState,id:string,ctx:Ctx):DubState{
 const scores={...s.scores};delete scores[id];
 const votes={...s.votes};delete votes[id];
 const next={...s,ids:s.ids.filter(p=>p!==id),scores,votes};
 return settle(next,ctx);
}
function publicCaption(c:NonNullable<DubState["captions"][number]>){return {id:c.id,text:c.text};}
export function hostView(s:DubState):DubHostView{
 const c=s.phase==="playback"?s.captions[s.current]:undefined,requiredIds=eligible(s);
 return {
 phase:s.phase,clip:clip(s),round:s.round,roundCount:s.clips.length,
 current:c?publicCaption(c):null,captionNumber:s.current+1,captionCount:s.captions.length,
 ballot:s.phase==="vote"?s.captions.map(publicCaption):[],results:s.phase==="reveal"?s.results:[],
 progress:requiredIds.filter(id=>isDone(s,id)).length,total:requiredIds.length,
 };
}
export function playerView(s:DubState,id:string):DubPlayerView{
 return {...hostView(s),myText:s.scripts[id]??null,myCaptionId:s.captions.find(c=>c.author===id)?.id??null,myVote:s.votes[id]??null,canVote:s.phase==="vote"&&canVote(s,id)};
}
function bot(v:DubPlayerView,rng:Rng):DubAction|null{
 if(v.phase==="write"&&v.myText===null)return {type:"caption",round:v.round,text:"О нет! 🎁 "+v.clip.prompt.slice(0,90)};
 const options=v.ballot.filter(c=>c.id!==v.myCaptionId);
 if(v.canVote&&!v.myVote&&options.length)return {type:"vote",round:v.round,id:rng.pick(options).id};
 return null;
}
function nextAfterMs(s:DubState):number|null{
 if(s.phase==="watch"||s.phase==="playback")return length(s)+1000;
 if(s.phase==="reveal")return 5000;
 return null;
}
export const whatTheDub:GameDefinition<DubState,DubAction,DubHostView,DubPlayerView,DubClipContent>={
 id:"what-the-dub",name:"Midnight Dubbing",blurb:"Watch a silent clip, give it a ridiculous line and vote for the funniest dub.",
 minPlayers:3,maxPlayers:8,minutes:16,quickMinutes:()=>10,contentKind:"dub-clips",itemsNeeded:(_,options)=>isQuick(options)?3:ROUND_COUNT,usedContentIds:s=>s.clips.map(c=>c.clipId),
 setup,actionSchema,onAction,onDeadline,onPlayerRemoved,onPlayersChanged:settle,hostView,playerView,bot,
 nextDeadline:s=>s.deadline,nextAfterMs,isOver:s=>s.finished,scores:s=>s.scores,canReact:s=>s.phase==="playback"||s.phase==="reveal",
};
