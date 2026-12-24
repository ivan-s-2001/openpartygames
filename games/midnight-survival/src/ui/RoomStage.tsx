import { useState, useRef, type CSSProperties, type ComponentProps } from "react";
import { useLocale, type Locale } from "@opg/i18n";
import { Button, Marker, type ServerClock, type GameUi } from "@opg/ui";
import type { MidnightHostView, MidnightPlayerView, MidnightAction } from "../state";
import type { RoomKind } from "../rooms";

type Ui=GameUi<MidnightHostView,MidnightPlayerView,MidnightAction>;
type Send=ComponentProps<Ui["Phone"]>["send"];
type Challenge=NonNullable<MidnightHostView["challenge"]>;
type RoomInfo=NonNullable<Challenge["room"]>;
type Copy=[string,string,string?];
const RU:Record<RoomKind,Copy>={
 greed:["Годовая премия","Дед Мороз раздаёт премию! Возьмите 0–10 монет. При трёх игроках и больше крайние проигрывают; если меньше трёх — не берите больше пяти."],
 lifts:["Лифт до полуночи","Выберите лифт. Если разделитесь, переполненный застрянет; при равенстве решит случай. Все вместе — все доедут."],
 chalices:["Какао с сюрпризом","В некоторых кружках вместо какао — огуречный рассол. Кто в безопасности, выбирает кружку с сюрпризом. Кто в зоне риска — что выпить.","Выберите кружку, в которой окажется рассол."],
 skewers:["Прятки в гардеробной","Кто в зоне риска, прячется в одном из 12 отделений. Остальные обыскивают целый ряд или столбец.","Выберите ряд или столбец, в котором будете искать."],
 pegs:["Ёлочная лотерея","Пустите шарик со своей позиции. Он отскочит к одному из выходов. Остальные заранее отмечают выходы-ловушки.","Отметьте выход, где шарик попадёт в ловушку."],
 scratch:["Билет на миллион","Сотрите три окошка на новогоднем билете. Не попадитесь на череп — он погасит огонёк."],
 math:["Счёт за банкет","Кто будет считать, сколько нам обошёлся праздник? Решите побольше примеров, пока не закончится время."],
 phones:["Такси в новогоднюю ночь","Мест не хватит всем! Выберите свободный номер на телевизоре и наберите его быстрее остальных."],
 gifts:["Подарки с подвохом","Выберите коробку под ёлкой. Внутри монеты, огонёк, защита или помеха в следующем вопросе."],
 counting:["Сколько игрушек?","Посчитайте, сколько украшений нужного цвета упадёт с ёлки. Не отвлекайтесь на другие цвета."],
 roasted:["Зефир на камине","Дед Мороз жарит зефир. Остановите жарку, когда цвет совпадёт с образцом."],
 shadow:["Театр теней","В отеле погас свет. Поверните фигурку, чтобы её тень совпала с образцом на стене."],
};
const EN:Record<RoomKind,Copy>={
 greed:["Holiday bonus","Take 0–10 tokens. The highest and lowest lose."],
 lifts:["Hotel lifts","Choose one lift. If everyone agrees, all survive; otherwise the heavier lift loses."],
 chalices:["Cocoa surprise","Safe guests secretly swap cocoa for pickle brine. At-risk guests choose a cup.","Choose the cup to swap."],
 skewers:["The suspicious cupboard","Hide in one of 12 spaces. Others mark a row or a column.","Mark a trap line."],
 pegs:["Holiday pegboard","Pick a drop slot; the ball bounces into an exit.","Mark a dangerous exit."],
 scratch:["Ticket of fate","Scratch three squares. Avoid every skull."],
 math:["The banquet bill","Solve as many sums as you can before time runs out."],
 phones:["Call Father Frost","Dial one unclaimed number shown on the TV as quickly as you can."],
 gifts:["Troublesome presents","Pick a gift. It can contain a bonus, protection, or a curse."],
 counting:["Counting ornaments","Count the ornaments of the target color falling on the TV."],
 roasted:["Marshmallows by the fire","Stop roasting when your marshmallow matches the sample."],
 shadow:["Shadow theatre","Rotate the puppet to match the silhouette."],
};
const HE:Record<RoomKind,Copy>={
 greed:["בונוס החג","בחרו 0–10 אסימונים. הגבוה והנמוך מפסידים."],
 lifts:["המעליות במלון","בחרו מעלית. כולם יחד בטוחים, אחרת הכבדה מפסידה."],
 chalices:["קקאו בהפתעה","האורחים הבטוחים בוחרים כוס עם מי חמוצים. האחרים בוחרים מה לשתות.","בחרו את הכוס עם ההפתעה."],
 skewers:["ארון ההפתעות","התחבאו באחד מ-12 התאים.","סמנו שורה או עמודה מסוכנת."],
 pegs:["לוח החג","בחרו נקודת התחלה לכדור.","סמנו יציאה מסוכנת."],
 scratch:["כרטיס הגורל","בחרו שלושה תאים והימנעו מגולגולות."],
 math:["חשבון המסיבה","פתרו כמה שיותר תרגילים."],
 phones:["טלפון לסבא כפור","חייגו מספר פנוי מהמסך."],
 gifts:["מתנות מסתוריות","בחרו מתנה: בונוס, הגנה או קללה."],
 counting:["ספירת קישוטים","ספרו את הקישוטים בצבע המבוקש."],
 roasted:["מרשמלו ליד האח","עצרו כשהמרשמלו דומה לדוגמה."],
 shadow:["תיאטרון צללים","סובבו את הבובה עד להתאמה לצללית."],
};
const dict=(locale:Locale)=>locale==="ru"?RU:locale==="he"?HE:EN;
export function roomTitle(kind:RoomKind,locale:Locale){return dict(locale)[kind][0]}
const ASSET="/festival/kitbitz/";
const KAYKIT="/festival/kaykit/";
const STAGE_PROPS:Record<string,string> = {
  gift:"gift-1", coin:"coin", chest:"chest", goblet:"mug-1", "goblet-alt":"mug-2",
  ornament:"ornament", ornament_blue:"ornament_blue", ornament_gold:"ornament_gold",
  tree:"tree", snowman:"snowman", lantern:"lantern", bell:"bell"
};
function artPath(name:string){
  const festive=typeof document !== "undefined" && document.documentElement.dataset.opgTheme === "new-year";
  if(festive && /^gift-[1-6]$/.test(name))return KAYKIT+"prop-"+name+".webp";
  return festive && STAGE_PROPS[name] ? KAYKIT+"prop-"+STAGE_PROPS[name]+".webp" : ASSET+name+".webp";
}
const propFor:Record<RoomKind,string>={greed:"coin",lifts:"door",chalices:"goblet",skewers:"door",pegs:"ornament",scratch:"ticket",math:"ticket",phones:"phone",gifts:"gift",counting:"ornament",roasted:"stove",shadow:"puppet"};
const seq=(n:number)=>Array.from({length:n},(_,i)=>i);
const ornament=(n:number)=>["ornament","ornament_blue","ornament_gold"][n%3];
function Prop({name,style,className}:{name:string;style?:CSSProperties;className?:string}){
 return <img className={className??"midnight-prop"} src={artPath(name)} alt="" draggable={false} style={style}/>;
}
function choiceCount(k:RoomKind,r:RoomInfo){
 if(k==="greed")return 11;if(k==="lifts")return 2;
 if(k==="skewers")return r.role==="saboteur"?7:12;
 if(k==="pegs")return r.role==="saboteur"?7:6;
 if(k==="scratch")return 9;
 return 6;
}
function ChoiceArt({kind,number,role,hazard=false,selected=false}:{kind:RoomKind;number:number;role:RoomInfo["role"];hazard?:boolean;selected?:boolean}){
 let prop=propFor[kind];
 if(kind==="greed")prop="greed-"+number;
 if(kind==="lifts")prop="lift-"+(number+1);
 if(kind==="skewers")prop="cupboard";
 if(kind==="scratch")prop="scratch-card";
 if(kind==="chalices"&&number%2===1)prop="goblet-alt";
 if(kind==="gifts" && typeof document !== "undefined" && document.documentElement.dataset.opgTheme === "new-year")prop="gift-"+(number+1);
 if(kind==="pegs")prop=ornament(number)??"ornament";
 const label=kind==="greed"?String(number):kind==="skewers"&&role==="saboteur"?(number<3?"↔ "+(number+1):"↕ "+(number-2)):String(number+1);
 return <span className="midnight-object" data-hazard={hazard?"":undefined} data-selected={selected?"":undefined}><Prop name={prop}/><b>{label}</b>{hazard?<span className="midnight-hazard"><Prop name="skull"/></span>:null}</span>;
}
function Falling({r,active,elapsed}:{r:RoomInfo;active:boolean;elapsed:number}){
 return <div className="midnight-counting" aria-hidden="true">
   <div className="midnight-target"><Prop name={ornament(r.data[0]??0)??"ornament"}/></div>
   {active?r.data.slice(1).map((n,i)=><Prop key={i} name={ornament(n)??"ornament"} className="midnight-falling" style={{left:(13+(i*29)%77)+"%",animationDelay:(i*.36-elapsed/1000)+"s"}}/>):null}
   <div className="midnight-counting-rim"/>
 </div>;
}
function Shadow({target,angle}:{target:number;angle?:number}){
 return <div className="midnight-shadow"><div className="midnight-shadow-target"><Prop name="puppet" style={{transform:"rotate("+target+"deg)"}}/></div>{angle!==undefined?<div className="midnight-shadow-current"><Prop name="puppet" style={{transform:"rotate("+angle+"deg)"}}/></div>:null}</div>;
}
function Roast({target,active,elapsed=0}:{target:number;active:boolean;elapsed?:number}){
 return <div className="midnight-roast"><div className="midnight-roast-example"><span style={{background:`hsl(32 54% ${86-target*5}%)`}}/></div><div className="midnight-firebox"><Prop name="stove"/><span className="midnight-skewer"/><span className={active?"midnight-marshmallow cooking":"midnight-marshmallow"} style={active?{animationDelay:-elapsed/1000+"s"}:undefined}/><div className="midnight-fire"><i/><i/><i/></div></div></div>;
}
function HostObjects({kind,room,phase,elapsed}:{kind:RoomKind;room:RoomInfo;phase:MidnightHostView["phase"];elapsed:number}){
 const result=phase==="challenge-result";
 if(kind==="counting")return <Falling r={room} active={phase==="challenge"} elapsed={elapsed}/>;
 if(kind==="shadow")return <Shadow target={room.data[0]??0}/>;
 if(kind==="roasted")return <Roast target={room.data[0]??5} active={phase==="challenge"} elapsed={elapsed}/>;
 if(kind==="phones")return <div className="midnight-phone-stage"><Prop name="phone"/><div className="midnight-dialboard">{room.data.map(n=><b key={n} data-taken={room.taken.includes(n)?"":undefined}>{n}</b>)}</div></div>;
 if(kind==="math")return <div className="midnight-math-stage"><Prop name="ticket"/><div className="midnight-math-notation">+ − ×</div></div>;
 if(kind==="pegs")return <div className="midnight-peg-board"><div className="midnight-peg-field">{seq(36).map(i=><i key={i}/>)}</div>{result?Object.entries(room.results).filter(([,v])=>v.length>1).map(([id,v],i)=><Prop key={id} name={ornament(i)??"ornament"} className="midnight-peg-ball" style={{"--start":(v[0]??0)*14+9+"%","--end":(v[1]??0)*13+6+"%","--delay":i*.12+"s"} as CSSProperties}/>):null}<div className="midnight-peg-pockets">{seq(7).map(i=><span key={i} data-hazard={room.hazards.includes(i)?"":undefined}>{i+1}</span>)}</div></div>;
 const count=choiceCount(kind,room);
 return <div className={"midnight-room-objects midnight-room-"+kind}>{seq(count).map(i=><ChoiceArt key={i} kind={kind} number={i} role={null} hazard={result&&(kind==="skewers"?room.hazards.some(h=>h<3?Math.floor(i/4)===h:i%4===h-3):room.hazards.includes(i))}/>)}</div>;
}
export function RoomShow({view,clock}:{view:MidnightHostView;clock:ServerClock}){
 const {locale}=useLocale();const c=view.challenge; const start=useRef({key:"",elapsed:0}); const key=view.round+":"+view.phase; if(start.current.key!==key)start.current={key,elapsed:Math.max(0,clock.now()-view.startedAt)}; if(!c?.room)return null;
 const kind=c.kind as RoomKind,r=c.room,copy=dict(locale)[kind];
 const result=view.phase==="challenge-result";
 return <section className="midnight-room-scene" data-kind={kind} data-result={result?"":undefined} style={{"--room-set":`url("${ASSET}set_${kind}.webp")`} as CSSProperties}>
    <div key={view.round+":"+view.phase} className="midnight-room-play"><HostObjects kind={kind} room={r} phase={view.phase} elapsed={start.current.elapsed}/></div>
    <div className="midnight-room-caption">{result&&kind==="counting"?<Marker size={56}>{r.target??0}</Marker>:result?null:<p>{copy[1]}</p>}</div>
 </section>;
}
const TXT={ru:{submit:"Подтвердить",dial:"Набрать",clean:"Стереть",ready:"Принято",count:"Ваш ответ",stop:"Стоп",safe:"Ваш выбор",trap:"Ваша роль: подготовить сюрприз",progress:"Решено",gift:["Деньги","Огонёк","Защита","Проклятие"],result:"Результат"},en:{submit:"Lock in",dial:"Dial",clean:"Clear",ready:"Locked",count:"Your answer",stop:"Stop",safe:"Play along",trap:"Your role: set a trap",progress:"Solved",gift:["Money","Flame","Shield","Curse"],result:"Result"},he:{submit:"אישור",dial:"חיוג",clean:"מחיקה",ready:"ננעל",count:"התשובה שלך",stop:"עצור",safe:"שחקו יחד",trap:"הציבו מלכודת",progress:"נפתרו",gift:["כסף","להבה","הגנה","קללה"],result:"תוצאה"}};
export function roomOutcome(kind:RoomKind,values:readonly number[],locale:Locale):string|undefined {
 const n=values[0];if(n===undefined)return undefined;
 const ru=locale==="ru",he=locale==="he";
 switch(kind){
  case "gifts":return TXT[locale].gift[values[1]??0];
  case "greed":return n+(ru?" мон.":he?" מטבעות":" coins");
  case "lifts":return n===0?(ru?"Слева":he?"שמאל":"Left"):(ru?"Справа":he?"ימין":"Right");
  case "chalices":return (ru?"Кружка ":he?"כוס ":"Cup ")+(n+1);
  case "skewers":return "#"+(n+1);
  case "pegs":return "→ "+((values[1]??n)+1);
  case "scratch":return values.map(x=>x+1).join(" · ");
  case "math":return n+(ru?" реш.":he?" פתרונות":" solved");
  case "phones":return String(n);
  case "counting":return String(n);
  case "roasted":return (n/1000).toFixed(1)+(ru?" с":he?" שנ׳":" s");
  case "shadow":return n+"°";
 }
}
function RoomInput({kind,r,view,send,clock}:{kind:RoomKind;r:RoomInfo;view:MidnightPlayerView;send:Send;clock:ServerClock}){
 const {locale}=useLocale();const t=TXT[locale];const [selected,setSelected]=useState<number[]>([]);
 const [number,setNumber]=useState("");const [angle,setAngle]=useState(0);const elapsed=useRef(Math.max(0,clock.now()-view.startedAt)).current;
 const submit=(values:number[])=>send({type:"room-submit",round:view.round,values});
 if(view.myAttempt!==null)return <output className="opg-midnight-feedback">{t.ready}</output>;
 if(kind==="math"){
   const [a,b,op]=r.data;return <div className="midnight-number-input"><p>{t.progress} {r.progress}/8</p><Marker size={44}>{a??0} {op===0?"+":"−"} {b??0}</Marker><form onSubmit={event=>{event.preventDefault();if(number.trim()&&Number.isInteger(Number(number))){send({type:"room-step",round:view.round,step:r.progress,value:Number(number)});setNumber("");}}}><input aria-label={t.count} type="number" inputMode="numeric" min={-20} max={100} value={number} onChange={e=>setNumber(e.currentTarget.value)} autoFocus/><button className="midnight-submit" type="submit" disabled={!number}>{t.submit}</button></form></div>;
 }
 if(kind==="phones")return <div className="midnight-dialer"><Prop name="phone"/><output>{number||"— —"}</output><div className="midnight-keypad">{seq(10).map(i=><button type="button" key={i} onClick={()=>setNumber(v=>(v+i).slice(0,2))} disabled={number.length>=2}>{i}</button>)}</div><Button fullWidth onClick={()=>{submit([Number(number)]);setNumber("");}} disabled={number.length!==2||!r.data.includes(Number(number))||r.taken.includes(Number(number))}>{t.dial}</Button><Button fullWidth variant="secondary" onClick={()=>setNumber("")}>{t.clean}</Button></div>;
 if(kind==="counting")return <div className="midnight-number-input"><Prop name={ornament(r.data[0]??0)??"ornament"}/><input aria-label={t.count} type="number" inputMode="numeric" min={0} max={22} value={number} onChange={e=>setNumber(e.currentTarget.value)}/><Button fullWidth disabled={!number||Number(number)<0||Number(number)>22} onClick={()=>submit([Number(number)])}>{t.submit}</Button></div>;
 if(kind==="roasted")return <><Roast target={r.data[0]??5} active elapsed={elapsed}/><Button size="hero" fullWidth onClick={()=>send({type:"tap",round:view.round})}>{t.stop}</Button></>;
 if(kind==="shadow")return <><Shadow target={r.data[0]??0} angle={angle}/><input aria-label={t.count} type="range" min={0} max={345} step={15} value={angle} onChange={e=>setAngle(Number(e.currentTarget.value))}/><Button fullWidth onClick={()=>submit([angle])}>{t.submit}</Button></>;
 const count=choiceCount(kind,r);
 return <><div className={"midnight-controller-objects midnight-controller-"+kind}>{seq(count).map(i=><button key={i} type="button" className="midnight-object-button" aria-label={String(kind==="greed"?i:i+1)} aria-pressed={kind==="scratch"?selected.includes(i):undefined} onClick={()=>kind==="scratch"?setSelected(s=>s.includes(i)?s.filter(x=>x!==i):s.length<3?[...s,i]:s):submit([i])}><ChoiceArt kind={kind} number={i} role={r.role} selected={selected.includes(i)}/></button>)}</div>{kind==="scratch"?<Button fullWidth disabled={selected.length!==3} onClick={()=>submit(selected)}>{t.submit} ({selected.length}/3)</Button>:null}</>;
}
export function RoomPhone({view,send,clock}:{view:MidnightPlayerView;send:Send;clock:ServerClock}){
 const {locale}=useLocale();const c=view.challenge;if(!c?.room)return null;
 const kind=c.kind as RoomKind,r=c.room,copy=dict(locale)[kind],t=TXT[locale];
 const intro=view.phase==="challenge-intro",result=view.phase==="challenge-result";
 const mine=r.results[view.you]??[];
 const guest=view.players.find(g=>g.id===view.you);
 return <section className="midnight-room-phone">
  {result?<><Prop name={propFor[kind]}/><Marker size={30}>{guest?.success?(locale==="ru"?"Выжили!":locale==="he"?"הצלחתם":"Survived!"):(locale==="ru"?"Не повезло":locale==="he"?"לא הצלחתם":"Unlucky")}</Marker>{kind==="gifts"&&mine.length>1?<p>{t.gift[mine[1]??0]}</p>:null}{kind==="counting"?<p>{t.result}: {mine[0]??"—"} / {r.target??0}</p>:null}{kind==="math"?<p>{t.progress}: {mine[0]??0}</p>:null}</>:
  <><p className="midnight-role">{r.role==="saboteur"?t.trap:t.safe}</p><p>{r.role==="saboteur"?(copy[2]??copy[1]):copy[1]}</p>{intro?<Prop name={propFor[kind]}/>:<RoomInput key={view.round+kind} kind={kind} r={r} view={view} send={send} clock={clock}/>}</>}
 </section>;
}
