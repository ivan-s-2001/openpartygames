import { z } from "zod";
import type { DubClip } from "@opg/sdk";
export const phaseSchema=z.enum(["watch","write","playback","vote","reveal"]);
type Phase=z.infer<typeof phaseSchema>;
export const clipSchema=z.object({id:z.string(),prompt:z.string(),clipId:z.string().regex(/^[a-z0-9-]+$/),startMs:z.int().nonnegative(),endMs:z.int().positive(),captionStartMs:z.int().nonnegative()});
const captionSchema=z.object({id:z.string(),text:z.string()});
const resultSchema=captionSchema.extend({author:z.string(),points:z.int().nonnegative(),votes:z.int().nonnegative()});
export const actionSchema=z.discriminatedUnion("type",[
 z.object({type:z.literal("caption"),round:z.int().positive(),text:z.string().trim().min(1).max(120)}),
 z.object({type:z.literal("vote"),round:z.int().positive(),id:z.string()}),
]);
export type DubAction=z.infer<typeof actionSchema>;
type Caption=z.infer<typeof captionSchema>&{author:string};
export type DubResult=z.infer<typeof resultSchema>;
export interface DubState {
 phase:Phase; ids:string[]; clips:DubClip[]; round:number; scripts:Record<string,string>;
 captions:Caption[]; current:number; votes:Record<string,string>; scores:Record<string,number>;
 results:DubResult[]; deadline:number|null; finished:boolean;
}
const baseSchema=z.object({
 phase:phaseSchema,clip:clipSchema,round:z.number(),roundCount:z.number(),
 current:captionSchema.nullable(),captionNumber:z.number(),captionCount:z.number(),
 ballot:z.array(captionSchema),results:z.array(resultSchema),progress:z.number(),total:z.number(),
});
export const dubHostViewSchema=baseSchema;
export const dubPlayerViewSchema=baseSchema.extend({myText:z.string().nullable(),myCaptionId:z.string().nullable(),myVote:z.string().nullable(),canVote:z.boolean()});
export type DubHostView=z.infer<typeof dubHostViewSchema>;
export type DubPlayerView=z.infer<typeof dubPlayerViewSchema>;
