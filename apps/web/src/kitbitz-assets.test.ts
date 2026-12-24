import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { AVATARS } from "@opg/protocol";
const root = resolve(import.meta.dirname, "../public/festival/kitbitz");
const src = resolve(import.meta.dirname);
const rooms = ["greed","lifts","chalices","skewers","pegs","scratch","math","phones","gifts","counting","roasted","shadow"];
describe("Bundled Kitbitz art", () => {
  it("every illustrated CSS reference is local and present", () => {
    for (const file of readdirSync(src).filter(v => v.endsWith(".css"))) {
      const css = readFileSync(resolve(src,file),"utf8");
      for (const m of css.matchAll(/\/festival\/kitbitz\/([\w-]+\.webp)/g)) {
        expect(existsSync(resolve(root,m[1]!)),`${file}: ${m[1]}`).toBe(true);
      }
    }
  });
  it("preserves every avatar's actual base image and mystery-game derivative", () => {
    for(const id of AVATARS) for(const key of [`avatar-${id}`,`avatar-midnight-${id}`]) expect(existsSync(resolve(root,key+".webp")),key).toBe(true);
  });
  it("has a distinct stage for every room and dynamic counter", () => {
    const names = [...rooms.map(r=>`set_${r}`),...Array.from({length:11},(_,n)=>`greed-${n}`),"lift-1","lift-2","cupboard","scratch-card","goblet-alt","ornament","ornament_blue","ornament_gold","gift","stove","ticket","phone","puppet","skull","candle","book"];
    for(const name of names) expect(existsSync(resolve(root,name+".webp")),name).toBe(true);
  });
});

describe("Original Ho Ho Huh? puppet strips", () => {
  it("bundles all eight identities and their five animated actions with attribution", () => {
    const directory=resolve(import.meta.dirname,"../public/festival/ho-ho-huh");
    expect(readFileSync(resolve(directory,"LICENSE.txt"),"utf8")).toContain("Dan van der Ster");
    for(let i=0;i<8;i++)for(const a of ["","-walk","-wave","-cheer","-think"]){
      const sprite=readFileSync(resolve(directory,`${i}${a}.webp`));
      expect(sprite.subarray(0,4).toString()).toBe("RIFF");
      expect(sprite.subarray(8,12).toString()).toBe("WEBP");
    }
  });
});
