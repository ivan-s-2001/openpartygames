import { LivingRoomLobby, isHolidayRoom } from "./LivingRoomLobby";
// design/TVGamePicker.dc.html — lobby pick screen (brand header + Room chip).
import type { CSSProperties } from "react";
import { useEffect, useRef, useState } from "react";
import type {
  AvatarId,
  GameSummary,
  HostRoomView,
  PackSummary,
  PlayerSummary,
  Rating,
} from "@opg/protocol";
import {
  Avatar,
  Card,
  Chip,
  Highlight,
  Icon,
  Marker,
  Stamp,
  Switch,
  TvHeader,
  playFx,
  useCue,
  useReducedMotion,
} from "@opg/ui";
import type { CardProps } from "@opg/ui";
import { format, useLocale } from "@opg/i18n";
import type { Dictionary } from "@opg/i18n";
import { GameIcon, compactGameInfo, takesWholeRow, featuredFirst, gameIsFeatured } from "../games";
import { TvPage } from "./shared";
import { formatPlayerCount } from "./PhoneVipControls";

function ratingLabel(t: Dictionary, rating: Rating): string {
  if (rating === "adult") return t.picker.ratingAdult;
  if (rating === "teen") return t.picker.ratingTeen;
  return t.picker.ratingFamily;
}

interface PickedState {
  previous: string;
  justPicked: string | null;
}

/** The game id that just became selected, or null on mount and on every unchanged render. */
function useJustPicked(selectedGameId: string): string | null {
  const [state, setState] = useState<PickedState>(() => ({
    previous: selectedGameId,
    justPicked: null,
  }));
  if (state.previous !== selectedGameId) {
    setState({ previous: selectedGameId, justPicked: selectedGameId });
    return selectedGameId;
  }
  return state.justPicked;
}

type CardLook = Pick<CardProps, "variant" | "tilt" | "background">;

/** The highlighted look for the picked game, the quiet one for the rest. */
function cardLook(selected: boolean): CardLook {
  if (selected) {
    return { variant: "L", tilt: 0, background: "var(--opg-highlight-soft)" };
  }
  return { variant: "Malt", tilt: 0 };
}

/**
 * Two columns, whatever the count. `wide` is the roomy look for one or two games. From three
 * on, `dense` puts the icon beside the name, so three rows with every blurb in full fit the
 * 700px the stage leaves for them.
 */
type CardDensity = "wide" | "dense" | "compact";

function cardDensity(gameCount: number): CardDensity {
  if (gameCount <= 2) return "wide";
  return gameCount > 6 ? "compact" : "dense";
}

interface CardMetrics {
  gridGap: number;
  padding: string;
  gap: number;
  icon: number;
  name: number;
  blurb: number;
  meta: number;
  stamp: number;
  /** Where the stamp sits: clear in the roomy card's corner, across the dense card's edge. */
  stampTop: number;
}

const CARD_METRICS = {
  wide: {
    gridGap: 40,
    padding: "32px 32px 34px",
    gap: 14,
    icon: 120,
    name: 64,
    blurb: 34,
    meta: 30,
    stamp: 38,
    stampTop: 22,
  },
  dense: {
    gridGap: 18,
    padding: "14px 20px",
    gap: 8,
    icon: 56,
    name: 40,
    blurb: 28,
    meta: 28,
    stamp: 28,
    // Stamped over the border: inside the card it would cover the end of a long name.
    stampTop: -26,
  },
  compact: {
    gridGap: 14, padding: "10px 18px", gap: 5, icon: 48, name: 34,
    blurb: 28, meta: 28, stamp: 28, stampTop: -23,
  },
} satisfies Record<CardDensity, CardMetrics>;

const TITLE_STYLE = {
  wide: { display: "flex", flexDirection: "column", gap: 14 },
  dense: { display: "flex", alignItems: "center", gap: 14 },
  compact: { display: "flex", alignItems: "center", gap: 12 },
} satisfies Record<CardDensity, CSSProperties>;

function UnavailableNote({ t, size }: { t: Dictionary; size: number }) {
  return (
    <div className="opg-catalog-meta" style={{ display: "flex", alignItems: "center", gap: 10, fontSize: size, fontWeight: 700 }}>
      <Icon name="cards" size={size} />
      <span>{t.picker.noContentInLanguage}</span>
    </div>
  );
}

function PickedStamp({ t, metrics }: { t: Dictionary; metrics: CardMetrics }) {
  return (
    <Stamp
      size={metrics.stamp}
      tilt={6}
      style={{
        position: "absolute",
        insetInlineEnd: 22,
        top: metrics.stampTop,
        // Opaque, so the border it is stamped across does not strike the word through.
        background: "var(--opg-highlight-soft)",
      }}
    >
      <Icon name="check" size={metrics.stamp - 4} />
      <span>{t.picker.picked}</span>
    </Stamp>
  );
}

function GameCard({
  t,
  game,
  selected,
  justPicked,
  density,
  wholeRow,
}: {
  t: Dictionary;
  game: GameSummary;
  selected: boolean;
  justPicked: boolean;
  density: CardDensity;
  wholeRow: boolean;
}) {
  const { locale } = useLocale();
  const reduced = useReducedMotion();
  const cue = useCue();
  const cardRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!justPicked) return;
    playFx(cardRef.current, "pop", reduced);
    cue("tape");
  }, [justPicked, reduced, cue]);
  const metrics = CARD_METRICS[density];
  const unavailable = !game.hasContentInLanguage;
  return (
    <div
      ref={cardRef}
      data-unavailable={unavailable ? "" : undefined}
      style={{
        gridColumn: wholeRow ? "1 / -1" : undefined,
        minWidth: 0,
        display: "flex",
        opacity: unavailable ? 0.55 : undefined,
      }}
    >
      <Card
        {...cardLook(selected)}
        className={"opg-festival-game opg-festival-game-" + game.id + (density === "compact" ? " opg-catalog-tile" : "")}
        background={selected ? "var(--opg-highlight-soft)" : "var(--festival-game-surface, var(--opg-card))"}
        style={{
          padding: metrics.padding,
          width: "100%",
          boxSizing: "border-box",
          display: "flex",
          flexDirection: "column",
          gap: metrics.gap,
        }}
      >
        {selected ? <PickedStamp t={t} metrics={metrics} /> : null}
        <div className="opg-catalog-tile-title" style={TITLE_STYLE[density]}>
          <GameIcon id={game.id} size={metrics.icon} />
          <Marker size={metrics.name}>{game.name}</Marker>
        </div>
        {density !== "compact" ? <div style={{ fontSize: metrics.blurb, lineHeight: 1.2, overflowWrap: "anywhere" }}>{game.blurb}</div> : null}
        {/* In place of the player range: the card stays one height, and nobody can play it yet. */}
        {unavailable ? (
          <UnavailableNote t={t} size={metrics.meta} />
        ) : (
          <div className="opg-catalog-meta"
            style={{
              fontSize: metrics.meta,
              marginTop: "auto",
              fontWeight: 700,
              color: "var(--opg-ink-secondary)",
            }}
          >
            {density === "compact" ? compactGameInfo(locale, game) : format(t.picker.playersAboutMinutes, {
              min: game.minPlayers,
              max: game.maxPlayers,
              minutes: game.minutes,
            })}
          </div>
        )}
      </Card>
    </div>
  );
}

function PackRow({
  t,
  pack,
  last,
}: {
  t: Dictionary;
  pack: PackSummary;
  last: boolean;
}) {
  return (
    <div
      data-pack-row=""
      style={{
        minHeight: 72,
        display: "grid",
        gridTemplateColumns: "minmax(0, 1fr) max-content",
        alignItems: "center",
        gap: 16,
        padding: "10px 0",
        borderBottom: last ? undefined : "2px dashed var(--opg-muted)",
      }}
    >
      <div style={{ minWidth: 0, display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 6 }}>
        <div
          data-pack-name=""
          style={{
            fontSize: 28,
            fontWeight: 700,
            lineHeight: 1.15,
            overflowWrap: "anywhere",
            color: pack.enabled ? "var(--opg-ink)" : "var(--opg-ink-secondary)",
          }}
        >
          {pack.name}
        </div>
        <Chip height={34} fontSize={28} style={{ padding: "0 10px", fontWeight: 700, borderWidth: 2, whiteSpace: "normal" }}>
          {ratingLabel(t, pack.rating)}
        </Chip>
      </div>
      {/*
        This is a read-only mirror of the VIP's phone, not a control the host can flip from
        the TV. Passing `disabled` keeps the primitive's dim look and `cursor: not-allowed`
        instead of a live-looking switch that silently does nothing when someone clicks it —
        the previous state, with no `onChange`, still let it be focused and pressed.
      */}
      <Switch
        checked={pack.enabled}
        size={36}
        labelFontSize={28}
        onLabel={t.kit.switch.on}
        offLabel={t.kit.switch.off}
        label={format(t.picker.packAccessibleName, { pack: pack.name })}
        disabled
      />
    </div>
  );
}

interface VipLook {
  avatar: AvatarId | null;
  name: string;
}

function vipLook(t: Dictionary, vip: PlayerSummary | null): VipLook {
  if (!vip) return { avatar: null, name: t.common.someone };
  return { avatar: vip.avatar, name: vip.name };
}

function PickHeader({ t, vip }: { t: Dictionary; vip: PlayerSummary | null }) {
  const { avatar, name } = vipLook(t, vip);
  return (
    // This screen's title is split across two Markers ("Ada" + "is picking a game") so the VIP's
    // name can carry its own highlight styling; a screen reader needs the pair to read as one
    // heading rather than as two, so the real heading tag wraps both instead of either Marker
    // rendering its own.
    <h1
      style={{ margin: 0, display: "flex", alignItems: "center", gap: 22 }}
    >
      <Avatar id={avatar} size={92} />
      <Highlight style={{ padding: "0 12px" }}>
        <Marker size={72}>{name}</Marker>
      </Highlight>
      <Marker size={72}>{t.picker.pickingGame}</Marker>
    </h1>
  );
}

function PacksPanel({
  t,
  packs,
  selectedGame,
  showBlurb = false,
}: {
  t: Dictionary;
  packs: PackSummary[];
  selectedGame: GameSummary | null;
  showBlurb?: boolean;
}) {
  return (
    <Card
      variant="M"
      style={{
        padding: "24px 28px",
        minWidth: 0,
        display: "flex",
        flexDirection: "column",
        gap: 12,
      }}
    >
      <Marker level={2} size={42} style={{ overflowWrap: "anywhere" }}>
        {selectedGame
          ? format(t.picker.gamePacks, { game: selectedGame.name })
          : t.picker.packs}
      </Marker>
      {showBlurb && selectedGame ? <div style={{ fontSize: 28, lineHeight: 1.2 }}>{selectedGame.blurb}</div> : null}
      <div style={{ display: "flex", flexDirection: "column" }}>
        {packs.map((pack, index) => (
          <PackRow
            key={pack.id}
            t={t}
            pack={pack}
            last={index === packs.length - 1}
          />
        ))}
        {packs.length === 0 ? (
          <div
            style={{
              fontSize: 28,
              color: "var(--opg-ink-secondary)",
              padding: "18px 0",
            }}
          >
            {t.picker.noPacksYet}
          </div>
        ) : null}
      </div>
      {packs.some((pack) => pack.rating === "adult") ? (
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          gap: 12,
          fontSize: 28,
          lineHeight: 1.3,
          color: "var(--opg-ink-secondary)",
        }}
      >
        <Icon
          name="lock"
          size={30}
          color="var(--opg-ink-secondary)"
          style={{ marginTop: 3 }}
        />
        <div>{t.picker.adultPacksNote}</div>
      </div>
      ) : null}
    </Card>
  );
}

function PickerFooter({
  t,
  vipName,
  activePlayers,
}: {
  t: Dictionary;
  vipName: string;
  activePlayers: number;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 16,
        flexShrink: 0,
        fontSize: 32,
        fontWeight: 700,
      }}
    >
      <Icon name="phone" size={36} />
      <div>
        {format(t.picker.startsFromPhone, {
          vip: vipName,
          players: formatPlayerCount(t, activePlayers),
        })}
      </div>
    </div>
  );
}

function pickPlayer(
  players: PlayerSummary[],
  id: string | null,
): PlayerSummary | null {
  return players.find((player) => player.id === id) ?? null;
}

function pickGame(games: GameSummary[], id: string): GameSummary | null {
  return games.find((game) => game.id === id) ?? null;
}

function countActivePlayers(players: PlayerSummary[]): number {
  return players.filter((player) => !player.waitingForNextGame).length;
}

function footerName(t: Dictionary, vip: PlayerSummary | null): string {
  return vip?.name ?? t.picker.theVip;
}

export function TvGamePicker({ view }: { view: HostRoomView }) {
  const { t } = useLocale();
  const vip = pickPlayer(view.players, view.vipId);
  const selectedGame = pickGame(view.games, view.selectedGameId);
  const active = countActivePlayers(view.players);
  const justPicked = useJustPicked(view.selectedGameId);
  const expandedCatalog = view.games.length > 8;
  const games = expandedCatalog
    ? featuredFirst(view.games).filter(g => gameIsFeatured(g.id) === gameIsFeatured(view.selectedGameId))
    : view.games;
  const density = expandedCatalog ? "compact" : cardDensity(games.length);
  if (isHolidayRoom(view)) return <LivingRoomLobby view={view} mode="pick"/>;

  return (
    <TvPage gap={20}>
      <TvHeader variant="brand" roomCode={view.code} />

      <PickHeader t={t} vip={vip} />

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr) 640px",
          gap: 40,
          flexGrow: 1,
          minHeight: 0,
          alignItems: "start",
        }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
            gap: CARD_METRICS[density].gridGap,
            paddingTop: 8,
            alignContent: "start",
          }}
        >
          {games.map((game, index) => (
            <GameCard
              key={game.id}
              t={t}
              game={game}
              selected={game.id === view.selectedGameId}
              justPicked={game.id === justPicked}
              density={density}
              wholeRow={takesWholeRow(index, games.length)}
            />
          ))}
        </div>

        <PacksPanel t={t} packs={view.packs} selectedGame={selectedGame} showBlurb={density === "compact"} />
      </div>

      <PickerFooter t={t} vipName={footerName(t, vip)} activePlayers={active} />
    </TvPage>
  );
}
