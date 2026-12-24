import { z } from "zod";
import type { PlayerId } from "@opg/protocol";
import { ROOM_KINDS, type RoomPlan, type RoomEntries } from "./rooms";
import type { GraceRestore } from "@opg/sdk";

export const phaseSchema = z.enum(["intro", "quiz", "quiz-result", "challenge-intro", "challenge", "challenge-result", "final", "final-result"]);
export type Phase = z.infer<typeof phaseSchema>;
export const challengeSchema = z.enum(["memory", "clock", "mandarin", ...ROOM_KINDS]);
export type ChallengeKind = z.infer<typeof challengeSchema>;

export const midnightActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("final-answer"),round:z.int().positive(),picks:z.array(z.int().min(0).max(2)).max(3) }),
  z.object({ type: z.literal("answer"), round: z.int().positive(), pick: z.int().min(0).max(3) }),
  z.object({ type: z.literal("challenge"), round: z.int().positive(), pick: z.int().min(0).max(3) }),
  z.object({ type: z.literal("tap"), round: z.int().positive() }),
  z.object({ type: z.literal("room-submit"), round: z.int().positive(), values: z.array(z.int().min(-20).max(14000)).min(1).max(8) }),
  z.object({ type: z.literal("room-step"), round: z.int().positive(), step:z.int().min(0).max(7), value:z.int().min(-20).max(100) }),
]);
export type MidnightAction = z.infer<typeof midnightActionSchema>;

export interface Question {
  id: string;
  prompt: string;
  options: string[];
  correct: number;
  source: string;
  finalCorrect?: number[];
}

export interface Challenge {
  room?: RoomPlan;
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
  finalEntries?: RoomEntries;
  finalLeader?: PlayerId;
  roomEntries?: RoomEntries;
  roomResults?: Record<PlayerId,number[]>;
  roomHazards?: number[];
  gifts?: Record<PlayerId,number>;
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
  prompt: z.string(), options: z.array(z.string()), correct: z.int().nullable(), finalCorrect: z.array(z.int()).nullable().optional(), multi:z.boolean().optional(), source: z.string().nullable(),
});
const challengeView = z.object({
  kind: challengeSchema, cue: z.array(z.string()), choices: z.array(z.string()),
  room: z.object({data:z.array(z.number()),role:z.enum(["guest","saboteur"]).nullable(),progress:z.int().nonnegative(),results:z.record(z.string(),z.array(z.number())),hazards:z.array(z.number()),taken:z.array(z.number()),target:z.number().nullable()}).optional(),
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
  you: z.string(), myFinalPicks:z.array(z.int()).nullable().optional(), finalLimit:z.int().optional(), myAnswer: z.int().nullable(), myAttempt: z.number().nullable(),
});
export type MidnightHostView = z.infer<typeof midnightHostViewSchema>;
export type MidnightPlayerView = z.infer<typeof midnightPlayerViewSchema>;
