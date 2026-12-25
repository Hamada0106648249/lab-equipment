import sys, os, math, json, time, pickle
sys.path.insert(0,'/home/claude/lab3d/bl')
import bpy, numpy as np
from mathutils import Matrix, Vector
from geo import *
import geo, scene
ROOT='/home/claude/lab3d/'
UVS={'floor':1/1.2,'ceiling':1/.6}
ROUGH=dict(matte=.85,cloth=.95,satin=.4,gloss=.12,metal=.3,chrome=.08,wall=.9)
UNLIT=('lamp','lampbar','glow','glowlabel','sky','frost','frostpane')
Bx=Matrix.Rotation(math.pi/2,4,'X')                       # headset axes -> engine axes
def b3(x,y,z): return Vector((x,-z,y))
def make_parts():
    scene.build()
    for p in geo.PARTS:
        if p['mat'] in UVS: p['uv']=p['uv']*UVS[p['mat']]
    return geo.PARTS
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.render.threads_mode='FIXED'; sc.render.threads=2; return sc
_mats={}
def material(name,bake=False):
    if name in _mats: return _mats[name]
    m=bpy.data.materials.new(name); _mats[name]=m; m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); out=nt.nodes.new('ShaderNodeOutputMaterial'); L=nt.links
    vc=nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name='Col'
    def tex(f):
        t=nt.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(ROOT+f,check_existing=True); u=nt.nodes.new('ShaderNodeUVMap'); u.uv_map='UV0'; L.new(u.outputs[0],t.inputs[0]); return t
    def emi(col,s): e=nt.nodes.new('ShaderNodeEmission'); e.inputs[1].default_value=s; (L.new(col,e.inputs[0]) if not isinstance(col,tuple) else setattr(e.inputs[0],'default_value',(*col,1))); L.new(e.outputs[0],out.inputs[0]); return e
    if name in ('glass','dglass','smoke'):
        a=nt.nodes.new('ShaderNodeBsdfTransparent'); g=nt.nodes.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value=.03; mx=nt.nodes.new('ShaderNodeMixShader'); f=nt.nodes.new('ShaderNodeFresnel'); f.inputs[0].default_value=1.45; a.inputs[0].default_value=(.93,.97,.97,1) if name!='smoke' else (.5,.56,.6,1); L.new(f.outputs[0],mx.inputs[0]); L.new(a.outputs[0],mx.inputs[1]); L.new(g.outputs[0],mx.inputs[2]); L.new(mx.outputs[0],out.inputs[0]); return m
    if name=='lamp': emi((1,.985,.955),9.5); return m
    if name=='lampbar': emi((1,.97,.92),14.0); return m
    if name=='sky': emi((.62,.80,1.0),7.0); return m
    if name in ('frost','frostpane'): emi((.93,.97,1.0),1.15); return m
    if name=='glow': emi(vc.outputs[0],2.5); return m
    if name=='glowlabel': emi(tex('labels.png').outputs[0],1.3); return m
    b=nt.nodes.new('ShaderNodeBsdfPrincipled'); L.new(b.outputs[0],out.inputs[0])
    T={'floor':'t_floor.png','ceiling':'t_ceiling.png','wood':'t_wood.png','bench':'t_bench.png','posters':'posters.png','labels':'labels.png'}
    L.new(tex(T[name]).outputs[0] if name in T else vc.outputs[0],b.inputs['Base Color'])
    b.inputs['Roughness'].default_value={'floor':.32,'ceiling':.95,'wood':.42,'bench':.3,'posters':.45,'labels':.4}.get(name,ROUGH.get(name,.5))
    b.inputs['Metallic'].default_value=1.0 if name in ('metal','chrome') and not bake else 0.0
    return m
def mesh_object(name,parts,bake=False):
    order=sorted({p['mat'] for p in parts}); parts=sorted(parts,key=lambda p:order.index(p['mat'])); M=merge(parts); f=M['f']; me=bpy.data.meshes.new(name); nv,nf=len(M['v']),len(f)
    me.vertices.add(nv); me.vertices.foreach_set('co',M['v'].astype(np.float32).ravel()); me.loops.add(nf*3); me.loops.foreach_set('vertex_index',f.astype(np.int32).ravel()); me.polygons.add(nf); me.polygons.foreach_set('loop_start',np.arange(0,nf*3,3,dtype=np.int32))
    me.polygons.foreach_set('use_smooth',np.ones(nf,bool)); mi=np.concatenate([np.full(len(p['f']),order.index(p['mat'])) for p in parts]).astype(np.int32); me.polygons.foreach_set('material_index',mi)
    for k in ('UV0','UV1'): u=me.uv_layers.new(name=k); u.data.foreach_set('uv',M['uv' if k=='UV0' else 'uv1'][f.ravel()].astype(np.float32).ravel())
    c=me.color_attributes.new('Col','FLOAT_COLOR','POINT'); c.data.foreach_set('color',np.hstack([M['col'],np.ones((nv,1))]).astype(np.float32).ravel())
    for k in order: me.materials.append(material(k,bake))
    me.validate(); me.update(); me.normals_split_custom_set_from_vertices(M['n'].astype(np.float32))
    ob=bpy.data.objects.new(name,me); ob.matrix_world=Bx; bpy.context.scene.collection.objects.link(ob); return ob
def area(x,y,z,w,h,power,col=(1,1,1),to=(0,-1,0),spread=math.pi):
    l=bpy.data.lights.new('area','AREA'); l.shape='RECTANGLE'; l.size=w; l.size_y=h; l.energy=power; l.color=col; l.spread=spread; o=bpy.data.objects.new('area',l); o.location=b3(x,y,z); d=b3(*to); o.rotation_euler=d.to_track_quat('-Z','Y').to_euler(); bpy.context.scene.collection.objects.link(o); o.visible_camera=False; return o
def lights():
    sc=bpy.context.scene; w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[1].default_value=0
    for x in (-2.4,0,2.4):
        for z in (-1.1,.7,2.5): area(x,2.88,z,1.12,.52,16.5,(1,.97,.93))
    area(-.18,1.526,-2.47,4.3,.022,9,(1,.95,.88)); area(-4.0,1.484,.0,.022,2.8,6.5,(1,.95,.88))             # under-shelf bars
    a=area(4.9,1.75,-.3,2.6,1.7,95,(.80,.90,1.0),(-1,-.25,0)); 
    s=bpy.data.lights.new('sun','SUN'); s.energy=5.2; s.angle=math.radians(1.0); s.color=(1,.90,.76); o=bpy.data.objects.new('sun',s); e=math.radians(37); o.rotation_euler=b3(-math.cos(e)*.985,-math.sin(e),math.cos(e)*.17).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o)
    area(-3.6,1.87,-2.22,.03,.55,2.2,(.95,.98,1)); area(3.25,2.53,5.1,1.12,.52,24,(1,.97,.93)); area(3.32,2.15,-2.18,.4,.04,2.4,(1,.97,.92)); area(-.5,1.6,3.93,1.9,1.1,4.0,(.93,.97,1),(0,0,-1))
def camera(pos,look,fov=72,w=1100,h=680):
    sc=bpy.context.scene; c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); o.location=b3(*pos); o.rotation_euler=(b3(*look)-b3(*pos)).to_track_quat('-Z','Y').to_euler(); c.angle=math.radians(fov); c.clip_start=.02; sc.collection.objects.link(o); sc.camera=o; sc.render.resolution_x=w; sc.render.resolution_y=h; sc.render.resolution_percentage=100
VIEWS=dict(entrance=((3.1,1.65,3.25),(-1.1,1.12,-1.0),78),itc=((-.12,1.6,-.95),(-.12,1.27,-2.3),78),prep=((-2.62,1.6,.32),(-4.2,1.1,.3),80),south=((-1.9,1.65,-1.2),(1.2,1.15,3.6),80),close=((-.25,1.5,-1.42),(-.5,1.2,-2.1),52),closeprep=((-3.05,1.45,.35),(-3.95,.98,.15),62))
def render(path,view,spp=40,**k):
    sc=bpy.context.scene; v=VIEWS[view] if isinstance(view,str) else view; camera(*v[:2],fov=v[2],**k); c=sc.cycles; c.samples=spp; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=5; c.diffuse_bounces=4; c.glossy_bounces=3; c.transparent_max_bounces=12; c.sample_clamp_indirect=4; c.caustics_reflective=c.caustics_refractive=False
    sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=.15; sc.render.image_settings.file_format='JPEG'; sc.render.image_settings.quality=90; sc.render.filepath=path; t=time.time(); bpy.ops.render.render(write_still=True); print(path,round(time.time()-t),'s',flush=True)
def homes():
    K=json.load(open(ROOT+'marks.json')); h=lambda k,ry=0,rx=0,dy=0: [K[k][0],K[k][1]+dy,K[k][2],K[k][3]+ry,rx]; q=math.pi
    H={'t_cbs':h('rack1'),'t_stock':h('rack2'),'t_dmso':h('rack3'),'t_ca2':h('icetube',0,.18),'t_h2o':h('rackC'),'p1000':h('pip1',-q/4),'p10':h('pip2',q/4),'injector':h('holder'),'loader':h('loaderhome'),'washprobe':h('washhome'),'refcap':h('ref'),'rotor':h('rotor'),'cflid':h('cflid',0,-1.25),'dglid':h('dglid',0,-1.15),'specarm':h('spechinge',0,-1.05),'goggles':h('goggles'),'hand_h':h('clock'),'hand_m':h('clock'),'stirbar':h('stirbar',.6)}
    for a,b in (('t_ca2','t_ca2'),('t_cbs','t_cbs'),('t_h2o','t_h2o'),('t_stock','t_stock'),('t_dmso','t_dmso')): H[a+'_cap']=H[a][:1]+[H[a][1]+.0088]+H[a][2:]; H[a+'_liq']=H[a]
    H['t_cbs_liq']=None
    for n in ('inj_glass','inj_ring'): H[n]=H['injector']
    H['inj_plunger']=h('holder',0,0,-.006); 
    for n in ('loader_glass',): H[n]=H['loader']
    H['loader_plunger']=h('loaderhome',0,0,.18); H['p1000_tip']=h('pip1',-q/4,0,-.218); H['p10_tip']=h('pip2',q/4,0,-.218)
    return {k:v for k,v in H.items() if v}
def place_movable(parts,only=None):
    # shows the movable objects at their home position in preview pictures
    H=homes()
    for n in {p['g'][4:] for p in parts if p['g'].startswith('dyn:')}:
        if n not in H: continue
        o=mesh_object('d_'+n,[p for p in parts if p['g']=='dyn:'+n]); x,y,z,ry,rx=H[n]; o.matrix_world=Matrix(( (1,0,0,x),(0,0,-1,-z),(0,1,0,y),(0,0,0,1) ))@Matrix.Rotation(ry,4,'Y')@Matrix.Rotation(rx,4,'X')

# ---- moving parts
def rot(ax,a):
    ax=np.array(ax,float); K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]); return np.eye(3)+math.sin(a)*K+(1-math.cos(a))*K@K
def posed(p,slide=1.0,hinge=.8):
    # copy of a part as it is when its drawer or door is open
    q=dict(p); i=p['pt']; v,n=p['v'],p['n']
    while i:
        m=geo.PMETA[i]
        if m['kind']=='slide': v=v+np.array(m['axis'])*(m['rng'][1]*slide)
        elif m['kind']=='hinge': R=rot(m['axis'],m['rng'][1]*hinge); c=np.array(m['piv']); v=(v-c)@R.T+c; n=n@R.T
        i=m.get('on') or m['parent']
    q['v'],q['n']=v,n; return q
def edged(p):
    # front of a drawer or cupboard: the face is lit as it is when closed, the narrow edges as they are when open
    q=dict(p); o=posed(p); m=geo.PMETA[p['pt']]; z=np.array([math.sin(m['ry']),0,math.cos(m['ry'])]); k=(p['n']@z>.5)[:,None]; q['v']=np.where(k,p['v'],o['v']); q['n']=np.where(k,p['n'],o['n']); return q
def lamps(mode):
    # full light for the stored pictures; "off" = ceiling lamps of the laboratory switched off
    for l in bpy.data.lights:
        if l.type=='AREA' and abs(l.energy-16.5)<.01: l.energy=34 if mode=='on' else 0
        elif l.type=='AREA' and l.energy<10 and l.size_y+l.size>2.5: l.energy*=1.5
