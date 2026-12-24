import {describe,it,expect} from "vitest";
import {createRng,type FactContent,type GameContext,type Fact} from "@opg/sdk";
import {midnightSurvival,setup} from "./index";
import {isFinalFact} from "./final";
import {dealGroupedPool,usedAfterDeal} from "../../../packages/sdk/src/deal";
import type {GamePlayer} from "@opg/sdk";
const players:GamePlayer[]=["a","b","c","d","e"].map(id=>({id,name:id,avatar:"star"}));
function item(id:string,final=false):Fact{return {id,prompt:"Вопрос "+id+" ____",answer:"Да",alternates:final?["Конечно"]:[],decoys:["Нет","Никогда","Не знаю"],source:{title:"Тест",url:"https://example.com"}}}
const content:FactContent={kind:"facts",items:[...Array.from({length:72},(_,i)=>item("main-"+i)),...Array.from({length:36},(_,i)=>item("midnight-final-"+i,true))]};
describe("repeat New Year games",()=>{
 it("deals six full parties with different 12 quizzes and 6 final questions each",()=>{
  let used:string[]=[];
  for(let turn=0;turn<6;turn++){
   const rng=createRng(turn+41);
   const groups=midnightSurvival.dealGroups!(content,5);
   const draw=dealGroupedPool(content,used,groups,rng);
   expect(draw.content.kind).toBe("facts");
   const ctx:GameContext<FactContent>={players,connectedIds:players.map(p=>p.id),now:0,rng,content:draw.content as FactContent};
   const state=setup(ctx);
   const dealt=midnightSurvival.usedContentIds!(state);
   expect(state.quizCount).toBe(12);
   expect(state.questions.filter(q=>q.finalCorrect)).toHaveLength(6);
   expect(dealt).toHaveLength(18);
   expect(dealt.some(id=>used.includes(id))).toBe(false);
   expect(state.questions.slice(0,12).every(q=>!q.id.startsWith("midnight-final-"))).toBe(true);
   used=usedAfterDeal(draw.retainedUsed,dealt,false);
  }
  expect(used).toHaveLength(108);
  expect(content.items.filter(isFinalFact)).toHaveLength(36);
 });
});
