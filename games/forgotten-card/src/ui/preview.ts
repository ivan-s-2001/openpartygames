import { DEFAULT_ROOM_OPTIONS,type HostRoomView,type PlayerRoomView,type PlayerSummary } from "@opg/protocol";
import { createRng,type CardPromptContent,type GameContext } from "@opg/sdk";
import { forgottenCard,setup,onAction,onDeadline,hostView,playerView } from "../index";
import { TEMPLATES,type CardState } from "../state";

const players:PlayerSummary[]=["Ваня","Наташа","Саша","Полина","Серёжа"].map((name,i)=>({id:`p${i}`,name,avatar:"star",connected:true,isVip:i===0,crowns:0,waitingForNextGame:false}));
const ctx:GameContext<CardPromptContent>={players,connectedIds:players.map(p=>p.id),rng:createRng(17),now:1735689600000,vipId:"p0",content:{kind:"card-prompts",items:[
 {id:"a",prompt:"Коту, который свалил ёлку",greetings:["С любовью!","С Новым годом!","Ты чудо!"],gift:"Пожизненная подписка на мишуру."},
 {id:"b",prompt:"Соседу, который сверлит 1 января",greetings:["Крепких нервов!","С праздником!","Желаю тишины…"],gift:"Сертификат на один тихий вечер (после ремонта)."},
 {id:"c",prompt:"Гостю, который принёс тазик оливье",greetings:["Изобилия!","Спасибо за всё!","Пусть мечты сбываются!"],gift:"Диплом заслуженного майонезиста."},
]}};
const category=setup(ctx);
const template=onAction(category,"p0",{type:"category",id:"a"},ctx);
const templateDone=onAction(template,"p0",{type:"template",template:"gift",greeting:0},ctx);
let write=template;
for(const [i,p] of players.entries())write=onAction(write,p.id,{type:"template",template:TEMPLATES[i%TEMPLATES.length]??"gift",greeting:i%3},ctx);
const writeDone=onAction(write,"p0",{type:"write",text:"Желаю не падать вместе с ёлкой!"},ctx);
let vote=write;
for(const p of players)vote=onAction(vote,p.id,{type:"write",text:"В новом году не забудь: мишура не является частью рациона."},ctx);
const judge=players.find(p=>playerView(vote,p.id).canVote)?.id??"p0";
const author=players.find(p=>!playerView(vote,p.id).canVote)?.id??"p0";
const voted=onAction(vote,judge,{type:"vote",round:1,pick:"card-0"},ctx);
let reveal=vote;
for(const p of players.filter(candidate=>playerView(vote,candidate.id).canVote))reveal=onAction(reveal,p.id,{type:"vote",round:1,pick:"card-0"},ctx);
let gift=reveal;
while(gift.phase!=="gift")gift=onDeadline(gift,{...ctx,now:gift.deadline??ctx.now});
const worst={...reveal,drafts:Object.fromEntries(Object.entries(reveal.drafts).map(([id,d])=>[id,{...d,text:"Оченьдлинноепоздравление".repeat(5).slice(0,100)}]))};
const {id,name,blurb,minPlayers,maxPlayers,minutes}=forgottenCard;
function base(s:CardState){
 return {code:"BCDF",phase:"in-game" as const,lobbyScreen:"pick" as const,players,vipId:"p0",locked:false,selectedGameId:id,packs:[],games:[{id,name,blurb,minPlayers,maxPlayers,minutes,noTv:false,hasQuick:false,hasContentInLanguage:true}],lastResult:null,serverNow:ctx.now,sharedScreen:true,hostConnected:true,contentLanguage:"ru" as const,options:DEFAULT_ROOM_OPTIONS,game:{id,view:hostView(s),stage:null,canReact:s.phase==="reveal"||s.phase==="gift",deadline:s.deadline,timerStartedAt:null}};
}
function tv(s:CardState,label:string){
 const view=hostView(s),room:HostRoomView={...base(s),role:"host"};return {label,surface:"host" as const,view,room};
}
function phone(s:CardState,label:string,who="p0"){
 const view=playerView(s,who),b=base(s),room:PlayerRoomView={...b,role:"player",you:who,game:{...b.game,view}};return {label,surface:"phone" as const,view,room};
}
export const forgottenCardPreviews=[
 tv(category,"TV: choose category"),phone(category,"Phone: choose category"),phone(category,"Phone: waiting category","p1"),
 tv(template,"TV: choose template"),phone(template,"Phone: choose template"),phone(templateDone,"Phone: template submitted"),
 tv(write,"TV: write message"),phone(write,"Phone: write message"),phone(writeDone,"Phone: message submitted"),
 tv(vote,"TV: anonymous duel"),phone(vote,"Phone: vote",judge),phone(vote,"Phone: author waiting",author),phone(voted,"Phone: vote accepted",judge),
 tv(reveal,"TV: reveal"),phone(reveal,"Phone: reveal",judge),
 tv(gift,"TV: final gift"),phone(gift,"Phone: final gift"),
 tv(worst,"TV: worst case, 100-character words"),phone(worst,"Phone: worst case, 100-character words"),
];
