import { z } from "zod";
import { avatarIdSchema, type AvatarId, type PlayerId } from "@opg/protocol";
import type { GraceRestore } from "@opg/sdk";
import { IMAGE_CHUNK, MAX_IMAGE_BASE64 } from "./jpeg";

export const phaseSchema = z.enum(["edit", "vote", "reveal", "final-edit", "final-vote", "final-reveal", "highlights"]);
export type Phase = z.infer<typeof phaseSchema>;
const idSchema = z.string().min(1).max(128);
const editTurn = z.union([z.literal(1), z.literal(2)]);
const portraitSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("avatar"), avatar: avatarIdSchema }),
  z.object({ kind: z.literal("jpeg"), data: z.string().max(MAX_IMAGE_BASE64).regex(/^[A-Za-z0-9+/]+={0,2}$/u) }),
]);
export type Portrait = z.infer<typeof portraitSchema>;
export const faceActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("avatar"), turn: editTurn }),
  z.object({ type: z.literal("keep"), turn: z.literal(2) }),
  z.object({ type: z.literal("chunk"), turn: editTurn, consent: z.literal(true), uploadId: z.string().regex(/^[a-z0-9]{8,32}$/u),
    offset: z.int().nonnegative().max(MAX_IMAGE_BASE64), total: z.int().min(4).max(MAX_IMAGE_BASE64), data: z.string().min(1).max(IMAGE_CHUNK).regex(/^[A-Za-z0-9+/]+={0,2}$/u) }),
  z.object({ type: z.literal("vote"), round: z.int().positive(), pick: idSchema }),
]);
export type FaceAction = z.infer<typeof faceActionSchema>;
export interface Upload { uploadId: string; total: number; data: string }
export interface FaceState {
  phase: Phase;
  players: PlayerId[];
  avatars: Record<PlayerId, AvatarId>;
  portraits: Record<PlayerId, Portrait>;
  pending: Record<PlayerId, Upload>;
  doneIds: PlayerId[];
  scores: Record<PlayerId, number>;
  votes: Record<PlayerId, PlayerId>;
  schedule: [PlayerId, PlayerId][];
  position: number;
  finalists: PlayerId[];
  challenge: string;
  twist: string;
  usedIds: string[];
  finished: boolean;
  deadline: number | null;
  graceRestore?: GraceRestore | undefined;
}
const candidateSchema = z.object({ id: idSchema, portrait: portraitSchema });
export type Candidate = z.infer<typeof candidateSchema>;
const counts = z.record(z.string(), z.int().nonnegative());
export const faceHostViewSchema = z.object({
  phase: phaseSchema, challenge: z.string(), doneIds: z.array(idSchema), requiredCount: z.int().nonnegative(),
  round: z.int().nonnegative(), roundCount: z.int().nonnegative(), finalists: z.array(idSchema),
  candidates: z.array(candidateSchema).max(2), highlight: z.array(candidateSchema).max(3),
  tally: counts.nullable(), scores: counts,
});
export const facePlayerViewSchema = faceHostViewSchema.extend({
  own: z.object({ turn: editTurn, avatar: avatarIdSchema, portrait: portraitSchema.nullable(), done: z.boolean(),
    upload: z.object({ id: z.string(), received: z.int().nonnegative() }).nullable() }).nullable(),
  vote: idSchema.nullable(), eligible: z.boolean(),
});
export type FaceHostView = z.infer<typeof faceHostViewSchema>;
export type FacePlayerView = z.infer<typeof facePlayerViewSchema>;
