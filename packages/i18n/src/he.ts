import { whatTheDub } from "./he/whatTheDub";
import { mandarinWar } from "./he/mandarinWar";
import { newyearCourt } from "./he/newyearCourt";
import { forgottenCard } from "./he/forgottenCard";
import { oneWave } from "./he/oneWave";
import { faceFrenzy } from "./he/faceFrenzy";
import { midnightSurvival } from "./he/midnightSurvival";
// Hebrew strings. Typed as `Dictionary` (see dictionary.ts) so a key missing here, or
// misspelled, is a TypeScript error rather than an English string leaking into the
// Hebrew build. Uses the gender-neutral plural "אתם" for "you", the common convention
// in Hebrew software UI, rather than tracking each player's grammatical gender.
//
// One file per namespace, under `he/`, mirroring `en/`.
import type { Dictionary } from "./dictionary";
import { common } from "./he/common";
import { join } from "./he/join";
import { avatarPicker } from "./he/avatarPicker";
import { lobby } from "./he/lobby";
import { mostLikelyTo } from "./he/mostLikelyTo";
import { imposter } from "./he/imposter";
import { realOrNah } from "./he/realOrNah";
import { doodleBluff } from "./he/doodleBluff";
import { holidayBattle } from "./he/holidayBattle";
import { sketchPhone } from "./he/sketchPhone";
import { results } from "./he/results";
import { picker } from "./he/picker";
import { landing } from "./he/landing";
import { status } from "./he/status";
import { kit } from "./he/kit";
import { privacy } from "./he/privacy";

export const he: Dictionary = {
  common,
  join,
  avatarPicker,
  lobby,
  mostLikelyTo,
  imposter,
  realOrNah,
  doodleBluff,
  sketchPhone,
  holidayBattle,
  whatTheDub,
  forgottenCard,
  faceFrenzy,
  mandarinWar,
  newyearCourt,
  midnightSurvival,
  oneWave,
  results,
  picker,
  landing,
  status,
  kit,
  privacy,
};
