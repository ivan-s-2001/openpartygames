import { describe, expect, it } from "vitest";
import { createRng, createRoom, type BattlePromptContent, type GameContext } from "@opg/sdk";
import { MAX_MESSAGE_LENGTH, parseClientMessage } from "@opg/protocol";
import { faceFrenzy, hostView, onAction, onDeadline, onPlayerRemoved, playerView, setup } from "./index";
import { faceActionSchema, faceHostViewSchema, facePlayerViewSchema, type FaceState } from "./state";
import { base64, IMAGE_CHUNK, MAX_IMAGE_BASE64, stripJpegMetadata, validPortrait } from "./jpeg";
import { KITBITZ_JPEG } from "./ui/fixtures/kitbitz-jpeg";
import { allowedPhoto, photoSize, pointAt, warpPixels } from "./ui/editor-model";

const content: BattlePromptContent = { kind: "battle-prompts", items: [{ id: "c1", prompt: "", challenge: "A cat steals the tree" }, { id: "c2", prompt: "", challenge: "Last mandarin" }] };
function makeCtx(n = 5): GameContext<BattlePromptContent> {
  const players = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Player ${i}`, avatar: "cat" as const }));
  return { players, connectedIds: players.map((p) => p.id), content, rng: createRng(7), now: 1000 };
}
function required<T>(value: T | null | undefined): T { if (value === undefined || value === null) throw new Error("Missing test fixture"); return value; }
const data = required(stripJpegMetadata(KITBITZ_JPEG));
const chunk = (text: string, offset: number, total: number, turn: 1 | 2 = 1) => ({ type: "chunk" as const, turn, consent: true as const, uploadId: "abcde12345", offset, total, data: text });
function avatarVote(ctx: GameContext<BattlePromptContent>): FaceState {
  return ctx.players.reduce((s, p) => onAction(s, p.id, { type: "avatar", turn: 1 }, ctx), setup(ctx));
}
function withoutPlayer(ctx: GameContext<BattlePromptContent>, id: string) { return { ...ctx, players: ctx.players.filter((p) => p.id !== id), connectedIds: ctx.connectedIds.filter((p) => p !== id) }; }

describe("portrait input and privacy", () => {
  it("strips JPEG APP metadata without changing scan data and rejects noncanonical/oversized/bogus content", () => {
    expect(KITBITZ_JPEG).not.toBe(data); expect(validPortrait(KITBITZ_JPEG)).toBe(false); expect(validPortrait(data)).toBe(true);
    expect(validPortrait(data.slice(0, -4))).toBe(false); expect(validPortrait("AAAA")).toBe(false);
    expect(validPortrait(data.repeat(20))).toBe(false); expect(validPortrait(data.replace(/[A-Za-z]/u, "?"))).toBe(false);
    expect(stripJpegMetadata("AAAA")).toBeNull();
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    const spoof = Uint8Array.from([0xff, 0xd8, 0xff, 0xe1, 0, 7, 0x45, 0x78, 0x69, 0x66, 0, ...bytes.slice(2)]);
    expect(validPortrait(base64(spoof))).toBe(false); expect(stripJpegMetadata(base64(spoof))).toBe(data);
    expect(allowedPhoto(photoSize(bytes))).toBe(true); expect(allowedPhoto({ width: 9000, height: 9000 })).toBe(false);
    expect(photoSize(new Uint8Array(100))).toBeNull();
  });
  it("requires consent and fits real WebSocket frame length", () => {
    expect(faceActionSchema.safeParse({ ...chunk("AAAA", 0, 4), consent: false }).success).toBe(false);
    expect(faceActionSchema.safeParse(chunk("A".repeat(IMAGE_CHUNK + 1), 0, MAX_IMAGE_BASE64)).success).toBe(false);
    const action = chunk("A".repeat(IMAGE_CHUNK), 0, MAX_IMAGE_BASE64);
    expect(faceActionSchema.safeParse(action).success).toBe(true);
    const wire = JSON.stringify({ t: "game-action", action });
    expect(wire.length).toBeLessThan(MAX_MESSAGE_LENGTH); expect(parseClientMessage(wire)).not.toBeNull();
  });
  it("keeps partial and submitted private work out of all views until its reveal, permits retry, purges partial bytes", () => {
    const c = makeCtx(); const s = setup(c); const part = data.slice(0, 600);
    let next = onAction(s, "p0", chunk(part, 0, data.length), c);
    expect(next.pending.p0?.data).toBe(part);
    expect(JSON.stringify(hostView(next))).not.toContain(part); expect(JSON.stringify(playerView(next, "p1"))).not.toContain(part);
    expect(playerView(next, "p0").own?.upload?.received).toBe(part.length);
    expect(onAction(next, "p0", chunk(part, 0, data.length), c)).toBe(next);
    expect(onAction(next, "p0", chunk(part, 800, data.length), c)).toBe(next);
    expect(onAction(next, "p0", chunk("AAAA", part.length, data.length + 4), c)).toBe(next);
    next = onAction(next, "p0", chunk(data.slice(part.length), part.length, data.length), c);
    expect(next.portraits.p0).toEqual({ kind: "jpeg", data });
    expect(next.pending.p0).toBeUndefined(); expect(playerView(next,"p0").own?.done).toBe(true);
    expect(JSON.stringify(hostView(next))).not.toContain(data);
    expect(onAction(next, "p0", chunk(part, 0, data.length), c)).toBe(next);
    next = onAction(next, "p1", chunk(part, 0, data.length), c);
    next = onDeadline(next, c); expect(next.pending).toEqual({}); expect(next.portraits.p1?.kind).toBe("avatar");
    expect(onAction(next, "p1", chunk(data.slice(600), 600, data.length), c)).toBe(next);
  });
  it("removes a kicked participant's portrait and partial input from the state", () => {
    const c = makeCtx(); let s = onAction(setup(c), "p0", chunk(data, 0, data.length), c);
    s = onAction(s, "p1", chunk(data.slice(0, 600), 0, data.length), c);
    s = onPlayerRemoved(s, "p0", withoutPlayer(c, "p0")); expect(s.portraits.p0).toBeUndefined(); expect(JSON.stringify(s)).not.toContain(data);
    s = onPlayerRemoved(s, "p1", withoutPlayer(withoutPlayer(c, "p0"), "p1")); expect(s.pending.p1).toBeUndefined(); expect(s.players).toHaveLength(3);
  });
});

describe("Face Frenzy flow", () => {
  it.each([3,4,5,6,7,8])("gives %i players two balanced initial duels", (n) => {
    const c = makeCtx(n), s = setup(c); expect(s.schedule).toHaveLength(n);
    expect(new Set(s.schedule.map((p) => [...p].sort().join("/"))).size).toBe(n);
    for (const id of s.players) expect(s.schedule.filter((pair) => pair.includes(id))).toHaveLength(2);
  });
  it("blocks own, outsider, repeated and stale votes; reveals results after eligible players vote", () => {
    const c = makeCtx(); let s = avatarVote(c); const [a,b] = required(s.schedule[0]);
    const voters = c.players.map((p) => p.id).filter((p) => p !== a && p !== b);
    const action = { type: "vote" as const, round: 1, pick:a };
    expect(onAction(s, a, action,c)).toBe(s); expect(onAction(s,"intruder",action,c)).toBe(s);
    expect(onAction(s, required(voters[0]), {...action,round:2}, c)).toBe(s);
    s = onAction(s, required(voters[0]), action,c); expect(hostView(s).tally).toBeNull();
    expect(onAction(s, required(voters[0]), {...action,pick:b},c)).toBe(s);
    for(const id of voters.slice(1)) s=onAction(s,id,action,c);
    expect(s.phase).toBe("reveal"); expect(s.scores[a]).toBe(300); expect(hostView(s).tally).toEqual({[a]:3,[b]:0});
  });
  it("final retouch only for two finalists, rest vote; highlights retain three portraits and time out safely", () => {
    const c = makeCtx(); let s=avatarVote(c);
    while (s.phase !== "final-edit") s=onDeadline(s,c);
    expect(s.finalists).toHaveLength(2); const finalA=required(s.finalists[0]), finalB=required(s.finalists[1]);
    const judge=required(s.players.find((p)=>!s.finalists.includes(p)));
    expect(playerView(s,judge).own).toBeNull(); expect(playerView(s,finalA).own?.turn).toBe(2);
    expect(onAction(s,judge,chunk(data,0,data.length,2),c)).toBe(s);
    s=onAction(s,finalA,chunk(data,0,data.length,2),c); expect(JSON.stringify(hostView(s))).not.toContain(data);
    s=onAction(s,finalB,{type:"keep",turn:2},c); expect(s.phase).toBe("final-vote"); expect(JSON.stringify(hostView(s))).toContain(data);
    for (const voter of s.players.filter((p)=>!s.finalists.includes(p))) s=onAction(s,voter,{type:"vote",round:6,pick:finalB},c);
    expect(s.phase).toBe("final-reveal"); expect(s.scores[finalB]).toBeGreaterThan(s.scores[finalA] ?? 0);
    s=onDeadline(s,c); expect(s.phase).toBe("highlights"); expect(hostView(s).highlight).toHaveLength(3);
    s=onDeadline(s,c); expect(s.finished).toBe(true);
  });
  it("completes full five-player game through RoomCore host/player wire views", () => {
    let seq=0; const c=makeCtx(); const room=createRoom({code:"BCDF",hostToken:"host",games:[faceFrenzy],seed:11,now:0,newToken:()=>`t${++seq}`,sharedScreen:true});
    room.handle({kind:"host"},{t:"host-hello",hostToken:"host"},0);
    room.setPackCatalog([{id:"pack",name:"Reaction",kind:content.kind,rating:"teen",language:"en",itemCount:2}],0);
    for(let i=0;i<5;i++)room.handle({kind:"anonymous"},{t:"join",name:`Player ${i}`},0);
    const ids=room.playerIds(); room.handle({kind:"player",playerId:required(ids[0])},{t:"start-game"},0);room.beginGame(content,0);
    let now=0; const phases=new Set<string>(); const rng=createRng(10);
    for(let i=0;i<150;i++){
      const h=room.hostView(now); if(h.phase!=="in-game")break;
      phases.add(faceHostViewSchema.parse(required(h.game).view).phase);
      const acted=ids.some((id)=>{const pv=facePlayerViewSchema.parse(required(room.playerView(id,now).game).view);const action=faceFrenzy.bot(pv,rng);if(!action)return false;room.handle({kind:"player",playerId:id},{t:"game-action",action},now);return true;});
      if(!acted){now=required(room.nextDeadline()); room.tick(now);}
    }
    expect(required(room.hostView(now).lastResult).completed).toBe(true);
    expect(phases).toEqual(new Set(["edit","vote","reveal","final-edit","final-vote","final-reveal","highlights"]));
    // Any actual uploaded images are discarded from the room snapshot when the game completes.
    expect(JSON.stringify(room.snapshot())).not.toContain(data); expect(c.players.length).toBe(5);
  });
});

describe("local canvas math", () => {
  it("maps touch coordinates through the scaled canvas and changes a bounded region smoothly", () => {
    const p=pointAt({left:10,top:20,width:128,height:128},74,84);expect(p).toEqual({x:128,y:128});
    const source=Uint8ClampedArray.from({length:64*64*4},(_,i)=>i%256);
    const output=warpPixels(source,64,64,{x:20,y:32},{x:30,y:32},15);
    expect(output.slice(0,16)).toEqual(source.slice(0,16));expect(output).not.toEqual(source);expect(warpPixels(source,64,64,{x:20,y:32},{x:20,y:32})).toEqual(source);
  });
});
