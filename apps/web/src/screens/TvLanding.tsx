import { HolidayStartScreen } from "./LivingRoomLobby";
// design/TVLanding.dc.html — the host landing screen.
import { useState } from "react";
import { format, gameLandingBlurb, gameName, useLocale } from "@opg/i18n";
import type { Dictionary } from "@opg/i18n";
import { ApiError, createRoom } from "../api";
import { LANDING_GAMES, featuredGames, compactGameInfo, fewestPlayers, takesWholeRow } from "../games";
import { GITHUB_URL } from "../links";
import { Link, navigate } from "../router";
import {
  Avatar,
  Button,
  Card,
  Highlight,
  Marker,
  StickyNote,
  Tape,
  TvHeader,
  useSound,
} from "@opg/ui";
import { TvPage } from "./shared";
import { ShowOnTvChip } from "./ShowOnTv";
import { TvFullTonight } from "./TvFullTonight";

function steps(t: Dictionary["landing"]) {
  return [
    { n: "1", text: t.step1, tilt: -1.5 },
    { n: "2", text: format(t.step2, { min: fewestPlayers(LANDING_GAMES) }), tilt: 1 },
    { n: "3", text: t.step3, tilt: -0.5 },
  ];
}

/** The largest size that keeps "your TV and phones" on one line in the 760px hero column. */
const HERO_SIZE = 76;

function LandingHero({
  busy,
  error,
  onStart,
  t,
}: {
  busy: boolean;
  error: string | null;
  onStart: () => void;
  t: Dictionary["landing"];
}) {
  return (
    <div className="opg-landing-hero" style={{ display: "flex", flexDirection: "column", gap: 32 }}>
      {/* Split across two Markers so the highlighted half can sit on its own line; the real
          heading tag wraps both, so a screen reader reads them as the one heading they form
          together rather than as two. */}
      <h1 style={{ margin: 0, display: "flex", flexDirection: "column", gap: 4 }}>
        <Marker size={HERO_SIZE} style={{ lineHeight: 1.12 }}>
          {t.heroLine1}
        </Marker>
        <Highlight style={{ alignSelf: "flex-start", padding: "0 14px" }}>
          <Marker size={HERO_SIZE} style={{ lineHeight: 1.12 }}>
            {t.heroTvAndPhones}
          </Marker>
        </Highlight>
      </h1>
      <div style={{ maxWidth: 900, fontSize: 38, lineHeight: 1.35 }}>
        {t.tvTagline}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 40 }}>
        <Button
          size="hero"
          onClick={busy ? undefined : onStart}
          disabled={busy}
        >
          <span>{busy ? t.starting : t.startRoom}</span>
          <svg
            width="40"
            height="40"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#FBF8F1"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 12h15M13 6l6 6-6 6" />
          </svg>
        </Button>
        <div className="opg-festival-hero-mark" aria-hidden="true">
          <Avatar id="star" size={110} style={{ transform: "rotate(8deg)" }} />
        </div>
      </div>
      {error ? (
        <div
          role="alert"
          style={{
            fontSize: 28,
            fontWeight: 700,
            color: "var(--opg-marker)",
          }}
        >
          {error}
        </div>
      ) : null}
    </div>
  );
}

/*
 * Two columns once there are three games: a single one pushed the how-to-play steps and the
 * footer past the stage's bottom edge, which does not scroll. An odd game out takes the whole
 * last row, so its blurb fits on one line and nothing sits beside an empty half. `wide` (one
 * or two games) keeps the original single-column story-card look.
 */
function showcaseColumns(gameCount: number): number {
  return gameCount <= 2 ? 1 : 2;
}

function LandingGameEmblem({ game, size }: { game: (typeof LANDING_GAMES)[number]; size: number }) {
  return (
    <span className={`opg-festival-game-icon opg-festival-icon-${game.id}`} style={{ display: "inline-flex", width: size, height: size, flexShrink: 0 }} aria-hidden="true">
      <Avatar id={game.avatar} size={size} />
    </span>
  );
}

function LandingDescription({ text, compact, wide }: { text: string; compact: boolean; wide: boolean }) {
  if (compact) return <span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" }}>{text}</span>;
  return <div style={{ fontSize: wide ? 30 : 28, lineHeight: 1.16 }}>{text}</div>;
}

function GameShowcase({ playersRangeTemplate }: { playersRangeTemplate: string }) {
  const { t, locale } = useLocale();
  const showcase = featuredGames(LANDING_GAMES);
  const wide = showcaseColumns(showcase.length) === 1;
  const compact = LANDING_GAMES.length > 6;
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(${showcaseColumns(showcase.length)}, minmax(0, 1fr))`,
        gap: wide ? 28 : 12,
      }}
    >
      {showcase.map((game, index) => (
        <Card
          key={game.id}
          className={"opg-festival-game opg-festival-game-" + game.id + (compact ? " opg-catalog-tile" : "")}
          background="var(--festival-game-surface, var(--opg-card))"
          variant={index === 0 ? "L" : "Malt"}
          tilt={index === 0 ? -1.5 : 1}
          style={{
            padding: wide ? "24px 32px" : "12px 18px",
            display: "flex",
            flexDirection: "column",
            gap: wide ? 10 : 4,
            gridColumn: takesWholeRow(index, showcase.length) ? "1 / -1" : undefined,
          }}
        >
          {index === 0 ? (
            <Tape left={230} top={-22} width={180} height={44} rotate={-3} />
          ) : null}
          <div className="opg-catalog-tile-title"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 16,
            }}
          >
            <Marker size={wide ? 56 : 34}>{gameName(t, game.id, game.name)}</Marker>
            <LandingGameEmblem game={game} size={wide ? 76 : 48} />
          </div>
          <LandingDescription compact={compact} wide={wide} text={gameLandingBlurb(t, game.id, game.blurb)} />
          <div className="opg-catalog-meta"
            style={{
              fontSize: 28,
              marginTop: "auto",
              fontWeight: 700,
              color: "var(--opg-ink-secondary)",
            }}
          >
            {compact ? compactGameInfo(locale, game) : format(playersRangeTemplate, {
              min: game.minPlayers,
              max: game.maxPlayers,
              minutes: game.minutes,
            })}
          </div>
        </Card>
      ))}
    </div>
  );
}

function StepsRow({ t }: { t: Dictionary["landing"] }) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
        gap: 32,
      }}
    >
      {steps(t).map((step) => (
        <StickyNote
          key={step.n}
          tilt={step.tilt}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 20,
            padding: "16px 24px",
          }}
        >
          <Marker size={64} style={{ lineHeight: 1 }}>
            {step.n}
          </Marker>
          <div style={{ fontSize: 32, fontWeight: 700, lineHeight: 1.25 }}>
            {step.text}
          </div>
        </StickyNote>
      ))}
    </div>
  );
}

function LandingFooter({ t }: { t: Dictionary["landing"] }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 20,
        fontSize: 30,
        fontWeight: 700,
      }}
    >
      <a
        className="opg-link"
        href={GITHUB_URL}
        target="_blank"
        rel="noreferrer"
      >
        {t.openSourceOnGitHub}
      </a>
      <div style={{ color: "var(--opg-muted)" }}>·</div>
      <Link to="/privacy" className="opg-link">
        {t.privacy}
      </Link>
      <div style={{ color: "var(--opg-muted)" }}>·</div>
      <Link to="/credits" className="opg-link">
        {t.credits}
      </Link>
    </div>
  );
}

export function TvLanding() {
  const { t } = useLocale();
  const { unlock } = useSound();
  const { locale } = useLocale();
  const [full, setFull] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startRoom = async () => {
    setBusy(true);
    setError(null);
    try {
      const { code, hostToken } = await createRoom(true, locale);
      try {
        localStorage.setItem(`opg:host:${code}`, hostToken);
      } catch {
        setError(t.landing.errorStorageBlocked);
        return;
      }
      navigate(`/host/${code}`);
    } catch (err) {
      if (err instanceof ApiError && err.code === "full-tonight") {
        setFull(true);
      } else {
        setError(t.landing.errorGeneric);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleStart = () => {
    // Inside the gesture: resumes the audio context before the async room call.
    unlock();
    void startRoom();
  };

  if (full) return <TvFullTonight />;
  if (typeof document !== "undefined" && document.documentElement.dataset.opgTheme === "new-year") return <HolidayStartScreen games={featuredGames(LANDING_GAMES)} busy={busy} error={error} onStart={handleStart}/>;

  return (
    <TvPage gap={18}>
      <TvHeader variant="brand" actions={<ShowOnTvChip />} />

      <div
        style={{
          display: "grid",
          // The showcase's column widens once the roster needs a third row: at 1000px for the
          // hero, five games left each card about 340px, which wrapped every blurb and player
          // range one line further and put the three rows 39px past the stage's bottom edge.
          gridTemplateColumns:
            LANDING_GAMES.length > 4 ? "760px minmax(0, 1fr)" : "1000px minmax(0, 1fr)",
          gap: 72,
          flexGrow: 1,
          alignItems: "center",
        }}
      >
        <LandingHero busy={busy} error={error} onStart={handleStart} t={t.landing} />
        <GameShowcase playersRangeTemplate={t.lobby.playersRange} />
      </div>

      <StepsRow t={t.landing} />

      <LandingFooter t={t.landing} />
    </TvPage>
  );
}
