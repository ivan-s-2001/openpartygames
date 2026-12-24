import { z } from "zod";
import type { PlayerId } from "@opg/protocol";
import type { GraceRestore } from "@opg/sdk";

export const phaseSchema = z.enum(["intro", "quiz", "quiz-result", "challenge-intro", "challenge", "challenge-result", "final", "final-result"]);
export type Phase = z.infer<typeof phaseSchema>;
export const challengeSchema = z.enum(["memory", "clock", "mandarin"]);
export type ChallengeKind = z.infer<typeof challengeSchema>;

export const midnightActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("answer"), round: z.int().positive(), pick: z.int().min(0).max(3) }),
  z.object({ type: z.literal("challenge"), round: z.int().positive(), pick: z.int().min(0).max(3) }),
  z.object({ type: z.literal("tap"), round: z.int().positive() }),
]);
export type MidnightAction = z.infer<typeof midnightActionSchema>;

export interface Question {
  id: string;
  prompt: string;
  options: string[];
  correct: number;
  source: string;
}

export interface Challenge {
  kind: ChallengeKind;
  cue: string[];
  choices: string[];
  correct: number;
}

export interface MidnightState {
  phase: Phase;
  playerIds: PlayerId[];
  questions: Question[];
  quizCount: number;
  index: number;
  challengeOrder: ChallengeKind[];
  challenge: Challenge | null;
  answers: Record<PlayerId, number>;
  attempts: Record<PlayerId, number>;
  flames: Record<PlayerId, number>;
  points: Record<PlayerId, number>;
  positions: Record<PlayerId, number>;
  risk: PlayerId[];
  passed: Record<PlayerId, boolean>;
  startedAt: number;
  deadline: number | null;
  graceRestore?: GraceRestore | undefined;
  finished: boolean;
}

const playerStatus = z.object({
  id: z.string(), flames: z.int().min(0).max(2), points: z.int().nonnegative(),
  position: z.int().min(0).max(12), risk: z.boolean(), done: z.boolean(),
  success: z.boolean().nullable(),
});
const questionView = z.object({
  prompt: z.string(), options: z.array(z.string()), correct: z.int().nullable(), source: z.string().nullable(),
});
const challengeView = z.object({
  kind: challengeSchema, cue: z.array(z.string()), choices: z.array(z.string()),
  correct: z.int().nullable(), targetMs: z.number(), toleranceMs: z.number(),
});
export const midnightHostViewSchema = z.object({
  phase: phaseSchema,
  round: z.int().positive(), quizCount: z.int().nonnegative(),
  finalRound: z.int().nonnegative(), finalCount: z.int().nonnegative(),
  question: questionView.nullable(), challenge: challengeView.nullable(),
  players: z.array(playerStatus), startedAt: z.number(),
});
export const midnightPlayerViewSchema = midnightHostViewSchema.extend({
  you: z.string(), myAnswer: z.int().nullable(), myAttempt: z.number().nullable(),
});
export type MidnightHostView = z.infer<typeof midnightHostViewSchema>;
export type MidnightPlayerView = z.infer<typeof midnightPlayerViewSchema>;
