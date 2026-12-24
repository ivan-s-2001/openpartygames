import {describe,it,expect} from "vitest";
import {createRoom,createRng,type GameContext,type WordPairContent} from "@opg/sdk";
import {normalizeWord,oneWave,hostView,playerView,setup,onAction,onDeadline,onPlayerRemoved} from "./index";
import {hostViewSchema,playerViewSchema,MAX_WORDS} from "./state";
const content:WordPairContent={kind:"word-pairs",items:[{crew:"Новый год",decoy:"Рождество"},{crew:"Ёлка",decoy:"Сосна"},{crew:"Праздник",decoy:"Застолье"}]};
function ctx(n=5):GameContext<WordPairContent>{const players=Array.from({length:n},(_,i)=>({id:"p"+i,name:"P"+i,avatar:"star" as const}));return {players,connectedIds:players.map(p=>p.id),rng:createRng(12),content,now:0};}
describe("same wavelength",()=>{
 it("normalizes ё, punctuation, casing and whitespace without mistaking similar words",()=>{
 expect(normalizeWord("  ЁЛКА!!!  ")?.key).toBe("елка");
 expect(normalizeWord("Дед   Мороз")?.key).toBe("дед мороз");
 expect(normalizeWord("кот-ёлка")?.key).toBe("кот елка");
 expect(normalizeWord("???")).toBeNull();
 expect(normalizeWord("кот")?.key).not.toBe(normalizeWord("коты")?.key);
 });
 it("accumulates privately, rejects duplicates, removes a typo and caps the words",()=>{
 const c=ctx(),s=setup(c);
 const a={type:"word",round:1,text:"Ёжик"} as const;
 let n=onAction(s,"p0",a,c);
 expect(onAction(n,"p0",{...a,text:"ЕЖИК"},c)).toBe(n);
 expect(onAction(n,"p1",{...a,round:2},c)).toBe(n);
 expect(hostView(n).counts.p0).toBe(1);
 expect(JSON.stringify(hostView(n))).not.toContain("Ёжик");
 expect(playerView(n,"p1").mine).toEqual([]);
 n=onAction(n,"p0",{type:"remove",round:1,key:"ежик"},c);
 expect(playerView(n,"p0").mine).toEqual([]);
 for(let i=0;i<MAX_WORDS+3;i++)n=onAction(n,"p0",{...a,text:"слово "+i},c);
 expect(playerView(n,"p0").mine).toHaveLength(MAX_WORDS);
 expect(s.deadline).toBe(45000);
 expect(onAction(n,"p0",a,{...c,now:45000})).toBe(n);
 });
 it("scores each pair once for one shared word and offers unmatched choices without revealing votes",()=>{
 const c=ctx();let s=setup(c);
 for(const id of ["p0","p1","p2"])s=onAction(s,id,{type:"word",round:1,text:"оливье"},c);
 s=onAction(s,"p1",{type:"word",round:1,text:"кот"},c);
 s=onDeadline(s,{...c,now:45000});
 expect(hostView(s).matches).toHaveLength(1);
 expect(s.pairs.filter(p=>p.count===1)).toHaveLength(3);
 expect(s.options.map(w=>w.text)).toEqual(["кот"]);
 expect(oneWave.nextAfterMs?.(s)).toBe(4500);
 s=onDeadline(s,c);expect(s.phase).toBe("map");
 s=onDeadline(s,c);expect(s.phase).toBe("vote");
 s=onAction(s,"p0",{type:"vote",round:1,key:"кот"},c);
 expect(hostView(s).voteCounts).toEqual({total:1});expect(playerView(s,"p0").myVote).toBe("кот");
 expect(playerView(s,"p1").myVote).toBeNull();
 s=onDeadline(s,c);expect(s.prompt).toBe("кот");expect(s.round).toBe(2);expect(s.words).toEqual({});
 });
 it("handles all absent, kick, ties, and never requires a winner",()=>{
 const c=ctx();let s=setup(c);s=onPlayerRemoved(s,"p0",c);
 for(let i=0;i<20&&!s.finished;i++)s=onDeadline(s,c);
 expect(s.finished).toBe(true);expect(hostView(s).winners).toEqual([]);
 expect(s.pairs.every(p=>p.a!=="p0"&&p.b!=="p0")).toBe(true);
 });
 it.each([3,5,8])("complete %i seats through actual RoomCore",n=>{
 let tokens=0;const r=createRoom({code:"BCDF",hostToken:"host",games:[oneWave],seed:11,now:0,newToken:()=>`t${++tokens}`});
 r.handle({kind:"host"},{t:"host-hello",hostToken:"host"},0);
 r.setPackCatalog([{id:"pack",name:"Holiday",kind:content.kind,rating:"family",language:"en",itemCount:3}],0);
 for(let i=0;i<n;i++)r.handle({kind:"anonymous"},{t:"join",name:"P"+i},0);
 const ids=r.playerIds();r.handle({kind:"player",playerId:ids[0]!},{t:"start-game"},0);r.beginGame(content,0);
 let now=0,finished=false,finalAbout=false,final=false;const rng=createRng(42);
 for(let i=0;i<500;i++){
 const h=r.hostView(now);if(h.phase!=="in-game"){finished=true;break;}
 const hv=hostViewSchema.parse(h.game!.view);
 if(hv.round===3&&hv.about)finalAbout=true;if(hv.phase==="final")final=true;
 const acted=ids.some(id=>{const pv=playerViewSchema.parse(r.playerView(id,now).game!.view);const action=oneWave.bot(pv,rng);if(!action)return false;r.handle({kind:"player",playerId:id},{t:"game-action",action},now);return true;});
 if(!acted){now=r.nextDeadline()!;r.tick(now);}
 }
 expect(finalAbout&&final&&finished).toBe(true);
 expect(r.hostView(now).lastResult?.completed).toBe(true);
 });
});
