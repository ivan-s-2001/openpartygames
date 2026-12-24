import { useEffect, useMemo, useRef, useState, type CSSProperties, type ComponentProps } from "react";
import { format, useLocale, type Dictionary } from "@opg/i18n";
import {
  Avatar, Button, Card, DoodlePad, DoodleView, Highlight, Marker, PhoneScreen, PhoneStrip,
  Timer, TvHeader, type GameUi, type ServerClock,
} from "@opg/ui";
import type { Doodle } from "@opg/sdk";
import type { PlayerSummary } from "@opg/protocol";
import type { BattleAction, BattleHostView, BattlePlayerView, Candidate } from "../state";
import { drawingDelta } from "./drawing-sync";

type BattleUi = GameUi<BattleHostView, BattlePlayerView, BattleAction>;
// Use ComponentProps: the registry's components may be class components as well.
type TV = ComponentProps<BattleUi["Host"]>;
type Mobile = ComponentProps<BattleUi["Phone"]>;
type Watch = ComponentProps<NonNullable<BattleUi["Watch"]>>;

const fieldStyle: CSSProperties = {
  width: "100%", minHeight: 54, padding: "12px 14px", borderRadius: "var(--opg-radius-button)",
  border: "3px solid var(--opg-ink)", color: "var(--opg-ink)", background: "var(--opg-card)",
  font: "inherit", fontSize: 18, lineHeight: 1.3,
};

function owner(players: readonly PlayerSummary[], id: string): PlayerSummary | undefined {
  return players.find((p) => p.id === id);
}

const PHONE_CARD = { gap: 8, padding: 10, body: 16, avatar: 34, title: 23, drawing: 128, points: 23 };
const TV_CARD = { gap: 18, padding: "20px 26px", body: 28, avatar: 45, title: 38, drawing: 254, points: 42 };

function DuelCard({ candidate, players, clock, mobile, count, winner, showPitch }: {
  candidate: Candidate; players: readonly PlayerSummary[]; clock: ServerClock; mobile: boolean; count?: number; winner?: boolean; showPitch: boolean;
}) {
  const { t } = useLocale();
  const copy = t.holidayBattle;
  const player = owner(players, candidate.id);
  const dims = mobile ? PHONE_CARD : TV_CARD;
  return (
    <Card className="opg-holiday-battle-contender" background={winner ? "var(--opg-highlight-soft)" : undefined}
      style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between", gap: dims.gap, padding: dims.padding, minWidth: 0, textAlign: "center" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, fontWeight: 700, fontSize: dims.body, minWidth: 0, overflowWrap: "anywhere" }}>
        <Avatar id={player?.avatar ?? "star"} size={dims.avatar} />
        {player?.name ?? candidate.name}
      </div>
      <Marker size={dims.title} style={{ overflowWrap: "anywhere", textAlign: "center" }}>{candidate.name}</Marker>
      <div style={{ width: "100%", maxWidth: dims.drawing, aspectRatio: "1", background: "#fff", borderRadius: 16, overflow: "hidden", display: "grid", placeItems: "center" }}>
        <DoodleView doodle={candidate.doodle} size={dims.drawing} clock={clock} label={format(copy.drawingAlt, { name: candidate.name })} style={{ height: "100%", width: "100%", objectFit: "contain" }} />
      </div>
      {showPitch ? <div style={{ fontSize: dims.body, lineHeight: 1.18, fontWeight: 700, overflowWrap: "anywhere", maxWidth: "100%" }}>{candidate.pitch ?? copy.noPitch}</div> : null}
      {count !== undefined ? <Marker size={dims.points} color="var(--opg-done)">{format(copy.duelPoints, { points: count * 100 })}</Marker> : null}
    </Card>
  );
}

function numberRequired(view: BattleHostView): number {
  if (view.phase === "draw") return view.playerCount;
  if (view.phase === "pitch") return 2;
  return view.playerCount - 2;
}

function RoundProgress({ view }: { view: BattleHostView }) {
  const { t } = useLocale();
  return <div style={{ fontWeight: 700, fontSize: 28 }}>{format(t.holidayBattle.progress, { done: view.doneIds.length, total: numberRequired(view) })}</div>;
}

function resultCopy(counts: number[], copy: Dictionary["holidayBattle"]): string {
  const max = Math.max(0, ...counts);
  if (max === 0) return copy.noVotes;
  return counts.filter((n) => n === max).length > 1 ? copy.tie : copy.winner;
}

function ResultLabel({ view }: { view: BattleHostView }) {
  const { t } = useLocale();
  const counts = Object.values(view.reveal ?? {});
  const title = resultCopy(counts, t.holidayBattle);
  return <Highlight><Marker size={40}>{title}</Marker></Highlight>;
}

function DuelBoard({ view, players, clock, mobile = false }: { view: BattleHostView; players: readonly PlayerSummary[]; clock: ServerClock; mobile?: boolean }) {
  const duel = view.duel;
  if (!duel) return null;
  const max = Math.max(0, ...Object.values(view.reveal ?? {}));
  return (
    <>
      <Marker level={2} size={mobile ? 29 : 52} style={{ textAlign: "center", lineHeight: 1.1 }}>{duel.challenge}</Marker>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: mobile ? 10 : 42, width: "100%", minWidth: 0 }}>
        {duel.candidates.map((c) => (
          <DuelCard key={c.id} candidate={c} players={players} clock={clock} mobile={mobile} showPitch={view.phase !== "pitch"} count={view.reveal?.[c.id]} winner={view.reveal !== null && max > 0 && view.reveal[c.id] === max} />
        ))}
      </div>
    </>
  );
}

function titleFor(phase: BattleHostView["phase"], copy: Dictionary["holidayBattle"]): string {
  switch(phase) {
    case "draw": return copy.drawTitle;
    case "pitch": return copy.pitchTitle;
    case "vote": return copy.voteTitle;
    case "reveal": return copy.revealTitle;
  }
  return copy.title;
}

function Host({ view, room, clock, deadline, timerStartedAt }: TV) {
  const { t } = useLocale();
  const c = t.holidayBattle;
  const title = titleFor(view.phase, c);
  return (
    <div className="opg-holiday-battle-stage" style={{ height: "100%", padding: "44px 72px 40px", display: "flex", flexDirection: "column", gap: 28 }}>
      <TvHeader variant="game" gameName={c.title} progress={view.duel ? format(c.round, { number: view.duel.number, count: view.roundCount }) : undefined} roomCode={room.code} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Marker level={1} size={64}>{title}</Marker>
        {view.phase !== "reveal" ? <Timer size={132} deadline={deadline} startedAt={timerStartedAt} clock={clock} /> : <ResultLabel view={view} />}
      </div>
      {view.phase === "draw" ? (
        <div style={{ display: "flex", flex: 1, flexDirection: "column", justifyContent: "center", gap: 35 }}>
          <div style={{ fontSize: 34, textAlign: "center" }}>{c.drawInstruction}</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 20 }}>
            {room.players.filter((p) => !p.waitingForNextGame).map((p) => (
              <Card key={p.id} background={view.doneIds.includes(p.id) ? "var(--opg-highlight-soft)" : undefined} style={{ display: "flex", gap: 20, alignItems: "center", minHeight: 122, padding: 18 }}>
                <Avatar id={p.avatar ?? "star"} size={72} />
                <div style={{ fontSize: 30, fontWeight: 700, overflowWrap: "anywhere", minWidth: 0 }}>{p.name}{view.doneIds.includes(p.id) ? " ✓" : ""}</div>
              </Card>
            ))}
          </div>
        </div>
      ) : <DuelBoard view={view} players={room.players} clock={clock} />}
      <div style={{ marginTop: "auto", textAlign: "center" }}>{view.phase !== "reveal" ? <RoundProgress view={view} /> : null}</div>
    </div>
  );
}

function Ready({ children }: { children: string }) {
  return <Card background="var(--opg-highlight-soft)" style={{ padding: 16, fontWeight: 700, textAlign: "center", fontSize: 19 }}><div aria-live="polite">✓ {children}</div></Card>;
}

function HeroEditor({ own, clock, send }: { own: NonNullable<BattlePlayerView["own"]>; clock: ServerClock; send: (action: BattleAction) => void }) {
  const { t } = useLocale();
  const c = t.holidayBattle;
  const [desired, setDesired] = useState<Doodle>(own.doodle);
  const [name, setName] = useState("");
  const delta = useMemo(() => drawingDelta(own.doodle, desired, own.revision), [own.doodle, desired, own.revision]);
  const sendRef = useRef(send);
  useEffect(() => { sendRef.current = send; }, [send]);
  useEffect(() => {
    if (!delta || own.name !== null) return undefined;
    // The same revision is safe to retry after a WebSocket blip.
    sendRef.current(delta);
    const retry = window.setInterval(() => sendRef.current(delta), 900);
    return () => window.clearInterval(retry);
  }, [delta, own.name]);
  if (own.name !== null) return <Ready>{c.drawWaiting}</Ready>;
  return (
    <>
      <div><DoodlePad prompt={own.prompt} clock={clock} onChange={setDesired} initialDoodle={own.doodle} size={Math.max(140, Math.min(290, window.innerWidth - 68))} /></div>
      <label style={{ fontWeight: 700, display: "grid", gap: 8 }}>
        {c.nameLabel}
        <input style={fieldStyle} value={name} onChange={(e) => setName(e.target.value)} maxLength={48} placeholder={c.namePlaceholder} />
      </label>
      <Button fullWidth disabled={delta !== null} onClick={() => send({ type: "done", revision: own.revision, name: name.trim() || Array.from(own.prompt).slice(0, 48).join("") })}>{delta ? c.syncing : c.submitHero}</Button>
    </>
  );
}

function PitchEditor({ round, send }: { round: number; send: (action: BattleAction) => void }) {
  const { t } = useLocale();
  const [pitch, setPitch] = useState("");
  return (
    <>
      <p style={{ margin: 0 }}>{t.holidayBattle.pitchInstruction}</p>
      <label style={{ fontWeight: 700, display: "grid", gap: 8 }}>
        {t.holidayBattle.pitchLabel}
        <textarea rows={3} style={{ ...fieldStyle, resize: "vertical" }} value={pitch} onChange={(e) => setPitch(e.target.value)} maxLength={140} placeholder={t.holidayBattle.pitchPlaceholder} />
      </label>
      <Button fullWidth disabled={!pitch.trim()} onClick={() => send({ type: "pitch", round, text: pitch })}>{t.holidayBattle.submitPitch}</Button>
    </>
  );
}

function StageSummary({ stage, players }: { stage: BattleHostView; players: readonly PlayerSummary[] }) {
  if (stage.phase !== "reveal") return <RoundProgress view={stage} />;
  return (
    <Card style={{ padding: 14, display: "grid", gap: 8 }}>
      {players.map((p) => <div key={p.id} style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}><span>{p.name}</span><span>{stage.scores[p.id] ?? 0}</span></div>)}
    </Card>
  );
}

function PhoneDraw({ view, clock, send }: Pick<Mobile, "view" | "clock" | "send">) {
  const { t } = useLocale();
  const c = t.holidayBattle;
  return (
    <>
      <Marker level={1} size={30}>{c.drawTitle}</Marker>
      {view.own ? <>
        <Card background="var(--opg-highlight-soft)" style={{ padding: 12 }}><Marker size={26}>{view.own.prompt}</Marker></Card>
        <HeroEditor own={view.own} clock={clock} send={send} />
      </> : null}
    </>
  );
}

function PitchControls({ view, round, send }: { view: BattlePlayerView; round: number; send: Mobile["send"] }) {
  const { t } = useLocale();
  const c = t.holidayBattle;
  if (!view.isContender) return <p style={{ fontWeight: 700, margin: 0 }}>{c.juryWaiting}</p>;
  if (view.myPitch !== null) return <Ready>{c.pitchWaiting}</Ready>;
  return <PitchEditor key={round} round={round} send={send} />;
}

function VoteControls({ view, players, send }: { view: BattlePlayerView; players: readonly PlayerSummary[]; send: Mobile["send"] }) {
  const { t } = useLocale();
  const c = t.holidayBattle;
  if (view.isContender) return <p style={{ fontWeight: 700, margin: 0 }}>{c.contenderWaiting}</p>;
  if (view.myVote !== null) return <Ready>{c.voted}</Ready>;
  const duel = view.duel;
  if (!duel) return null;
  return (
    <>
      <p style={{ margin: 0 }}>{c.voteInstruction}</p>
      {duel.candidates.map((candidate) => (
        <Button key={candidate.id} fullWidth onClick={() => send({ type: "vote", round: duel.number, pick: candidate.id })}>{format(c.choose, { name: candidate.name, owner: owner(players, candidate.id)?.name ?? candidate.name })}</Button>
      ))}
    </>
  );
}

function PhoneDuel({ view, clock, room, send }: Pick<Mobile,"view" | "clock" | "room" | "send">) {
  const { t } = useLocale();
  const duel = view.duel;
  if (!duel) return null;
  return (
    <>
      <Marker level={1} size={30}>{titleFor(view.phase, t.holidayBattle)}</Marker>
      <DuelBoard view={view} players={room.players} clock={clock} mobile />
      {view.phase === "reveal" ? <ResultLabel view={view} /> : null}
      {view.phase === "pitch" ? <PitchControls view={view} round={duel.number} send={send} /> : null}
      {view.phase === "vote" ? <VoteControls view={view} players={room.players} send={send} /> : null}
    </>
  );
}

function Phone({ view, room, clock, deadline, timerStartedAt, send, stage }: Mobile) {
  const { t } = useLocale();
  const c = t.holidayBattle;
  const duel = view.duel;
  return (
    <PhoneScreen roomCode={room.sharedScreen ? undefined : room.code}>
      <PhoneStrip gameName={c.title} progress={duel ? format(c.round, { number: duel.number, count: view.roundCount }) : undefined} right={view.phase !== "reveal" ? <Timer size={68} clock={clock} deadline={deadline} startedAt={timerStartedAt} /> : undefined} />
      {stage ? <StageSummary stage={stage} players={room.players} /> : null}
      {view.phase === "draw" ? <PhoneDraw view={view} clock={clock} send={send} /> : <PhoneDuel view={view} room={room} clock={clock} send={send} />}
    </PhoneScreen>
  );
}

function Watch({ view, room, clock }: Watch) {
  return <DuelBoard view={view} players={room.players} clock={clock} mobile />;
}

export const holidayBattleUi: BattleUi = { Host, Phone, Watch };
