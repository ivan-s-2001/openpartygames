import { isHolidayGame } from "@opg/protocol";
import { whatTheDub } from "@opg/game-what-the-dub";
import { forgottenCard } from "@opg/game-forgotten-card";
import { oneWave } from "@opg/game-one-wave";
import { mandarinWar } from "@opg/game-mandarin-war";
import { newyearCourt } from "@opg/game-newyear-court";
import { faceFrenzy } from "@opg/game-face-frenzy";
import { midnightSurvival } from "@opg/game-midnight-survival";
import { holidayBattle } from "@opg/game-holiday-battle";
import type { AnyGame } from "@opg/sdk";
import { doodleBluff } from "@opg/game-doodle-bluff";
import { imposter } from "@opg/game-imposter";
import { mostLikelyTo } from "@opg/game-most-likely-to";
import { realOrNah } from "@opg/game-real-or-nah";
import { sketchPhone } from "@opg/game-sketch-phone";

/** Game registry: the first entry is the default selection for a new room. */
export const GAMES: AnyGame[] = [imposter, realOrNah, mostLikelyTo, doodleBluff, sketchPhone, holidayBattle, midnightSurvival, forgottenCard, oneWave, mandarinWar, newyearCourt, faceFrenzy, whatTheDub];

/** Actual holiday catalogue is intentionally restricted, archive remains testable. */
export function holidayGames():AnyGame[] {return GAMES.filter(game=>isHolidayGame(game.id)).sort((a,b)=>a.id==="midnight-survival"?-1:b.id==="midnight-survival"?1:0);}
