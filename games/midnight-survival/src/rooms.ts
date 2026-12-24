import type { Rng } from "@opg/sdk";
import type { PlayerId } from "@opg/protocol";

export const ROOM_KINDS = ["greed","lifts","chalices","skewers","pegs","scratch","math","phones","gifts","counting","roasted","shadow"] as const;
export type RoomKind = typeof ROOM_KINDS[number];
export interface RoomPlan {
  kind: RoomKind;
  /** Shared, non-secret parameters. */
  data: number[];
  /** Never goes across the wire before the verdict. */
  secret: number[];
  contestants: PlayerId[];
}
export type RoomEntries = Record<PlayerId, number[]>;
export const isRoomKind = (kind: string): kind is RoomKind => ROOM_KINDS.some(k => k === kind);
export const asymmetric = (kind: RoomKind) => kind === "chalices" || kind === "skewers" || kind === "pegs";
const range = (n: number) => Array.from({length:n}, (_,i)=>i);
export function createRoom(kind:RoomKind, rng:Rng, ids:PlayerId[], risk:PlayerId[]):RoomPlan {
  const contestants = risk.length ? [...risk] : [...ids];
  let data:number[] = [], secret:number[]=[];
  switch(kind) {
    case "lifts": secret=[rng.int(2)]; break;
    case "chalices": secret=rng.shuffle(range(6)).slice(0,3); break;
    case "skewers": secret=rng.shuffle(range(7)).slice(0,2); break;
    case "pegs":
      // Six distinct start pockets map to illustrated, deterministic landing pockets.
      secret=[...rng.shuffle(range(7)).slice(0,3),...range(6).map(()=>rng.int(7))]; break;
    case "scratch": secret=rng.shuffle(range(9)).slice(0,2); break;
    case "math":
      for(let i=0;i<8;i++){const a=5+rng.int(24), b=1+rng.int(14), op=rng.int(2); data.push(a,b,op);secret.push(op===0?a+b:a-b);}
      break;
    case "phones": data=rng.shuffle(range(90)).slice(0,Math.max(1,ids.length-1)).map(x=>10+x); break;
    case "gifts": secret=rng.shuffle([0,1,1,2,2,3]); break;
    case "counting": {
      const events=range(22).map(()=>rng.int(3));
      data=[rng.int(3),...events]; secret=[events.filter(x=>x===data[0]).length]; break;
    }
    case "roasted": data=[4+rng.int(4)];break;
    case "shadow": data=[rng.int(12)*30];break;
  }
  return {kind,data,secret,contestants};
}
export function roomDuration(kind:RoomKind):number {
  if(kind==="math"||kind==="phones")return 26_000;
  if(kind==="counting")return 17_000;
  if(kind==="roasted")return 14_000;
  return 20_000;
}
export function roleOf(plan:RoomPlan,id:PlayerId):"guest"|"saboteur" {
  return asymmetric(plan.kind)&&!plan.contestants.includes(id)?"saboteur":"guest";
}
export function validateRoomEntry(plan:RoomPlan,id:PlayerId,entry:number[],entries:RoomEntries):boolean {
  if(entry.length!==1 && plan.kind!=="scratch" && plan.kind!=="math")return false;
  const n=entry[0]??-1;
  if(!entry.every(Number.isInteger))return false;
  switch(plan.kind) {
    case "greed":return n>=0&&n<=10;
    case "lifts":return n>=0&&n<=1;
    case "chalices":case "gifts":return n>=0&&n<6;
    case "skewers":return n>=0&&n<(roleOf(plan,id)==="saboteur"?7:12);
    case "pegs":return n>=0&&n<(roleOf(plan,id)==="saboteur"?7:6);
    case "scratch":return entry.length===3&&new Set(entry).size===3&&entry.every(x=>x>=0&&x<9);
    case "math":return entry.length<=8&&entry.length>0&&entry.every(x=>x>=-20&&x<=100);
    case "phones":return plan.data.includes(n)&&!Object.values(entries).some(e=>e[0]===n);
    case "counting":return n>=0&&n<=22;
    case "roasted":return n>=0&&n<=14_000;
    case "shadow":return n>=0&&n<=359;
  }
}
function rankPass(scores:number[], score:number):boolean {
  if(!scores.length)return false;
  if(scores.length===1)return score>=0;
  const min=Math.min(...scores),max=Math.max(...scores);
  return min===max||score>min;
}
const hitLine=(cell:number,line:number)=>line<3?Math.floor(cell/4)===line:cell%4===line-3;
const distance=(a:number,b:number)=>Math.min(Math.abs(a-b),360-Math.abs(a-b));
export interface RoomVerdict {passed:Record<PlayerId,boolean>; results:Record<PlayerId,number[]>; hazards:number[]}
export function evaluateRoom(plan:RoomPlan, entries:RoomEntries, ids:PlayerId[]):RoomVerdict {
  const passed:Record<PlayerId,boolean>={}, results:Record<PlayerId,number[]>={};
  const picked=ids.filter(id=>entries[id]!==undefined);
  const attackers=picked.filter(id=>roleOf(plan,id)==="saboteur");
  const guests=picked.filter(id=>roleOf(plan,id)==="guest");
  const v=(id:PlayerId)=>entries[id]?.[0]??-1;
  const values=guests.map(v);
  const hazards=asymmetric(plan.kind)?(attackers.length?attackers.map(v):plan.secret.slice(0,plan.kind==="skewers"?2:3)):[];
  const score=(id:PlayerId)=> entries[id]?.reduce((total, x, i)=>total+(x===plan.secret[i]?1:0),0)??0;
  for(const id of ids){
    const entry=entries[id], n=v(id); passed[id]=false;results[id]=[];
    if(!entry)continue;
    const attacker=roleOf(plan,id)==="saboteur";
    switch(plan.kind){
      case "greed": {
        const lo=Math.min(...values), hi=Math.max(...values);
        passed[id]=values.length<3?n<=5: n>lo&&n<hi;results[id]=[n];break;
      }
      case "lifts": {
        const left=values.filter(x=>x===0).length,right=values.length-left;
        passed[id]=left===0||right===0 || n!==(left===right?plan.secret[0]:left>right?0:1);results[id]=[n,left,right];break;
      }
      case "chalices":passed[id]=attacker?guests.some(g=>v(g)===n):!hazards.includes(n);results[id]=[n];break;
      case "skewers":passed[id]=attacker?guests.some(g=>hitLine(v(g),n)):!hazards.some(h=>hitLine(n,h));results[id]=[n];break;
      case "pegs":{
        const landing=(drop:number)=>plan.secret[3+drop]??0;
        passed[id]=attacker?guests.some(g=>landing(v(g))===n):!hazards.includes(landing(n));results[id]=attacker?[n]:[n,landing(n)];break;
      }
      case "scratch":passed[id]=entry.every(x=>!plan.secret.includes(x));results[id]=entry;break;
      case "math":{const s=score(id);passed[id]=picked.length===1?s>=4:rankPass(picked.map(score),s)&&s>0;results[id]=[s];break;}
      case "phones":passed[id]=true;results[id]=[n];break;
      case "gifts":passed[id]=true;results[id]=[n,plan.secret[n]??0];break;
      case "counting":{const s=-Math.abs(n-(plan.secret[0]??0));passed[id]=s===0|| (picked.length>1&&rankPass(picked.map(x=>-Math.abs(v(x)-(plan.secret[0]??0))),s));results[id]=[n];break;}
      case "roasted":{const target=(plan.data[0]??5)*1000;const s=Math.abs(n-target);
        passed[id]=s<=1200||picked.length>1&&rankPass(picked.map(x=>-Math.abs(v(x)-target)),-s);results[id]=[n,target];break;}
      case "shadow":{const target=plan.data[0]??0;
        passed[id]=distance(n,target)<=15||picked.length>1&&rankPass(picked.map(x=>-distance(v(x),target)),-distance(n,target));results[id]=[n,target];break;}
    }
  }
  return {passed,results,hazards:plan.kind==="scratch"?plan.secret:hazards};
}
