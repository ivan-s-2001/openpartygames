import { z } from "zod";
import { doodleSchema, strokeSchema, type BattlePrompt, type Doodle, type GraceRestore } from "@opg/sdk";
import type { PlayerId } from "@opg/protocol";

const phaseSchema = z.enum(["draw", "pitch", "vote", "reveal"]);
export type Phase = z.infer<typeof phaseSchema>;

export const battleActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("stroke"), revision: z.int().nonnegative(), stroke: strokeSchema }),
  z.object({ type: z.literal("truncate"), revision: z.int().nonnegative(), to: z.int().nonnegative() }),
  z.object({ type: z.literal("done"), revision: z.int().nonnegative(), name: z.string().max(48) }),
  z.object({ type: z.literal("pitch"), round: z.int().positive(), text: z.string().max(140) }),
  z.object({ type: z.literal("vote"), round: z.int().positive(), pick: z.string().min(1).max(128) }),
]);
export type BattleAction = z.infer<typeof battleActionSchema>;

export interface Character {
  prompt: BattlePrompt;
  doodle: Doodle;
  revision: number;
  name: string | null;
}

export interface Duel {
  number: number;
  pair: [PlayerId, PlayerId];
  challenge: string;
}

export interface BattleState {
  phase: Phase;
  playerIds: PlayerId[];
  characters: Record<PlayerId, Character>;
  dealtIds: string[];
  schedule: Duel[];
  position: number;
  pitches: Record<PlayerId, string>;
  votes: Record<PlayerId, PlayerId>;
  scores: Record<PlayerId, number>;
  finished: boolean;
  deadline: number | null;
  graceRestore?: GraceRestore | undefined;
}

const countsSchema = z.record(z.string(), z.int().nonnegative());
const candidateSchema = z.object({
  id: z.string(),
  name: z.string(),
  prompt: z.string(),
  doodle: doodleSchema,
  pitch: z.string().nullable(),
});
export type Candidate = z.infer<typeof candidateSchema>;

const duelSchema = z.object({
  number: z.int().positive(),
  challenge: z.string(),
  candidates: z.array(candidateSchema).length(2),
});
const baseSchema = z.object({
  phase: phaseSchema,
  doneIds: z.array(z.string()),
  playerCount: z.number(),
  roundCount: z.number(),
  duel: duelSchema.nullable(),
  scores: countsSchema,
  reveal: countsSchema.nullable(),
});
export const battleHostViewSchema = baseSchema;
export const battlePlayerViewSchema = baseSchema.extend({
  own: z.object({ prompt: z.string(), doodle: doodleSchema, revision: z.number(), name: z.string().nullable() }).nullable(),
  myPitch: z.string().nullable(),
  myVote: z.string().nullable(),
  isContender: z.boolean(),
  eligible: z.boolean(),
});
export type BattleHostView = z.infer<typeof battleHostViewSchema>;
export type BattlePlayerView = z.infer<typeof battlePlayerViewSchema>;
