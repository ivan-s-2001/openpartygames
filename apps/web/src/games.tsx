import { dubHostViewSchema, dubPlayerViewSchema } from "@opg/game-what-the-dub/views";
import { cardHostViewSchema, cardPlayerViewSchema } from "@opg/game-forgotten-card/views";
import { hostViewSchema as waveHostViewSchema, playerViewSchema as wavePlayerViewSchema } from "@opg/game-one-wave/views";
import { mandarinHostViewSchema, mandarinPlayerViewSchema } from "@opg/game-mandarin-war/views";
import { courtHostViewSchema, courtPlayerViewSchema } from "@opg/game-newyear-court/views";
import { faceHostViewSchema, facePlayerViewSchema } from "@opg/game-face-frenzy/views";
import { midnightHostViewSchema, midnightPlayerViewSchema } from "@opg/game-midnight-survival/views";
// Game registry: maps a game id to its TV and phone screens.
//
// What is eager and what is lazy is deliberate. A game's `Host`/`Phone` components are the
// heavy part and load on demand (`loadScreens`, one chunk per game). Everything the shared
// ceremony needs at a *known moment* stays in the main chunk: the view schemas (`/views`) and
// `awardCopy` (`/award-copy`). `awardCopy` feeds `describableAwards` -> `finaleBeats`, which
// decides how many award beats exist and when the crown lands, and the TV and every phone
// compute that independently. Behind a dynamic import it would answer null on a device whose
// chunk had not arrived, and that device would stage a different ceremony from the room.
import { battleHostViewSchema, battlePlayerViewSchema } from "@opg/game-holiday-battle/views";
import { useLocale, type Dictionary, type Locale } from "@opg/i18n";
import { doodleBluffAwardCopy } from "@opg/game-doodle-bluff/award-copy";
import {
  doodleHostViewSchema,
  doodlePlayerViewSchema,
} from "@opg/game-doodle-bluff/views";
import { sketchPhoneAwardCopy } from "@opg/game-sketch-phone/award-copy";
import {
  sketchHostViewSchema,
  sketchPlayerViewSchema,
} from "@opg/game-sketch-phone/views";
import { imposterAwardCopy } from "@opg/game-imposter/award-copy";
import {
  imposterHostViewSchema,
  imposterPlayerViewSchema,
} from "@opg/game-imposter/views";
import { mostLikelyToAwardCopy } from "@opg/game-most-likely-to/award-copy";
import {
  mltHostViewSchema,
  mltPlayerViewSchema,
} from "@opg/game-most-likely-to/views";
import { realOrNahAwardCopy } from "@opg/game-real-or-nah/award-copy";
import {
  ronHostViewSchema,
  ronPlayerViewSchema,
} from "@opg/game-real-or-nah/views";
import { HOLIDAY_GAME_IDS, type Award, type AvatarId } from "@opg/protocol";
import { Icon } from "@opg/ui";
import type { GameUi, IconName, WatchProps } from "@opg/ui";
import { lazy, Suspense, type ComponentProps, type ComponentType } from "react";
import type { z, ZodType } from "zod";
import { LOADING_ATTRIBUTE } from "./loading";

export interface LandingGame {
  id: string;
  name: string;
  blurb: string;
  minPlayers: number;
  maxPlayers: number;
  minutes: number;
  icon: IconName;
  /** The icon's colour, from the avatar palette: two games share the pencil and differ by it. */
  iconFill: string;
  avatar: AvatarId;
}

/** Compact TV cards keep the duration unit attached to its value. */
export function compactGameInfo(locale: Locale, game: {minPlayers:number;maxPlayers:number;minutes:number}): string {
  const range = `${game.minPlayers}–${game.maxPlayers}`;
  if (locale === "ru") return `${range} игроков · ≈${game.minutes}\u00a0мин`;
  if (locale === "he") return `${range} שחקנים · כ־${game.minutes}\u00a0דק׳`;
  return `${range} players · ≈${game.minutes}\u00a0min`;
}

const FALLBACK_MIN_PLAYERS = 3;

/** The fewest players any game starts with: what a room needs before anyone can play. */
export function fewestPlayers(games: readonly { minPlayers: number }[]): number {
  const mins = games.map((game) => game.minPlayers);
  // Every room lists its games, so the fallback only covers a view built without any.
  return mins.length === 0 ? FALLBACK_MIN_PLAYERS : Math.min(...mins);
}

/** Static metadata for the landing page, where there is no room view yet. */
export const LANDING_GAMES: LandingGame[] = [
  { id: "what-the-dub", name: "Midnight Dubbing", blurb: "Watch a silent clip, give it a ridiculous line and vote for the funniest dub.", minPlayers: 3, maxPlayers: 8, minutes: 16, icon: "cards", iconFill: "#F6BD45", avatar: "cloud" },
  { id: "forgotten-card", name: "A Card with a Twist", blurb: "Choose a postcard, write the punchline, vote for the funniest.", minPlayers: 3, maxPlayers: 8, minutes: 6, icon: "pencil", iconFill: "#F6BD45", avatar: "egg" },
  { id: "one-wave", name: "Same Wavelength", blurb: "Think alike, follow unexpected associations and find the ultimate kindred pair.", minPlayers: 3, maxPlayers: 8, minutes: 8, icon: "point", iconFill: "#88e2d9", avatar: "cloud" },
  { id: "mandarin-war", name: "Mandarin War", blurb: "Сортируйте праздничные карточки, передавайте и открывайте портал.", minPlayers: 4, maxPlayers: 8, minutes: 5, icon: "cards", iconFill: "#F9B358", avatar: "sun" },
  { id: "newyear-court", name: "New Year Court", blurb: "Два оратора, один абсурдный спор и неожиданные подмены слов.", minPlayers: 3, maxPlayers: 8, minutes: 11, icon: "cards", iconFill: "#d8bd79", avatar: "blob" },
  { id: "face-frenzy", name: "Face Frenzy!", blurb: "Stretch, scribble, decorate a festive portrait, then vote.", minPlayers: 3, maxPlayers: 8, minutes: 8, icon: "mask", iconFill: "#C59BCB", avatar: "bean" },
  {
    id: "midnight-survival", name: "Midnight Survival",
    blurb: "Answer the cursed holiday quiz, survive twelve different rooms and race the ghosts to midnight.",
    minPlayers: 3, maxPlayers: 8, minutes: 18, icon: "clock",
    iconFill: "#D98A6B", avatar: "robot",
  },
  {
    id: "holiday-battle",
    name: "Holiday Freak Battle",
    blurb: "Draw a festive misfit, pitch them in ridiculous duels and vote for the funniest.",
    minPlayers: 3,
    maxPlayers: 8,
    minutes: 9,
    icon: "pencil",
    iconFill: "#F5C45A",
    avatar: "mushroom",
  },
  {
    id: "imposter",
    name: "Imposter",
    blurb: "One of you has a decoy word. Talk it out, vote them out.",
    minPlayers: 3,
    maxPlayers: 8,
    minutes: 20,
    icon: "mask",
    iconFill: "#CDB8FF",
    avatar: "drop",
  },
  {
    id: "real-or-nah",
    name: "Real or Nah",
    blurb:
      "Write fake answers to real facts. Fool your friends, find the truth.",
    minPlayers: 3,
    maxPlayers: 8,
    minutes: 12,
    icon: "cards",
    iconFill: "#FFE45C",
    avatar: "toast",
  },
  {
    id: "most-likely-to",
    name: "Most Likely To",
    blurb: "Vote on who fits the prompt. Score by reading the room.",
    minPlayers: 3,
    maxPlayers: 8,
    minutes: 7,
    icon: "point",
    iconFill: "#FFBE7A",
    avatar: "cat",
  },
  {
    id: "sketch-phone",
    name: "Sketch Phone",
    blurb: "Write it, draw it, describe it. Watch a phrase turn into nonsense.",
    minPlayers: 3,
    maxPlayers: 8,
    minutes: 15,
    icon: "pencil",
    iconFill: "#A3CCFF",
    avatar: "ghost",
  },
  {
    id: "doodle-bluff",
    name: "Doodle Bluff",
    blurb: "Draw the prompt, write a title. Bluff or find the real one.",
    minPlayers: 3,
    maxPlayers: 8,
    minutes: 13,
    icon: "pencil",
    iconFill: "#FFA8A8",
    avatar: "star",
  },
];

/** Six carefully selected New Year's games. Earlier titles remain available from the phone. */
export const FEATURED_GAME_IDS = HOLIDAY_GAME_IDS;
export function gameIsFeatured(id: string): boolean {
  return (FEATURED_GAME_IDS as readonly string[]).includes(id);
}
export function featuredFirst<T extends { id: string }>(games: readonly T[]): T[] {
  return [...games].sort((a,b) => {
    const ai = (FEATURED_GAME_IDS as readonly string[]).indexOf(a.id);
    const bi = (FEATURED_GAME_IDS as readonly string[]).indexOf(b.id);
    return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi);
  });
}
export function featuredGames<T extends { id: string }>(games: readonly T[]): T[] {
  return featuredFirst(games).filter(g => gameIsFeatured(g.id));
}

/** A landing game's icon, or the generic cards icon when the id is unknown. */
export function gameIconFor(id: string): IconName {
  return LANDING_GAMES.find((game) => game.id === id)?.icon ?? "cards";
}

/** In a two-column list of three or more games, an odd one out at the end takes the whole row. */
export function takesWholeRow(index: number, count: number): boolean {
  return count > 2 && count % 2 === 1 && index === count - 1;
}

/** A game's own icon, coloured in; an unknown game gets the plain cards. */
export function GameIcon({ id, size }: { id: string; size: number }) {
  const fill = LANDING_GAMES.find((game) => game.id === id)?.iconFill;
  return (
    <span className={`opg-festival-game-icon opg-festival-icon-${id}`} style={{ display: "inline-flex", width: size, height: size, flexShrink: 0 }} aria-hidden="true">
      <Icon name={gameIconFor(id)} size={size} color="var(--opg-ink)" fill={fill} />
    </span>
  );
}

type AnyGameUi = GameUi<unknown, unknown, z.core.util.JSONType>;
type HostProps = ComponentProps<AnyGameUi["Host"]>;
type PhoneProps = ComponentProps<AnyGameUi["Phone"]>;
type AnyWatchProps = WatchProps<unknown>;

/** What a game with no `Watch` shows someone waiting: nothing beyond the waiting screen. */
function NothingToWatch() {
  return null;
}

/** The heavy half of a game's UI: the components, loaded on demand. */
type GameScreens<HostView, PlayerView, Action> = Pick<
  GameUi<HostView, PlayerView, Action>,
  "Host" | "Phone" | "Watch"
>;

export interface GameEntry<HostView, PlayerView, Action extends z.core.util.JSONType> {
  /** Loads the game's Host and Phone. Runs on first render or preload, then is cached. */
  loadScreens: () => Promise<GameScreens<HostView, PlayerView, Action>>;
  /** Eager on purpose: the finale needs it synchronously. See the header comment. */
  awardCopy?: GameUi<HostView, PlayerView, Action>["awardCopy"];
  hostViewSchema: ZodType<HostView>;
  playerViewSchema: ZodType<PlayerView>;
}

export interface RegisteredGame {
  ui: AnyGameUi;
  /** Starts (or joins) the screens download. Resolves once the game's screens are ready. */
  preload: () => Promise<void>;
}

/** Runs `load` at most once, however many callers ask. */
function once<T>(load: () => Promise<T>): () => Promise<T> {
  let promise: Promise<T> | null = null;
  return () => {
    promise ??= load();
    return promise;
  };
}

function ViewMismatch() {
  const { t } = useLocale();
  return (
    <output style={{ display: "block", padding: 24, fontSize: 20 }}>
      {t.status.gameUpdating}
    </output>
  );
}

/** Shown while a game's chunk downloads: same words and footprint as `ViewMismatch`. */
function GameLoading() {
  const { t } = useLocale();
  return (
    <output
      {...{ [LOADING_ATTRIBUTE]: "" }}
      style={{ display: "block", padding: 24, fontSize: 20 }}
    >
      {t.status.gameUpdating}
    </output>
  );
}

/**
 * Adapts a typed game UI to the registry's untyped shape. Views arrive over the socket, so
 * each adapter parses them with the game's own schema before rendering. The components load
 * lazily behind Suspense; `awardCopy` is passed straight through, so it answers the same
 * whether or not the chunk has arrived.
 */
export function registerGame<
  HostView,
  PlayerView,
  Action extends z.core.util.JSONType,
>(entry: GameEntry<HostView, PlayerView, Action>): RegisteredGame {
  const { hostViewSchema, playerViewSchema } = entry;
  const load = once(entry.loadScreens);
  const LazyHost = lazy(async () => ({ default: (await load()).Host }));
  const LazyPhone = lazy(async () => ({ default: (await load()).Phone }));
  const LazyWatch = lazy<ComponentType<WatchProps<HostView>>>(async () => ({ default: (await load()).Watch ?? NothingToWatch }));
  function RegisteredWatch(props: AnyWatchProps) {
    const parsed = hostViewSchema.safeParse(props.view);
    if (!parsed.success) return <ViewMismatch />;
    return (
      <Suspense fallback={<GameLoading />}>
        <LazyWatch
          view={parsed.data}
          room={props.room}
          deadline={props.deadline}
          timerStartedAt={props.timerStartedAt}
          clock={props.clock}
        />
      </Suspense>
    );
  }
  function RegisteredHost(props: HostProps) {
    const parsed = hostViewSchema.safeParse(props.view);
    if (!parsed.success) return <ViewMismatch />;
    return (
      <Suspense fallback={<GameLoading />}>
        <LazyHost
          view={parsed.data}
          room={props.room}
          deadline={props.deadline}
          timerStartedAt={props.timerStartedAt}
          clock={props.clock}
        />
      </Suspense>
    );
  }
  function RegisteredPhone(props: PhoneProps) {
    const parsed = playerViewSchema.safeParse(props.view);
    if (!parsed.success) return <ViewMismatch />;
    // Null passes straight through (a shared-screen room carries no stage); a stage that
    // fails to parse also becomes null rather than crashing the phone.
    let stage: HostView | null = null;
    if (props.stage !== null) {
      const parsedStage = hostViewSchema.safeParse(props.stage);
      if (parsedStage.success) stage = parsedStage.data;
    }
    return (
      <Suspense fallback={<GameLoading />}>
        <LazyPhone
          view={parsed.data}
          room={props.room}
          deadline={props.deadline}
          timerStartedAt={props.timerStartedAt}
          clock={props.clock}
          send={(action: Action) => props.send(action)}
          stage={stage}
        />
      </Suspense>
    );
  }
  return {
    ui: {
      Host: RegisteredHost,
      Phone: RegisteredPhone,
      Watch: RegisteredWatch,
      awardCopy: entry.awardCopy,
    },
    preload: () => load().then(() => undefined),
  };
}

const GAME_REGISTRY = new Map<string, RegisteredGame>([
  ["what-the-dub", registerGame({ loadScreens: () => import("@opg/game-what-the-dub/ui").then(m => m.whatTheDubUi), hostViewSchema: dubHostViewSchema, playerViewSchema: dubPlayerViewSchema })],
  ["forgotten-card", registerGame({ loadScreens: () => import("@opg/game-forgotten-card/ui").then(m => m.forgottenCardUi), hostViewSchema: cardHostViewSchema, playerViewSchema: cardPlayerViewSchema })],
  ["one-wave", registerGame({loadScreens: () => import("@opg/game-one-wave/ui").then(m=>m.oneWaveUi),hostViewSchema: waveHostViewSchema,playerViewSchema: wavePlayerViewSchema})],
  ["mandarin-war", registerGame({loadScreens:()=>import("@opg/game-mandarin-war/ui").then(m=>m.mandarinWarUi),hostViewSchema:mandarinHostViewSchema,playerViewSchema:mandarinPlayerViewSchema})],
  ["newyear-court",registerGame({loadScreens:()=>import("@opg/game-newyear-court/ui").then(m=>m.newyearCourtUi),hostViewSchema:courtHostViewSchema,playerViewSchema:courtPlayerViewSchema})],
  ["face-frenzy", registerGame({ loadScreens: () => import("@opg/game-face-frenzy/ui").then((m) => m.faceFrenzyUi), hostViewSchema: faceHostViewSchema, playerViewSchema: facePlayerViewSchema })],
  [
    "midnight-survival",
    registerGame({
      loadScreens: () => import("@opg/game-midnight-survival/ui").then((m) => m.midnightSurvivalUi),
      hostViewSchema: midnightHostViewSchema,
      playerViewSchema: midnightPlayerViewSchema,
    }),
  ],
  [
    "holiday-battle",
    registerGame({
      loadScreens: () => import("@opg/game-holiday-battle/ui").then((m) => m.holidayBattleUi),
      hostViewSchema: battleHostViewSchema,
      playerViewSchema: battlePlayerViewSchema,
    }),
  ],
  [
    "imposter",
    registerGame({
      loadScreens: () => import("@opg/game-imposter/ui").then((m) => m.imposterUi),
      awardCopy: imposterAwardCopy,
      hostViewSchema: imposterHostViewSchema,
      playerViewSchema: imposterPlayerViewSchema,
    }),
  ],
  [
    "real-or-nah",
    registerGame({
      loadScreens: () =>
        import("@opg/game-real-or-nah/ui").then((m) => m.realOrNahUi),
      awardCopy: realOrNahAwardCopy,
      hostViewSchema: ronHostViewSchema,
      playerViewSchema: ronPlayerViewSchema,
    }),
  ],
  [
    "most-likely-to",
    registerGame({
      loadScreens: () =>
        import("@opg/game-most-likely-to/ui").then((m) => m.mostLikelyToUi),
      awardCopy: mostLikelyToAwardCopy,
      hostViewSchema: mltHostViewSchema,
      playerViewSchema: mltPlayerViewSchema,
    }),
  ],
  [
    "sketch-phone",
    registerGame({
      loadScreens: () => import("@opg/game-sketch-phone/ui").then((m) => m.sketchPhoneUi),
      awardCopy: sketchPhoneAwardCopy,
      hostViewSchema: sketchHostViewSchema,
      playerViewSchema: sketchPlayerViewSchema,
    }),
  ],
  [
    "doodle-bluff",
    registerGame({
      loadScreens: () =>
        import("@opg/game-doodle-bluff/ui").then((m) => m.doodleBluffUi),
      awardCopy: doodleBluffAwardCopy,
      hostViewSchema: doodleHostViewSchema,
      playerViewSchema: doodlePlayerViewSchema,
    }),
  ],
]);

export function gameUiFor(id: string): AnyGameUi | null {
  return GAME_REGISTRY.get(id)?.ui ?? null;
}

/**
 * Starts a game's chunk download before any screen asks for it. Safe to call repeatedly and
 * for an unknown id (does nothing). It only changes *when the bytes arrive*; nothing the
 * ceremony reads depends on it.
 */
export function preloadGameUi(id: string): Promise<void> {
  return GAME_REGISTRY.get(id)?.preload() ?? Promise.resolve();
}

/** A game's award id turned into words, or null when the game has no copy for it. */
export function awardCopyFor(
  gameId: string,
  award: Award,
  t: Dictionary,
): { title: string; detail: string } | null {
  const ui = gameUiFor(gameId);
  if (!ui?.awardCopy) return null;
  return ui.awardCopy(award, t);
}

/** The awards the platform can describe: the finale stages one beat per award in here. */
export function describableAwards(
  gameId: string,
  awards: readonly Award[],
  t: Dictionary,
): Award[] {
  return awards.filter((award) => awardCopyFor(gameId, award, t) !== null);
}
