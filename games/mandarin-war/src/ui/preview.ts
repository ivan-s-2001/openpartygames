import {DEFAULT_ROOM_OPTIONS,type HostRoomView,type PlayerRoomView,type PlayerSummary} from "@opg/protocol";
import {createRng,type BattlePromptContent,type GameContext} from "@opg/sdk";
import {setup,onAction,onDeadline,hostView,playerView,mandarinWar} from "../index";
import type {State} from "../state";
const people=["Ваня","Наташа","Саша","Полина","Серёжа","Гирлянда","Дед Мороз","Снегоуборщик"];
const avatars=["sun","cat","ghost","star","robot","toast","egg","drop"] as const;
function roster(n:number):PlayerSummary[]{return people.slice(0,n).map((name,i)=>({id:`p${i}`,name,avatar:avatars[i]??"star",connected:true,isVip:i===0,crowns:0,waitingForNextGame:false}));}
function context(players:PlayerSummary[]):GameContext<BattlePromptContent>{return {players,connectedIds:players.map(p=>p.id),vipId:"p0",rng:createRng(22),now:1735689600000,content:{kind:"battle-prompts",items:[]}};}
const players=roster(5),ctx=context(players),intro=setup(ctx),play=onDeadline(intro,ctx);
const actor=play.members[0]!,card=actor.queue[0]!;
const sorted=onAction(play,actor.id,{type:"sort",round:1,id:card.id,rev:0,pick:card.correct},{...ctx,now:ctx.now+4000});
const result=onDeadline(sorted,ctx);
const {id,name,blurb,minPlayers,maxPlayers,minutes}=mandarinWar;
function base(s:State,group:PlayerSummary[],c=ctx){
  return {code:"BCDF",phase:"in-game" as const,lobbyScreen:"pick" as const,players:group,vipId:"p0",locked:false,selectedGameId:id,packs:[],games:[{id,name,blurb,minPlayers,maxPlayers,minutes,noTv:false,hasQuick:true,hasContentInLanguage:true}],lastResult:null,serverNow:c.now,sharedScreen:true,hostConnected:true,contentLanguage:"ru" as const,options:DEFAULT_ROOM_OPTIONS,game:{id,view:hostView(s),stage:null,canReact:s.phase==="result",deadline:s.deadline,timerStartedAt:null}};
}
function tv(s:State,label:string,group=players,c=ctx){
  const view=hostView(s),room:HostRoomView={...base(s,group,c),role:"host"};return {label,surface:"host" as const,view,room};
}
function phone(s:State,who:string,label:string){
  const view=playerView(s,who),b=base(s,players);const room:PlayerRoomView={...b,role:"player",you:who,game:{...b.game,view}};return {label,surface:"phone" as const,view,room};
}
const many=roster(8),manyCtx=context(many),crowded=onDeadline(setup(manyCtx),manyCtx);
const second=onDeadline(result,ctx);
const transferTarget=play.members.find(m=>m.id!==actor.id&&m.team!==actor.team)!;
const passed=onAction(play,actor.id,{type:"pass",round:1,id:card.id,rev:0,target:transferTarget.id},ctx);
const receive=onAction(passed,transferTarget.id,{type:"sort",round:1,id:transferTarget.queue[0]!.id,rev:0,pick:0},ctx);
export const mandarinWarPreviews=[
 tv(intro,"TV: teams and rules"),phone(intro,"p0","Phone: start"),phone(intro,"p1","Phone: waiting"),
 tv(play,"TV: sorting warehouse"),phone(play,actor.id,"Phone: sorting"),
 {...phone(play,actor.id,"Phone: portal"),steps:[{press:".mw-pass-toggle"}]},
 tv(sorted,"TV: points animation"),phone(sorted,actor.id,"Phone: completed card"),
 tv(result,"TV: result"),phone(result,"p0","Phone: continue"),phone(result,"p1","Phone: result waiting"),
 tv(crowded,"TV: worst case, eight players",many,manyCtx),tv(second,"TV: wardrobe"),
 phone(receive,transferTarget.id,"Phone: transferred card"),
];
