// Inputs are already trimmed, silent, local clips and explicit attribution metadata.
// Never downloads anything, never guesses licensing or generates audio.
import fs from "node:fs";
import path from "node:path";
const filename=process.argv[2];
if(!filename)throw new Error("Usage: node games/what-the-dub/tools/manifest-to-packs.mjs local-manifest.json");
const manifest=JSON.parse(fs.readFileSync(filename,"utf8"));
if(!Array.isArray(manifest)||manifest.length<5)throw new Error("At least five clips required");
const names={ru:"Новогодние немые сцены",en:"Holiday silent scenes",he:"סצנות חג אילמות"};
const defaults={ru:"Что скажет герой этой сцены?",en:"What will the character say?",he:"מה תאמר הדמות בסצנה?"};
for(const lng of Object.keys(names)){
 const packId=`${lng}-what-the-dub`;
 const items=manifest.map((m,i)=>{
  validateMedia(m,i);
  const startMs=m.startMs??0,endMs=m.endMs??m.durationMs,captionStartMs=m.captionStartMs??Math.floor((startMs+endMs)/2);
  return {id:`${packId}-${i+1}`,prompt:localizedPrompt(m,lng,i),clipId:m.id,startMs,endMs,captionStartMs};
 });
 const doc={id:packId,name:names[lng],language:lng,rating:"teen",license:"CC0-1.0",attribution:"Original scene prompts; the video manifest separately identifies each local source, license and original excerpt.",kind:"dub-clips",items};
 fs.writeFileSync(path.join("packs","what-the-dub",`${packId}.json`),JSON.stringify(doc,null,2)+"\n");
}

function localizedPrompt(m,lng,i){if(lng==="ru")return m.prompt??defaults.ru;return m[lng==="en"?"promptEn":"promptHe"]??`${defaults[lng]} (${i+1})`;}
function validateMedia(m,i){if(!/^dub-\d\d$/.test(m.id)||!Number.isInteger(m.endMs??m.durationMs)||!(m.license&&m.sourceUrl))throw Error(`Incomplete local metadata for clip ${i+1}`);}
