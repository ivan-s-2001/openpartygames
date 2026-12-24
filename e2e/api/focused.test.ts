import {describe,it,expect} from "vitest";
import {hostClient,playerClient,BASE_URL,type SocketClient} from "./client";
import {dubHostViewSchema,dubPlayerViewSchema} from "../../games/what-the-dub/src/state";
import {midnightHostViewSchema} from "../../games/midnight-survival/src/state";
import type {CreateRoomResponse} from "../../packages/protocol/src/index";

describe.skipIf(process.env.OPG_TEST_CATALOGUE !== "focused")("focused local New Year pack",()=>{
 it("joins five phones, offers both games and drives one complete dubbing round",async()=>{
  const sockets:SocketClient[]=[];
  try {
   const response=await fetch(BASE_URL+"/api/rooms",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({contentLanguage:"ru"})});
   expect(response.ok).toBe(true);
   const room:CreateRoomResponse=await response.json();
   const host=await hostClient(room.code,room.hostToken);sockets.push(host);
   const players=await Promise.all(["Ваня","Наташа","Саша","Полина","Серёжа"].map(name=>playerClient(room.code,name)));sockets.push(...players);
   await host.waitFor(c=>c.latest?.role==="host"&&c.latest.players.length===5);
   const h=()=>{if(host.latest?.role!=="host")throw Error("no host state");return host.latest};
   expect(h().games.map(g=>g.id)).toEqual(["midnight-survival","what-the-dub"]);
   expect(h().options.pace).toBe("party");
   const vip=players.find(p=>p.playerId===h().vipId);
   if(!vip)throw Error("missing VIP");
   vip.send({t:"pick-game",gameId:"what-the-dub"});
   await host.waitFor(()=>h().selectedGameId==="what-the-dub");
   vip.send({t:"start-game"});
   await host.waitFor(()=>h().game?.id==="what-the-dub");
   const v=()=>dubHostViewSchema.parse(h().game?.view);
   expect(v().phase).toBe("watch");
   const clip=await fetch(BASE_URL+"/festival/dub/"+v().clip.clipId+".mp4",{headers:{Range:"bytes=0-63"}});
   expect([200,206]).toContain(clip.status);
   expect((clip.headers.get("content-type")??"")).toContain("video");
   await clip.body?.cancel();
   vip.send({t:"skip-phase"});
   await host.waitFor(()=>v().phase==="write");
   for(const [i,p] of players.entries())p.send({t:"game-action",action:{type:"caption",round:1,text:"Новогодняя реплика "+i}});
   await host.waitFor(()=>v().phase==="playback");
   expect(v().captionCount).toBe(5);
   for(let i=1;i<=5;i++){
    expect(v().captionNumber).toBe(i);
    vip.send({t:"skip-phase"});
    await host.waitFor(()=>v().phase==="vote"||v().captionNumber>i);
   }
   expect(v().phase).toBe("vote");
   await Promise.all(players.map(async p=>{
    await p.waitFor(c=>c.latest?.role==="player"&&dubPlayerViewSchema.safeParse(c.latest.game?.view).data?.phase==="vote");
    const pv=dubPlayerViewSchema.parse(p.latest?.game?.view);
    const other=pv.ballot.find(b=>b.id!==pv.myCaptionId);if(!other)throw Error("missing ballot");
    p.send({t:"game-action",action:{type:"vote",round:1,id:other.id}});
   }));
   await host.waitFor(()=>v().phase==="reveal");
   expect(v().results).toHaveLength(5);
   expect(v().results.reduce((sum,r)=>sum+r.votes,0)).toBe(5);
   vip.send({t:"end-game"});
   await host.waitFor(()=>h().phase==="lobby");
   vip.send({t:"pick-game",gameId:"midnight-survival"});
   await host.waitFor(()=>h().selectedGameId==="midnight-survival");
   vip.send({t:"start-game"});
   await host.waitFor(()=>h().game?.id==="midnight-survival");
   const q=()=>midnightHostViewSchema.parse(h().game?.view);
   expect(q().phase).toBe("intro");
   expect(q().quizCount).toBe(12);
   vip.send({t:"skip-phase"});
   await host.waitFor(()=>q().phase==="quiz");
   expect(q().question?.correct).toBeNull();
   for(const p of players)p.send({t:"game-action",action:{type:"answer",round:q().round,pick:0}});
   await host.waitFor(()=>q().phase==="quiz-result");
   expect(q().question?.correct).not.toBeNull();
   expect(q().players).toHaveLength(5);
  } finally {await Promise.all(sockets.map(s=>s.close()))}
 });
});
