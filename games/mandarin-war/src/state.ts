import { z } from "zod";

export const teamSchema = z.union([z.literal(0),z.literal(1)]);
export type Team = z.infer<typeof teamSchema>;
export const phaseSchema = z.enum(["intro","play","result"]);
const textSchema = z.tuple([z.string(),z.string()]);
export const actionSchema = z.discriminatedUnion("type",[
  z.object({type:z.literal("sort"),round:z.int(),id:z.string(),rev:z.int(),pick:z.int().min(0).max(2)}),
  z.object({type:z.literal("pass"),round:z.int(),id:z.string(),rev:z.int(),target:z.string().min(1).max(128)}),
  z.object({type:z.literal("next"),round:z.int()}),
]);
export type Action=z.infer<typeof actionSchema>;
export interface Card {id:string; text:[string,string]; correct:number; rev:number; startedAt:number|null; sentFrom:string|null}
export interface Member {id:string;team:Team;points:number;right:number;wrong:number;sent:number;queue:Card[]}
export interface State {
  phase:z.infer<typeof phaseSchema>; round:number; rounds:number; deadline:number|null; finished:boolean;
  members:Member[]; initialSizes:[number,number]; roundStart:[number,number]; event:{id:string;kind:"right"|"wrong"|"pass";points:number;target:string|null;rev:number}|null;
}
const publicCard=z.object({id:z.string(),text:textSchema,rev:z.int(),sentFrom:z.string().nullable()});
const publicMember=z.object({id:z.string(),team:teamSchema,points:z.int(),right:z.int(),wrong:z.int(),sent:z.int(),left:z.int(),card:publicCard.nullable()});
const eventSchema=z.object({id:z.string(),kind:z.enum(["right","wrong","pass"]),points:z.int(),target:z.string().nullable(),rev:z.int()});
export const mandarinHostViewSchema=z.object({
  phase:phaseSchema,round:z.int(),rounds:z.int(),members:z.array(publicMember),teamScores:z.tuple([z.int(),z.int()]),roundScores:z.tuple([z.int(),z.int()]),event:eventSchema.nullable(),
});
export const mandarinPlayerViewSchema=mandarinHostViewSchema.extend({you:z.string(),card:publicCard.nullable(),canPass:z.boolean(),myTeam:teamSchema});
export type HostView=z.infer<typeof mandarinHostViewSchema>;
export type PlayerView=z.infer<typeof mandarinPlayerViewSchema>;
