import {z} from "zod";
export const MAX_WORDS = 12;
export const MAX_WORD_LENGTH=32;
export const PHASES = ["collect","matches","map","vote","final"] as const;
export type Phase=typeof PHASES[number];
export const actionSchema=z.discriminatedUnion("type",[
 z.object({type:z.literal("word"),round:z.int().positive(),text:z.string().max(MAX_WORD_LENGTH)}),
 z.object({type:z.literal("remove"),round:z.int().positive(),key:z.string().max(MAX_WORD_LENGTH)}),
 z.object({type:z.literal("vote"),round:z.int().positive(),key:z.string().max(MAX_WORD_LENGTH)}),
]);
export type WaveAction=z.infer<typeof actionSchema>;
export const wordSchema=z.object({key:z.string(),text:z.string()});
export const matchSchema=wordSchema.extend({ids:z.array(z.string())});
export const pairSchema=z.object({a:z.string(),b:z.string(),count:z.int().nonnegative()});
export type Word=z.infer<typeof wordSchema>;
export type Match=z.infer<typeof matchSchema>;
export type Pair=z.infer<typeof pairSchema>;
export const hostViewSchema=z.object({phase:z.enum(PHASES),round:z.int(),rounds:z.int(),prompt:z.string(),about:z.string().nullable(),counts:z.record(z.string(),z.int()),matches:z.array(matchSchema),matchCount:z.int(),page:z.int(),pages:z.int(),pairs:z.array(pairSchema),options:z.array(wordSchema),voteCounts:z.record(z.string(),z.int()),winners:z.array(pairSchema),previousChoice:z.string().nullable()});
export const playerViewSchema=hostViewSchema.extend({mine:z.array(wordSchema),myVote:z.string().nullable()});
export type WaveHost=z.infer<typeof hostViewSchema>;
export type WavePlayer=z.infer<typeof playerViewSchema>;
export type State={phase:Phase;ids:string[];round:number;rounds:number;seedWords:string[];prompt:string;about:string|null;finalAbout:string|null;words:Record<string,Word[]>;matches:Match[];page:number;pageSize:number;pairs:Pair[];options:Word[];votes:Record<string,string>;previousChoice:string|null;deadline:number|null;finished:boolean};
