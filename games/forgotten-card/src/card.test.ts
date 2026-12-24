import {describe,expect,it} from "vitest";
import {createRng,createRoom,type CardPromptContent,type GameContext} from "@opg/sdk";
import {forgottenCard,setup,onAction,onDeadline,hostView,playerView} from "./index";
import {cardHostViewSchema,cardPlayerViewSchema} from "./state";
const content:CardPromptContent={kind:"card-prompts",items:Array.from({length:6},(_,i)=>({id:`c${i}`,prompt:`Occasion ${i}`,greetings:["Hello!","Thank you!","Best wishes!"],gift:"A magic voucher."}))};
function context(n=5):GameContext<CardPromptContent>{
 const players=Array.from({length:n},(_,i)=>({id:`p${i}`,name:`Person ${i}`,avatar:"star" as const}));
 return {players,connectedIds:players.map(p=>p.id),rng:createRng(7),now:0,content,vipId:"p0"};
}
describe("forgotten card",()=>{
 it.each([3,5,8])("gives %i players two unique duels and three category options",n=>{
  const ctx=context(n),s=setup(ctx);
  expect(s.schedule).toHaveLength(n);expect(s.categoryOptions).toHaveLength(3);
  for(const p of ctx.players)expect(s.schedule.filter(pair=>pair.includes(p.id))).toHaveLength(2);
 });
 it("only room captain selects category; deadline supplies defaults",()=>{
  const ctx=context(),s=setup(ctx),choice=s.categoryOptions[0]?.id??"";
  expect(onAction(s,"p1",{type:"category",id:choice},ctx)).toBe(s);
  const template=onAction(s,"p0",{type:"category",id:choice},ctx);
  expect(template.phase).toBe("template");
  const write=onDeadline(template,ctx);
  expect(write.phase).toBe("write");expect(Object.keys(write.drafts)).toHaveLength(5);
  expect(onDeadline(write,ctx).phase).toBe("vote");
 });
 it("hides author identities during vote, rejects own and replayed votes, waits at reveal",()=>{
  const ctx=context();let s=setup(ctx);
  s=onDeadline(onDeadline(onDeadline(s,ctx),ctx),ctx);
  expect(s.phase).toBe("vote");expect(hostView(s).duel?.authors).toBeNull();
  const author=s.schedule[0]?.[0]??"";
  const judge=ctx.players.find(p=>playerView(s,p.id).canVote)?.id??"";
  const vote={type:"vote" as const,round:1,pick:"card-0"};
  expect(onAction(s,author,vote,ctx)).toBe(s);
  const voted=onAction(s,judge,vote,ctx);expect(onAction(voted,judge,vote,ctx)).toBe(voted);
  const reveal=onDeadline(voted,ctx);
  expect(reveal.deadline).toBe(12000);expect(forgottenCard.nextAfterMs?.(reveal)).toBe(5500);
  expect(hostView(reveal).duel?.authors).not.toBeNull();
 });
 it("runs full five-player RoomCore and captain advances every verdict",()=>{
  const result=play();
  expect(result.roundCount).toBe(5);expect(result.finished).toBe(true);
  expect(result.gift).toBe(true);expect(result.points).toBe(1500);
 });
});
function required<T>(value:T|null|undefined):T { if(value===null||value===undefined)throw Error("missing state"); return value; }
function makeRoom(){
 let seq=0;const room=createRoom({code:"BCDF",hostToken:"host",games:[forgottenCard],seed:11,now:0,newToken:()=>`t${++seq}`,sharedScreen:true});
 room.handle({kind:"host"},{t:"host-hello",hostToken:"host"},0);
 room.setPackCatalog([{id:"pack",name:"Cards",kind:content.kind,rating:"teen",language:"en",itemCount:6}],0);
 for(let i=0;i<5;i++)room.handle({kind:"anonymous"},{t:"join",name:`Player ${i}`},0);
 const ids=room.playerIds(),captain=required(ids[0]);
 room.handle({kind:"player",playerId:captain},{t:"start-game"},0);room.beginGame(content,0);
 return {room,ids,captain};
}
function play(){
 const {room,ids,captain}=makeRoom();const rng=createRng(5),rounds=new Set<number>();let now=0,gift=false;
 for(let i=0;i<150;i++){
  const h=room.hostView(now);if(h.phase!=="in-game")break;
  const game=required(h.game);const view=cardHostViewSchema.parse(game.view);
  if(view.phase==="reveal"||view.phase==="gift"){
   if(view.duel)rounds.add(view.duel.number);if(view.phase==="gift")gift=true;
   now+=5500;room.handle({kind:"player",playerId:captain},{t:"skip-phase",phaseStartedAt:game.timerStartedAt??undefined},now);continue;
  }
  const acted=ids.some(id=>{
   const pv=cardPlayerViewSchema.parse(room.playerView(id,now).game?.view),a=forgottenCard.bot(pv,rng);
   if(!a)return false;room.handle({kind:"player",playerId:id},{t:"game-action",action:a},now);return true;
  });
  if(!acted){now=required(room.nextDeadline());room.tick(now);}
 }
 const result=required(room.hostView(now).lastResult);
 return {roundCount:rounds.size,finished:result.completed,gift,points:Object.values(result.scores).reduce((a,b)=>a+b,0)};
}
