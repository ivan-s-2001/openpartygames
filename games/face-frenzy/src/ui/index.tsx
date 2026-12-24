import { type ComponentProps } from "react";
import { format, useLocale, type Dictionary } from "@opg/i18n";
import { Avatar, Button, Marker, PhoneScreen, PhoneStrip, Timer, TvHeader, type GameUi } from "@opg/ui";
import type { PlayerSummary } from "@opg/protocol";
import type { Candidate, FaceAction, FaceHostView, FacePlayerView, Phase } from "../state";
import { PortraitEditor } from "./editor";
import { portraitSrc } from "./editor-model";
import "./face.css";

type FaceUi = GameUi<FaceHostView, FacePlayerView, FaceAction>;
type Tv = ComponentProps<FaceUi["Host"]>;
type Mobile = ComponentProps<FaceUi["Phone"]>;
type Watch = ComponentProps<NonNullable<FaceUi["Watch"]>>;
type Copy = Dictionary["faceFrenzy"];

function editPhase(phase: Phase) { return phase === "edit" || phase === "final-edit"; }
function votePhase(phase: Phase) { return phase === "vote" || phase === "final-vote"; }
function titleFor(phase: Phase, c: Copy): string {
  switch (phase) {
    case "edit": return c.editTitle;
    case "vote": return c.voteTitle;
    case "reveal": return c.revealTitle;
    case "final-edit": return c.finalTitle;
    case "final-vote": return c.finalVoteTitle;
    case "final-reveal": return c.finalRevealTitle;
    case "highlights": return c.highlights;
  }
  return c.title;
}
function nameOf(players: readonly PlayerSummary[], id: string): string { return players.find((p) => p.id === id)?.name ?? "—"; }
function PhaseProgress({ view }: { view: FaceHostView }) {
  const { t } = useLocale();
  const f = Math.min(1, view.doneIds.length / Math.max(view.requiredCount, 1));
  return <div className="face-stage-progress"><div className="face-stage-progress-track" aria-hidden="true"><div style={{ width: `${f * 100}%` }} /></div><strong>{format(t.faceFrenzy.progress, { done: view.doneIds.length, total: view.requiredCount })}</strong></div>;
}
function Print({ candidate, players, winner, count, number, score }: { candidate: Candidate; players: readonly PlayerSummary[]; winner?: boolean; count?: number; number: number; score?: number }) {
  const { t } = useLocale();
  const name = nameOf(players, candidate.id);
  return <article className={`face-print face-print-${number % 3}${winner ? " face-print-winner" : ""}`}>
    <div className="face-print-corner" aria-hidden="true">{String(number + 1).padStart(2, "0")}</div>
    <div className={`face-print-image${candidate.portrait.kind === "avatar" ? " face-print-avatar" : ""}`}><img src={portraitSrc(candidate.portrait)} alt={format(t.faceFrenzy.portraitAlt, { name })} draggable={false} /></div>
    <div className="face-print-meta"><strong>{name}</strong>{count !== undefined ? <span>{format(t.faceFrenzy.votes, { count })}</span> : score !== undefined ? <span>{format(t.faceFrenzy.points, { count: score })}</span> : null}</div>
  </article>;
}
function ResultRibbon({ view, players }: { view: FaceHostView; players: readonly PlayerSummary[] }) {
  const { t } = useLocale();
  const c = t.faceFrenzy;
  const max = Math.max(0, ...Object.values(view.tally ?? {}));
  const winners = max > 0 ? Object.keys(view.tally ?? {}).filter((key) => view.tally?.[key] === max) : [];
  return <div className="face-result-ribbon">{winners.length === 0 ? c.noVotes : winners.length > 1 ? c.tie : format(c.winner, { name: nameOf(players, winners[0] ?? "") })}</div>;
}
function Duel({ view, players, mobile }: { view: FaceHostView; players: readonly PlayerSummary[]; mobile?: boolean }) {
  const max = Math.max(0, ...Object.values(view.tally ?? {}));
  return <><div className={`face-print-grid${mobile ? " face-mobile-prints" : ""}`}>
    {view.candidates.map((candidate, i) => <Print key={candidate.id} candidate={candidate} players={players} winner={!!view.tally && max > 0 && view.tally[candidate.id] === max} count={view.tally?.[candidate.id]} number={i} />)}
  </div>{view.tally && <ResultRibbon view={view} players={players} />}</>;
}
function Highlights({ view, players, mobile }: { view: FaceHostView; players: readonly PlayerSummary[]; mobile?: boolean }) {
  return <div className={`face-gallery${mobile ? " face-mobile-gallery" : ""}`}>{view.highlight.map((content, i) => <Print key={content.id} candidate={content} players={players} winner={i === 0} score={view.scores[content.id]} number={i} />)}</div>;
}
function Roster({ view, players }: { view: FaceHostView; players: readonly PlayerSummary[] }) {
  const { t } = useLocale();
  const list = players.filter((p) => !p.waitingForNextGame && (view.phase === "edit" || view.finalists.includes(p.id)));
  return <div className="face-studio"><div className="face-studio-poster" aria-hidden="true"><img src="/festival/kitbitz/avatar-cat.webp" alt="" /><img src="/festival/kitbitz/mask.webp" alt="" /><img src="/festival/kitbitz/avatar-blob.webp" alt="" /><img src="/festival/kitbitz/gift.webp" alt="" /></div><div className="face-roster">{list.map((p) => <div key={p.id} className={`face-seat${view.doneIds.includes(p.id) ? " face-seat-ready" : ""}`}><Avatar id={p.avatar ?? "star"} size={80} /><div className="face-seat-name"><strong>{p.name}</strong><span>{view.doneIds.includes(p.id) ? t.faceFrenzy.ready : t.faceFrenzy.creating}</span></div></div>)}</div></div>;
}
function Host({ view, room, clock, deadline, timerStartedAt }: Tv) {
  const { t } = useLocale(); const c = t.faceFrenzy;
  const editing = editPhase(view.phase), voting = votePhase(view.phase), gallery = view.phase === "highlights";
  return <div className="face-tv-stage" data-face-phase={view.phase}>
    <TvHeader variant="game" gameName={c.title} progress={view.round ? format(c.round, { number: view.round, count: view.roundCount }) : undefined} roomCode={room.code} />
    <div className="face-tv-title-row"><div><Marker level={1} size={58}>{titleFor(view.phase, c)}</Marker>{!gallery && <p className="face-tv-challenge">{view.challenge}</p>}</div>{(editing || voting) && <Timer size={122} clock={clock} deadline={deadline} startedAt={timerStartedAt} />}</div>
    {editing ? <Roster view={view} players={room.players} /> : gallery ? <Highlights view={view} players={room.players} /> : <Duel view={view} players={room.players} />}
    <div className="face-tv-footer">{editing || voting ? <PhaseProgress view={view} /> : <span>{gallery ? c.galleryInstruction : c.revealInstruction}</span>}</div>
  </div>;
}
function VoteControls({ view, players, send }: { view: FacePlayerView; players: readonly PlayerSummary[]; send: Mobile["send"] }) {
  const { t } = useLocale(); const c = t.faceFrenzy;
  if (!view.eligible) return <p className="face-ready">{c.noSelfVote}</p>;
  if (view.vote !== null) return <div className="face-ready">✓ {c.voted}</div>;
  return <div className="face-vote-controls">{view.candidates.map((candidate, i) => <Button className={`face-vote-${i}`} fullWidth key={candidate.id} onClick={() => send({ type: "vote", round: view.round, pick: candidate.id })}>{format(c.choose, { number: i + 1, name: nameOf(players, candidate.id) })}</Button>)}</div>;
}
function Phone({ view, room, clock, deadline, timerStartedAt, send }: Mobile) {
  const { t } = useLocale(); const c = t.faceFrenzy;
  const editing = editPhase(view.phase), voting = votePhase(view.phase), gallery = view.phase === "highlights";
  return <PhoneScreen>
    <PhoneStrip gameName={c.title} progress={view.round ? format(c.round, { number: view.round, count: view.roundCount }) : undefined} right={editing || voting ? <Timer size={65} clock={clock} deadline={deadline} startedAt={timerStartedAt} /> : undefined} />
    <div className="face-phone" data-face-phase={view.phase}>
      <Marker level={1} size={31}>{titleFor(view.phase, c)}</Marker>
      {!gallery && <div className="face-phone-challenge">{view.challenge}</div>}
      {editing ? view.own ? <PortraitEditor key={view.own.turn} own={view.own} send={send} /> : <div className="face-ready">{c.waitFinal}</div> : null}
      {!editing && !gallery && <Duel view={view} players={room.players} mobile />}
      {gallery && <Highlights view={view} players={room.players} mobile />}
      {voting && <VoteControls view={view} players={room.players} send={send} />}
      {!editing && !voting && <p className="face-helper">{gallery ? c.galleryInstruction : c.revealInstruction}</p>}
    </div>
  </PhoneScreen>;
}
function Watch({ view, room }: Watch) {
  return <div className="face-phone">{view.phase === "highlights" ? <Highlights view={view} players={room.players} mobile /> : <Duel view={view} players={room.players} mobile />}</div>;
}
export const faceFrenzyUi: FaceUi = { Host, Phone, Watch };
