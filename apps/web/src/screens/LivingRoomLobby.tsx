import { useState } from "react";
import { Avatar, Button, HeaderChip, TvHeader } from "@opg/ui";
import { gameName, gameBlurb, useLocale } from "@opg/i18n";
import { isHolidayGame, type HostRoomView, type PlayerSummary } from "@opg/protocol";
import { getJoinOrigin } from "../lan-origin";
import { copyInviteText } from "../copy-invite";
import { QrCode } from "./shared";
import { fewestPlayers } from "../games";

/** The focused holiday pack deliberately offers exactly two games. The source of
 * the older catalogue remains intact for internal previews and archived rooms. */
export function isHolidayRoom(view:HostRoomView):boolean {
  return view.games.length>0&&view.games.every(game=>isHolidayGame(game.id));
}

function Cast({players}:{players:PlayerSummary[]}) {
 const {locale}=useLocale();
 const seats=Math.max(5,players.length);
 return <div className="party-living-cast" style={{gridTemplateColumns:`repeat(${seats},minmax(0,1fr))`}}>
   {Array.from({length:seats},(_,i)=>{
    const player=players[i];
    return player?<div className="party-living-person" key={player.id} data-connected={player.connected?"":undefined}>
      <Avatar id={player.avatar??"star"} size={150} puppetAction={player.connected && player.isVip ? "wave" : "idle"}/>
      <strong>{player.name}</strong>
      {player.isVip?<span className="party-living-vip">{locale==="ru"?"Капитан":locale==="he"?"קפטן":"Captain"}</span>:player.crowns>0?<span>♛ {player.crowns}</span>:null}
    </div>:<div key={i} className="party-living-empty"><span aria-hidden="true">· · ·</span></div>;
   })}
 </div>;
}

export function LivingRoomLobby({view,mode}:{view:HostRoomView;mode:"join"|"pick"}) {
 const {t,locale}=useLocale();
 const ru=locale==="ru";
 const joined=view.players.filter(p=>p.connected&&!p.waitingForNextGame);
 const vip=view.players.find(p=>p.id===view.vipId);
 const joinUrl=`${getJoinOrigin()}/${view.code}`;
 const [copied,setCopied]=useState(false);
 const copy=()=>void copyInviteText(joinUrl).then(()=>setCopied(true)).catch(()=>setCopied(false));
 const min=fewestPlayers(view.games);
 const selected=view.games.find(game=>game.id===view.selectedGameId)??view.games[0];
 return <main className="party-living-room">
   <div className="party-living-controls"><TvHeader variant="game" roomCode={view.code}/></div>
   <div className="party-living-screen" data-mode={mode}>
    <div className="party-living-tv-top"><span>{ru?(mode==="join"?"НОВОГОДНИЙ ЭФИР":"ВЫБОР ИГРЫ"):locale==="he"?"שידור החג":"NEW YEAR BROADCAST"}</span><b>2027</b></div>
    {mode==="join"?<div className="party-living-join">
      <div className="party-living-join-text"><h1>{ru?"Собираемся вместе!":t.lobby.grabYourPhone}</h1>
      <p>{ru?"Сканируйте QR-код телефоном":t.lobby.scanMe}</p>
      <strong className="party-living-code">{view.code}</strong><span className="party-living-address">{new URL(joinUrl).host}</span>
      <HeaderChip icon={copied?"check":"link"} label={copied?t.picker.linkCopied:t.lobby.copyInviteLink} onClick={copy} height={42} fontSize={20}/></div>
      <div className="party-living-qr"><QrCode value={joinUrl} size={210}/></div>
    </div>:<div className="party-living-channel-menu">
      {selected&&<article className="party-channel-feature" data-game={selected.id} key={selected.id}>
        <div className="party-channel-art" aria-hidden="true"/>
        <div className="party-channel-title">
          <h2>{gameName(t,selected.id,selected.name)}</h2>
          <p>{gameBlurb(t,selected.id,selected.blurb)}</p>
          <small>{selected.minPlayers}–{selected.maxPlayers} · {selected.minutes} {ru?"мин":"min"}</small>
        </div>
      </article>}
      <div className="party-channel-list">{view.games.map((game,i)=><div key={game.id} data-selected={game.id===selected?.id?"":undefined} className="party-channel-item">
       <span className="party-channel-number">{String(i+1).padStart(2,"0")}</span>
       <strong>{gameName(t,game.id,game.name)}</strong>
       {game.id===selected?.id&&<span className="party-channel-arrow" aria-hidden="true">◀</span>}
      </div>)}</div>
    </div>}
    <div className="party-living-tv-footer">
     <span>{joined.length<min?(ru?`Ждём игроков: ${joined.length} из ${min}`:t.lobby.whosHereTv):mode==="pick"?(ru?`${vip?.name??"Капитан"}, выбирай игру на телефоне`:t.lobby.vipPickNow):(ru?`${vip?.name??"Капитан"}, можно выбирать игру`:t.lobby.vipPickNow)}</span>
     {mode==="pick"&&<div className="party-living-mini-invite"><span>{view.code}</span><div className="party-living-qr"><QrCode value={joinUrl} size={96}/></div></div>}
    </div>
   </div>
   <Cast players={view.players}/>
 </main>;
}

export function HolidayStartScreen({games,busy,error,onStart}:{games:readonly {id:string;name:string;blurb:string;minPlayers:number;maxPlayers:number;minutes:number}[];busy:boolean;error:string|null;onStart:()=>void}) {
 const {t,locale}=useLocale();const ru=locale==="ru";
 return <main className="party-living-room">
  <div className="party-living-controls"><TvHeader variant="game"/></div>
  <div className="party-living-screen" data-mode="start">
   <div className="party-living-tv-top"><span>{ru?"НОВОГОДНИЙ ЭФИР":"PARTY NIGHT"}</span><b>2027</b></div>
   <h1 className="party-living-start-title">{ru?"Новый год начинаем вместе":t.landing.heroLine1}</h1>
   <div className="party-living-start-games">
    {games.map(game=><article key={game.id}><div className="party-living-poster" data-game={game.id} aria-hidden="true"/><h2>{gameName(t,game.id,game.name)}</h2></article>)}
   </div>
   <div className="party-living-start-action"><Button size="hero" disabled={busy} onClick={onStart}>{busy?t.landing.starting:t.landing.startRoom}</Button>
   {error&&<p role="alert">{error}</p>}</div>
  </div>
  <Cast players={[]}/>
 </main>;
}
