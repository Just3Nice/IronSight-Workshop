"""Build a self-authored two-part reference marker in Blender 4.3 (no game data).
Example: blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python blender_fixture.py -- /tmp/fixtures
"""
import bpy
from pathlib import Path
import json, base64, sys, math

root=Path(sys.argv[sys.argv.index('--')+1]).resolve()
root.mkdir(parents=True,exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
# A small stepped arch. Four disjoint surfaces, two reusable materials and
# non-uniform offsets expose material/UV mixups after GLB conversion.
def surface(name,rgb,metal):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*rgb,1.0);m.roughness=.39;m.metallic=metal
    m.use_nodes=True
    node=m.node_tree.nodes.get('Principled BSDF')
    node.inputs['Base Color'].default_value=(*rgb,1.0)
    node.inputs['Roughness'].default_value=.39
    node.inputs['Metallic'].default_value=metal
    return m
sea=surface('Ceramic',(.034,.39,.29),.14)
sand=surface('Amber',(.77,.335,.057),.72)
parts=[]
def part(key,position,dim,material,rotation=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=position)
    o=bpy.context.object;o.name=key;o.data.name=key
    o.scale=dim
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.data.materials.append(material)
    # Spread UVs asymmetrically so that a vertical flip is measurable.
    for item in o.data.uv_layers.active.data:
        u,v=item.uv[:];item.uv=(.04+u*.77,.09+v*.64)
    o.rotation_euler[2]=math.radians(rotation)
    parts.append(o)
part('West',(-.81,.08,.65),(.3,.48,1.3),sea)
part('East',(.81,.08,.65),(.3,.48,1.3),sea)
part('Lintel',(0,.08,1.45),(2.32,.55,.30),sand)
part('Beacon',(-.57,.08,1.72),(.19,.24,.24),sand,19.5)
# Join to create a single object with two material groups in the OBJ/FBX files.
bpy.ops.object.select_all(action='SELECT')
bpy.context.view_layer.objects.active=parts[0]
bpy.ops.object.join()
item=bpy.context.object;item.name='Signal'
bpy.ops.object.origin_set(type='ORIGIN_GEOMETRY',center='BOUNDS')
common={'use_selection':True,'export_texcoords':True,'export_normals':True,'export_animations':False}
def gltf(name,mode):
    bpy.ops.export_scene.gltf(filepath=str(root/name),export_format=mode,**common)
gltf('signal.glb','GLB')
gltf('linked.gltf','GLTF_SEPARATE')
doc=json.loads((root/'linked.gltf').read_text())
for b in doc['buffers']:
    b['uri']='data:application/octet-stream;base64,'+base64.b64encode((root/b['uri']).read_bytes()).decode()
(root/'signal.gltf').write_text(json.dumps(doc),encoding='utf-8')
bpy.ops.wm.obj_export(filepath=str(root/'signal.obj'),export_selected_objects=True,export_materials=True,export_triangulated_mesh=True)
# Retain the two named material sections. This variant deliberately has no
# external material file. The editor can use a neutral colour for each name.
mesh=(root/'signal.obj').read_text()
(root/'linked.obj').write_text(mesh)
(root/'signal.obj').write_text('\n'.join(l for l in mesh.splitlines() if not l.startswith('mtllib '))+'\n')
bpy.ops.export_scene.fbx(filepath=str(root/'signal.fbx'),use_selection=True,bake_anim=False,add_leaf_bones=False,path_mode='AUTO')
print('Fixture ready',[(f.name,f.stat().st_size) for f in sorted(root.glob('signal.*'))])
