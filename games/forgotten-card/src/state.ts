import { z } from "zod";
import type { CardPrompt } from "@opg/sdk";
export const phaseSchema = z.enum(["category", "template", "write", "vote", "reveal", "gift"]);
export type Phase = z.infer<typeof phaseSchema>;
export const TEMPLATES = ["snowman","gift","penguin","tree","candycane"] as const;
export type Template = typeof TEMPLATES[number];
const templateSchema = z.enum(TEMPLATES);
const cardSchema = z.object({ id: z.string(), template: templateSchema, greeting: z.string(), text: z.string() });
const categorySchema = z.object({ id: z.string(), prompt: z.string(), greetings: z.array(z.string()), gift: z.string() });
const draftSchema = z.object({ template: templateSchema, greeting: z.number(), text: z.string().nullable() });
export const actionSchema = z.discriminatedUnion("type", [
 z.object({type:z.literal("category"),id:z.string()}),
 z.object({type:z.literal("template"),template:templateSchema,greeting:z.int().nonnegative()}),
 z.object({type:z.literal("write"),text:z.string().trim().min(1).max(100)}),
 z.object({type:z.literal("vote"),round:z.int().positive(),pick:z.string()}),
]);
export type CardAction = z.infer<typeof actionSchema>;
export type Draft = z.infer<typeof draftSchema>;
export type Card = z.infer<typeof cardSchema>;
export interface CardState {
 phase:Phase; ids:string[]; categoryOptions:CardPrompt[]; category:CardPrompt|null;
 drafts:Record<string,Draft>; schedule:string[][]; position:number; votes:Record<string,string>;
 scores:Record<string,number>; deadline:number|null; finished:boolean;
}
const duelSchema = z.object({number:z.number(), cards:z.array(cardSchema), counts:z.record(z.string(),z.number()).nullable(), authors:z.record(z.string(),z.string()).nullable()});
const giftSchema = z.object({card:cardSchema, author:z.string(), message:z.string()});
const baseSchema = z.object({
 phase:phaseSchema, options:z.array(categorySchema), category:categorySchema.nullable(), progress:z.number(), total:z.number(),
 roundCount:z.number(), duel:duelSchema.nullable(), gifts:z.array(giftSchema),
});
export const cardHostViewSchema = baseSchema;
export const cardPlayerViewSchema = baseSchema.extend({ own:draftSchema.nullable(), canChooseCategory:z.boolean(), canVote:z.boolean(), myVote:z.string().nullable() });
export type CardHostView = z.infer<typeof cardHostViewSchema>;
export type CardPlayerView = z.infer<typeof cardPlayerViewSchema>;
