"""CC0 KayKit living room. Only the empty TV hardware is procedural; artwork uses artist models."""
import bpy, math, os, sys, json
from pathlib import Path
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
# Reuse the reproducible artist pack importer, lighting and renderer without starting its CLI.
source=Path(__file__).with_name('render_world.py').read_text()
exec(source.split("args=sys.argv",1)[0])
clear()
for x in [-8,-4,0,4,8]:
 for y in [-8,-4,0,4,8]:d('floor_wood_large_dark',(x,y,0))
for x in [-8,-4,0,4,8]:
 for z in [2,6]:
  w=d('floor_wood_large',(x,5.7,z));w.rotation_euler.x=math.pi/2
for x in [-8,8]:
 d('pillar',(x,5.1,0),(.72,.72,2))
for x in [-7.4,7.4]:
 h('christmas_tree_decorated',(x,3.8,0),1.25,15 if x<0 else -15)
 h('chair_large_red' if x<0 else 'chair_large_green',(x,-.4,0),1.05,30 if x<0 else -30)
 h('lantern',(x,3.4,0),.7,0)
 h('present_A_green',(x*.91,1.9,0),1.2,12)
 h('present_C_red',(x*.93,2.7,0),1,0)
h('carpet_round_large',(0,-.8,.07),3.7)
h('wreath',(0,5.1,6.1),1.1,180)
d('table_long_tablecloth',(0,2.55,0),(1.2,2.7,1.0),90)
# Simple custom flat television cabinet with bevels matching the 3D furniture.
def mat(name,color,metal=0,rough=.45,emission=0):
 m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*color,1)
 bsdf=m.node_tree.nodes.get('Principled BSDF');bsdf.inputs['Base Color'].default_value=(*color,1);bsdf.inputs['Metallic'].default_value=metal;bsdf.inputs['Roughness'].default_value=rough
 if emission:bsdf.inputs['Emission Color'].default_value=(*color,1);bsdf.inputs['Emission Strength'].default_value=emission
 return m
rim=mat('Charcoal TV',(.031,.035,.041),.13,.34)
edge=mat('Brushed dark brass',(.12,.10,.079),.4,.42)
screen=mat('Dark glass',(.032,.067,.09),.12,.18,.4)
def block(name,loc,dimensions,material,bevel=.05):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=name;o.scale=dimensions
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 o.data.materials.append(material)
 if bevel:
  mod=o.modifiers.new('Softened edges','BEVEL');mod.width=bevel;mod.segments=3
  o.modifiers.new('Normals','WEIGHTED_NORMAL')
 return o
# Large horizontal 16:9 screen, front face y=1.6.
block('Television',(0,1.95,3.55),(10.2,.65,5.87),rim,.12)
block('Bezel',(0,1.57,3.55),(9.94,.18,5.61),edge,.095)
block('Live screen backing',(0,1.45,3.55),(9.54,.08,5.37),screen,.035)
for x in [-3.6,3.6]:block('Stand',(x,2.0,.62),(.7,1.3,.28),rim,.045)
for x in [-6,6]:
 light('Warm Christmas','POINT',(x,2.5,2.8),45,(1,.47,.12),.55)
light('Television glow','AREA',(0,1.12,3.55),70,(.4,.66,1),6,(0,-5,2.2))
light('Warm overhead','AREA',(0,-3.4,7.4),250,(1,.72,.44),5,(0,1.1,1.4))
light('Cold winter spill','AREA',(8,0,4.7),75,(.22,.47,1),4,(5,2,1))
camera((0,-13.6,3.5),(0,3.2,3.5),35)
scene=setup('party-living-room',1280,720,48)
bpy.context.view_layer.update()
corners=[world_to_camera_view(scene,scene.camera,Vector((x,1.41,z))) for x,z in [(-4.77,6.235),(4.77,.865)]]
(OUT/'party-living-room.json').write_text(json.dumps([[round(p.x*100,3),round((1-p.y)*100,3)] for p in corners]))
bpy.ops.render.render(write_still=True)
print('TV SCREEN',[(p.x,p.y) for p in corners],flush=True)
