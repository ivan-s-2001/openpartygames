"""CC0 KayKit scenes. Run blender -b -t 8 -P render_world.py with KAYKIT_ROOT and OUTPUT set."""
import bpy, math, os, sys, json
from bpy_extras.object_utils import world_to_camera_view
from pathlib import Path
from mathutils import Vector
ROOT=Path(os.environ.get("KAYKIT_ROOT","/tmp/kaykit"))
OUT=Path(os.environ.get("KAYKIT_RENDER_OUT","/tmp/kaykit/rendered"));OUT.mkdir(parents=True,exist_ok=True)
def clear():
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def prop(pack,name,loc,scale=1,angle=0):
 f=next((ROOT/({'h':'holiday','d':'dungeon'}.get(pack,pack))).rglob(name+'.gltf'))
 before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(f)); objs=set(bpy.data.objects)-before
 root=bpy.data.objects.new(name,None); bpy.context.collection.objects.link(root)
 for o in objs:
  if o.parent not in objs: o.parent=root
 root.location=loc; root.scale=(scale,)*3 if isinstance(scale,(int,float)) else scale;root.rotation_euler.z=math.radians(angle)
 return root
def d(n,p,s=1,a=0): return prop('dungeon',n,p,s,a)
def h(n,p,s=1,a=0): return prop('holiday',n,p,s,a)
def light(name,kind,loc,power,col,size=1,target=None):
 data=bpy.data.lights.new(name,kind);data.energy=power;data.color=col
 if kind=='AREA':data.shape='DISK';data.size=size
 if kind=='POINT':data.shadow_soft_size=size
 if kind=='SPOT':data.spot_size=math.radians(size);data.spot_blend=.7
 obj=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(obj);obj.location=loc
 if target is not None:obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()
 return obj
def camera(loc,target,lens):
 data=bpy.data.cameras.new('Camera');obj=bpy.data.objects.new('Camera',data);bpy.context.collection.objects.link(obj);obj.location=loc;obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler();data.lens=lens;bpy.context.scene.camera=obj
 return data
def setup(name,w,hh,samples,alpha=False):
 scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=samples;scene.cycles.use_denoising=False
 scene.cycles.max_bounces=4;scene.cycles.diffuse_bounces=2;scene.cycles.glossy_bounces=2
 scene.render.resolution_x=w;scene.render.resolution_y=hh;scene.render.resolution_percentage=100
 scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast';scene.view_settings.exposure=0
 scene.render.film_transparent=alpha;scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA' if alpha else 'RGB'
 scene.render.filepath=str(OUT/(name+'.png'))
 world=bpy.data.worlds.new('Midnight') if not bpy.data.worlds else bpy.data.worlds[0]
 world.use_nodes=True;world.node_tree.nodes.get('Background').inputs[0].default_value=(.025,.04,.085,1);world.node_tree.nodes.get('Background').inputs[1].default_value=.15 if not alpha else .6;scene.world=world
 return scene
# Each set has an empty centre; the game renders live pieces above it. Identical asset scale,
# consistent warm focal light / cold exterior spill, different architectural silhouettes.
SPECS={
'lobby':('wood','window','warm',[('h','christmas_tree_decorated',-5.8,3.8,0,1.05,14),('h','chair_large_red',-7.5,0.2,0,1.2,-28),('h','chair_large_green',7.4,0.2,0,1.2,28),('h','christmas_tree_decorated',6.9,3.9,0,.8,-12),('h','wreath',0,5.1,4.35,1.1,180)]),
'quiz':('wood','window','cool',[('h','christmas_tree_decorated',-6.5,3.8,0,.88,12),('h','wreath',3.9,5.1,4.0,.8,180),('d','shelves',7.2,4.75,0,1,0),('d','table_small',-6,-1,0,.9,12),('h','lantern_mini',-6,-1,1.1,.75,0)]),
'corridor':('tile','doorway','cool',[('d','barrel_large',-6,2.1,0,.92,0),('d','chest',6,2.1,0,.8,10),('h','wreath',-4,5.07,4,.85,180),('h','christmas_tree_decorated',7.5,4,0,.7,-9)]),
'greed':('wood','window','amber',[('d','chest_gold',-6.3,1.8,0,.9,15),('d','coin_stack_large',-5.6,.6,0,1.15,10),('d','barrel_large_decorated',6.6,2.7,0,1,0),('d','table_small',6.7,.3,0,1,0),('d','candle_lit',6.7,.3,1,.65,0)]),
'lifts':('tile','doorway','cool',[('d','pillar_decorated',-5.7,4.5,0,.8,0),('d','pillar_decorated',5.7,4.5,0,.8,0),('h','lantern',-7,1.9,0,.8,0),('h','lantern',7,1.9,0,.8,0)]),
'chalices':('wood','window','warm',[('h','chair_large_red',-7,1,0,1,-17),('h','chair_large_green',7,1,0,1,17),('d','table_small_decorated_A',-6.9,3.3,0,1,0),('h','christmas_tree_decorated',6,3.8,0,.85,16)]),
'skewers':('wood','closed','amber',[('d','crates_stacked',-6,2.6,0,1,0),('d','shelves',7.1,3.6,0,1,0),('d','box_stacked',6.4,1.5,0,.8,12),('h','wreath',-4.1,5.1,3.8,.85,180)]),
'pegs':('tile','arched','green',[('h','christmas_tree_decorated',-6.1,3.5,0,1,7),('h','train_locomotive',6.2,2.1,0,1.0,90),('h','train_wagon',6.2,3.9,0,1,90),('h','snowball_pile',-6.2,1.0,0,1,0)]),
'scratch':('wood','closed','violet',[('d','table_small_decorated_B',-6,2.0,0,1,0),('d','candle_triple',-6,2,1,.7,0),('d','shelves',6.6,3.4,0,1,0),('h','lantern_mini',6.2,.7,0,1,0)]),
'math':('wood','window','amber',[('d','shelves',-7,4.2,0,1,0),('d','table_small',6.3,2.5,0,1,0),('h','chair_large_brown',6.5,.9,0,1,10),('h','hot_chocolate_decorated',6.3,2.5,1.1,1,0)]),
'phones':('tile','closed','cool',[('d','column',-5.8,3.8,0,.9,0),('d','column',5.8,3.8,0,.9,0),('h','lantern',-7,1.5,0,.8,0),('h','lantern',7,1.5,0,.8,0),('h','train_tender_presents_A',-6.5,4.0,0,.75,90)]),
'gifts':('wood','window','warm',[('h','christmas_tree_decorated',-5.2,3.8,0,1,12),('h','christmas_tree_decorated',7.1,3.9,0,.8,-17),('h','chair_large_red',-7.3,.2,0,1.05,-35),('h','chair_large_green',7.3,.2,0,1.05,35),('h','wreath',-3.9,5.07,4.4,.8,180),('h','present_A_green',-6.25,2.45,0,1.1,14),('h','present_C_yellow',-4.1,2.6,0,.9,-12),('h','present_B_blue',6.3,3,0,1.2,-17)]),
'counting':('tile','arched','cool',[('h','snowman_A',-6.3,2.6,0,1.25,15),('h','snowman_B',6.4,2.7,0,1.15,-15),('h','christmas_tree_withoutLights',-7.6,4.1,0,.83,0),('h','snowball_pile',7.5,1.0,0,1.1,0),('h','lantern',6.1,4.2,0,.65,0)]),
'roasted':('wood','closed','amber',[('d','table_small_decorated_A',-7,3.1,0,1.1,0),('h','chair_large_red',-7,.5,0,1.1,-15),('d','barrel_small_stack',6.5,2.8,0,1,0),('d','candle_triple',6.5,2.8,1.2,1,0),('h','christmas_tree_decorated',7.1,4.1,0,.75,0)]),
'shadow':('tile','arched','violet',[('d','banner_patternB_blue',-5,5.1,3.7,1.0,180),('d','banner_patternB_red',5,5.1,3.7,1.0,180),('d','table_small',-6.8,1.8,0,1.0,0),('d','candle_lit',-6.8,1.8,1.0,1,0),('d','table_small',6.8,1.8,0,1.0,0),('d','candle_lit',6.8,1.8,1.0,1,0)])
}
# The other shows have their own sets, not a reskin of the hotel corridor.
SPECS.update({
'wave':('tile','arched','green',[('h','snowman_A',-6.4,2.1,0,1.3,25),('h','snowman_B',6.4,2.1,0,1.3,-25),('h','lantern',-7,4,0,.9,0),('h','christmas_tree_withoutLights',7,4.2,0,.9,0),('h','snowball_pile',-6,0,0,1.1,0)]),
'post':('wood','window','warm',[('d','shelves',-7,4.0,0,1.1,0),('d','crates_stacked',-6.2,2,0,.8,0),('h','present_F_red',-6.5,.4,0,1.1,8),('h','chair_large_green',7.0,.2,0,1.2,24),('d','table_small_decorated_A',6.4,2.8,0,1.1,0),('h','wreath',0,5.08,4.4,.9,180)]),
'court':('wood','arched','violet',[('d','banner_patternB_blue',-4.9,5.1,3.8,1.3,180),('d','banner_patternB_red',4.9,5.1,3.8,1.3,180),('h','chair_large_red',-6.6,1.8,0,1.4,-20),('h','chair_large_green',6.6,1.8,0,1.4,20),('d','pillar_decorated',-7.5,4.1,0,1,0),('d','pillar_decorated',7.5,4.1,0,1,0)]),
'atelier':('wood','window','violet',[('h','chair_large_brown',-7,1,0,1,-17),('h','chair_large_red',7,1,0,1,17),('d','table_small',-6.4,3.1,0,1,0),('h','lantern_mini',-6.4,3.1,1.05,1,0),('h','christmas_tree_decorated',7.0,3.8,0,.84,0),('h','wreath',0,5.1,4.25,.95,180)]),
'factory':('tile','closed','amber',[('d','crates_stacked',-7,3,0,1.1,0),('d','box_stacked',-6.0,1.1,0,1,0),('h','train_locomotive',7.1,1.4,0,1.15,90),('h','train_tender_presents_A',7.1,3.8,0,1.15,90),('d','barrel_large_decorated',-7.5,4.5,0,1.2,0)])
})
TINTS={'warm':((1,.72,.44),(.28,.5,1)),'cool':((.8,.85,1),(.2,.48,1)),'amber':((1,.55,.26),(.45,.3,.85)),'green':((.74,.94,.56),(.15,.55,.76)),'violet':((.85,.56,1),(.28,.4,1))}
def backdrop(name,physical=False):
 floor,back,tint,items=SPECS[name];clear()
 for x in [-8,-4,0,4,8]:
  for y in [-8,-4,0,4,8]:d('floor_wood_large_dark' if floor=='wood' else 'floor_tile_large',(x,y,0))
 for i,x in enumerate([-8,-4,0,4,8]):
  wall='wall'
  if i in (0,4): wall={'window':'wall_window_closed','doorway':'wall_doorway','arched':'wall_archedwindow_gated','closed':'wall'}[back]
  if name=='corridor' and i==2:wall='wall_doorway'
  d(wall,(x,5.7,0),(1,1,2))
 for x in [-9.7,9.7]:
  for y in [-4,0,4]:d('wall',(x,y,0),(1,1,2),90)
 for x in [-6,-2,2,6]:d('pillar',(x,5.1,0),(.72,.72,2))
 for pack,obj,x,y,z,sc,angle in items:prop(pack,obj,(x,y,z),sc,angle)
 # Match the gift-room prototype's cloth table, but never bake the actual gifts in.
 if name in ['gifts','greed','chalices','scratch','math','phones','roasted','post','factory']:
  if physical:d('table_long_tablecloth',(0,-.55,0),(1.4,2.25,1.15),90)
  else:d('table_long_tablecloth',(0,.8,0),(1.2,1.85,1.05),90)
 anchors=[]
 if physical:
  count=11 if name=='greed' else 6
  for i in range(count):
   x=(i-(count-1)/2)*1.37
   y=-.55
   if name=='greed':
    row=i//6
    x=(i%6-(2.5 if row==0 else 2))*1.40
    y=.05 if row==0 else -1.15
   if name=='gifts':h(['present_C_red','present_A_green','present_E_blue','present_D_white','present_B_yellow','present_F_red'][i],(x,-.55,1.15),1.25,(-1)**i*12)
   elif name=='chalices':h('hot_chocolate' if i%2==0 else 'hot_chocolate_decorated',(x,-.55,1.15),1.55,(-1)**i*15)
   else:
    if i==0:d('plate_small',(x,y,1.15),1.25)
    for j in range(i):
     d('coin',(x+(j%3-1)*.22,y+((j//3)%2)*.20,1.16+(j//6)*.095),.85, (j*37)%360)
   anchors.append(Vector((x,y-.43 if name=='greed' else -1.45,1.17)))

 if name in ['lobby','gifts','chalices','court','atelier']:h('carpet_round_large',(0,.8,.07),2.6)
 for x in [-2.5,2.5]:
  d('torch_lit',(x,4.7,3.1),.7);light('Sconce','POINT',(x,4.3,3.4),20,(1,.38,.12),.35)
 key,edge=TINTS[tint]
 light('Warm point of focus','AREA',(0,-3.6,6.8),230,key,3.5,(0,.6,.7))
 light('Left winter light','AREA',(-7,1,4.8),80,edge,3,(-5,0,1))
 light('Right winter light','AREA',(7,2,5.1),75,edge,3,(5,0,1))
 if name in ['lobby','gifts','quiz']:light('Christmas glow','POINT',(-5.4,2.8,2.3),18,(1,.47,.12),.7)
 camx=.5 if name in ['scratch','math','roasted'] else -.5 if name in ['counting','phones','shadow'] else 0
 if physical and name=='greed':camera((0,-9.6,6.6),(0,.8,1.8),31)
 else:camera((camx,-12.4,4.0),(0,2.3,2.2),32)
 scene=setup(('play-' if physical else 'room-')+name,1120,630,48 if physical else 24)
 if physical:
  bpy.context.view_layer.update()
  # No baked UI text: overlay numbers stay localized and tied to world space.
  projected=[world_to_camera_view(scene,scene.camera,p) for p in anchors]
  (OUT/('play-'+name+'.json')).write_text(json.dumps([[round(p.x*100,3),round((1-p.y)*100,3)] for p in projected]))
  light('Table fill','AREA',(0,-2,5.2),85,key,4,(0,-.55,1.2))
  if os.environ.get('KAYKIT_PROJECTION_ONLY'):return
 bpy.ops.render.render(write_still=True)
 print('RENDERED',name,flush=True)
def sprite(name,parts,angle=-12):
 clear();roots=[]
 for pack,obj,x,y,z,sc in parts:roots.append(prop(pack,obj,(x,y,z),sc,angle))
 bpy.context.view_layer.update()
 verts=[o.matrix_world@Vector(c) for o in bpy.context.scene.objects if o.type=='MESH' for c in o.bound_box]
 low=Vector([min(v[i] for v in verts) for i in range(3)]);high=Vector([max(v[i] for v in verts) for i in range(3)])
 center=(low+high)*.5;size=max(high-low)
 c=camera(center+Vector((size*1.65,-size*4,size*1.7)),center,50);c.type='ORTHO';c.ortho_scale=size*1.45
 light('Key','AREA',center+Vector((-size*2,-size*3,size*4)),size*size*130,(1,.82,.57),size*2,center)
 light('Cool fill','AREA',center+Vector((size*2,-size*2,size*2)),size*size*45,(.48,.69,1),size*1.4,center)
 light('Rim','AREA',center+Vector((0,size*3,size*2)),size*size*80,(1,.65,.38),size*1.5,center)
 scene=setup('prop-'+name,512,512,26,True);bpy.ops.render.render(write_still=True);print('RENDERED',name,flush=True)
SPRITES={
 'gift-1': [('h','present_C_red',0,0,0,1)],'gift-2':[('h','present_A_green',0,0,0,1)],'gift-3':[('h','present_E_blue',0,0,0,1)],
 'gift-4':[('h','present_D_white',0,0,0,1)],'gift-5':[('h','present_B_yellow',0,0,0,1)],'gift-6':[('h','present_F_red',0,0,0,1)],
 'mug-1':[('h','hot_chocolate',0,0,0,1)],'mug-2':[('h','hot_chocolate_decorated',0,0,0,1)],
 'coin':[('d','coin',0,0,0,1)],'chest':[('d','chest',0,0,0,1)],
 'ornament':[('h','present_sphere_A_red',0,0,0,1)],'ornament_blue':[('h','present_sphere_A_blue',0,0,0,1)],'ornament_gold':[('h','present_sphere_A_yellow',0,0,0,1)],
 'tree':[('h','christmas_tree_decorated',0,0,0,1)],'snowman':[('h','snowman_A',0,0,0,1)],'lantern':[('h','lantern_mini',0,0,0,1)],'bell':[('h','bell_decorated',0,0,0,1)]
}
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else ['all']
if 'all' in args:args=list(SPECS)+['sprites']
for name in args:
 if name=='sprites':
  for n,p in SPRITES.items():sprite(n,p)
 elif name.startswith('play-'):backdrop(name.removeprefix('play-'),True)
 else:backdrop(name)
