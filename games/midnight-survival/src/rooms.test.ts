import { describe,expect,it } from "vitest";
import { createRng,type FactContent,type GameContext } from "@opg/sdk";
import { ROOM_KINDS,createRoom,evaluateRoom,roleOf,validateRoomEntry } from "./rooms";
import { setup,onDeadline,onAction,hostView,playerView,midnightSurvival } from "./index";
import { midnightHostViewSchema,midnightPlayerViewSchema,type MidnightAction } from "./state";
const ids=["p0","p1","p2","p3","p4"];
const content:FactContent={kind:"facts",items:Array.from({length:15},(_,i)=>({id:"f"+i,prompt:"Вопрос "+i,answer:"1",decoys:["2","3","4"],alternates:[],source:{title:"test",url:"https://example.com"}}))};
const context:GameContext<FactContent>={players:ids.map(id=>({id,name:id,avatar:"star"})),connectedIds:ids,rng:createRng(42),now:1000,content};
function trial(kind:typeof ROOM_KINDS[number]){
 let s=onDeadline(setup(context),context);
 for(const id of ids)s=onAction(s,id,{type:"answer",round:1,pick:(s.questions[0]!.correct+(id==="p0"?1:0))%4},context);
 s=onDeadline({...s,challengeOrder:[kind]},context);
 return onDeadline(s,context);
}
describe("12 real rooms",()=>{
 it.each(ROOM_KINDS)("%s has a validated guest/host view, no early hidden verdict, and terminates",kind=>{
   let s=trial(kind);
   expect(s.challenge?.room?.kind).toBe(kind);
   expect(midnightHostViewSchema.safeParse(hostView(s)).success).toBe(true);
   const v=playerView(s,"p0");
   expect(midnightPlayerViewSchema.safeParse(v).success).toBe(true);
   expect(v.challenge?.room?.results).toEqual({});
   expect(v.challenge?.room?.hazards).toEqual([]);
   if(kind==="counting")expect(v.challenge?.room?.data).toHaveLength(1);
   const bot=midnightSurvival.bot?.(v,createRng(3));
   if(bot)s=onAction(s,"p0",bot,{...context,now:kind==="roasted"?s.startedAt+5000:s.startedAt});
   s=onDeadline(s,context);
   expect(s.phase).toBe("challenge-result");
   expect(s.roomResults).toBeDefined();
   expect(midnightPlayerViewSchema.safeParse(playerView(s,"p0")).success).toBe(true);
 });
 it("cups separate roles and keep traps server-private",()=>{
   const p=createRoom("chalices",createRng(1),ids,["p0"]);
   expect(roleOf(p,"p0")).toBe("guest");expect(roleOf(p,"p1")).toBe("saboteur");
   expect(evaluateRoom(p,{p0:[2],p1:[2],p2:[3]},ids).passed.p0).toBe(false);
   expect(evaluateRoom(p,{p0:[1],p1:[2],p2:[3]},ids).passed.p0).toBe(true);
 });
 it("lifts unanimous, skewers line, and scratch duplicates are resolved deterministically",()=>{
   const lift=createRoom("lifts",createRng(1),ids,ids);
   expect(Object.values(evaluateRoom(lift,Object.fromEntries(ids.map(id=>[id,[0]])),ids).passed)).toEqual(ids.map(()=>true));
   const skew=createRoom("skewers",createRng(1),ids,["p0"]);
   expect(evaluateRoom(skew,{p0:[8],p1:[2]},ids).passed.p0).toBe(false);
   const scratch=createRoom("scratch",createRng(1),ids,ids);
   expect(validateRoomEntry(scratch,"p0",[0,0,1],{})).toBe(false);
 });
 it("phone numbers cannot be claimed twice",()=>{
   const s=trial("phones");const n=s.challenge?.room?.data[0]??10;
   const a:MidnightAction={type:"room-submit",round:1,values:[n]};
   const next=onAction(s,"p0",a,context);
   expect(next.roomEntries?.p0).toEqual([n]);
   expect(onAction(next,"p1",a,context)).toBe(next);
   expect(playerView(next,"p1").challenge?.room?.taken).toContain(n);
 });
 it("math steps are server ordered and count only correct answers",()=>{
   let s=trial("math");
   expect(onAction(s,"p0",{type:"room-step",round:1,step:5,value:10},context)).toBe(s);
   const answer=s.challenge?.room?.secret[0]??0;
   s=onAction(s,"p0",{type:"room-step",round:1,step:0,value:answer},context);
   expect(playerView(s,"p0").challenge?.room?.progress).toBe(1);
   expect(onAction(s,"p0",{type:"room-step",round:1,step:0,value:answer},context)).toBe(s);
   s=onDeadline(s,context);expect(s.roomResults?.p0).toEqual([1]);
 });
 it("an entire 5-player session visits each room once and reaches a final",()=>{
   let s=setup(context);
   const visited:string[]=[];
   for(let iteration=0;iteration<120&&!s.finished;iteration++){
     if(s.phase==="challenge")visited.push(s.challenge!.kind);
     const phase=s.phase;
     if(phase==="quiz"||phase==="final"||phase==="challenge"){
       // finite loop with legal input by all phones; rooms with claims can run to the deadline.
       for(const id of ids){
         if(s.phase!==phase)break;
         for(let step=0;step<8&&s.phase===phase;step++){
           const v=playerView(s,id);const a=midnightSurvival.bot?.(v,context.rng);if(!a)break;
           const prev=s;s=onAction(s,id,a,{...context,now:s.startedAt+5000});if(s===prev)break;
         }
       }
     }
     if(s.phase===phase&&!s.finished)s=onDeadline(s,context);
   }
   expect(s.finished).toBe(true);expect(visited).toHaveLength(12);expect(new Set(visited).size).toBe(12);
 });
});
