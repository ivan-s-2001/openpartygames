import { z } from "zod";
import type { PlayerId } from "@opg/protocol";

export const phaseSchema = z.enum(["claim", "debate1", "twist", "debate2", "reveal"]);
export type Phase = z.infer<typeof phaseSchema>;
const side = z.int().min(-2).max(2);
export type Side = number;
const validRound = z.int().positive();
const roundPhase = z.enum(["debate1", "debate2"]);
export const courtActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("claim"), round: validRound, text: z.string().max(100) }),
  z.object({ type: z.literal("lean"), round: validRound, phase: roundPhase, value: side }),
  z.object({ type: z.literal("twist"), round: validRound, index: z.int().nonnegative(), word: z.string().max(28) }),
  z.object({ type: z.literal("next"), round: validRound }),
]);
export type CourtAction = z.infer<typeof courtActionSchema>;
export interface Pair { number: number; left: PlayerId; right: PlayerId; fallback: string }
export interface Replacement { index: number; word: string }
export interface CourtState {
  phase: Phase;
  playerIds: PlayerId[];
  schedule: Pair[];
  position: number;
  claims: Record<PlayerId, string>;
  replacements: Record<PlayerId, Replacement>;
  claim: string | null;
  modified: string | null;
  selectedReplacement: Replacement | null;
  claimBy: PlayerId | null;
  twistBy: PlayerId | null;
  leans: Record<PlayerId, Side>;
  first: Record<PlayerId, Side>;
  scores: Record<PlayerId, number>;
  earned: { left: number; right: number } | null;
  deadline: number | null;
  finished: boolean;
}
const replacementSchema = z.object({ index: z.int().nonnegative(), word: z.string() });
const pairSchema = z.object({ number: validRound, left: z.string(), right: z.string() });
const resultSchema = z.object({ left: z.int().nonnegative(), right: z.int().nonnegative() });
export const courtHostViewSchema = z.object({
  phase: phaseSchema,
  pair: pairSchema.nullable(),
  roundCount: z.number(),
  jury: z.array(z.string()),
  doneIds: z.array(z.string()),
  claim: z.string().nullable(),
  modified: z.string().nullable(),
  words: z.array(z.string()),
  leans: z.record(z.string(), side),
  first: z.record(z.string(), side).nullable(),
  scores: z.record(z.string(), z.int().nonnegative()),
  earned: resultSchema.nullable(),
  claimBy: z.string().nullable(),
  twistBy: z.string().nullable(),
  selectedReplacement: replacementSchema.nullable(),
});
export const courtPlayerViewSchema = courtHostViewSchema.extend({
  role: z.enum(["left", "right", "jury", "observer"]),
  myClaim: z.string().nullable(),
  myTwist: replacementSchema.nullable(),
  myLean: side,
});
export type CourtHostView = z.infer<typeof courtHostViewSchema>;
export type CourtPlayerView = z.infer<typeof courtPlayerViewSchema>;
