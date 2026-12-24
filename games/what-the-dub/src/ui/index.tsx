import {useEffect,useMemo,useRef,useState,type ComponentProps} from "react";
import {format,useLocale,type Dictionary} from "@opg/i18n";
import {Avatar,Button,PhoneScreen,PhoneStrip,Timer,TvHeader,useMoment,type GameUi,type ServerClock} from "@opg/ui";
import type {PlayerSummary} from "@opg/protocol";
import type {DubAction,DubHostView,DubPlayerView,DubResult} from "../state";

type Ui=GameUi<DubHostView,DubPlayerView,DubAction>;
type TV=ComponentProps<Ui["Host"]>;
type Mobile=ComponentProps<Ui["Phone"]>;
type Copy=Dictionary["whatTheDub"];
function Title({children}:{children:string}){return <h2 className="dub-title">{children}</h2>;}
function Progress({view,c}:{view:DubHostView;c:Copy}){
 return <output className="dub-progress">{view.progress} / {view.total}<span aria-hidden="true"><i style={{width:`${view.progress/Math.max(1,view.total)*100}%`}}/></span><span className="dub-sr">{c.ready}</span></output>;
}
function usePlayback(clip:DubHostView["clip"],started:number|null,clock:ServerClock){
 const el=useRef<HTMLVideoElement>(null);
 useEffect(()=>{
  const video=el.current;if(!video)return undefined;
  const start=clip.startMs/1000,end=clip.endMs/1000;
  let live=true;
  const sync=()=>{
   if(!live||video.readyState<1)return;
   const elapsed=started===null?0:Math.max(0,clock.now()-started)/1000;
   const position=Math.min(end-.03,start+elapsed);
   if(Math.abs(video.currentTime-position)>.3)video.currentTime=position;
   if(start+elapsed>=end){video.pause();return;}
   void video.play().catch(()=>{});
  };
  const stop=()=>{if(video.currentTime>=end)video.pause();};
  video.addEventListener("loadedmetadata",sync);
  video.addEventListener("timeupdate",stop);
  sync();
  const interval=setInterval(sync,350);
  return ()=>{live=false;clearInterval(interval);video.pause();video.removeEventListener("loadedmetadata",sync);video.removeEventListener("timeupdate",stop);};
 },[clip.startMs,clip.endMs,started,clock]);
 return el;
}
function Film({view,started,clock,c}:{view:DubHostView;started:number|null;clock:ServerClock;c:Copy}){
 const clip=view.clip;
 const [missing,setMissing]=useState(false);
 const missingMessage=c.clipMissing;
 const beats=useMemo(()=>[{id:"subtitle",atMs:clip.captionStartMs-clip.startMs}], [clip.captionStartMs,clip.startMs]);
 const moment=useMoment(beats,started,clock);
 const video=usePlayback(clip,started,clock);
 const showCaption=view.phase==="playback"&&(moment.index>=0||started===null||missing);
 return <div className="dub-film">
  {missing?<div className="dub-film-fallback"><img src="/festival/kitbitz/clock.webp" alt=""/><p>{clip.prompt}</p><small>{missingMessage}</small></div>:
   <video ref={video} className="dub-video" muted playsInline preload="auto" src={`/festival/dub/${clip.clipId}.mp4`} aria-label={clip.prompt} onError={()=>setMissing(true)}/>}
  {showCaption&&<div className="dub-caption"><span>{view.current?.text}</span></div>}
 </div>;
}
function PlaybackTV({view,clock,timerStartedAt,c}:{view:DubHostView;clock:ServerClock;timerStartedAt:number|null;c:Copy}){
 const playback=view.phase==="playback";
 return <section className="dub-film-stage"><div className="dub-film-heading"><Title>{playback?c.playback:c.watch}</Title>{playback&&<span>{format(c.playbackIndex,{n:view.captionNumber,total:view.captionCount})}</span>}</div>
  <Film key={`${view.round}-${view.phase}-${view.captionNumber}`} view={view} started={timerStartedAt} clock={clock} c={c}/>
  <div className="dub-film-footer"><span>{playback?c.continueWait:c.watchHint}</span><span>{c.subtitleMode} · {c.audioOption}: {c.unavailable}</span></div>
 </section>;
}
function WriteTV({view,c}:{view:DubHostView;c:Copy}){
 return <div className="dub-center"><div className="dub-marquee" aria-hidden="true">✷ &nbsp; ✦ &nbsp; ✷</div><Title>{c.write}</Title><p className="dub-scene-description">{view.clip.prompt}</p><p>{c.writeHint}</p><Progress view={view} c={c}/></div>;
}
function BallotTV({view,c}:{view:DubHostView;c:Copy}){
 return <div className="dub-center"><Title>{c.vote}</Title><p>{c.voteHint}</p>
  <div className="dub-ballot-grid">{view.ballot.map((line,i)=><div className="dub-line" key={line.id}><span className="dub-reel-num">{i+1}</span><span>{line.text}</span></div>)}</div><Progress view={view} c={c}/></div>;
}
function resultName(players:readonly PlayerSummary[],id:string):string{return players.find(p=>p.id===id)?.name??"";}
function ResultCard({result,players,max,c}:{result:DubResult;players:readonly PlayerSummary[];max:number;c:Copy}){
 return <div className={`dub-line dub-result${result.votes===max&&max>0?" dub-winning":""}`}><span>{result.text}</span><div className="dub-result-meta"><span>{resultName(players,result.author)} · {format(c.resultVotes,{n:result.votes})}</span><strong>{format(c.resultPoints,{n:result.points})}</strong></div></div>;
}
function Results({view,players,c}:{view:DubHostView;players:readonly PlayerSummary[];c:Copy}){
 const max=Math.max(0,...view.results.map(r=>r.votes));
 return <div className="dub-center dub-results"><Title>{c.results}</Title><div className="dub-ballot-grid">{view.results.map(result=><ResultCard key={result.id} result={result} players={players} max={max} c={c}/>)}</div><p>{c.continueWait}</p></div>;
}
function Host({view,room,deadline,timerStartedAt,clock}:TV){
 const {t}=useLocale(),c=t.whatTheDub;
 return <div className="dub-stage" data-dub-phase={view.phase}>
  <TvHeader variant="game" roomCode={room.code} gameName={c.title} progress={format(c.round,{n:view.round,total:view.roundCount})} actions={view.phase==="write"||view.phase==="vote"?<Timer deadline={deadline} startedAt={timerStartedAt} clock={clock} size={132}/>:undefined}/>
  {(view.phase==="watch"||view.phase==="playback")&&<PlaybackTV view={view} clock={clock} timerStartedAt={timerStartedAt} c={c}/>}
  {view.phase==="write"&&<WriteTV view={view} c={c}/>}
  {view.phase==="vote"&&<BallotTV view={view} c={c}/>}
  {view.phase==="reveal"&&<Results view={view} players={room.players} c={c}/>}
  <div className="dub-cast" style={{gridTemplateColumns:`repeat(${Math.max(1,room.players.length)},minmax(0,1fr))`}}>
   {room.players.map(player=><div key={player.id}><Avatar id={player.avatar} size={104} faded={!player.connected} puppetAction={view.phase==="write"||view.phase==="vote"?"think":view.phase==="reveal"?"cheer":"idle"}/><strong>{player.name}</strong></div>)}
  </div>
 </div>;
}
function Waiting({title,body}:{title:string;body?:string}){
 return <div className="dub-phone-wait"><div className="dub-phone-reel" aria-hidden="true">◉</div><Title>{title}</Title>{body&&<p>{body}</p>}</div>;
}
function AudioOption({c}:{c:Copy}){
 return <div className="dub-audio-option"><span>✓ {c.subtitleMode}</span><small>{c.audioOption}: {c.unavailable}</small></div>;
}
function WritePhone({view,send,c}:{view:DubPlayerView;send:Mobile["send"];c:Copy}){
 const [text,setText]=useState("");
 if(view.myText!==null)return <Waiting title={c.ready}/>;
 return <><Title>{c.write}</Title><p className="dub-scene-description">{view.clip.prompt}</p><label htmlFor="dub-caption-input">{c.writeHint}</label>
  <textarea id="dub-caption-input" className="dub-input" value={text} placeholder={c.placeholder} maxLength={120} onChange={event=>setText(event.target.value)}/>
  <div className="dub-char-count">{text.length}/120</div><Button fullWidth onClick={()=>send({type:"caption",round:view.round,text})} disabled={!text.trim()}>{c.send}</Button><AudioOption c={c}/>
 </>;
}
function VotePhone({view,send,c}:{view:DubPlayerView;send:Mobile["send"];c:Copy}){
 if(view.myVote)return <Waiting title={c.voted}/>;
 if(!view.canVote)return <Waiting title={c.vote} body={c.watchHint}/>;
 return <><Title>{c.vote}</Title><div className="dub-phone-ballot">{view.ballot.map((line,i)=><button type="button" className="dub-line" disabled={line.id===view.myCaptionId} key={line.id} onClick={()=>send({type:"vote",round:view.round,id:line.id})}><span className="dub-reel-num">{i+1}</span><span>{line.text}{line.id===view.myCaptionId&&<small>{c.yourLine}</small>}</span></button>)}</div></>;
}
function Phone({view,room,deadline,timerStartedAt,clock,send}:Mobile){
 const {t}=useLocale(),c=t.whatTheDub;
 return <PhoneScreen roomCode={room.code}><PhoneStrip gameName={c.title} progress={format(c.round,{n:view.round,total:view.roundCount})}
  right={view.phase==="write"||view.phase==="vote"?<Timer deadline={deadline} startedAt={timerStartedAt} clock={clock} size={68}/>:undefined}/>
  <div className="dub-phone">
   {view.phase==="watch"&&<Waiting title={c.watch} body={c.watchHint}/>}
   {view.phase==="write"&&<WritePhone key={view.round} view={view} send={send} c={c}/>}
   {view.phase==="playback"&&<Waiting title={format(c.playbackIndex,{n:view.captionNumber,total:view.captionCount})} body={view.current?.text}/>}
   {view.phase==="vote"&&<VotePhone view={view} send={send} c={c}/>}
   {view.phase==="reveal"&&<Results view={view} players={room.players} c={c}/>}
  </div>
 </PhoneScreen>;
}
function Watch({view,room}:ComponentProps<NonNullable<Ui["Watch"]>>){
 const {t}=useLocale(),c=t.whatTheDub;
 return <div className="dub-phone">{view.phase==="reveal"?<Results view={view} players={room.players} c={c}/>:<Waiting title={c.playback} body={view.current?.text}/>}</div>;
}
export const whatTheDubUi:Ui={Host,Phone,Watch};
