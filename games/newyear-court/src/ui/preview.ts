function required<T>(value:T|undefined|null):T{if(value===undefined||value===null)throw new Error("Missing fixture");return value;}
import { DEFAULT_ROOM_OPTIONS, type HostRoomView, type PlayerRoomView, type PlayerSummary } from "@opg/protocol";
import { createRng, type BattlePromptContent, type GameContext } from "@opg/sdk";
import { hostView, newyearCourt, onAction, onDeadline, playerView, setup } from "../index";
import type { CourtState } from "../state";
const names=["Ваня","Наташа","Саша","Полина","Серёжа"];
const players:PlayerSummary[]=names.map((name,i)=>({id:`p${i}`,name,avatar:(["star","cat","toast","ghost","robot"] as const)[i]??"star",connected:true,isVip:i===0,crowns:0,waitingForNextGame:false}));
const ctx:GameContext<BattlePromptContent>={players,connectedIds:players.map(p=>p.id),vipId:"p0",rng:createRng(7),now:1735689600000,content:{kind:"battle-prompts",items:[{id:"test",prompt:"Пельмень",challenge:"Кто спасёт оливье?"}]}};
const claim=setup(ctx);const pair=required(claim.schedule[0]);const jury=players.filter(p=>p.id!==pair.left&&p.id!==pair.right);const judge=required(jury[0]);
let debate1=claim;
for(const p of jury)debate1=onAction(debate1,p.id,{type:"claim",round:pair.number,text:"Оливье обязано получить собственный паспорт"},ctx);
for(const [i,p] of jury.entries())debate1=onAction(debate1,p.id,{type:"lean",round:pair.number,phase:"debate1",value:i-1},ctx);
let twist=onDeadline(debate1,ctx);let debate2=twist;
for(const p of jury)debate2=onAction(debate2,p.id,{type:"twist",round:pair.number,index:0,word:"Мандарин"},ctx);
for(const p of jury)debate2=onAction(debate2,p.id,{type:"lean",round:pair.number,phase:"debate2",value:2},ctx);
const reveal=onDeadline(debate2,ctx);
const {id,name,blurb,minPlayers,maxPlayers,minutes}=newyearCourt;
function base(state:CourtState){return {code:"BCDF",phase:"in-game" as const,lobbyScreen:"pick" as const,players,vipId:"p0",locked:false,selectedGameId:id,packs:[],games:[{id,name,blurb,minPlayers,maxPlayers,minutes,noTv:false,hasQuick:false,hasContentInLanguage:true}],lastResult:null,serverNow:ctx.now,sharedScreen:true,hostConnected:true,contentLanguage:"ru" as const,options:DEFAULT_ROOM_OPTIONS,game:{id,view:hostView(state),stage:null,canReact:state.phase==="reveal",deadline:state.deadline,timerStartedAt:null,nextAt:state.phase==="reveal"?ctx.now:null}};}
function tv(s:CourtState,label:string){const view=hostView(s);const room:HostRoomView={...base(s),role:"host"};return{label,surface:"host" as const,view,room};}
function phone(s:CourtState,who:string,label:string){const view=playerView(s,who);const b=base(s);const room:PlayerRoomView={...b,role:"player",you:who,game:{...b.game,view}};return{label,surface:"phone" as const,view,room};}
export const newyearCourtPreviews=[tv(claim,"TV: Claims"),phone(claim,judge.id,"Phone: Enter claim"),phone(claim,pair.left,"Phone: Speaker waits"),tv(debate1,"TV: First debate live"),phone(debate1,judge.id,"Phone: Live jury slider"),phone(debate1,pair.left,"Phone: Speaker for"),tv(twist,"TV: Twist"),phone(twist,judge.id,"Phone: Pick replacement"),tv(debate2,"TV: Second debate"),phone(debate2,pair.right,"Phone: Speaker against"),tv(reveal,"TV: Reveal and pause"),phone(reveal,"p0","Phone: VIP verdict"),phone(reveal,judge.id,"Phone: Jury verdict")];
const crowded:PlayerSummary[]=Array.from({length:8},(_,i)=>({...required(players[i%players.length]),id:`x${i}`,name:`ДлинноеИмя${i+1}`,isVip:i===0}));
const crowdedCtx:GameContext<BattlePromptContent>={...ctx,players:crowded,connectedIds:crowded.map(p=>p.id),vipId:"x0",rng:createRng(13)};
let dense=onDeadline(setup(crowdedCtx),crowdedCtx);
dense={...dense,claim:"В новогоднюю ночь каждый длиннодлинный поздравляющий должен получить собственный мандариновый паспорт",leans:Object.fromEntries(dense.playerIds.map(playerId=>[playerId,0]))};
const denseView=hostView(dense);
const denseBase=base(dense);
const denseRoom:HostRoomView={...denseBase,role:"host",players:crowded,vipId:"x0",game:{...denseBase.game,view:denseView}};
newyearCourtPreviews.push({label:"TV: Eight players, long statement and clustered jury",surface:"host",view:denseView,room:denseRoom});
