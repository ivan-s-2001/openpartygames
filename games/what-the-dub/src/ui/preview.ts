import {DEFAULT_ROOM_OPTIONS,type HostRoomView,type PlayerRoomView,type PlayerSummary} from "@opg/protocol";
import {createRng,type DubClipContent,type GameContext} from "@opg/sdk";
import {whatTheDub,setup,onAction,onDeadline,hostView,playerView} from "../index";
import type {DubState} from "../state";

const players:PlayerSummary[]=["Ваня","Наташа","Саша","Полина","Серёжа"].map((name,i)=>({id:`p${i}`,name,avatar:(["star","cat","drop","ghost","toast"] as const)[i]??"blob",connected:true,isVip:i===0,crowns:0,waitingForNextGame:false}));
const ctx:GameContext<DubClipContent>={players,connectedIds:players.map(p=>p.id),rng:createRng(17),now:1735689600000,vipId:"p0",content:{kind:"dub-clips",items:Array.from({length:6},(_,i)=>({id:`preview-${i}`,prompt:"На новогодней вечеринке кто-то неожиданно встретил очень странного ухажёра.",clipId:"dub-01",startMs:0,endMs:12000,captionStartMs:5400}))}};
const watch=setup(ctx),write=onDeadline(watch,ctx);
const ready=onAction(write,"p0",{type:"caption",round:1,text:"Новогодняя реплика"},ctx);
let playback=write;
for(const p of players)playback=onAction(playback,p.id,{type:"caption",round:1,text:"Проблема не во мне, а в прошлогоднем оливье!"},ctx);
let vote=playback;
while(vote.phase==="playback")vote=onDeadline(vote,ctx);
const own=playerView(vote,"p0").myCaptionId;
const pick=hostView(vote).ballot.find(c=>c.id!==own)?.id??"";
const voted=onAction(vote,"p0",{type:"vote",round:1,id:pick},ctx);
const reveal=onDeadline(voted,ctx);
const absentClip={...watch,clips:watch.clips.map(c=>({...c,clipId:"preview-unavailable"}))};
const longText="Длиннаяновогодняяреплика".repeat(7).slice(0,120);
const longPlayback={...playback,captions:playback.captions.map(c=>({...c,text:longText}))};
const crowdedPlayers:PlayerSummary[]=Array.from({length:8},(_,i)=>({...players[i%5],avatar:"star",connected:true,isVip:i===0,crowns:0,waitingForNextGame:false,id:`extra-${i}`,name:`Новогодний${i}`}));
const crowdedCtx={...ctx,players:crowdedPlayers,connectedIds:crowdedPlayers.map(p=>p.id)};
let worst=onDeadline(setup(crowdedCtx),crowdedCtx);
for(const p of crowdedPlayers)worst=onAction(worst,p.id,{type:"caption",round:1,text:longText},crowdedCtx);
while(worst.phase==="playback")worst=onDeadline(worst,crowdedCtx);
const crowdedVote=worst;
const crowdedReveal=onDeadline(crowdedVote,crowdedCtx);

const {id,name,blurb,minPlayers,maxPlayers,minutes}=whatTheDub;
function roomBase(s:DubState,roster=players){
 return {code:"BCDF",phase:"in-game" as const,lobbyScreen:"pick" as const,players:roster,vipId:roster[0]?.id??"p0",locked:false,selectedGameId:id,packs:[],games:[{id,name,blurb,minPlayers,maxPlayers,minutes,noTv:false,hasQuick:true,hasContentInLanguage:true}],lastResult:null,serverNow:ctx.now,sharedScreen:true,hostConnected:true,contentLanguage:"ru" as const,options:DEFAULT_ROOM_OPTIONS,game:{id,view:hostView(s),stage:null,canReact:s.phase==="playback"||s.phase==="reveal",deadline:s.deadline,timerStartedAt:null}};
}
function tv(s:DubState,label:string,roster=players){
 const view=hostView(s),room:HostRoomView={...roomBase(s,roster),role:"host"};return {label,surface:"host" as const,view,room};
}
function phone(s:DubState,label:string,who="p0",roster=players){
 const view=playerView(s,who),b=roomBase(s,roster),room:PlayerRoomView={...b,role:"player",you:who,game:{...b.game,view}};return {label,surface:"phone" as const,view,room};
}
export const whatTheDubPreviews=[
 tv(watch,"TV: watch"),phone(watch,"Phone: watch"),
 tv(write,"TV: write"),phone(write,"Phone: write"),phone(ready,"Phone: line submitted"),
 tv(playback,"TV: caption playback"),phone(playback,"Phone: caption playback"),
 tv(vote,"TV: vote"),phone(vote,"Phone: vote"),phone(voted,"Phone: vote accepted"),
 tv(reveal,"TV: results"),phone(reveal,"Phone: results"),
 tv(longPlayback,"TV: worst case, 120-character subtitle"),
 tv(crowdedVote,"TV: worst case eight long answers",crowdedPlayers),
 tv(crowdedReveal,"TV: worst case eight long results",crowdedPlayers),
 phone(crowdedVote,"Phone: worst case eight long ballot answers",crowdedPlayers[0]?.id??"",crowdedPlayers),
 tv(absentClip,"TV: missing local clip"),
];
