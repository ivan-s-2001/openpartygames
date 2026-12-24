import {DEFAULT_ROOM_OPTIONS,type HostRoomView,type PlayerRoomView,type PlayerSummary} from "@opg/protocol";
import {createRng,type WordPairContent,type GameContext} from "@opg/sdk";
import {oneWave,setup,onAction,onDeadline,hostView,playerView} from "../index";
import type {State} from "../state";
const players:PlayerSummary[]=["Ваня","Наташа","Саша","Полина","Серёжа"].map((name,i)=>({id:"p"+i,name,avatar:(["star","cat","robot","toast","sun"]as const)[i]!,connected:true,isVip:i===0,crowns:0,waitingForNextGame:false}));
const ctx:GameContext<WordPairContent>={players,connectedIds:players.map(p=>p.id),rng:createRng(5),now:1735689600000,content:{kind:"word-pairs",items:[{crew:"Новогодняя ночь",decoy:"Утро"},{crew:"Куранты",decoy:"Часы"}]}};
let collect=setup(ctx);const words=[["Оливье","Мандарины","Кот","Куранты"],["оливье","Кот","Шампанское","Соседи"],["ОЛИВЬЕ","Мандарины","Кот","Тазик"],["Мандарины","Снег","Кот","Куранты"],["Кот","Снег","Пельмени","Носки"]];
for(const [i,p] of players.entries())for(const text of words[i]!)collect=onAction(collect,p.id,{type:"word",round:1,text},ctx);
const match=onDeadline(collect,ctx),map=onDeadline(match,ctx),vote=onDeadline(map,ctx),voted=onAction(vote,players[0]!.id,{type:"vote",round:1,key:vote.options[0]?.key??""},ctx);
let final=vote;for(let i=0;i<20&&final.phase!=="final";i++)final=onDeadline(final,ctx);
function base(s:State,who=players){return {code:"BCDF",phase:"in-game" as const,lobbyScreen:"pick" as const,players:who,vipId:who[0]!.id,locked:false,selectedGameId:oneWave.id,packs:[],games:[{id:oneWave.id,name:oneWave.name,blurb:oneWave.blurb,minPlayers:3,maxPlayers:8,minutes:8,noTv:false,hasQuick:true,hasContentInLanguage:true}],lastResult:null,serverNow:ctx.now,sharedScreen:true,hostConnected:true,contentLanguage:"ru" as const,options:DEFAULT_ROOM_OPTIONS,game:{id:oneWave.id,view:hostView(s),stage:null,canReact:["matches","map","final"].includes(s.phase),deadline:s.deadline,timerStartedAt:null}};}
function tv(s:State,label:string,who=players){const room:HostRoomView={...base(s,who),role:"host"};return {label,surface:"host" as const,view:room.game!.view,room};}
function phone(s:State,label:string,id=players[0]!.id){const b=base(s),view=playerView(s,id),room:PlayerRoomView={...b,role:"player",you:id,game:{...b.game,view}};return {label,surface:"phone" as const,view,room};}
const crowdedPlayers:PlayerSummary[]=Array.from({length:8},(_,i)=>({...players[i%5]!,id:"p"+i,name:"ДлинноеИмяИгрока"+(i+1),isVip:i===0}));
const crowdCtx={...ctx,players:crowdedPlayers,connectedIds:crowdedPlayers.map(p=>p.id)};
let crowd=setup(crowdCtx);for(const p of crowdedPlayers)for(const text of ["ПредновогоднийПереполох","БесконечныеКуранты","МаленькаяЁлка","Подарки","Сюрприз"])crowd=onAction(crowd,p.id,{type:"word",round:1,text},crowdCtx);
const crowdMatch=onDeadline(crowd,crowdCtx);
let crowdMap=crowdMatch;while(crowdMap.phase==="matches")crowdMap=onDeadline(crowdMap,crowdCtx);
const emptyMatches=onDeadline(setup(ctx),ctx);
const emptyMap=onDeadline(emptyMatches,ctx);
const emptyVote=onDeadline(emptyMap,ctx);
const emptyFinal={...final,phase:"final" as const,pairs:emptyMap.pairs};
const singleWinner={...final,pairs:final.pairs.map((pair,i)=>({...pair,count:i===0?12:0}))};
let lastCollect=vote;for(let i=0;i<20&&!(lastCollect.phase==="collect"&&lastCollect.round===lastCollect.rounds);i++)lastCollect=onDeadline(lastCollect,ctx);
export const oneWavePreviews: Array<ReturnType<typeof tv>|ReturnType<typeof phone>|(ReturnType<typeof phone>&{steps:{type:string;into:string}[]})>=[tv(collect,"TV: associations"),phone(collect,"Phone: associations"),tv(match,"TV: shared words"),phone(match,"Phone: shared words"),tv(map,"TV: friendship map"),phone(map,"Phone: friendship map"),tv(vote,"TV: vote"),phone(vote,"Phone: vote"),phone(voted,"Phone: voted"),tv(final,"TV: final pair"),phone(final,"Phone: final pair"),tv(crowdMatch,"TV: worst case, shared words"),tv(crowdMap,"TV: worst case, friendship map",crowdedPlayers)];
// crowded match needs the full eight seat list as well
oneWavePreviews[11]=tv(crowdMatch,"TV: worst case, shared words",crowdedPlayers);

oneWavePreviews.push(tv(emptyMatches,"TV: no matches"),tv(emptyMap,"TV: empty friendship map"),tv(emptyVote,"TV: no voting options"),tv(emptyFinal,"TV: no winning pair"),tv(singleWinner,"TV: single winning pair"),tv(lastCollect,"TV: final friend prompt"),{...phone(collect,"Phone: duplicate association"),steps:[{type:"Оливье",into:"#wave-assoc"}]});
