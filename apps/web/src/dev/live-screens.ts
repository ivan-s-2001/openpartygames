// The live screens built from a game's own TV fixtures: what a mid-game joiner sees during a
// reveal, and a TV with reactions on it. Each names the TV preview it is made from, so it shows
// what that TV shows and grows with it.

export interface LiveScreenSpec {
  appId: string;
  label: string;
  surface: "host" | "phone";
  gameId: string;
  /** The label of the game's TV preview. */
  from: string;
}

function waiting(appId: string, label: string, gameId: string, from: string): LiveScreenSpec {
  return { appId, label: `Phone: waiting, live ${label}`, surface: "phone", gameId, from };
}

export const LIVE_SCREENS: readonly LiveScreenSpec[] = [
  waiting("live-what-the-dub", "Midnight Dubbing reveal", "what-the-dub", "TV: results"),
  waiting("live-imposter", "Imposter reveal", "imposter", "Host: reveal wrong"),
  waiting("live-imposter-result", "Imposter result", "imposter", "Host: result caught got it"),
  waiting(
    "live-imposter-worst",
    "Imposter reveal, worst case",
    "imposter",
    "Host: worst case, reveal wrong (7 votes on the first of 8 players)",
  ),
  waiting(
    "live-imposter-result-worst",
    "Imposter result, worst case",
    "imposter",
    "Host: worst case, result (8 players, 40-letter guess)",
  ),
  waiting("live-most-likely-to", "Most Likely To reveal", "most-likely-to", "Host: reveal picked"),
  waiting(
    "live-most-likely-to-worst",
    "Most Likely To reveal, worst case",
    "most-likely-to",
    "Host: worst case, reveal (8 long names, longest prompt)",
  ),
  waiting("live-doodle-bluff", "Doodle Bluff reveal", "doodle-bluff", "Host: reveal found"),
  waiting("live-doodle-bluff-gallery", "Doodle Bluff gallery", "doodle-bluff", "Host: gallery"),
  waiting(
    "live-doodle-bluff-worst",
    "Doodle Bluff reveal, worst case",
    "doodle-bluff",
    "Host: worst case, reveal (7 long titles, house title)",
  ),
  waiting(
    "live-doodle-bluff-gallery-worst",
    "Doodle Bluff gallery, worst case",
    "doodle-bluff",
    "Host: worst case, gallery (16 drawings, long titles)",
  ),
  waiting("live-real-or-nah", "Real or Nah reveal", "real-or-nah", "Host: reveal with a house lie"),
  waiting("live-real-or-nah-duds", "Real or Nah reveal, nobody fooled", "real-or-nah", "Host: reveal, 0 foolers (duds only)"),
  waiting(
    "live-real-or-nah-worst",
    "Real or Nah reveal, worst case",
    "real-or-nah",
    "Host: worst case, reveal (40-char lie, 13-char answer, 8 long names)",
  ),
  waiting(
    "live-real-or-nah-worst-finders",
    "Real or Nah reveal, worst case (8 finders)",
    "real-or-nah",
    "Host: worst case, reveal table (8 duds, 8 finders, 40-char lies)",
  ),
  waiting("live-midnight-survival", "Midnight Survival verdict", "midnight-survival", "TV: quiz result"),
  waiting("live-forgotten-card", "A Card with a Twist reveal", "forgotten-card", "TV: reveal"),
  waiting("live-one-wave", "Same Wavelength match", "one-wave", "TV: shared words"),
  waiting("live-newyear-court", "New Year Court verdict", "newyear-court", "TV: Reveal and pause"),
  waiting("live-mandarin-war", "Mandarin War result", "mandarin-war", "TV: result"),
  waiting("live-holiday-battle", "Holiday Freak Battle reveal", "holiday-battle", "TV: reveal"),
  waiting("live-face-frenzy", "Face Frenzy reveal", "face-frenzy", "TV: reveal"),
  waiting("live-sketch-phone", "Sketch Phone replay", "sketch-phone", "Host: replay"),
  waiting("live-sketch-phone-favourite", "Sketch Phone favourite", "sketch-phone", "Host: favourite"),
  {
    appId: "tv-reactions",
    label: "TV: reactions on a reveal",
    surface: "host",
    gameId: "imposter",
    from: "Host: reveal",
  },
  {
    appId: "tv-reactions-worst",
    label: "TV: reactions on a reveal, worst case (longest game name, four at once)",
    surface: "host",
    gameId: "most-likely-to",
    from: "Host: worst case, reveal (8 long names, longest prompt)",
  },
];
