# Computes the light falling on every surface and stores it in light maps: three for the fixed room, one for everything that moves.
# bake.py <groups|none> <samples> <on|off>
from common import *
import pyoidn
only=sys.argv[1].split(',') if len(sys.argv)>1 else ['room','furn','inst','mov']; SPP=int(sys.argv[2]) if len(sys.argv)>2 else 48; MODE=sys.argv[3] if len(sys.argv)>3 else 'on'; DIV=int(os.environ.get('DIV','1')); OUT=os.environ.get('OUT',ROOT); os.makedirs(OUT,exist_ok=True); SIZE={k:v//DIV for k,v in dict(room=2048,furn=2048,inst=2048,mov=1536).items()}; TAG='' if MODE=='on' else 'off_'
P=make_parts(); G={}; M=geo.PMETA
for p in P:
    if p['g'].startswith('dyn:') or p['mat'] in ('glass',): continue
    G.setdefault('unlit' if p['mat'] in UNLIT else 'mov' if p['g']=='sto' else p['g'],[]).append(p)
for g in ('room','furn','inst','mov'): print(g,'texels per metre',round(pack(G[g],SIZE[g],2,3),1),'parts',len(G[g]),flush=True)
assert not [p for p in G['unlit'] if p['pt']],'glowing part on a moving object'
pickle.dump({**{g:G[g] for g in G},'meta':M},open(OUT+'parts.pkl','wb')); json.dump(geo.MARKS,open(OUT+'marks.json','w'),indent=0)
pickle.dump([p for p in P if p['g'].startswith('dyn:') or p['mat']=='glass'],open(OUT+'parts2.pkl','wb'))
if 'none' in only: sys.exit()
sc=reset(); lights(); lamps(MODE)
kind=lambda p: M[p['pt']]['kind']; name=lambda p: M[p['pt']]['name']
fixed=[p for p in G['mov'] if kind(p) in('press','swing') or name(p) in('door','lever')]; sto=[p for p in G['mov'] if kind(p) in('stool','seat')]; ids={id(p) for p in fixed+sto}; rest=[p for p in G['mov'] if id(p) not in ids]; fronts=[p for p in rest if kind(p)!='free' and not p['op']]
O={g:mesh_object(g,[p for p in G[g] if p['op']!=2],bake=True) for g in ('room','furn','inst')}; inner={g:[p for p in G[g] if p['op']==2] for g in ('room','furn')}; O.update({'in_'+g:mesh_object('in_'+g,inner[g],bake=True) for g in inner}); u=mesh_object('unlit',G['unlit']); u.visible_diffuse=u.visible_shadow=u.visible_glossy=False
O['fixed']=mesh_object('fixed',fixed,bake=True); O['sto']=mesh_object('sto',sto,bake=True); O['rest']=mesh_object('rest',[posed(p) if p['op'] else edged(p) if p.get('edge') else p for p in rest],bake=True); O['fronts']=mesh_object('fronts',fronts,bake=True)
def see(o,on): o.visible_diffuse=o.visible_shadow=o.visible_glossy=o.visible_transmission=on
# which moving pieces take part in the light while a map is computed
SHOW=dict(in_room=('fixed',),in_furn=('fixed',),room=('fixed','fronts'),furn=('fixed',),inst=('fixed','fronts'),fixed=('fixed','fronts'),sto=('fixed','fronts','sto'),rest=('fixed',))
c=sc.cycles; c.samples=SPP; c.max_bounces=6; c.diffuse_bounces=5; c.glossy_bounces=1; c.sample_clamp_indirect=3; c.caustics_reflective=c.caustics_refractive=False; c.use_adaptive_sampling=False; c.use_denoising=False
def bake(o,size):
    for k in ('fixed','sto','rest','fronts'): see(O[k],k in SHOW[o])
    img=bpy.data.images.new('lm_'+o,size,size,float_buffer=True,alpha=False)
    for m in O[o].data.materials:
        n=m.node_tree.nodes.get('LM') or m.node_tree.nodes.new('ShaderNodeTexImage'); n.name='LM'; n.image=img; m.node_tree.nodes.active=n
        for k in m.node_tree.nodes: k.select=False
        n.select=True
    for q in bpy.data.objects: q.select_set(False)
    O[o].select_set(True); bpy.context.view_layer.objects.active=O[o]; O[o].data.uv_layers.active=O[o].data.uv_layers['UV1']; O[o].data.uv_layers['UV1'].active_render=True
    bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},margin=6,margin_type='EXTEND',use_clear=True)
    a=np.empty(size*size*4,np.float32); img.pixels.foreach_get(a); bpy.data.images.remove(img); return a.reshape(size,size,4)[:,:,:3].copy()
def cover(parts,size):
    # texels that belong to the given parts, including half of the gap to the neighbours
    m=np.zeros((size,size),bool)
    for p in parts:
        for a,k,*_ in p['ch']:
            q=p['uv1'][a:a+k]*size; x0,y0=np.floor(q.min(0)-1).astype(int); x1,y1=np.ceil(q.max(0)+1).astype(int); m[max(0,y0):y1,max(0,x0):x1]=True
    return m
def smooth_top(d,size):
    # the last centimetres of the walls below the ceiling are noisy: smooth them along the wall
    def run(q,w,n,f): r=n//2; z=np.pad(q,[(r,r) if i==w else (0,0) for i in range(3)],mode='edge'); return f(np.lib.stride_tricks.sliding_window_view(z,2*r+1,axis=w),-1)
    d=d.copy(); n=0
    for p in G['room']:
        if p['mat']!='wall': continue
        for a,k,*_ in p['ch']:
            u=p['uv1'][a:a+k]*size; y=p['v'][a:a+k,1]
            if np.ptp(y)<.2 or min(abs(y.max()-2.9),abs(y.max()-2.55))>.01: continue
            x0,y0=np.floor(u.min(0)).astype(int); x1,y1=np.ceil(u.max(0)).astype(int); hi=u[y>y.max()-1e-3].mean(0); lo=u[y<y.min()+1e-3].mean(0); ax=int(np.argmax(abs(hi-lo))); up=hi[ax]>lo[ax]; h=7; pad=2
            s=[slice(max(0,x0-1),x1+1),slice(max(0,y0-1),y1+1)]; e=(y1 if ax else x1) if up else (y0 if ax else x0); s[ax]=slice(e-h,e+pad) if up else slice(max(0,e-pad),e+h); q=d[s[1],s[0]]; w=1 if ax else 0; L=q.shape[w]
            if L<8 or q.size==0: continue
            f=min(41,L//2*2-1); d[s[1],s[0]]=run(run(q,w,f,np.median),w,max(3,f//2),np.mean); n+=1
    print('  smoothed',n,'wall edges',flush=True); return d
for g in only:
    t=time.time(); size=SIZE[g.replace('in_','')]
    if g[-4:] in('room','furn'):                             # the inside of the wall cupboards is computed with open doors; in_room, in_furn: only these pieces again
        k=g[-4:]; a=bake(k,size) if g==k else np.load(OUT+f'raw_{TAG}{k}.npy').astype(np.float32); b=bake('in_'+k,size); m=cover(inner[k],size); a[m]=b[m]; g=k
    elif g!='mov': a=bake(g,size)
    else:
        a=np.zeros((size,size,3),np.float32)
        for o,ps in (('rest',rest),('sto',sto),('fixed',fixed)): b=bake(o,size); m=cover(ps,size); a[m]=b[m]; print('  ',o,round(time.time()-t),'s',flush=True)
    np.save(OUT+f'raw_{TAG}{g}.npy',a.astype(np.float16))
    d=pyoidn.denoise(np.ascontiguousarray(a),filter_type='RTLightmap')
    if g=='room': d=smooth_top(d,size)
    np.save(OUT+f'lm_{TAG}{g}.npy',d.astype(np.float16)); print('BAKED',MODE,g,round(time.time()-t),'s  mean',a[a>0].mean().round(3),'p50/p95/p99.9',np.percentile(a[a>0],[50,95,99.9]).round(2),flush=True)
print('ALL DONE',MODE,flush=True)
