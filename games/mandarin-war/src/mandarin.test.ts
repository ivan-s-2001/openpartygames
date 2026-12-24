import {describe,it,expect} from "vitest";
import {createRng,type BattlePromptContent,type GameContext} from "@opg/sdk";
import {setup,onAction,onDeadline,hostView,playerView,normalized,onPlayerRemoved,mandarinWar} from "./index";
import {mandarinHostViewSchema,mandarinPlayerViewSchema} from "./state";
import {decks} from "./content";
const ctx=(n=5):GameContext<BattlePromptContent>=>{
 const players=Array.from({length:n},(_,i)=>({id:`p${i}`,name:`Игрок ${i+1}`,avatar:"star" as const}));
 return {players,connectedIds:players.map(p=>p.id),rng:createRng(7),now:1000,vipId:"p0",content:{kind:"battle-prompts",items:[]}};
};
describe("Mandarin war",()=>{
 it.each([4,5,6,7,8])("%i players split evenly, every card distinct and schemas valid",n=>{
   const c=ctx(n),s=onDeadline(setup(c),c);
   expect(s.initialSizes[0]).toBe(Math.ceil(n/2));expect(s.initialSizes[1]).toBe(Math.floor(n/2));
   expect(new Set(s.members.flatMap(m=>m.queue.map(q=>q.id))).size).toBe(n*4);
   expect(new Set(s.members.flatMap(m=>m.queue.map(q=>q.text[0]))).size).toBe(n*4);
   expect(mandarinHostViewSchema.safeParse(hostView(s)).success).toBe(true);
   for(const m of s.members)expect(mandarinPlayerViewSchema.safeParse(playerView(s,m.id)).success).toBe(true);
   expect(JSON.stringify(hostView(s))).not.toContain('"correct"');expect(JSON.stringify(playerView(s,"p0"))).not.toContain('"correct"');
 });
 it("normalizes 2:3 equally if all players perform equally",()=>{
   const c=ctx(),start=onDeadline(setup(c),c);
   let s=start;
   for(const m of start.members){const card=m.queue[0]!;s=onAction(s,m.id,{type:"sort",round:1,id:card.id,rev:0,pick:card.correct},c);}
   expect(normalized(s)).toEqual([150,150]);
   expect(Object.values(mandarinWar.scores(s))).toEqual([150,150,150,150,150]);
 });
 it("one bounded transfer, recipient active card stable, replay malicious actions rejected",()=>{
   const c=ctx(),start=onDeadline(setup(c),c),m=start.members[0]!,target=start.members.find(x=>x.team!==m.team)!,card=m.queue[0]!,own=target.queue[0]!;
   const pass={type:"pass",round:1,id:card.id,rev:0,target:target.id} as const;
   const s=onAction(start,m.id,pass,c);
   expect(s.members.find(x=>x.id===target.id)?.queue[0]?.id).toBe(own.id);
   expect(s.members.find(x=>x.id===target.id)?.queue[1]).toMatchObject({id:card.id,rev:1,sentFrom:m.id});
   expect(onAction(s,m.id,pass,c)).toBe(s);
   expect(onAction(s,"intruder",pass,c)).toBe(s);
   expect(onAction(start,m.id,{...pass,target:m.id},c)).toBe(start);
   const next=onAction(s,target.id,{type:"sort",round:1,id:own.id,rev:0,pick:own.correct},c);
   expect(onAction(next,target.id,{type:"pass",round:1,id:card.id,rev:1,target:m.id},c)).toBe(next);
   const wrong=onAction(next,target.id,{type:"sort",round:1,id:card.id,rev:1,pick:(card.correct+1)%3},c);
   expect(wrong.members.find(x=>x.id===m.id)?.points).toBe(30);
 });
 it("invalid phase, round, exhausted clock, and removed destination reject",()=>{
   const c=ctx(),s=onDeadline(setup(c),c),m=s.members[0]!,card=m.queue[0]!,other=s.members[1]!;
   const action={type:"sort",round:1,id:card.id,rev:0,pick:card.correct} as const;
   expect(onAction(s,m.id,{...action,round:0},c)).toBe(s);
   expect(onAction(s,m.id,action,{...c,now:s.deadline!})).toBe(s);
   expect(onAction(s,m.id,{type:"pass",round:1,id:card.id,rev:0,target:other.id},{...c,connectedIds:[m.id]})).toBe(s);
 });
 it("can finish all three rounds; only creator can continue results",()=>{
   const c=ctx();let s=onDeadline(setup(c),c);
   for(let round=1;round<=3;round++){
     const current=s;
     for(const m of current.members){for(const card of m.queue){s=onAction(s,m.id,{type:"sort",round,id:card.id,rev:0,pick:card.correct},c);}}
     expect(s.phase).toBe("result");
     expect(onAction(s,"p1",{type:"next",round},c)).toBe(s);
     s=onAction(s,"p0",{type:"next",round},c);
     expect(s.finished).toBe(round===3);
   }
 });
 it("removed player's pending cards migrate to teammate, with no duplicate",()=>{
   const c=ctx(),s=onDeadline(setup(c),c),id=s.members[0]!.id;
   const n=onPlayerRemoved(s,id,c);expect(n.members).toHaveLength(4);expect(n.members.reduce((a,m)=>a+m.queue.length,0)).toBe(20);
   expect(new Set(n.members.flatMap(m=>m.queue.map(q=>q.id))).size).toBe(20);
 });
 it("letter puzzle has a real length for both languages",()=>{
   for(const c of decks[2]??[])for(const word of c.text)expect([...word].length).toBe(c.correct+3);
 });
});
