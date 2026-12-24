import {useEffect,useRef,useState,type ComponentProps,type FormEvent} from "react";
import {useLocale} from "@opg/i18n";
import {Avatar,PhoneScreen,PhoneStrip,Timer,TvHeader,useCue,type GameUi} from "@opg/ui";
import type {PlayerSummary} from "@opg/protocol";
import {MAX_WORDS,MAX_WORD_LENGTH,type WaveAction,type WaveHost,type WavePlayer} from "../state";
import {normalizeWord} from "../index";
import "./wave.css";
type UI=GameUi<WaveHost,WavePlayer,WaveAction>;
type TV=ComponentProps<UI["Host"]>;
type Mobile=ComponentProps<UI["Phone"]>;
type Copy=ReturnType<typeof useLocale>["t"]["oneWave"];
const hero="/festival/kitbitz/penguin.webp";
function Name({id,players}:{id:string|null;players:readonly PlayerSummary[]}){return <>{players.find(p=>p.id===id)?.name??"—"}</>;}
function Person({id,players,size=54}:{id:string;players:readonly PlayerSummary[];size?:number}){
 const p=players.find(p=>p.id===id);
 return <span className="wave-person"><Avatar id={p?.avatar??"star"} size={size}/><span>{p?.name??"—"}</span></span>;
}
function Stimulus({view,players,c}:{view:WaveHost;players:readonly PlayerSummary[];c:Copy}){
 return <><span className="wave-kicker">{view.about?c.finalPrompt:c.seedWord}</span>
 <h1 className="wave-stimulus">{view.about?<><Name id={view.about} players={players}/><span className="wave-small-prompt">{c.andWord} «{view.prompt}»</span></>:view.prompt}</h1></>;
}
function Hero({className=""}:{className?:string}){
 return <div className={"wave-hero "+className} aria-hidden="true"><i/><i/><i/><img src={hero} alt=""/><span>✦</span></div>;
}
function CollectStage({view,players,c}:{view:WaveHost;players:readonly PlayerSummary[];c:Copy}){
 return <div className="wave-collect"><div className="wave-hero-side"><Hero/></div><div className="wave-stimulus-side"><Stimulus view={view} players={players} c={c}/><p>{c.collectInstruction}</p></div><div className="wave-roster">{players.filter(p=>!p.waitingForNextGame).map(p=><article key={p.id}><Person id={p.id} players={players}/><div className="wave-pulse" aria-hidden="true">{Array.from({length:6},(_,i)=><i key={i} style={{opacity:i<(view.counts[p.id]??0)?1:.19}}/>)}</div><b>{view.counts[p.id]??0}</b></article>)}</div></div>;
}
function MatchStage({view,players,c}:{view:WaveHost;players:readonly PlayerSummary[];c:Copy}){
 return <div className="wave-match-stage"><div className="wave-match-heading"><Hero/><div><h1>{view.matchCount?c.matches:c.noMatches}</h1><p>{view.matchCount?c.matchesIntro:c.noMatchesIntro}</p></div><strong>{view.matchCount}</strong></div>
 {view.matches.length?<div className="wave-match-grid" data-count={view.matches.length}>{view.matches.map((m,i)=><article key={m.key} className="wave-match-card" style={{animationDelay:i*120+"ms"}}><span className="wave-spark">✦</span><strong>{m.text}</strong><div>{m.ids.map(id=><Person key={id} id={id} players={players} size={48}/>)}</div></article>)}</div>:<div className="wave-empty"><Hero/><h2>{c.noMatchesHint}</h2></div>}
 {view.pages>1&&<p className="wave-page-label">{view.page+1} / {view.pages}</p>}</div>;
}
function FriendshipMap({view,players,c}:{view:WaveHost;players:readonly PlayerSummary[];c:Copy}){
 const active=players.filter(p=>!p.waitingForNextGame&&view.counts[p.id]!==undefined);
 const spots=active.map((p,i)=>{const a=-Math.PI/2+i*2*Math.PI/active.length;return {p,x:50+37*Math.cos(a),y:50+35*Math.sin(a)};});
 const get=(id:string)=>spots.find(s=>s.p.id===id);
 const top=[...view.pairs].sort((a,b)=>b.count-a.count).filter(p=>p.count>0).slice(0,3);
 const max=Math.max(1,...view.pairs.map(p=>p.count));
 const many=active.length>=7;
 return <div className="wave-map-layout"><div className="wave-map"><Hero/><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="wave-links">{view.pairs.filter(p=>p.count>0).map(p=>{const a=get(p.a),b=get(p.b);return a&&b?<line key={p.a+"/"+p.b} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={p.count===max?"#ffdb93":"#8bdad5"} strokeWidth={many?.17+.55*p.count/max:.25+.85*p.count/max} strokeOpacity={many?.20+.48*p.count/max:.35+.6*p.count/max} strokeLinecap="round"/>:null;})}</svg>
 {spots.map(({p,x,y})=><div key={p.id} className="wave-node" style={{left:x+"%",top:y+"%"}}><Person id={p.id} players={players} size={64}/></div>)}</div>
 <aside className="wave-map-aside"><h1>{c.map}</h1><p>{c.mapInstruction}</p>{top.length?top.map(p=><article key={p.a+"/"+p.b}><div><Name id={p.a} players={players}/> <span>♥</span> <Name id={p.b} players={players}/></div><b>{p.count}</b></article>):<div className="wave-notice">{c.noMatchesHint}</div>}</aside></div>;
}
function VoteStage({view,c}:{view:WaveHost;c:Copy}){
 return <div className="wave-vote-stage"><div className="wave-vote-heading"><Hero/><div><h1>{c.vote}</h1><p>{c.voteInstruction}</p></div></div>{view.options.length?<div className="wave-vote-grid">{view.options.map(w=><article key={w.key}>{w.text}</article>)}</div>:<div className="wave-notice">{c.noVote}</div>}<p>{Object.values(view.voteCounts).reduce((a,b)=>a+b,0)} / {Object.keys(view.counts).length}</p></div>;
}
function Finale({view,players,c}:{view:WaveHost;players:readonly PlayerSummary[];c:Copy}){
 return <div className="wave-finale"><Hero/><h1>{view.winners.length>1?c.tied:view.winners.length?c.winner:c.noWinner}</h1>
 {view.winners.length?<div className="wave-winner-list" data-count={view.winners.length}>{view.winners.slice(0,4).map(p=><article key={p.a+"/"+p.b}><Person id={p.a} players={players} size={70}/><strong>♥ <span>{p.count}</span></strong><Person id={p.b} players={players} size={70}/></article>)}</div>:<p>{c.noMatchesHint}</p>}{view.winners.length>4&&<p>+ {view.winners.length-4}</p>}<p>{c.finalMessage}</p></div>;
}
function Host({view,room,clock,deadline,timerStartedAt}:TV){
 const {t}=useLocale();const c=t.oneWave;const play=useCue(),prev=useRef<string|null>(null);
 useEffect(()=>{const key=view.phase+"/"+view.round+"/"+view.page;if(prev.current&&prev.current!==key&&view.phase!=="collect")play(view.phase==="matches"?"pop":view.phase==="final"?"boing":"tape",{gain:.6});prev.current=key;},[view.phase,view.round,view.page,play]);
 return <section className="wave-stage" data-phase={view.phase}><TvHeader variant="game" roomCode={room.code} gameName={c.title} progress={view.round+" / "+view.rounds}/>
 <div className="wave-stage-body">{view.phase==="collect"?<CollectStage view={view} players={room.players} c={c}/>:view.phase==="matches"?<MatchStage view={view} players={room.players} c={c}/>:view.phase==="map"?<FriendshipMap view={view} players={room.players} c={c}/>:view.phase==="vote"?<VoteStage view={view} c={c}/>:<Finale view={view} players={room.players} c={c}/>}</div>
 {["collect","vote"].includes(view.phase)&&<div className="wave-stage-timer"><Timer clock={clock} deadline={deadline} startedAt={timerStartedAt} size={144}/></div>}</section>;
}
function WordEditor({view,send,c}:{view:WavePlayer;send:Mobile["send"];c:Copy}){
 const [text,setText]=useState(""),[pending,setPending]=useState<string|null>(null);const input=useRef<HTMLInputElement>(null);
 useEffect(()=>{if(pending&&view.mine.some(w=>w.key===pending))setPending(null);},[pending,view.mine]);
 const word=normalizeWord(text),same=word!==null&&(view.mine.some(w=>w.key===word.key)||word.key===normalizeWord(view.prompt)?.key);
 function submit(e:FormEvent){e.preventDefault();if(!word||same||view.mine.length>=MAX_WORDS||pending)return;send({type:"word",round:view.round,text:word.text});setPending(word.key);setText("");input.current?.focus();}
 useEffect(()=>{if(!pending)return;const timeout=window.setTimeout(()=>setPending(null),1200);return()=>window.clearTimeout(timeout);},[pending]);
 return <><form className="wave-form" onSubmit={submit}><label className="wave-visually-hidden" htmlFor="wave-assoc">{c.input}</label><input id="wave-assoc" ref={input} value={text} onChange={e=>setText(e.target.value)} placeholder={c.input} maxLength={MAX_WORD_LENGTH} autoComplete="off" enterKeyHint="send"/><button className="wave-add" type="submit" disabled={!word||same||view.mine.length>=MAX_WORDS||!!pending} aria-label={c.add}>+</button></form>
 {same&&<span className="wave-hint">{c.duplicate}</span>}
 <div className="wave-counter">{view.mine.length} / {MAX_WORDS}</div>
 <div className="wave-own-words">{view.mine.map(w=><button key={w.key} type="button" onClick={()=>send({type:"remove",round:view.round,key:w.key})} aria-label={c.remove+" "+w.text}>{w.text}<span aria-hidden="true">×</span></button>)}</div></>;
}
function Phone({view,room,clock,deadline,timerStartedAt,send}:Mobile){
 const {t}=useLocale(),c=t.oneWave;
 return <PhoneScreen roomCode={room.code}><PhoneStrip gameName={c.title} progress={view.round+" / "+view.rounds} right={["collect","vote"].includes(view.phase)?<Timer clock={clock} deadline={deadline} startedAt={timerStartedAt} size={70}/>:undefined}/>
 <div className="wave-phone" data-phase={view.phase}>
 {view.phase==="collect"?<><div className="wave-mobile-prompt"><Stimulus view={view} players={room.players} c={c}/><Hero/></div><p>{c.collectShort}</p><WordEditor key={view.round} view={view} send={send} c={c}/></>:
 view.phase==="vote"?<><h1>{c.vote}</h1><p>{c.voteInstruction}</p>{view.options.length?view.options.map(w=><button key={w.key} className="wave-vote-button" disabled={view.myVote!==null} aria-pressed={view.myVote===w.key} onClick={()=>send({type:"vote",round:view.round,key:w.key})}>{w.text}{view.myVote===w.key?" ✓":""}</button>):<div className="wave-notice">{c.noVote}</div>}</>:
 <><Hero/><h1>{view.phase==="matches"?(view.matchCount?c.matches:c.noMatches):view.phase==="map"?c.map:view.winners.length>1?c.tied:view.winners.length?c.winner:c.noWinner}</h1>{view.phase==="matches"&&view.matches.map(m=><div className="wave-mobile-match" key={m.key}><strong>{m.text}</strong><span>{m.ids.map(id=>room.players.find(p=>p.id===id)?.name??"—").join(" · ")}</span></div>)}
 {view.phase==="map"&&view.pairs.filter(p=>(p.a===room.you||p.b===room.you)&&p.count>0).sort((a,b)=>b.count-a.count).map(p=><div className="wave-mobile-match" key={p.a+"/"+p.b}><Person id={p.a===room.you?p.b:p.a} players={room.players} size={38}/><b>{p.count} ♥</b></div>)}
 {view.phase==="final"&&view.winners.map(p=><div className="wave-mobile-match" key={p.a+"/"+p.b}><span><Name id={p.a} players={room.players}/> ♥ <Name id={p.b} players={room.players}/></span><b>{p.count}</b></div>)}<p>{c.lookAtTv}</p></>}
 </div></PhoneScreen>;
}
export const oneWaveUi:UI={Host,Phone};
