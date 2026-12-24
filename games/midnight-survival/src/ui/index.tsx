import { WORLD_CHOICES, isWorldRoom } from "./world-anchors";
import { useEffect, useRef, useState, type ComponentProps, type CSSProperties } from "react";
import { format, useLocale, type Dictionary } from "@opg/i18n";
import { Button, Marker, PhoneScreen, PhoneStrip, Timer, TvHeader, useCue, type GameUi } from "@opg/ui";
import { RoomShow, RoomPhone, roomTitle, roomOutcome } from "./RoomStage";
import { isRoomKind } from "../rooms";
import { Doll } from "./Doll";
import { midnightCue } from "./cues";
import { AVATARS, type PlayerSummary } from "@opg/protocol";
import type { ChallengeKind, MidnightAction, MidnightHostView, MidnightPlayerView, Phase } from "../state";

type Ui = GameUi<MidnightHostView, MidnightPlayerView, MidnightAction>;
type TvProps = ComponentProps<Ui["Host"]>;
type PhoneProps = ComponentProps<Ui["Phone"]>;
type Copy = Dictionary["midnightSurvival"];
type Guest = MidnightHostView["players"][number];
const LETTERS = ["1", "2", "3", "4"];
const TICKS = Array.from({ length: 12 }, (_, i) => i + 1);

function challengeName(kind: ChallengeKind, t: Copy): string {
  switch (kind) {
    case "memory": return t.memoryName;
    case "clock": return t.clockName;
    case "mandarin": return t.mandarinName;
  }
  return t.challengeTitle;
}

function challengeText(kind: ChallengeKind, intro: boolean, t: Copy): string {
  switch (kind) {
    case "memory": return intro ? t.memoryIntro : t.memoryPlay;
    case "clock": return intro ? t.clockIntro : t.clockPlay;
    case "mandarin": return intro ? t.mandarinIntro : t.mandarinPlay;
  }
  return t.challengeTitle;
}

function phaseTitle(view: MidnightHostView, t: Copy): string {
  switch (view.phase) {
    case "intro": return t.introTitle;
    case "quiz": return t.quizTitle;
    case "quiz-result": return t.resultTitle;
    case "challenge-intro":
    case "challenge": return view.challenge ? challengeName(view.challenge.kind, t) : t.challengeTitle;
    case "challenge-result": return t.trialResult;
    case "final": return t.finalTitle;
    case "final-result": return t.finalResult;
  }
  return t.title;
}

function phaseProgress(view: MidnightHostView, t: Copy): string | undefined {
  if (view.phase === "intro") return undefined;
  if (view.finalRound > 0) return format(t.finalProgress, { number: view.finalRound, count: view.finalCount });
  return format(t.quizProgress, { number: view.round, count: view.quizCount });
}

function isFinal(phase: Phase): boolean {
  return phase === "final" || phase === "final-result";
}
function hidesClock(view: MidnightHostView): boolean {
  return view.phase === "challenge" && view.challenge?.kind === "clock";
}
function playerOf(players: PlayerSummary[], id: string): PlayerSummary | undefined {
  return players.find((p) => p.id === id);
}

function Introduction({ t }: { t: Copy }) {
  return (
    <div className="opg-midnight-intro">
      <div className="opg-midnight-hero-art" aria-hidden="true" />
      <div className="opg-midnight-story">
        <Marker size={64} level={1}>{t.introTitle}</Marker>
        <p>{t.introBody}</p>
        <ol className="opg-midnight-rules">
          <li>{t.ruleQuiz}</li>
          <li>{t.ruleTrial}</li>
          <li>{t.ruleFinal}</li>
        </ol>
      </div>
    </div>
  );
}

function Flames({ guest, t }: { guest: Guest; t: Copy }) {
  return (
    <span className="opg-midnight-flames" aria-label={t.flames + " " + guest.flames + " · " + (guest.flames === 0 ? t.spirit : t.alive)}>
      <img className="opg-midnight-life-icon" src="/festival/kitbitz/candle.webp" alt="" aria-hidden="true" />
      <strong className="opg-midnight-life-count">{guest.flames}</strong>
      {guest.flames===0&&<span>{t.spirit}</span>}
    </span>
  );
}

function guestStatus(guest: Guest, phase: Phase, t: Copy): string {
  if (phase === "challenge-result") return guest.success ? t.challengeWin : t.challengeLose;
  if (phase === "quiz-result") return guest.risk ? t.atRisk : t.safe;
  if (phase === "final-result") return guest.success ? t.challengeWin : t.challengeLose;
  return guest.done ? t.statusReady : t.statusWaiting;
}

function avatarSlot(player:PlayerSummary|undefined,fallback:number){const i=player?.avatar?AVATARS.indexOf(player.avatar):-1;return i>=0?i:fallback;}

function GuestCard({ guest, player, phase, t, slot, outcome, gift }: { guest: Guest; player: PlayerSummary | undefined; phase: Phase; t: Copy; slot: number; outcome?: string|undefined; gift?: number|undefined }) {
  const status = guestStatus(guest, phase, t);
  const active = phase !== "challenge-result" && phase !== "quiz-result" && phase !== "final-result";
  return (
    <div className="opg-midnight-guest" data-spirit={guest.flames === 0 ? "" : undefined} data-risk={guest.risk ? "" : undefined}>
      <Doll slot={avatarSlot(player,slot)} ghost={guest.flames === 0} action={guest.success===true?"cheer":guest.done?"wave":guest.risk?"think":"idle"}/>
      <div className="opg-midnight-guest-details">
        <strong>{player?.name ?? guest.id}</strong>
        <Flames guest={guest} t={t} />
        <span className="opg-midnight-status" data-ready={guest.done?"":undefined} data-active={active?"":undefined} data-success={gift!==undefined?String(gift!==3):guest.success === null ? undefined : String(guest.success)} aria-label={status}>{outcome&&!active ? ((gift!==undefined?(gift===3?"! ":""):guest.success?"✓ ":"× ")+outcome) : active ? (guest.done ? "✓" : "·") : status}</span>
      </div>
    </div>
  );
}

function RaceTrack({ guest, player, t, slot }: { guest: Guest; player: PlayerSummary | undefined; t: Copy; slot: number }) {
  return (
    <div className="opg-midnight-track">
      <Doll slot={avatarSlot(player,slot)} ghost={guest.flames === 0} action={guest.success?"walk":"think"}/>
      <div className="opg-midnight-track-main">
        <div className="opg-midnight-track-label"><strong>{player?.name ?? guest.id}</strong><span>{format(t.position, { position: guest.position })}</span></div>
        <div className="opg-midnight-track-steps" aria-hidden="true">
          {TICKS.map((n) => <span key={n} data-lit={n <= guest.position ? "" : undefined} data-last={n === guest.position ? "" : undefined} data-ghost={guest.flames === 0 ? "" : undefined} />)}
        </div>
      </div>
    </div>
  );
}

function Board({ view, players, t }: { view: MidnightHostView; players: PlayerSummary[]; t: Copy }) {
  const {locale}=useLocale();
  const challenge=view.phase==="challenge-result"&&view.challenge?.room&&isRoomKind(view.challenge.kind)?view.challenge:null;
  if (isFinal(view.phase)) {
    return (
      <div className="opg-midnight-race">
        <div className="opg-midnight-race-goal">{t.finalGoal}</div>
        <div className="opg-midnight-race-grid">
          {view.players.map((g, slot) => <RaceTrack key={g.id} slot={slot} guest={g} player={playerOf(players, g.id)} t={t} />)}
        </div>
      </div>
    );
  }
  return (
    <div className="opg-midnight-guests" data-count={view.players.length}>
      {view.players.map((g, slot) => <GuestCard key={g.id} slot={slot} guest={g} player={playerOf(players, g.id)} phase={view.phase} t={t} outcome={challenge?.room&&isRoomKind(challenge.kind)?roomOutcome(challenge.kind,challenge.room.results[g.id]??[],locale):undefined} gift={challenge?.kind==="gifts"?challenge.room?.results[g.id]?.[1]:undefined} />)}
    </div>
  );
}

function TvQuestion({ view, t }: { view: MidnightHostView; t: Copy }) {
  const q = view.question;
  if (!q) return null;
  return (
    <div className="opg-midnight-question">
      {isFinal(view.phase) ? <p className="opg-midnight-intro-note">{t.finalBody}</p> : <p className="opg-midnight-intro-note">{t.answerTitle}</p>}
      <Marker level={2} size={52} className="opg-midnight-question-text">{q.prompt.replace("____", "…")}</Marker>
      <div className="opg-midnight-tv-options">
        {q.options.map((option, i) => (
          <div className="opg-midnight-option" key={option} data-correct={q.correct === i || q.finalCorrect?.includes(i) ? "" : undefined} data-dim={(q.correct !== null && q.correct !== i)||(q.finalCorrect&&!q.finalCorrect.includes(i)) ? "" : undefined}>
            <span className="opg-midnight-letter">{LETTERS[i]}</span><span>{option}</span>
          </div>
        ))}
      </div>
      {q.source ? <p className="opg-midnight-source">{format(t.source, { source: q.source })}</p> : null}
    </div>
  );
}

function MemoryCue({ cue }: { cue: string[] }) {
  return <div className="opg-midnight-ornaments">{cue.map((symbol) => <span key={symbol}>{symbol}</span>)}</div>;
}

function TrialArt({ kind }: { kind: ChallengeKind }) {
  return <div className={`opg-midnight-trial-art opg-midnight-art-${kind}`} aria-hidden="true" />;
}

function TrialShow({ view, t }: { view: MidnightHostView; t: Copy }) {
  const c = view.challenge;
  if (!c) return null;
  const intro = view.phase === "challenge-intro";
  if (view.phase === "challenge-result") {
    return (
      <div className="opg-midnight-trial opg-midnight-verdict">
        <TrialArt kind={c.kind} />
        <div><Marker size={62}>{challengeName(c.kind, t)}</Marker>
          {c.correct !== null ? <p>{c.choices[c.correct]}</p> : null}
        </div>
      </div>
    );
  }
  return (
    <div className="opg-midnight-trial">
      <TrialArt kind={c.kind} />
      <div className="opg-midnight-trial-copy">
        <Marker size={55}>{challengeText(c.kind, intro, t)}</Marker>
        {intro && c.cue.length > 0 ? <MemoryCue cue={c.cue} /> : null}
        {!intro && c.kind === "memory" ? <div className="opg-midnight-tv-options">{c.choices.map((choice, i) => <div key={choice} className="opg-midnight-option"><span className="opg-midnight-letter">{LETTERS[i]}</span>{choice}</div>)}</div> : null}
        {!intro && c.kind === "mandarin" ? <div className="opg-midnight-tv-options"><div className="opg-midnight-option">{t.safeChoice}</div><div className="opg-midnight-option">{t.greedyChoice}</div></div> : null}
      </div>
    </div>
  );
}

function useMidnightSound(view: MidnightHostView) {
  const cue = useCue();
  const key = `${view.round}:${view.phase}`;
  const previous = useRef(key);
  const effect = midnightCue(view.phase, view.challenge?.kind, view.players.some((g) => g.risk));
  useEffect(() => {
    if (previous.current === key) return;
    previous.current = key;
    if (effect) cue(effect, { gain: .65 });
  }, [key, cue, effect]);
}

function Host({ view, room, clock, deadline, timerStartedAt }: TvProps) {
  useMidnightSound(view);
  const { t, locale } = useLocale();
  const c = t.midnightSurvival;
  const showTimer = !hidesClock(view) && deadline !== null;
  const scene = view.phase === "intro" ? "lobby" : isFinal(view.phase) ? "corridor" :
    view.phase.startsWith("challenge") && view.challenge && isRoomKind(view.challenge.kind) ? view.challenge.kind : "quiz";
  const physical = isWorldRoom(scene) && view.challenge?.room ? scene : null;
  const sceneAsset = physical ? "play-"+physical : "room-"+scene;
  return (
    <div className="opg-midnight-stage" data-phase={view.phase} data-trial={view.challenge?.kind} data-scene={scene} data-physical={physical??undefined}
      style={{"--midnight-set": `url("/festival/kaykit/${sceneAsset}.webp")`} as CSSProperties}>
      <div key={sceneAsset} className="opg-midnight-scenery" aria-hidden="true" />
      {physical&&<div className="midnight-world-choice-layer" aria-hidden="true">{WORLD_CHOICES[physical].map(([x,y],i)=><span className="midnight-world-choice" key={i} style={{left:x+"%",top:y+"%"}} data-hazard={view.phase==="challenge-result"&&view.challenge?.room?.hazards.includes(i)?"":undefined}>{physical==="greed"?i:i+1}</span>)}</div>}
      <TvHeader variant="game" gameName={c.title} progress={phaseProgress(view, c)} roomCode={room.code} />
      {view.phase === "intro" ? <Introduction t={c} /> : <>
        <div className="opg-midnight-title-row">
          <Marker level={1} size={60}>{view.challenge?.room && isRoomKind(view.challenge.kind)?roomTitle(view.challenge.kind,locale):phaseTitle(view, c)}</Marker>
          {showTimer ? <Timer size={100} clock={clock} deadline={deadline} startedAt={timerStartedAt} /> : hidesClock(view) ? <div className="opg-midnight-clock-sigil" aria-hidden="true">Ⅻ</div> : null}
        </div>
        <div className="opg-midnight-main">
          {view.question ? <TvQuestion view={view} t={c} /> : view.challenge?.room ? <RoomShow view={view} clock={clock}/> : <TrialShow view={view} t={c} />}
        </div>
        <Board view={view} players={room.players} t={c} />
      </>}
    </div>
  );
}

function PhoneGuest({ view, t, player }: { view: MidnightPlayerView; t: Copy;player:PlayerSummary|undefined }) {
  const g = view.players.find((p) => p.id === view.you);
  if (!g) return null;
  return (
    <div className="opg-midnight-phone-guest">
      <Doll slot={avatarSlot(player,view.players.indexOf(g))} ghost={g.flames === 0} action={g.done?"wave":"idle"}/>
      <Flames guest={g} t={t} />
      <strong>{t.points} {g.points}</strong>
      {isFinal(view.phase) ? <span>{format(t.position, { position: g.position })}</span> : null}
      {isFinal(view.phase) ? <div className="opg-midnight-track-steps" aria-label={format(t.position, { position: g.position })}>{TICKS.map((n) => <span key={n} data-lit={n <= g.position ? "" : undefined} data-ghost={g.flames === 0 ? "" : undefined} />)}</div> : null}
    </div>
  );
}

function Locked({ text }: { text: string }) {
  return <output className="opg-midnight-feedback">✓ {text}</output>;
}

function MultiFinal({view,send}: {view:MidnightPlayerView;send:PhoneProps["send"]}){
  const [picked,setPicked]=useState<number[]>([]);
  const {locale}=useLocale();const q=view.question;
  if(!q)return null;
  const locked=view.myFinalPicks!==null&&view.myFinalPicks!==undefined;
  const label=locale==="ru"?"Отметьте все подходящие":locale==="he"?"בחרו את כל המתאימים":"Select every correct option";
  return <div className="opg-midnight-phone-panel"><Marker size={26}>{q.prompt}</Marker><p>{label}</p>
   {q.options.slice(0,view.finalLimit??3).map((o,i)=><button type="button" className="midnight-final-pick" key={o} aria-pressed={(locked?view.myFinalPicks??[]:picked).includes(i)} disabled={locked} onClick={()=>setPicked(p=>p.includes(i)?p.filter(n=>n!==i):[...p,i])}>{o}</button>)}
   <Button fullWidth disabled={locked} onClick={()=>send({type:"final-answer",round:view.round,picks:picked})}>{locale==="ru"?"Ответить":locale==="he"?"אישור":"Confirm"}</Button>
  </div>;
}
function PhoneQuestion({ view, send, t }: { view: MidnightPlayerView; send: PhoneProps["send"]; t: Copy }) {
  const q = view.question;
  if (!q) return null;
  if(q.multi)return <MultiFinal key={view.round} view={view} send={send}/>;
  return (
    <div className="opg-midnight-phone-panel">
      <Marker level={2} size={26}>{q.prompt.replace("____", "…")}</Marker>
      <p>{t.choicePrompt}</p>
      {q.options.map((option, i) => (
        <Button key={option} size="lg" variant="secondary" fullWidth disabled={view.myAnswer !== null} onClick={() => send({ type: "answer", round: view.round, pick: i })} style={{ justifyContent: "flex-start", textAlign: "start" }}>
          <span className="opg-midnight-letter">{LETTERS[i]}</span>{option}
        </Button>
      ))}
      {view.myAnswer !== null ? <Locked text={t.lockedAnswer} /> : null}
    </div>
  );
}

function QuizFeedback({ guest, phase, t }: { guest: Guest; phase: Phase; t: Copy }) {
  return <output className="opg-midnight-feedback" data-risk={guest.risk || guest.success === false ? "" : undefined}>{guestStatus(guest, phase, t)}</output>;
}

function PhoneQuizResult({ view, t }: { view: MidnightPlayerView; t: Copy }) {
  const q = view.question;
  const guest = view.players.find((p) => p.id === view.you);
  const option=q?.finalCorrect?q.finalCorrect.map(i=>q.options[i]).join(" · "):q?.correct===null||q?.correct===undefined?"":q.options[q.correct];
  return (
    <div className="opg-midnight-phone-panel">
      {q ? <Marker level={2} size={25}>{q.prompt.replace("____", "…")}</Marker> : null}
      <div className="opg-midnight-answer"><Marker size={31}>{option}</Marker></div>
      {guest ? <QuizFeedback guest={guest} phase={view.phase} t={t} /> : null}
      {q?.source ? <p>{format(t.source, { source: q.source })}</p> : null}
      {isFinal(view.phase) ? <p>{t.finalBody}</p> : null}
    </div>
  );
}

function TrialControls({ view, send, t }: { view: MidnightPlayerView; send: PhoneProps["send"]; t: Copy }) {
  const c = view.challenge;
  if (!c) return null;
  if (view.myAttempt !== null) return <Locked text={t.lockedTrial} />;
  if (c.kind === "clock") {
    return <Button fullWidth size="hero" onClick={() => send({ type: "tap", round: view.round })}>{t.clockTap}</Button>;
  }
  const choices = c.kind === "memory" ? c.choices : [t.safeChoice, t.greedyChoice];
  return <div className="opg-midnight-trial-controls">{choices.map((choice, i) => <Button key={choice} fullWidth variant="secondary" onClick={() => send({ type: "challenge", round: view.round, pick: i })}>{choice}</Button>)}</div>;
}

function PhoneTrial({ view, send, t }: { view: MidnightPlayerView; send: PhoneProps["send"]; t: Copy }) {
  const c = view.challenge;
  if (!c) return null;
  const intro = view.phase === "challenge-intro";
  return (
    <div className="opg-midnight-phone-panel">
      <TrialArt kind={c.kind} />
      <span className="opg-midnight-trial-label">{t.challengeTitle}</span>
      <p>{challengeText(c.kind, intro, t)}</p>
      {intro ? <MemoryCue cue={c.cue} /> : <TrialControls view={view} send={send} t={t} />}
    </div>
  );
}

function TrialAnswer({ view, t }: { view: MidnightPlayerView; t: Copy }) {
  const c = view.challenge;
  if (!c) return null;
  if (c.kind === "clock" && view.myAttempt !== null) return <p>{format(t.clockHit, { time: (view.myAttempt / 1000).toFixed(2) })}</p>;
  if (c.correct !== null) return <p className="opg-midnight-answer">{c.choices[c.correct]}</p>;
  return null;
}

function PhoneTrialResult({ view, t }: { view: MidnightPlayerView; t: Copy }) {
  const c = view.challenge;
  const mine = view.players.find((p) => p.id === view.you);
  return (
    <div className="opg-midnight-phone-panel">
      {c ? <TrialArt kind={c.kind} /> : null}
      <Marker size={32}>{mine?.success ? t.challengeWin : t.challengeLose}</Marker>
      <TrialAnswer view={view} t={t} />
    </div>
  );
}

function PhoneBody({ view, send, t, clock }: { view: MidnightPlayerView; send: PhoneProps["send"]; t: Copy;clock:PhoneProps["clock"] }) {
  if(view.challenge?.room && view.phase.startsWith("challenge"))return <RoomPhone view={view} send={send} clock={clock}/>;
  switch (view.phase) {
    case "intro": return <Introduction t={t} />;
    case "quiz":
    case "final": return <PhoneQuestion view={view} send={send} t={t} />;
    case "quiz-result":
    case "final-result": return <PhoneQuizResult view={view} t={t} />;
    case "challenge-intro":
    case "challenge": return <PhoneTrial view={view} send={send} t={t} />;
    case "challenge-result": return <PhoneTrialResult view={view} t={t} />;
  }
  return null;
}

function Phone({ view, room, clock, deadline, timerStartedAt, send }: PhoneProps) {
  const { t, locale } = useLocale();
  const c = t.midnightSurvival;
  return (
    <div className="opg-midnight-phone-wrap" data-phase={view.phase} data-trial={view.challenge?.kind}>
      <PhoneScreen roomCode={room.sharedScreen ? undefined : room.code}>
        <PhoneStrip gameName={c.title} progress={phaseProgress(view, c)} right={hidesClock(view) || deadline === null ? null : <Timer size={68} clock={clock} deadline={deadline} startedAt={timerStartedAt} />} />
        {view.phase !== "intro" ? <Marker level={1} size={30}>{view.challenge?.room && isRoomKind(view.challenge.kind)?roomTitle(view.challenge.kind,locale):phaseTitle(view, c)}</Marker> : null}
        <PhoneBody view={view} send={send} t={c} clock={clock}/>
        <PhoneGuest view={view} t={c} player={playerOf(room.players,view.you)}/>
      </PhoneScreen>
    </div>
  );
}

export const midnightSurvivalUi: Ui = { Host, Phone };
