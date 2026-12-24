import {inputMs,revealMs,isQuick,type GameContext,type GameDefinition,type WordPairContent} from "@opg/sdk";
import {actionSchema,MAX_WORDS,MAX_WORD_LENGTH,type State,type Word,type Match,type WaveHost,type WavePlayer,type WaveAction} from "./state";
export {hostViewSchema,playerViewSchema,actionSchema} from "./state";
type Ctx=GameContext<WordPairContent>;
const PAGE_SIZE=5, CROWDED_PAGE_SIZE=2;
const ASSOC_MS=45_000,VOTE_MS=20_000,REVEAL_MS=28_000,FINAL_MS=35_000;
/** Canonical spelling, not semantic guessing: ё/е, casing, Unicode spacing, punctuation. */
export function normalizeWord(text:string):Word|null{
 const display=text.normalize("NFC").trim().replace(/\s+/gu," ").slice(0,MAX_WORD_LENGTH);
 const key=display.toLocaleLowerCase("ru-RU").replace(/ё/gu,"е").replace(/[^\p{L}\p{N}\s]+/gu," ").trim().replace(/\s+/gu," ");
 if(!key||!/[\p{L}\p{N}]/u.test(key))return null;
 return {key,text:display};
}
function pairList(ids:string[]){return ids.flatMap((a,i)=>ids.slice(i+1).map(b=>({a,b,count:0})));}
function fresh(s:State,phase:State["phase"],ctx:Ctx,ms:number){return {...s,phase,deadline:ctx.now+ms};}
export function setup(ctx:Ctx):State{
 const ids=ctx.players.map(p=>p.id);
 // The curated festive words come from the room's existing word packs (honours adult opt-in).
 const seedWords=ctx.rng.shuffle(ctx.content.items).map(p=>p.crew);
 const rounds=isQuick(ctx.options)?2:3;
 return {phase:"collect",ids,round:1,rounds,seedWords,prompt:seedWords[0]??"Новый год",about:null,finalAbout:ctx.rng.shuffle(ids)[0]??null,words:{},matches:[],page:0,pageSize:ids.length>=7?CROWDED_PAGE_SIZE:PAGE_SIZE,pairs:pairList(ids),options:[],votes:{},previousChoice:null,deadline:ctx.now+inputMs(ASSOC_MS,ctx),finished:false};
}
function matched(s:State):Match[]{
 const words=new Map<string,Match>();
 for(const id of s.ids)for(const w of s.words[id]??[]){
  const group=words.get(w.key);
  if(group)group.ids.push(id);else words.set(w.key,{...w,ids:[id]});
 }
 return [...words.values()].filter(w=>w.ids.length>=2).sort((a,b)=>b.ids.length-a.ids.length||a.key.localeCompare(b.key,"ru"));
}
function closeCollect(s:State,ctx:Ctx):State{
 const matches=matched(s);
 const pairs=s.pairs.map(p=>({...p,count:p.count+matches.filter(w=>w.ids.includes(p.a)&&w.ids.includes(p.b)).length}));
 const matchedKeys=new Set(matches.map(w=>w.key));
 // Round-robin shortlist: every contributor has an opportunity, even prolific writers.
 const unmatched=s.ids.map(id=>ctx.rng.shuffle((s.words[id]??[]).filter(w=>!matchedKeys.has(w.key))));
 const options:Word[]=[];
 for(let i=0;i<MAX_WORDS&&options.length<8;i++)for(const words of unmatched){
  const w=words[i];if(w&&options.length<8&&!options.some(o=>o.key===w.key))options.push(w);
 }
 return fresh({...s,matches,pairs,options:ctx.rng.shuffle(options),page:0},"matches",ctx,revealMs(REVEAL_MS,ctx));
}
function nextRound(s:State,ctx:Ctx):State{
 const count:Record<string,number>={};for(const pick of Object.values(s.votes))count[pick]=(count[pick]??0)+1;
 const max=Math.max(0,...Object.values(count));const tied=s.options.filter(w=>(count[w.key]??0)===max);
 const choice=max>0&&tied.length?ctx.rng.pick(tied).text:s.options.length?ctx.rng.pick(s.options).text:s.seedWords[s.round]??"Праздник";
 const final=s.round+1===s.rounds;
 const about=final?(s.ids.includes(s.finalAbout??"")?s.finalAbout:ctx.rng.shuffle(s.ids)[0]??null):null;
 return fresh({...s,round:s.round+1,prompt:choice,about,words:{},matches:[],page:0,options:[],votes:{},previousChoice:choice},"collect",ctx,inputMs(ASSOC_MS,ctx));
}
export function onDeadline(s:State,ctx:Ctx):State{
 if(s.finished)return s;
 if(s.phase==="collect")return closeCollect(s,ctx);
 if(s.phase==="matches"){
  if((s.page+1)*s.pageSize<s.matches.length)return fresh({...s,page:s.page+1},"matches",ctx,revealMs(REVEAL_MS,ctx));
  return fresh(s,"map",ctx,revealMs(REVEAL_MS,ctx));
 }
 if(s.phase==="map"){
  if(s.round===s.rounds)return fresh(s,"final",ctx,revealMs(FINAL_MS,ctx));
  return fresh(s,"vote",ctx,inputMs(VOTE_MS,ctx));
 }
 if(s.phase==="vote")return nextRound(s,ctx);
 return {...s,finished:true,deadline:null};
}
export function onAction(s:State,id:string,a:WaveAction,ctx:Ctx):State{
 if(s.finished||!s.ids.includes(id)||a.round!==s.round||s.deadline===null||ctx.now>=s.deadline)return s;
 if(a.type==="vote"){
  if(s.phase!=="vote"||s.votes[id]!==undefined||!s.options.some(w=>w.key===a.key))return s;
  const next={...s,votes:{...s.votes,[id]:a.key}};
  return s.ids.every(id=>next.votes[id]!==undefined)?nextRound(next,ctx):next;
 }
 if(s.phase!=="collect")return s;
 const list=s.words[id]??[];
 if(a.type==="remove")return list.some(w=>w.key===a.key)?{...s,words:{...s.words,[id]:list.filter(w=>w.key!==a.key)}}:s;
 const word=normalizeWord(a.text);
 if(!word||list.length>=MAX_WORDS||list.some(w=>w.key===word.key)||word.key===normalizeWord(s.prompt)?.key)return s;
 return {...s,words:{...s.words,[id]:[...list,word]}};
}
export function onPlayerRemoved(s:State,id:string,ctx:Ctx):State{
 const ids=s.ids.filter(x=>x!==id),words={...s.words},votes={...s.votes};delete words[id];delete votes[id];
 const next={...s,ids,words,votes,pairs:s.pairs.filter(p=>p.a!==id&&p.b!==id),matches:s.matches.map(m=>({...m,ids:m.ids.filter(x=>x!==id)})).filter(m=>m.ids.length>=2)};
 if(ids.length<2)return {...next,finished:true,deadline:null};
 if(s.phase==="vote"&&ids.every(p=>votes[p]!==undefined))return nextRound(next,ctx);
 return next;
}
export function hostView(s:State):WaveHost{
 const max=Math.max(0,...s.pairs.map(p=>p.count));
 return {phase:s.phase,round:s.round,rounds:s.rounds,prompt:s.prompt,about:s.about,counts:Object.fromEntries(s.ids.map(id=>[id,(s.words[id]??[]).length])),matches:s.phase==="matches"?s.matches.slice(s.page*s.pageSize,(s.page+1)*s.pageSize):[],matchCount:s.phase==="collect"?0:s.matches.length,page:s.page,pages:Math.max(1,Math.ceil(s.matches.length/s.pageSize)),pairs:s.pairs,options:s.phase==="vote"?s.options:[],voteCounts:s.phase==="vote"?{total:Object.keys(s.votes).length}:{},winners:s.phase==="final"&&max>0?s.pairs.filter(p=>p.count===max):[],previousChoice:s.previousChoice};
}
export function playerView(s:State,id:string):WavePlayer{return {...hostView(s),mine:s.phase==="collect"?s.words[id]??[]:[],myVote:s.votes[id]??null};}
export const oneWave:GameDefinition<State,WaveAction,WaveHost,WavePlayer,WordPairContent>={
 id:"one-wave",name:"Same Wavelength",blurb:"Think alike, follow unexpected associations and find the ultimate kindred pair.",minPlayers:3,maxPlayers:8,minutes:8,contentKind:"word-pairs",quickMinutes:()=>5,
 setup,actionSchema,onAction,onDeadline,onPlayerRemoved,nextDeadline:s=>s.deadline,nextAfterMs:s=>["matches","map","final"].includes(s.phase)?4500:s.phase==="vote"&&s.options.length===0?2500:null,
 hostView,playerView,isOver:s=>s.finished,scores:s=>Object.fromEntries(s.ids.map(id=>[id,Math.max(0,...s.pairs.filter(p=>p.a===id||p.b===id).map(p=>p.count))])),
 bot:(v,rng)=>{if(v.phase==="collect"&&v.mine.length<4){const pool=["мандарин","снег","кот","ёлка","гирлянда","конфеты","гости","подарки"];const available=pool.filter(x=>!v.mine.some(w=>w.key===normalizeWord(x)?.key)&&normalizeWord(x)?.key!==normalizeWord(v.prompt)?.key);return available.length?{type:"word",round:v.round,text:rng.pick(available)}:null;}if(v.phase==="vote"&&!v.myVote&&v.options.length)return {type:"vote",round:v.round,key:rng.pick(v.options).key};return null;},
 canReact:s=>["matches","map","final"].includes(s.phase)
};
