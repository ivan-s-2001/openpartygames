#!/usr/bin/env python3
"""Compose the festival screens from CaptExcellent's CC0 Kitbitz sprites.
Usage: python art/kitbitz/build.py /path/to/kits-library-assets
No external requests, fonts or generative artwork. All layers are local source PNGs.
"""
import sys,json,random,math
from pathlib import Path
from PIL import Image,ImageDraw,ImageFilter,ImageEnhance,ImageOps

REPO=Path(__file__).resolve().parents[2]; ROOT=Path(sys.argv[1]); PUB=REPO/'apps/web/public/festival'; OUT=PUB/'kitbitz'; OUT.mkdir(exist_ok=True)
SRC=json.loads((Path(__file__).parent/'sources.json').read_text()); CACHE={}

def source(name):
 if name in CACHE: return CACHE[name].copy()
 p=ROOT/SRC[name]; im=Image.open(p).convert('RGBA'); im=im.crop(im.getbbox()); im.thumbnail((1000,1000),Image.Resampling.LANCZOS); CACHE[name]=im
 return im.copy()

def fit(im,w,h):
 im=im.copy(); factor=min(w/im.width,h/im.height); return im.resize((max(1,round(im.width*factor)),max(1,round(im.height*factor))),Image.Resampling.LANCZOS)

def put(im,asset,x,y,w,h,opacity=1,flip=False):
 p=asset.copy() if isinstance(asset,Image.Image) else source(asset)
 p=fit(p,w,h)
 if flip:p=ImageOps.mirror(p)
 if opacity<1:p.putalpha(p.getchannel('A').point(lambda a:int(a*opacity)))
 im.alpha_composite(p,(int(x-p.width/2),int(y-p.height)))

def sprite(name,p):
 p=source(p) if isinstance(p,str) else p
 p=fit(p,512,512);p.save(OUT/(name+'.webp'),lossless=True,method=6)

def gradient(size,top,bottom):
 w,h=size; a=Image.new('RGBA',(w,h)); d=ImageDraw.Draw(a); aa=tuple(bytes.fromhex(top[1:]));bb=tuple(bytes.fromhex(bottom[1:]));
 for y in range(h):
  t=y/(h-1);d.line((0,y,w,y),fill=tuple(round(x*(1-t)+z*t) for x,z in zip(aa,bb))+(255,))
 return a

def save(name,im):
 im.convert('RGB').save(OUT/(name+'.webp'),quality=87,method=5)

def glows(im,coord,color,blur):
 layer=Image.new('RGBA',im.size);d=ImageDraw.Draw(layer);d.ellipse(coord,fill=color);im.alpha_composite(layer.filter(ImageFilter.GaussianBlur(blur)))

def snowworld(name,night=True,phone=False):
 w,h=(540,1080) if phone else (1600,900); im=gradient((w,h),'#17283d' if night else '#d3e2ec','#526f87' if night else '#eef3f6');d=ImageDraw.Draw(im)
 if night:
  d.ellipse((w*.72,h*.10,w*.78,h*.10+w*.06),fill='#f8e6ba')
 rng=random.Random(277)
 for _ in range(160 if not phone else 70):
  x=rng.randrange(w);y=rng.randrange(int(h*.83));r=rng.choice([1,1,1,2,3]);d.ellipse((x-r,y-r,x+r,y+r),fill=(234,244,249,rng.randrange(100,220)))
 put(im,'mountain',w*.45,h*.50,w*.7,h*.52,.55);put(im,'mountain',w*.94,h*.52,w*.58,h*.50,.42,True)
 d=ImageDraw.Draw(im);d.ellipse((-w*.3,h*.64,w*1.35,h*1.25),fill='#9db9ca' if night else '#e4eff4');d.ellipse((-w*.4,h*.83,w*1.45,h*1.6),fill='#d3e2eb' if night else '#f7fbfb')
 put(im,'pine',w*.065,h*.79,w*.27,h*.67);put(im,'pine2',w*.96,h*.82,w*.29,h*.63);put(im,'pine-small',w*.15,h*.79,w*.18,h*.31,.95)
 put(im,'home',w*.83,h*.79,w*.35,h*.39);put(im,'tree-out',w*.075,h*.98,w*.24,h*.40);put(im,'snowman',w*.95,h*.985,w*.16,h*.24);put(im,'sled',w*.22,h*.98,w*.12,h*.14);put(im,'snow',w*.60,h*.995,w*.32,h*.16)
 # Screen legibility is dealt with by layout surfaces, rather than flattening the illustration.
 if not night:
  im.alpha_composite(Image.new('RGBA',im.size,(243,248,247,90)))
 save(name,im);return im

def room(name,theme,items,phone=False,light=False):
 w,h=(540,1080) if phone else ((1600,540) if name.startswith('set_') else (1600,900))
 top,bot,floor=theme;im=gradient((w,h),top,bot);d=ImageDraw.Draw(im)
 # Plaster paneling and floor perspective are structural backing. All furniture and objects are Kitbitz art.
 horizon=int(h*.63);d.rectangle((0,horizon,w,h),fill=floor)
 d.line((0,horizon,w,horizon),fill='#af8a65' if light else '#53677b',width=max(3,w//270))
 for i in range(-4,12):
  x=i*w/7;end=w/2+(x-w/2)*1.8;d.line((x,horizon,end,h),fill='#c1a17f' if light else '#425466',width=2)
 for y in (horizon+int(h*.12),horizon+int(h*.27)):d.line((0,y,w,y),fill='#c1a17f' if light else '#425466',width=2)
 for x in (int(w*.05),int(w*.95)):
  d.line((x,0,x,horizon),fill='#a99279' if light else '#52667b',width=max(6,w//130))
 glows(im,(w*.16-w*.17,h*.21,w*.17+w*.15,h*.74),(249,185,96,55 if not light else 32),w*.08)
 glows(im,(w*.79,h*.12,w*1.09,h*.64),(157,200,234,55 if not light else 30),w*.08)
 for a,x,y,ww,hh in items:
  # Foreground playable assets are layered separately; no illustration obstructs the centre.
  put(im,a,x*w,y*h,ww*w,hh*h,.90 if name.startswith('set_') else .74 if light else 1)
 # Keep a softly lit central stage without baking text or clickable objects into backgrounds.
 if not light: glows(im,(w*.28,h*.10,w*.72,h*.62),(30,49,66,34),w*.08)
 save(name,im)

def badge(name,assets,bg=None):
 im=Image.new('RGBA',(640,640));d=ImageDraw.Draw(im)
 if bg:
  d.ellipse((45,60,595,610),fill=bg);d.ellipse((60,75,580,595),outline=(255,255,255,90),width=7)
 for a,x,y,w,h in assets:put(im,a,x*640,y*640,w*640,h*640)
 sprite(name,im)

# 12 stable avatars: these are actual illustrated toys and characters, not unrelated artwork per game.
avatars={'blob':'bush-face','toast':'owl','drop':'penguin','cloud':'cloud','star':'star','cat':'cat','ghost':'ghost','bean':'frog','robot':'robot','mushroom':'mushroom-snow','egg':'doll','sun':'snowman'}
for id,a in avatars.items():
 p=Image.new('RGBA',(512,512)); base=source(a)
 if id in ('ghost','cloud'):
  # The source glow/shadow is pale; cooler colour and denser alpha keep the same form legible on cream and navy.
  alpha=base.getchannel('A');rgb=ImageOps.colorize(ImageOps.grayscale(base),'#426c83','#a6e2e4' if id=='ghost' else '#c3ddea').convert('RGBA');rgb.putalpha(alpha.point(lambda x:min(255,round(x*1.6))));base=rgb
 put(p,base,256,445,430,430);sprite('avatar-'+id,p)
 # The same traveller carries a small lantern/coin into the mysterious lodge.
 q=p.copy();put(q,'candle',422,471,138,178);sprite('avatar-midnight-'+id,q)
# Item-level art and colour derivatives. Ball is extracted from coin's existing drawn shading and recoloured.
for a in ['coin','door','goblet','ticket','doll','fire','tree','sweets','magic','panel','candle','book','goblet-alt','chest','chest-open','clock','potion','skull','snowman','penguin','mug','candycane']:
 sprite(a,source(a))
# Real gold coin sprites are composed as the requested stack size.
for n in range(11):
 p=Image.new('RGBA',(480,480));d=ImageDraw.Draw(p)
 if n==0:put(p,'coinbag',240,435,300,370)
 else:
  for i in range(n):
   x=240+(i%3-1)*95+(i//3%2)*18;y=430-(i//3)*86
   put(p,'coin' if i%2==0 else 'coin-alt',x,y,162,162)
 sprite('greed-'+str(n),p)
sprite('lift-1','door');sprite('lift-2','door-alt');sprite('cupboard','cupboard')
# Scratch surface: retain the artist's parchment ends, replace the map artwork with a foil field.
p=source('ticket');p=fit(p,512,512);d=ImageDraw.Draw(p);w,h=p.size;d.rounded_rectangle((w*.19,h*.13,w*.81,h*.85),radius=max(6,int(w*.05)),fill='#c0cbc9',outline='#e3eeea',width=max(2,int(w*.008)));d.rounded_rectangle((w*.21,h*.17,w*.79,h*.28),radius=8,fill='#dce7e3');sprite('scratch-card',p)
# A chest becomes a decorated New Year parcel using actual chest art and a ribbon overlay.
parcel=Image.new('RGBA',(512,512));put(parcel,'chest',256,462,495,410);d=ImageDraw.Draw(parcel);d.rounded_rectangle((239,147,272,424),radius=10,fill='#c6384d');d.polygon([(100,253),(413,253),(416,281),(97,281)],fill='#d94755');d.polygon([(256,231),(171,173),(161,208),(239,258),(256,247),(339,174),(349,210),(274,257)],fill='#df4b5a');d.ellipse((237,224,275,261),fill='#f1c260');sprite('gift',parcel)
# Christmas baubles: derive the glass globe from the artist's crystal ball,
# preserving its shine and painting the three game colours only. A matching cap
# and a small hanging loop turn the globe into an ornament.
globe=source('magic');w,h=globe.size;globe=globe.crop((0,0,w,min(w,h)));globe=fit(globe,336,336)
for name,color in [('ornament','#e56661'),('ornament_blue','#66a9ea'),('ornament_gold','#ffca62')]:
 p=Image.new('RGBA',(400,400));g=ImageOps.colorize(ImageOps.grayscale(globe),'#223b4b',color).convert('RGBA');g.putalpha(globe.getchannel('A'));put(p,g,200,396,336,336);d=ImageDraw.Draw(p);d.rounded_rectangle((174,38,226,76),8,fill='#b9a375');d.arc((182,10,218,49),180,360,fill='#e8cea0',width=7);sprite(name,p)
# Dial device is a same-style Kitbitz control panel; the numeric keypad remains native and accessible.
sprite('phone','panel');sprite('stove','fire');sprite('puppet','doll');sprite('mask','skull')

snowworld('stage-frame',False);snowworld('phone-frame',False,True);snowworld('midnight-hotel',True);snowworld('midnight-hotel-phone',True,True)
# Dark stage palettes share atmosphere, but each physical location gets a different arrangement.
WIN=('#24364d','#496278','#344a5c');WOOD=('#35404d','#7a6457','#574c49');FROST=('#25394d','#527d91','#3d5c74');GREEN=('#243c3d','#43696a','#344c50');PURPLE=('#34304d','#646480','#454354');LIGHT=('#f2eade','#dfd1bd','#d3b99a');PALE=('#e2eff1','#f5ede1','#d2c8bc');ROSE=('#f5e6da','#e5c4ba','#c9ad93');RED=('#4d2638','#875151','#5c394a')
base=[('window',.11,.48,.15,.4),('window',.89,.48,.15,.4),('wreath',.5,.20,.12,.17)]
room('midnight-cellar',WIN,[('pillar',.045,.8,.10,.7),('pillar',.955,.8,.10,.7),('torch',.13,.53,.08,.28),('torch',.87,.53,.08,.28),('barrel',.12,.91,.2,.3),('crate',.89,.91,.2,.28)])
room('midnight-cellar-phone',WIN,[('torch',.13,.37,.11,.21),('torch',.87,.37,.11,.21),('barrel',.12,.99,.22,.21),('crate',.89,.99,.22,.21)],phone=True)
room('midnight-corridor-phone',FROST,[('door',.12,.35,.20,.25),('door-alt',.87,.35,.20,.25),('snow',.52,.99,.30,.15)],phone=True)
room('midnight-corridor',FROST,[('door',.12,.70,.19,.54),('door-alt',.87,.70,.19,.54),('pillar',.28,.78,.09,.65),('pillar',.72,.78,.09,.65),('tree-out',.5,.36,.15,.32),('snow',.52,.98,.30,.15)])
rooms={
 'greed':(WOOD,[('window',.13,.45,.17,.4),('shelf',.89,.82,.22,.59),('chest-open',.12,.89,.24,.31),('coinbag',.89,.96,.16,.22),('candles',.75,.45,.07,.17)]),
 'lifts':(FROST,[('pillar',.06,.81,.11,.73),('pillar',.94,.81,.11,.73),('window',.13,.53,.12,.43),('window',.87,.53,.12,.43),('wreath',.5,.20,.11,.17)]),
 'chalices':(GREEN,[('chair',.07,.90,.2,.51),('chair-red',.93,.90,.2,.51),('candles',.19,.67,.13,.32),('bottle',.85,.75,.12,.34),('tree',.89,.54,.2,.49)]),
 'skewers':(WOOD,[('cupboard',.1,.88,.22,.73),('shelf',.89,.88,.22,.68),('crate',.19,.98,.18,.23),('crate',.82,.98,.18,.23),('clock',.5,.2,.11,.19)]),
 'pegs':(GREEN,[('tree',.12,.89,.26,.74),('sled',.88,.96,.25,.30),('candycane',.93,.72,.10,.4),('sweets',.16,.94,.13,.25)]),
 'scratch':(PURPLE,[('magic',.13,.77,.24,.40),('candle',.88,.65,.1,.33),('witch',.91,.96,.18,.46),('book',.14,.99,.20,.17)]),
 'math':(WOOD,[('shelf',.1,.84,.21,.65),('chair',.9,.95,.22,.59),('book',.2,.83,.21,.3),('clock',.88,.47,.12,.22)]),
 'phones':(FROST,[('panel',.12,.86,.21,.62),('panel',.88,.86,.21,.62),('window',.5,.32,.13,.29),('snow',.13,.99,.22,.14),('candycane',.91,.98,.08,.26)]),
 'gifts':(GREEN,[('tree',.18,.88,.26,.71),('tree-out',.87,.87,.23,.69),('wreath',.5,.2,.13,.19),('chest',.11,.97,.18,.29),('snowman',.91,.98,.2,.35)]),
 'counting':(FROST,[('pine',.06,.90,.21,.75),('pine2',.94,.90,.21,.73),('sled',.13,.99,.17,.2),('penguin',.89,.96,.13,.24),('snow',.5,.99,.25,.12)]),
 'roasted':(WOOD,[('wood',.09,.98,.22,.22),('cauldron',.88,.93,.21,.4),('chair-red',.1,.76,.22,.45),('candles',.88,.45,.11,.27),('tree',.76,.49,.15,.43)]),
 'shadow':(PURPLE,[('banner',.11,.7,.14,.56),('banner',.89,.7,.14,.56),('candle',.19,.86,.1,.3),('candle',.81,.86,.1,.3),('ghost2',.90,.96,.14,.33)])
}
for name,(theme,items) in rooms.items():room('set_'+name,theme,items)
# All other show skins are recomposed with the same set of real illustrations; each keeps its own visual identity.
room('sketch-telegram-stage',PALE,[('books',.07,.22,.14,.22),('lamp',.94,.89,.10,.27),('book-red',.08,.96,.12,.16),('tree',.94,.57,.15,.49)],light=True)
room('doodle-studio-stage',ROSE,[('tree',.05,.82,.16,.60),('chair-red',.14,.96,.17,.38),('shelf',.96,.89,.16,.59),('mug',.89,.98,.12,.16)],light=True)
room('doodle-studio-mobile',ROSE,[('tree',.09,.28,.19,.18),('books',.88,.95,.20,.15)],phone=True,light=True)
room('holiday-battle-arena',RED,[('banner',.07,.69,.14,.59),('banner',.93,.69,.14,.59),('torch',.15,.85,.11,.31),('torch',.85,.85,.11,.31),('tree',.88,.96,.16,.45)])
room('holiday-battle-phone',ROSE,[('banner',.09,.30,.14,.23),('tree',.91,.95,.19,.22)],phone=True,light=True)
room('imposter-dossier',('#d7e5d7','#edf1d9','#c9d2b8'),[('shelf',.08,.90,.17,.69),('clock',.9,.46,.12,.2),('books',.87,.81,.16,.24),('lamp',.94,.96,.12,.22)],light=True)
room('imposter-wiretap',('#d4e5e3','#e6efe7','#c5d5d4'),[('panel',.08,.86,.17,.62),('window',.92,.46,.15,.4),('ghost',.91,.95,.16,.32)],light=True)
room('imposter-verdict',('#e0dfe8','#eee8e0','#c7c5d2'),[('banner',.06,.79,.13,.7),('banner',.94,.79,.13,.7),('magic',.12,.98,.18,.30),('book',.89,.98,.20,.25)],light=True)
room('imposter-secret',GREEN,[('wreath',.50,.14,.18,.13),('ghost',.11,.95,.19,.16),('candle',.90,.95,.12,.18)],phone=True)
room('ron-news-stage',LIGHT,[('books',.03,.22,.07,.14),('shelf',.97,.94,.13,.53),('lamp',.025,.98,.06,.2),('clock',.975,.52,.06,.13)],light=True)
room('ron-news-phone',LIGHT,[('book',.12,.15,.23,.15),('mug',.88,.96,.18,.13)],phone=True,light=True)
room('mlt-banquet-stage',ROSE,[('chair',.06,.89,.2,.53),('tree',.92,.85,.20,.65),('candles',.10,.54,.12,.26),('cake',.90,.97,.18,.18)],light=True)
room('mlt-banquet-phone',ROSE,[('wreath',.11,.12,.16,.10),('cake',.88,.96,.22,.16)],phone=True,light=True)
# Native interfaces use these illustrated badges, not ad-hoc emoji, across host and phone.
for n,items,c in [
 ('hero-tree',[('tree',.5,.88,.76,.79),('gift',.73,.94,.29,.26),('snowman',.23,.94,.30,.40)],'#cfdee4'),
 ('midnight-survival',[('clock',.50,.70,.73,.60),('doll',.25,.95,.31,.51),('tree',.79,.94,.32,.55)],'#344c62'),
 ('holiday-battle',[('frank',.34,.88,.48,.73),('monster',.72,.87,.45,.67),('banner',.5,.55,.32,.48)],'#a04b57'),
 ('imposter',[('ghost',.51,.91,.66,.72),('magic',.75,.83,.36,.32)],'#43796f'),
 ('real-or-nah',[('book',.5,.75,.75,.60),('coin',.72,.92,.34,.29),('potion',.30,.9,.27,.3)],'#d6b987'),
 ('most-likely-to',[('goblet',.3,.82,.42,.55),('goblet-alt',.72,.82,.42,.55),('cake',.5,.95,.48,.30)],'#a35a54'),
 ('sketch-phone',[('ticket',.53,.81,.78,.64),('book-red',.21,.94,.39,.45)],'#9fb9ca'),
 ('doodle-bluff',[('doll',.47,.90,.53,.69),('magic',.76,.92,.38,.35)],'#b68ab0'),
 ('midnight-host-v2',[('witch',.52,.93,.76,.87),('ghost2',.13,.94,.28,.34),('tree',.84,.92,.34,.56)],None),
 ('midnight-hero',[('witch',.50,.95,.77,.87),('tree',.82,.89,.34,.55)],None),
 ('midnight-memory',[('tree',.5,.94,.79,.87)],None),('midnight-clock',[('clock',.5,.86,.80,.72)],None),('midnight-mandarin',[('sweets',.5,.92,.86,.76)],None),
 ('holiday-battle-recruit',[('frank',.30,.91,.50,.78),('monster',.73,.91,.47,.66)],None),
 ('ron-print-mark',[('book',.5,.91,.9,.83)],None),('ron-news-desk',[('desk',.5,.93,.90,.63),('books',.55,.61,.47,.38),('lamp',.83,.56,.25,.35)],None),('mlt-seal',[('goblet',.5,.93,.70,.85)],None)
]:
 # gift sprite is a derivative generated above, use its transparent file as source for the emblem.
 items=[(Image.open(OUT/'gift.webp').convert('RGBA') if a=='gift' else a,x,y,w,h) for a,x,y,w,h in items];badge(n,items,c)
print('Built',len(list(OUT.glob('*.webp'))),'local Kitbitz derivatives.')
