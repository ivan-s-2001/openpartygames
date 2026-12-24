import {useEffect,useState,type ComponentProps} from "react";
import {useLocale} from "@opg/i18n";
import {type GameUi,Timer,PhoneScreen} from "@opg/ui";
import type {PlayerSummary} from "@opg/protocol";
import {rounds} from "../content";
import type {Action,HostView,PlayerView,Team} from "../state";
import "./scene.css";

type Ui=GameUi<HostView,PlayerView,Action>;
type H=ComponentProps<Ui["Host"]>;
type P=ComponentProps<Ui["Phone"]>;
const ASSET="/festival/kitbitz/";
const tr=(ru:boolean,a:string,b:string)=>ru?a:b;
function teamName(team:Team,ru:boolean){return team===0?tr(ru,"Мандарины","Tangerines"):tr(ru,"Ёлки","Fir trees");}
function Art({name,className=""}:{name:string;className?:string}){return <img className={className} src={ASSET+name+".webp"} alt="" draggable={false}/>;}
function Avatar({player}:{player:PlayerSummary|undefined}){return <img className="mw-avatar" src={ASSET+"avatar-"+(player?.avatar??"star")+".webp"} alt="" draggable={false}/>;}
function Player({member,players,ru}:{member:HostView["members"][number];players:PlayerSummary[];ru:boolean}){
  const player=players.find(p=>p.id===member.id);
  return <div className="mw-worker" data-away={player?.connected===false||undefined}>
    <div className="mw-shipment" data-empty={!member.card||undefined} key={member.card?.id}>
      {member.card?member.card.text[ru?0:1]:tr(ru,"Лента пуста","All clear")}
      {member.card?.sentFrom&&<span className="mw-portal-mark">↪</span>}
    </div>
    <div className="mw-operator"><Avatar player={player}/><div><b>{player?.name??"—"}</b><small>{member.left} {tr(ru,"в очереди","queued")}</small></div></div>
  </div>;
}
function TeamPanel({team,view,players,ru}:{team:Team;view:HostView;players:PlayerSummary[];ru:boolean}){
  return <section className="mw-team" data-team={team}>
    <div className="mw-team-head"><Art name={team===0?"midnight-mandarin":"hero-tree"}/><div><h2>{teamName(team,ru)}</h2><strong>{view.teamScores[team]}</strong><small>{tr(ru,"очков","points")}</small></div></div>
    {view.phase==="play"?<div className="mw-lanes">{view.members.filter(m=>m.team===team).map(m=><Player key={m.id} member={m} players={players} ru={ru}/>)}</div>:<div className="mw-roster">{view.members.filter(m=>m.team===team).map(m=><div key={m.id}><Avatar player={players.find(p=>p.id===m.id)}/><b>{players.find(p=>p.id===m.id)?.name??"—"}</b>{view.phase==="result"&&<span>{m.right} ✓ · {m.wrong} ×</span>}</div>)}</div>}
  </section>;
}
function ScoreEvent({view,players,ru}:{view:HostView;players:PlayerSummary[];ru:boolean}){
  const e=view.event;if(!e)return null;
  const actor=players.find(p=>p.id===e.id)?.name??"—";
  const target=players.find(p=>p.id===e.target)?.name??"—";
  return <output className="mw-event" key={e.rev} data-kind={e.kind}>{actor} {e.kind==="right"?`+${e.points}`:e.kind==="wrong"?tr(ru,"промах","miss"):`↪ ${target}`}</output>;
}
function Host({view,room,deadline,timerStartedAt,clock}:H){
  const {locale}=useLocale();const ru=locale==="ru";
  const round=rounds[Math.max(0,view.round-1)]??rounds[0]!;
  const lead=view.teamScores[0]===view.teamScores[1]?null:view.teamScores[0]>view.teamScores[1]?0:1;
  return <main className="mw-stage" data-phase={view.phase}>
    <header className="mw-title"><Art name="gift"/><div><p>{tr(ru,"НОВОГОДНЯЯ СОРТИРОВОЧНАЯ СТАНЦИЯ","THE HOLIDAY SORTING STATION")}</p><h1>{tr(ru,"Мандариновая война","Mandarin War")}</h1></div><div className="mw-timing">{view.phase==="play"?<Timer size={100} deadline={deadline} clock={clock} startedAt={timerStartedAt}/>:<Art name="clock"/>}<b>{Math.max(1,view.round)} / {view.rounds}</b></div></header>
    <div className="mw-field">
      <TeamPanel team={0} view={view} players={room.players} ru={ru}/>
      <section className="mw-centre">
        {view.phase==="intro"?<><Art className="mw-hero" name="sweets"/><h2>{tr(ru,"Праздник на конвейере!","Holiday rush!")}</h2><p>{tr(ru,"Отправляйте карточки в правильную категорию, быстро передавайте сложные товарищам или через портал соперникам.","Sort cards fast, pass hard ones to a teammate or send them through the portal to your rivals.")}</p><p className="mw-note">{tr(ru,"Очки считаются на игрока: команды из двух и трёх человек равны.","Team scores are averaged per player, so uneven teams stay fair.")}</p></>:view.phase==="play"?<>
          <div className="mw-round"><p>{tr(ru,"Задание раунда","Round task")}</p><h2>{round.title[ru?0:1]}</h2><p>{round.rule[ru?0:1]}</p></div>
          <div className="mw-bins">{round.categories.map((cat,i)=><div className="mw-bin" key={cat[0]} data-bin={i}><Art name={round.art[i]??"gift"}/><b>{cat[ru?0:1]}</b></div>)}</div>
          <div className="mw-portal"><Art name="magic"/><span>{tr(ru,"Портал","Portal")}</span></div><ScoreEvent view={view} players={room.players} ru={ru}/>
        </>:<><Art className="mw-hero" name="chest-open"/><h2>{view.round===view.rounds?tr(ru,"Конвейер закрыт","Warehouse closed"):tr(ru,"Раунд закончен","Round complete")}</h2><p className="mw-result-lead">{lead===null?tr(ru,"Ничья!","Tie!"):teamName(lead,ru)+" "+tr(ru,"впереди!","lead!")}</p><div className="mw-deltas"><span>+{view.roundScores[0]}</span><span>+{view.roundScores[1]}</span></div><p>{tr(ru,"Следующий раунд запускает создатель комнаты.","The room creator starts the next round.")}</p></>}
      </section>
      <TeamPanel team={1} view={view} players={room.players} ru={ru}/>
    </div>
    <footer className="mw-platform"><Art name="tree"/><span>{view.phase==="play"?tr(ru,"Скорость + точность = очки. Портал — один раз на карточку.","Speed + accuracy = points. Each card can transfer once."):tr(ru,"Две команды · три категории · никаких пауз на раздумья","Two teams · three categories · a festive rush")}</span><Art name="tree"/></footer>
  </main>;
}
function Phone({view,room,deadline,timerStartedAt,clock,send}:P){
  const {locale}=useLocale();const ru=locale==="ru";
  const [delivery,setDelivery]=useState<string|null>(null);
  useEffect(()=>{if(delivery===null)return;const timeout=window.setTimeout(()=>setDelivery(null),650);return()=>window.clearTimeout(timeout);},[delivery]);
  const card=view.card;
  const my=view.members.find(m=>m.id===view.you);
  const round=rounds[Math.max(0,view.round-1)]??rounds[0]!;
  const isVip=room.vipId===view.you;
  const canSend=card!==null&&delivery!==card.id+":"+card.rev;
  const targets=view.members.filter(m=>m.id!==view.you&&room.players.find(p=>p.id===m.id)?.connected);
  function act(a:Action){if(card){setDelivery(card.id+":"+card.rev);}send(a);}
  function sort(pick:number){if(card&&canSend)act({type:"sort",round:view.round,id:card.id,rev:card.rev,pick});}
  function pass(target:string){if(card&&canSend)act({type:"pass",round:view.round,id:card.id,rev:card.rev,target});}
  const [transfer,setTransfer]=useState(false);
  return <PhoneScreen style={{padding:0}}>
  <section className="mw-phone" data-team={view.myTeam}>
    <header><Art name={view.myTeam===0?"midnight-mandarin":"hero-tree"}/><div><p>{teamName(view.myTeam,ru)}</p><strong>{view.teamScores[view.myTeam]} <small>{tr(ru,"очков","points")}</small></strong></div>{view.phase==="play"&&<Timer size={62} deadline={deadline} startedAt={timerStartedAt} clock={clock}/>}</header>
    {view.phase!=="play"?<section className="mw-phone-wait">
      <Art name={view.phase==="intro"?"gift":"chest-open"}/>
      <h2>{view.phase==="intro"?tr(ru,"Поехали?","Ready?"):tr(ru,"Раунд завершён","Round complete")}</h2>
      <p>{view.phase==="intro"?tr(ru,"Разбирай карточки по категориям. Не знаешь? Передай другому!","Sort the cards. Stuck? Pass them on!"):tr(ru,"Верно: ","Correct: ")+(my?.right??0)+" · "+tr(ru,"Ошибок: ","Wrong: ")+(my?.wrong??0)}</p>
      {isVip?<button className="mw-main-button" onClick={()=>send({type:"next",round:view.round})}>{view.phase==="intro"?tr(ru,"Начать","Start"):tr(ru,"Дальше","Next")}</button>:<p>{tr(ru,"Ждём создателя комнаты","Waiting for the room creator")}</p>}
    </section>:card===null?<section className="mw-phone-wait"><Art name="sweets"/><h2>{tr(ru,"Очередь разобрана!","All sorted!")}</h2><p>{tr(ru,"Тебе могут передать новую карточку.","A teammate or rival may send you another card.")}</p></section>:<>
      <div className="mw-phone-task"><small>{round.title[ru?0:1]} · {view.round}/{view.rounds}</small><p>{round.rule[ru?0:1]}</p></div>
      <div key={card.id+":"+card.rev} className="mw-phone-card"><small>{card.sentFrom?tr(ru,"ПЕРЕДАНО ТЕБЕ","PASSED TO YOU"):tr(ru,"ТВОЯ КАРТОЧКА","YOUR CARD")}</small><strong>{card.text[ru?0:1]}</strong><span>{my?.left??0} {tr(ru,"в очереди","queued")}</span></div>
      <div className="mw-phone-categories">{round.categories.map((cat,i)=><button key={cat[0]} data-bin={i} disabled={!canSend} onClick={()=>{setTransfer(false);sort(i);}}><Art name={round.art[i]??"gift"}/>{cat[ru?0:1]}</button>)}</div>
      {view.canPass&&targets.length>0&&<div className="mw-transfer"><button className="mw-pass-toggle" aria-expanded={transfer} disabled={!canSend} onClick={()=>setTransfer(v=>!v)}><Art name="magic"/>{tr(ru,"Передать / портал","Pass / portal")} <span>{transfer?"⌃":"⌄"}</span></button>
        {transfer&&<div className="mw-targets">{([0,1] as const).map(team=><section key={team}><small>{team===view.myTeam?tr(ru,"Товарищам","Teammates"):tr(ru,"Через портал соперникам","Portal to rivals")}</small>{targets.filter(m=>m.team===team).map(m=><button key={m.id} disabled={!canSend} data-team={team} onClick={()=>{setTransfer(false);pass(m.id);}}><Avatar player={room.players.find(p=>p.id===m.id)}/>{room.players.find(p=>p.id===m.id)?.name}</button>)}</section>)}</div>}
      </div>}
      {card.sentFrom&&<small className="mw-hint">{tr(ru,"Переданная карточка не переводится повторно.","A transferred card cannot be passed again.")}</small>}
      {view.event?.id===view.you&&<output data-kind={view.event.kind} className="mw-phone-feedback">{view.event.kind==="right"?`+${view.event.points} · `+tr(ru,"Верно!","Correct!"):view.event.kind==="wrong"?tr(ru,"Промах. Следующая!","Miss. Next!"):tr(ru,"Карточка передана","Card sent")}</output>}
    </>}
    <footer>{tr(ru,"Мандариновая война","Mandarin War")} · {room.code}</footer>
  </section>
  </PhoneScreen>;
}
function Watch({view}:ComponentProps<NonNullable<Ui["Watch"]>>){
  const {locale}=useLocale();const ru=locale==="ru";
  return <section className="mw-watch"><Art name="chest-open"/><h2>{tr(ru,"Раунд закончен","Round complete")}</h2><p>{teamName(0,ru)} · {view.teamScores[0]}</p><p>{teamName(1,ru)} · {view.teamScores[1]}</p></section>;
}
export const mandarinWarUi:Ui={Host,Phone,Watch};
