import { useState, type CSSProperties, type ComponentProps } from "react";
import { Avatar, Button, Card, Marker, PhoneScreen, PhoneStrip, Timer, TvHeader, type GameUi } from "@opg/ui";
import type { PlayerSummary } from "@opg/protocol";
import type { CourtAction, CourtHostView, CourtPlayerView, Phase } from "../state";
import { replaceWord, wordsOf, wordChoices } from "../index";

type CourtUi = GameUi<CourtHostView,CourtPlayerView,CourtAction>;
type TV = ComponentProps<CourtUi["Host"]>;
type Mobile = ComponentProps<CourtUi["Phone"]>;
const TITLE="Новогодний суд";
const PHASE={claim:"Дело поступает в суд",debate1:"Первое слушание",twist:"Неожиданный поворот",debate2:"Повторное слушание",reveal:"Вердикт"} satisfies Record<Phase,string>;
const ASSET="/festival/kitbitz/";
function name(players:readonly PlayerSummary[],id:string|null):string{return players.find(p=>p.id===id)?.name??"От игры";}
function IconAsset({file,size}:{file:string;size:number}){return <img aria-hidden="true" alt="" src={`${ASSET}${file}.webp`} width={size} height={size} className="court-asset"/>;}
function Face({players,id,size}:{players:readonly PlayerSummary[];id:string;size:number}){return <Avatar id={players.find(p=>p.id===id)?.avatar??"star"} size={size} alt={name(players,id)}/>;}
function Podium({id,players,side,earned}:{id:string;players:readonly PlayerSummary[];side:"left"|"right";earned?:number}){
  return <article className={`court-podium court-${side}`}>
    <div className="court-stance">{side==="left"?"ЗА":"ПРОТИВ"}</div>
    <Face players={players} id={id} size={172}/>
    <div className="court-speaker-name">{name(players,id)}</div>
    <div className="court-lectern" aria-hidden="true"><IconAsset file="book" size={48}/></div>
    {earned!==undefined?<div className="court-earned">+{earned} очков</div>:null}
  </article>;
}
function Scale({view,players}:{view:CourtHostView;players:readonly PlayerSummary[]}){
  const positions=[-2,-1,0,1,2];
  return <section className="court-scale" aria-label="Шкала симпатий присяжных">
    <div className="court-scale-labels"><span>Убедил «за»</span><span>Нейтрально</span><span>Убедил «против»</span></div>
    <div className="court-track" aria-hidden="true"/>
    <div className="court-jury-grid">{positions.map(pos=><div key={pos} className="court-jury-place" data-side={pos}>
      {view.jury.filter(id=>(view.leans[id]??0)===pos).map(id=><div className="court-juror" key={id}><Face players={players} id={id} size={48}/></div>)}
    </div>)}</div>
    <div className="court-jury-legend">{view.jury.map(id=><div key={id} className="court-legend-person"><Face players={players} id={id} size={30}/><span>{name(players,id)}</span><strong>{voteSymbol(view.leans[id]??0)}</strong></div>)}</div>
  </section>;
}
function SpeakerRow({view,players}:{view:CourtHostView;players:readonly PlayerSummary[]}){
  if(!view.pair)return null;
  return <div className="court-speakers"><Podium id={view.pair.left} players={players} side="left" earned={view.earned?.left}/><Podium id={view.pair.right} players={players} side="right" earned={view.earned?.right}/></div>;
}
function Statement({view}:{view:CourtHostView}){
  if(view.phase==="claim")return <div className="court-scroll"><IconAsset file="book" size={76}/><Marker size={60} level={1}>Присяжные, придумайте обвинение!</Marker><p>Абсурдное утверждение, которое можно защищать и опровергать.</p></div>;
  if(view.phase==="twist")return <div className="court-scroll"><div className="court-caption">ДЕЛО ПЕРЕСМАТРИВАЕТСЯ</div><Marker size={48} level={1}>{view.claim}</Marker><p>Присяжные: выберите слово и предложите ему замену.</p></div>;
  return <div className="court-scroll"><div className="court-caption">{view.modified?"НОВАЯ РЕДАКЦИЯ ДЕЛА":"УТВЕРЖДЕНИЕ"}</div><Marker size={48} level={1}>{view.modified??view.claim}</Marker>{view.modified&&view.phase!=="reveal"?<p>Одно слово изменилось. Продолжайте спор, не меняя сторону.</p>:null}</div>;
}
function winnerTitle(view:CourtHostView,players:readonly PlayerSummary[]):string{
  const pair=view.pair,earned=view.earned;
  if(!pair||!earned||earned.left===earned.right)return "Ничья!";
  return `${name(players,earned.left>earned.right?pair.left:pair.right)} убедительнее!`;
}
function twistLabel(view:CourtHostView):string{
  const replacement=view.selectedReplacement;
  const old=view.claim&&replacement?wordsOf(view.claim)[replacement.index]:null;
  return old&&replacement?`${old} → ${replacement.word}`:"Слово изменено";
}
function Verdict({view,players}:{view:CourtHostView;players:readonly PlayerSummary[]}){
  return <div className="court-verdict"><Marker size={42} level={2}>{winnerTitle(view,players)}</Marker><div className="court-verdict-line">{view.claimBy?`Дело придумал(а): ${name(players,view.claimBy)}`:"Дело от праздничного суда"} · {twistLabel(view)} · {view.twistBy?`Подставу устроил(а): ${name(players,view.twistBy)}`:"Подстава от игры"}</div><div className="court-pause">Ведущий нажмёт «Далее», когда все будут готовы.</div></div>;
}
function AudienceStage({view,players}:{view:CourtHostView;players:readonly PlayerSummary[]}){
  if(view.phase==="debate1"||view.phase==="debate2")return <Scale view={view} players={players}/>;
  if(view.phase==="reveal")return <Verdict view={view} players={players}/>;
  return <div className="court-ready"><div className="court-ready-title">{view.doneIds.length} из {view.jury.length} присяжных готовы</div><div className="court-ready-faces">{view.jury.map(id=><div className="court-ready-person" key={id} data-done={view.doneIds.includes(id)}><Face players={players} id={id} size={64}/><span>{name(players,id)}</span></div>)}</div></div>;
}
function Host({view,room,deadline,timerStartedAt,clock}:TV){
  return <div className="court-tv" data-court-phase={view.phase}>
    <TvHeader variant="game" gameName={TITLE} progress={`Дело ${view.pair?.number??1} из ${view.roundCount} · ${PHASE[view.phase]}`} roomCode={room.code}/>
    <div className="court-central"><div className="court-top"><Statement view={view}/>{view.phase!=="reveal"?<Timer deadline={deadline} startedAt={timerStartedAt} clock={clock} size={112}/>:null}</div>
      <SpeakerRow view={view} players={room.players}/>
      <AudienceStage view={view} players={room.players}/>
    </div>
  </div>;
}
const inputStyle:CSSProperties={width:"100%",padding:"12px",background:"#fff9e8",color:"#26372f",border:"2px solid #ba9a5d",borderRadius:12,font:"inherit",fontSize:18,boxSizing:"border-box"};
function ClaimForm({view,send}:{view:CourtPlayerView;send:(a:CourtAction)=>void}){
  const [text,setText]=useState("");
  if(view.myClaim)return <Card className="court-phone-card" style={{padding:18}}><Marker size={26} level={1}>Заявление принято!</Marker><p>{view.myClaim}</p><p>Суд выберет одно из предложений.</p></Card>;
  const valid=text.trim().length>=5&&wordsOf(text).length>=2;
  return <form className="court-phone-form" onSubmit={e=>{e.preventDefault();if(valid&&view.pair)send({type:"claim",round:view.pair.number,text});}}><Marker size={30} level={1}>Придумайте дело</Marker><p>Напишите абсурдное утверждение. Например: «Оливье обязано получить собственный паспорт».</p><label htmlFor="court-claim">Утверждение</label><textarea id="court-claim" style={{...inputStyle,minHeight:116,resize:"vertical"}} value={text} maxLength={100} onChange={e=>setText(e.target.value)}/><Button fullWidth disabled={!valid} onClick={()=>{if(valid&&view.pair)send({type:"claim",round:view.pair.number,text});}}>Отправить</Button></form>;
}
function TwistForm({view,send}:{view:CourtPlayerView;send:(a:CourtAction)=>void}){
  const [index,setIndex]=useState<number|null>(null);const [word,setWord]=useState("");
  if(view.myTwist)return <Card className="court-phone-card" style={{padding:18}}><Marker size={26} level={1}>Подстава принята!</Marker><p>Ждём остальные предложения.</p></Card>;
  const modified=index!==null&&view.claim?replaceWord(view.claim,{index,word}):null;
  return <form className="court-phone-form" onSubmit={e=>{e.preventDefault();if(modified&&index!==null&&view.pair)send({type:"twist",round:view.pair.number,index,word});}}><Marker size={30} level={1}>Подмените слово</Marker><p>Нажмите на слово, которое хотите заменить.</p><fieldset className="court-word-list" aria-label="Выберите слово">{wordChoices(view.claim??"").map(choice=><button type="button" className="court-word" key={choice.offset} aria-pressed={choice.index===index} onClick={()=>setIndex(choice.index)}>{choice.word}</button>)}</fieldset><label htmlFor="court-twist">Новое слово</label><input id="court-twist" style={inputStyle} value={word} maxLength={28} onChange={e=>setWord(e.target.value)} placeholder="Например: мандарин"/>{modified?<p className="court-preview">{modified}</p>:null}<Button fullWidth disabled={!modified} onClick={()=>{if(modified&&index!==null&&view.pair)send({type:"twist",round:view.pair.number,index,word});}}>Подменить</Button></form>;
}
function voteAria(n:number):string{if(n===0)return "Нейтрально";return n<0?`За ${Math.abs(n)*100}`:`Против ${n*100}`;}
function voteSymbol(n:number):string{if(n===0)return "·";return n<0?`←${Math.abs(n)}`:`${n}→`;}
function voteText(value:number):string{if(value===0)return "Пока нейтрально";return value<0?`Поддерживаете «за» на ${Math.abs(value)*100} очков`:`Поддерживаете «против» на ${value*100} очков`;}
function VoteControl({view,send,players}:{view:CourtPlayerView;send:(a:CourtAction)=>void;players:readonly PlayerSummary[]}){
  const [value,setValue]=useState(view.myLean);const phase=view.phase;const p=view.pair;
  function update(n:number){setValue(n);if(p&&(phase==="debate1"||phase==="debate2"))send({type:"lean",phase,round:p.number,value:n});}
  return <Card className="court-phone-card court-ballot" style={{padding:16}}><Marker size={28} level={1}>Кто убедил?</Marker><p>Меняйте своё мнение прямо во время выступления.</p><div className="court-ballot-names"><span>{name(players,p?.left??null)} · за</span><span>{name(players,p?.right??null)} · против</span></div><input aria-label="Шкала симпатий" type="range" min={-2} max={2} step={1} value={value} onChange={e=>update(Number(e.target.value))}/><div className="court-vote-buttons">{[-2,-1,0,1,2].map(n=><button type="button" key={n} aria-label={voteAria(n)} aria-pressed={value===n} onClick={()=>update(n)}>{voteSymbol(n)}</button>)}</div><p className="court-preview">{voteText(value)}</p></Card>;
}
function speakerHeading(phase:Phase):string{if(phase==="claim")return "Готовьтесь выступать";if(phase==="twist")return "Следите за изменением";return "Ваша речь";}
function speakerHint(phase:Phase,left:boolean):string{if(phase==="claim")return "Присяжные готовят обвинение.";if(phase==="twist")return "Присяжные меняют одно слово. Скоро продолжите.";return left?"Защищайте утверждение вслух. Убедите присяжных!":"Оспаривайте утверждение вслух. Убедите присяжных!";}
function SpeakerCard({view}:{view:CourtPlayerView}){const left=view.role==="left";return <Card className={`court-phone-card court-speaker-card court-${left?"left":"right"}`} style={{padding:18}}><div className="court-stance">{left?"ЗА":"ПРОТИВ"}</div><Marker size={29} level={1}>{speakerHeading(view.phase)}</Marker><p>{speakerHint(view.phase,left)}</p></Card>;}
function PhoneVerdict({view,room}:{view:CourtPlayerView;room:Mobile["room"]}){
  const p=view.pair,me=room.players.find(person=>person.id===room.you);
  return <Card className="court-phone-card" style={{padding:18}}><Marker size={28} level={1}>Вердикт</Marker><p>{p?`${name(room.players,p.left)} +${view.earned?.left??0} · ${name(room.players,p.right)} +${view.earned?.right??0}`:""}</p><p>{me?.isVip?"Нажмите «Далее», когда все будут готовы.":"Ждём решения ведущего."}</p></Card>;
}
function PhoneControls({view,room,send}:{view:CourtPlayerView;room:Mobile["room"];send:(a:CourtAction)=>void}){
  const round=view.pair?.number??1;
  if(view.phase==="reveal")return <PhoneVerdict view={view} room={room}/>;
  if(view.role!=="jury")return <SpeakerCard view={view}/>;
  if(view.phase==="claim")return <ClaimForm key={round} view={view} send={send}/>;
  if(view.phase==="twist")return <TwistForm key={round} view={view} send={send}/>;
  return <VoteControl key={`${round}-${view.phase}`} view={view} players={room.players} send={send}/>;
}
function PhoneStatement({view}:{view:CourtPlayerView}){
  const text=view.modified??view.claim;
  if(!text||view.phase==="twist")return null;
  return <div className="court-phone-statement"><div className="court-caption">{view.modified?"НОВАЯ РЕДАКЦИЯ":"ДЕЛО"}</div>{text}</div>;
}
function Phone({view,room,deadline,timerStartedAt,clock,send}:Mobile){
  const round=view.pair?.number??1;
  return <PhoneScreen style={{background:"linear-gradient(180deg,#223d34,#172f29)",color:"#fff5d8"}}><div className="court-phone" data-court-phase={view.phase}><PhoneStrip gameName={TITLE} progress={`Дело ${round} из ${view.roundCount} · ${PHASE[view.phase]}`} right={view.phase!=="reveal"?<Timer deadline={deadline} startedAt={timerStartedAt} clock={clock} size={72}/>:undefined}/><PhoneStatement view={view}/><PhoneControls view={view} room={room} send={send}/></div></PhoneScreen>;
}
export const newyearCourtUi:CourtUi={Host,Phone};
