import type { Fact, Rng } from "@opg/sdk";
import type { Question } from "./state";
type Set=[string,string,string,string];
const RU:Set[]=[
 ["Что относится к знакам зодиака?","Телец","Рак","Кит"],
 ["Какие месяцы имеют 31 день?","Декабрь","Январь","Февраль"],
 ["Какие предметы связаны с Новым годом?","Куранты","Мишура","Пасхальный кулич"],
 ["Какие животные — млекопитающие?","Белый медведь","Дельфин","Пингвин"],
 ["Где зимой в Северном полушарии бывает полярная ночь?","Мурманск","Северный полюс","Сочи"],
 ["Какие числа делятся на три?","27","123","2027"],
 ["Какие из этих городов находятся в России?","Рыбинск","Тутаев","Таллин"],
 ["Что является планетой Солнечной системы?","Марс","Нептун","Луна"],
];
const EN:Set[]=[
 ["Which are zodiac signs?","Taurus","Cancer","Whale"],
 ["Which months have 31 days?","December","January","February"],
 ["Which are festive decorations?","Tinsel","Baubles","Traffic cones"],
 ["Which animals are mammals?","Polar bear","Dolphin","Penguin"],
 ["Which are in the Arctic?","North Pole","Svalbard","Sydney"],
 ["Which numbers are divisible by 3?","27","123","2027"],
 ["Which are capital cities?","Paris","Oslo","Florence"],
 ["Which are planets?","Mars","Neptune","Moon"],
];
const HE:Set[]=[
 ["אילו הם מזלות?","שור","סרטן","לווייתן"],
 ["באילו חודשים יש 31 ימים?","דצמבר","ינואר","פברואר"],
 ["אילו הם קישוטי חג?","שרשרת אורות","כדורי קישוט","תמרור"],
 ["אילו בעלי חיים הם יונקים?","דוב קוטב","דולפין","פינגווין"],
 ["אילו נמצאים באזור הארקטי?","הקוטב הצפוני","סבאלברד","סידני"],
 ["אילו מספרים מתחלקים ב-3?","27","123","2027"],
 ["אילו הן ערי בירה?","פריז","אוסלו","פירנצה"],
 ["אילו הם כוכבי לכת?","מאדים","נפטון","ירח"],
];
export function finalQuestions(prompt:string,count:number,rng:Rng):Question[]{
 const deck=/[\u0590-\u05ff]/u.test(prompt)?HE:/[\u0400-\u04ff]/u.test(prompt)?RU:EN;
 return rng.shuffle(deck).slice(0,count).map(([prompt,a,b,c],i)=>{
  const choices=rng.shuffle([{label:a,correct:true},{label:b,correct:true},{label:c,correct:false}]);
  return {id:"final-original-"+i,prompt,options:choices.map(x=>x.label),correct:-1,finalCorrect:choices.flatMap((x,j)=>x.correct?[j]:[]),source:""};
 });
}

export function isFinalFact(fact:Fact):boolean {return fact.id.startsWith("midnight-final-");}
export function dealtFinalQuestions(facts:readonly Fact[],count:number,rng:Rng):Question[] {
 return rng.shuffle(facts.filter(fact=>isFinalFact(fact)&&fact.alternates.length>0&&fact.decoys.length>0)).slice(0,count).map(fact=>{
  const choices=rng.shuffle([{label:fact.answer,correct:true},{label:fact.alternates[0]!,correct:true},{label:fact.decoys[0]!,correct:false}]);
  return {id:fact.id,prompt:fact.prompt,options:choices.map(x=>x.label),correct:-1,finalCorrect:choices.flatMap((x,j)=>x.correct?[j]:[]),source:fact.source.title};
 });
}
