import { useState, type ComponentProps } from "react";
import { format,useLocale,type Dictionary } from "@opg/i18n";
import { Button, PhoneScreen,PhoneStrip,Timer,TvHeader,type GameUi } from "@opg/ui";
import type { PlayerSummary } from "@opg/protocol";
import { TEMPLATES,type Template,type Card,type CardAction,type CardHostView,type CardPlayerView } from "../state";

type Ui=GameUi<CardHostView,CardPlayerView,CardAction>;
type TV=ComponentProps<Ui["Host"]>;
type Mobile=ComponentProps<Ui["Phone"]>;
type Copy=Dictionary["forgottenCard"];
const art=(id:Template)=>`/festival/kitbitz/${id}.webp`;
function name(players:readonly PlayerSummary[],id:string|undefined):string{
 return players.find(p=>p.id===id)?.name??"";
}
function Postcard({card,revealed=false}:{card:Card;revealed?:boolean}){
 return <article className={`fc-postcard fc-template-${card.template}${revealed?" fc-opened":""}`}>
  <div className="fc-paper-edge" aria-hidden="true"/>
  <div className="fc-card-illustration"><img src={art(card.template)} alt="" /></div>
  <div className="fc-content"><div className="fc-greeting">{card.greeting}</div>{card.text&&<div className="fc-punchline">{card.text}</div>}</div>
  <div className="fc-stamp" aria-hidden="true">✴</div>
 </article>;
}
function Progress({view,c}:{view:CardHostView;c:Copy}){
 return <div className="fc-progress"><div className="fc-progress-rail" aria-hidden="true"><div style={{width:`${view.progress/Math.max(1,view.total)*100}%`}}/></div>{format(c.progress,{n:view.progress,total:view.total})}</div>;
}
function Title({children}:{children:string}){return <h2 className="fc-title">{children}</h2>;}
function CategoryTV({view,c}:{view:CardHostView;c:Copy}){
 return <div className="fc-center"><Title>{c.category}</Title><div className="fc-category-board">
  {view.options.map((option,i)=><div className="fc-category-envelope" key={option.id}><span className="fc-number">{i+1}</span><img src="/festival/kitbitz/ornament_gold.webp" alt=""/><span>{option.prompt}</span></div>)}
 </div><p>{c.categoryHost}</p></div>;
}
function CreationTV({view,c}:{view:CardHostView;c:Copy}){
 return <div className="fc-center"><Title>{view.phase==="template"?c.template:c.write}</Title><p className="fc-occasion">{view.category?.prompt}</p>
  <div className="fc-desk" aria-hidden="true"><div className="fc-desk-card"><img src="/festival/kitbitz/snowman.webp" alt=""/></div><div className="fc-desk-card"><img src="/festival/kitbitz/gift.webp" alt=""/></div><div className="fc-desk-card"><img src="/festival/kitbitz/tree.webp" alt=""/></div></div>
  <Progress view={view} c={c}/></div>;
}
function DuelTV({view,players,c}:{view:CardHostView;players:readonly PlayerSummary[];c:Copy}){
 const duel=view.duel;if(!duel)return null;
 const revealed=view.phase==="reveal";
 return <div className="fc-center fc-duel-screen">
  <h2 className="fc-occasion">{view.category?.prompt}</h2>
  <div className="fc-duel-heading">{format(c.duel,{n:duel.number,total:view.roundCount})} · {revealed?c.reveal:c.vote}</div>
  <div className="fc-duel-grid">
   {duel.cards.map((card)=><div key={card.id} className="fc-duel-entry">
    <Postcard card={card} revealed={revealed}/>
    {revealed&&<div className="fc-author"><span>{name(players,duel.authors?.[card.id])}</span><span>{format(c.votes,{n:duel.counts?.[card.id]??0})}</span></div>}
   </div>)}
  </div>
  {revealed?<p className="fc-reveal-wait">{c.continueWait}</p>:<Progress view={view} c={c}/>}
 </div>;
}
function GiftTV({view,players,c}:{view:CardHostView;players:readonly PlayerSummary[];c:Copy}){
 const gift=view.gifts[0];if(!gift)return null;
 const names=view.gifts.map(g=>name(players,g.author)).join(", ");
 return <div className="fc-center fc-gift-stage"><Title>{c.gift}</Title><h3 className="fc-winner-names">{names}</h3>
  <div className="fc-gift-layout"><Postcard card={gift.card} revealed/><div className="fc-gift-box"><img src="/festival/kitbitz/chest-open.webp" alt=""/><p>{gift.message}</p></div></div>
  <p>{c.continueWait}</p>
 </div>;
}
function Host({view,room,deadline,timerStartedAt,clock}:TV){
 const {t}=useLocale();const c=t.forgottenCard;
 const timed=view.phase!=="reveal"&&view.phase!=="gift";
 return <div className="fc-stage" data-card-phase={view.phase}>
  <TvHeader variant="game" roomCode={room.code} gameName={c.title} actions={timed?<Timer size={132} deadline={deadline} startedAt={timerStartedAt} clock={clock}/>:undefined}/>
  {view.phase==="category"&&<CategoryTV view={view} c={c}/>}
  {(view.phase==="template"||view.phase==="write")&&<CreationTV view={view} c={c}/>}
  {(view.phase==="vote"||view.phase==="reveal")&&<DuelTV view={view} players={room.players} c={c}/>}
  {view.phase==="gift"&&<GiftTV view={view} players={room.players} c={c}/>}
 </div>;
}
function Wait({text}:{text:string}){return <div className="fc-phone-wait"><img src="/festival/kitbitz/gift.webp" alt=""/><p>{text}</p></div>;}
function CategoryPhone({view,room,send,c}:{view:CardPlayerView;room:Mobile["room"];send:Mobile["send"];c:Copy}){
 if(room.vipId!==room.you)return <Wait text={c.categoryHost}/>;
 return <><Title>{c.category}</Title><div className="fc-category-options">{view.options.map(o=><Button fullWidth key={o.id} onClick={()=>send({type:"category",id:o.id})}>{o.prompt}</Button>)}</div></>;
}
function TemplatePhone({view,send,c}:{view:CardPlayerView;send:Mobile["send"];c:Copy}){
 const [template,setTemplate]=useState<Template>("gift");
 const [greeting,setGreeting]=useState(0);
 if(view.own)return <Wait text={c.ready}/>;
 const greetings=view.category?.greetings??[];
 return <>
  <Title>{c.template}</Title><p>{c.templateHint}</p>
  <div className="fc-template-options">{TEMPLATES.map((item)=><button type="button" aria-pressed={template===item} aria-label={item} className={`fc-template-tile fc-template-${item}`} key={item} onClick={()=>setTemplate(item)}><img src={art(item)} alt=""/></button>)}</div>
  <Postcard card={{id:"preview",template,greeting:greetings[greeting]??"",text:""}}/>
  <div className="fc-greeting-options">{greetings.map((g,i)=><button type="button" aria-pressed={greeting===i} key={g} onClick={()=>setGreeting(i)}>{g}</button>)}</div>
  <Button fullWidth disabled={!greetings.length} onClick={()=>send({type:"template",template,greeting})}>{c.send}</Button>
 </>;
}
function WritePhone({view,send,c}:{view:CardPlayerView;send:Mobile["send"];c:Copy}){
 const [text,setText]=useState("");
 const own=view.own;if(!own||own.text!==null)return <Wait text={c.ready}/>;
 const greeting=view.category?.greetings[own.greeting]??"";
 return <><Title>{c.write}</Title><p>{c.writeHint}</p><Postcard card={{id:"preview",template:own.template,greeting,text}}/>
  <textarea className="fc-input" maxLength={100} aria-label={c.write} placeholder={c.writeHint} value={text} onChange={e=>setText(e.target.value)}/>
  <Button fullWidth disabled={!text.trim()} onClick={()=>send({type:"write",text})}>{c.send}</Button>
 </>;
}
function VotePhone({view,send,c}:{view:CardPlayerView;send:Mobile["send"];c:Copy}){
 if(view.myVote)return <Wait text={c.voted}/>;
 if(!view.canVote)return <Wait text={c.yourCard}/>;
 const duel=view.duel;if(!duel)return null;
 return <><Title>{c.vote}</Title><p>{c.voteHint}</p><div className="fc-ballot">{duel.cards.map(card=><button type="button" className="fc-vote-card" aria-label={`${card.greeting} ${card.text}`} key={card.id} onClick={()=>send({type:"vote",round:duel.number,pick:card.id})}><Postcard card={card}/></button>)}</div></>;
}
function RevealPhone({view,players,c}:{view:CardHostView;players:readonly PlayerSummary[];c:Copy}){
 return <><Title>{view.phase==="gift"?c.gift:c.reveal}</Title>
  {view.phase==="gift"?view.gifts.map(g=><div key={g.card.id} className="fc-phone-result"><Postcard card={g.card} revealed/><p>{name(players,g.author)} · {g.message}</p></div>):view.duel?.cards.map(card=><div className="fc-phone-result" key={card.id}><Postcard card={card} revealed/><p>{name(players,view.duel?.authors?.[card.id])} · {format(c.votes,{n:view.duel?.counts?.[card.id]??0})}</p></div>)}
  <p>{c.continueWait}</p>
 </>;
}
function Phone(props:Mobile){
 const {view,room,deadline,timerStartedAt,clock,send}=props;
 const {t}=useLocale();const c=t.forgottenCard;
 return <PhoneScreen roomCode={room.code}>
  <PhoneStrip gameName={c.title} right={view.phase!=="reveal"&&view.phase!=="gift"?<Timer deadline={deadline} startedAt={timerStartedAt} clock={clock} size={68}/>:undefined}/>
  <div className="fc-phone" data-card-phase={view.phase}>
   {view.phase==="category"&&<CategoryPhone view={view} room={room} send={send} c={c}/>}
   {view.phase==="template"&&<TemplatePhone view={view} send={send} c={c}/>}
   {view.phase==="write"&&<WritePhone view={view} send={send} c={c}/>}
   {view.phase==="vote"&&<VotePhone view={view} send={send} c={c}/>}
   {(view.phase==="reveal"||view.phase==="gift")&&<RevealPhone view={view} players={room.players} c={c}/>}
  </div>
 </PhoneScreen>;
}
function Watch({view,room}:ComponentProps<NonNullable<Ui["Watch"]>>){
 const {t}=useLocale();return <div className="fc-phone"><RevealPhone view={view} players={room.players} c={t.forgottenCard}/></div>;
}
export const forgottenCardUi:Ui={Host,Phone,Watch};
