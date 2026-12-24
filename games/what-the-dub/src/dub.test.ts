import {describe,expect,it} from "vitest";
import {createRng,createRoom,type DubClipContent,type GameContext} from "@opg/sdk";
import {whatTheDub,setup,onAction,onDeadline,hostView,playerView} from "./index";
import {dubHostViewSchema,dubPlayerViewSchema} from "./state";
const content:DubClipContent={kind:"dub-clips",items:Array.from({length:12},(_,i)=>({id:`item-${i}`,prompt:`Scene ${i}`,clipId:`dub-${i}`,startMs:0,endMs:8000,captionStartMs:4000}))};
function ctx(n=5):GameContext<DubClipContent>{
 const players=Array.from({length:n},(_,i)=>({id:`p${i}`,name:`Person ${i}`,avatar:"star" as const}));
 return {players,connectedIds:players.map(p=>p.id),now:0,rng:createRng(7),content};
}
function need<T>(v:T|null|undefined):T{if(v===null||v===undefined)throw Error("Missing test state");return v;}
describe("What the Dub original module",()=>{
 it.each([3,5,8])("collects %i private captions and plays each anonymously",n=>{
  const c=ctx(n);let s=onDeadline(setup(c),c);
  expect(s.phase).toBe("write");
  for(const p of c.players){
   s=onAction(s,p.id,{type:"caption",round:1,text:`Line of ${p.id}`},c);
   expect(JSON.stringify(hostView(s)).includes("Line of")).toBe(s.phase==="playback");
  }
  expect(s.phase).toBe("playback");const seen=new Set<string>();
  while(s.phase==="playback"){
   const current=need(hostView(s).current);expect(Object.keys(current)).toEqual(["id","text"]);seen.add(current.id);
   s=onDeadline(s,c);
  }
  expect(seen.size).toBe(n);expect(s.phase).toBe("vote");
 });
 it("rejects own votes, repeat/stale actions and keeps writer identities until reveal",()=>{
  const c=ctx();let s=onDeadline(setup(c),c);
  for(const p of c.players)s=onAction(s,p.id,{type:"caption",round:1,text:`Line ${p.id}`},c);
  while(s.phase==="playback")s=onDeadline(s,c);
  const own=need(playerView(s,"p0").myCaptionId),other=need(hostView(s).ballot.find(b=>b.id!==own)?.id);
  expect(onAction(s,"p0",{type:"vote",round:1,id:own},c)).toBe(s);
  expect(onAction(s,"p0",{type:"vote",round:2,id:other},c)).toBe(s);
  const voted=onAction(s,"p0",{type:"vote",round:1,id:other},c);
  expect(onAction(voted,"p0",{type:"vote",round:1,id:other},c)).toBe(voted);
  expect(hostView(voted).results).toEqual([]);
  const r=onDeadline(voted,c);expect(r.results.some(result=>result.points===100&&result.author!=="p0")).toBe(true);
 });
 it("ends cleanly with zero captions (timeouts)",()=>{
  const c=ctx();let s=setup(c);
  for(let i=0;i<30&&!s.finished;i++)s=onDeadline(s,c);
  expect(s.finished).toBe(true);expect(Object.values(s.scores).every(v=>v===0)).toBe(true);
 });
 it("plays five rounds and 25 playback reveals through RoomCore with five clients",()=>{
  const result=play();
  expect(result.rounds).toBe(5);expect(result.captions).toBe(25);expect(result.completed).toBe(true);expect(result.points).toBe(2500);
 });
});
function makeRoom(){
 let seq=0;const room=createRoom({code:"BCDF",hostToken:"host",games:[whatTheDub],seed:11,now:0,newToken:()=>`t${++seq}`,sharedScreen:true});
 room.handle({kind:"host"},{t:"host-hello",hostToken:"host"},0);
 room.setPackCatalog([{id:"pack",name:"Dubs",kind:content.kind,rating:"teen",language:"en",itemCount:12}],0);
 for(let i=0;i<5;i++)room.handle({kind:"anonymous"},{t:"join",name:`Player ${i}`},0);
 const ids=room.playerIds(),captain=need(ids[0]);room.handle({kind:"player",playerId:captain},{t:"set-room-options",pace:"party"},0);room.handle({kind:"player",playerId:captain},{t:"start-game"},0);room.beginGame(content,0);
 return {room,ids,captain};
}
function play(){
 const {room,ids,captain}=makeRoom(),rng=createRng(5),rounds=new Set<number>(),captions=new Set<string>();let now=0;
 for(let i=0;i<300;i++){
  const h=room.hostView(now);if(h.phase!=="in-game")break;
  const game=need(h.game),view=dubHostViewSchema.parse(game.view);rounds.add(view.round);
  if(view.phase==="playback"&&view.current)captions.add(view.current.id);
  if(game.nextAt!==null&&game.nextAt!==undefined){
   now=game.nextAt;room.handle({kind:"player",playerId:captain},{t:"skip-phase",phaseStartedAt:game.timerStartedAt??undefined},now);continue;
  }
  const acted=ids.some(id=>{
   const pv=dubPlayerViewSchema.parse(room.playerView(id,now).game?.view),a=whatTheDub.bot(pv,rng);
   if(!a)return false;room.handle({kind:"player",playerId:id},{t:"game-action",action:a},now);return true;
  });
  if(!acted){now=need(room.nextDeadline());room.tick(now);}
 }
 const result=need(room.hostView(now).lastResult);
 return {rounds:rounds.size,captions:captions.size,completed:result.completed,points:Object.values(result.scores).reduce((a,b)=>a+b,0)};
}
