# Computes the light falling on every static surface and stores it in three light maps.
from common import *
import pyoidn
only=sys.argv[1].split(',') if len(sys.argv)>1 else ['room','furn','inst']; SPP=int(sys.argv[2]) if len(sys.argv)>2 else 48; SIZE=2048
P=make_parts(); G={}
for p in P:
    if p['g'].startswith('dyn:') or p['mat'] in ('glass',): continue
    G.setdefault('unlit' if p['mat'] in UNLIT else p['g'],[]).append(p)
for g in ('room','furn','inst'): print(g,'texels per metre',round(pack(G[g],SIZE,2,3),1),'parts',len(G[g]),flush=True)
pickle.dump({g:G[g] for g in G},open(ROOT+'parts.pkl','wb')); json.dump(geo.MARKS,open(ROOT+'marks.json','w'),indent=0)
pickle.dump([p for p in P if p['g'].startswith('dyn:') or p['mat']=='glass'],open(ROOT+'parts2.pkl','wb'))
if 'none' in only: sys.exit()
sc=reset(); lights()
for l in bpy.data.lights:                                    # the visible lamp panels give no light here, so the area lights carry all of it
    if l.type=='AREA' and abs(l.energy-16.5)<.01: l.energy=34
    elif l.type=='AREA' and l.energy<10 and l.size_y+l.size>2.5: l.energy*=1.5
O={g:mesh_object(g,G[g],bake=True) for g in ('room','furn','inst')}; u=mesh_object('unlit',G['unlit']); u.visible_diffuse=u.visible_shadow=u.visible_glossy=False
c=sc.cycles; c.samples=SPP; c.max_bounces=6; c.diffuse_bounces=5; c.glossy_bounces=1; c.sample_clamp_indirect=3; c.caustics_reflective=c.caustics_refractive=False; c.use_adaptive_sampling=False; c.use_denoising=False
for g in only:
    t=time.time(); img=bpy.data.images.new('lm_'+g,SIZE,SIZE,float_buffer=True,alpha=False)
    for m in O[g].data.materials:
        n=m.node_tree.nodes.get('LM') or m.node_tree.nodes.new('ShaderNodeTexImage'); n.name='LM'; n.image=img; m.node_tree.nodes.active=n
        for k in m.node_tree.nodes: k.select=False
        n.select=True
    for o in bpy.data.objects: o.select_set(False)
    O[g].select_set(True); bpy.context.view_layer.objects.active=O[g]; O[g].data.uv_layers.active=O[g].data.uv_layers['UV1']; O[g].data.uv_layers['UV1'].active_render=True
    bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},margin=6,margin_type='EXTEND',use_clear=True)
    a=np.empty(SIZE*SIZE*4,np.float32); img.pixels.foreach_get(a); a=a.reshape(SIZE,SIZE,4)[:,:,:3].copy(); np.save(ROOT+f'raw_{g}.npy',a.astype(np.float16))
    d=pyoidn.denoise(np.ascontiguousarray(a),filter_type='RTLightmap'); np.save(ROOT+f'lm_{g}.npy',d.astype(np.float16)); print('BAKED',g,round(time.time()-t),'s  mean',a[a>0].mean().round(3),'p50/p95/p99.9',np.percentile(a[a>0],[50,95,99.9]).round(2),flush=True)
print('ALL DONE',flush=True)
