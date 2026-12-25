# Panorama of the finished room as seen from the calorimeter bench: used for reflections and for the light on movable objects.
from common import *
P=make_parts(); ST=[p for p in P if not p['g'].startswith('dyn:') and p['mat'] not in('glass',)+UNLIT]; UN=[p for p in P if p['mat'] in UNLIT and not p['g'].startswith('dyn:')]
sc=reset(); lights()
MODE=sys.argv[2] if len(sys.argv)>2 else 'on'; lamps(MODE)
if MODE=='off':
    for p in UN:
        if p['mat']=='lamp': p['mat'],p['col']='satin',(.5,.5,.5)
mesh_object('st',ST); u=mesh_object('un',UN); u.visible_diffuse=u.visible_shadow=u.visible_glossy=False
c=bpy.data.cameras.new('p'); o=bpy.data.objects.new('p',c); c.type='PANO'; c.panorama_type='EQUIRECTANGULAR'; o.location=b3(-.45,1.5,-1.35); o.rotation_euler=b3(0,0,-1).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o); sc.camera=o
r=sc.render; r.resolution_x,r.resolution_y,r.resolution_percentage=1024,512,100; y=sc.cycles; y.samples=int(sys.argv[1]) if len(sys.argv)>1 else 48; y.use_denoising=True; y.denoiser='OPENIMAGEDENOISE'; y.max_bounces=5; y.diffuse_bounces=4; y.glossy_bounces=1; y.sample_clamp_indirect=4; y.caustics_reflective=y.caustics_refractive=False
r.image_settings.file_format='OPEN_EXR'; r.image_settings.color_depth='16'; r.image_settings.color_mode='RGB'; r.filepath='/tmp/env.exr'; sc.view_settings.view_transform='Raw' if 'Raw' in [i.identifier for i in sc.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Standard'
t=time.time(); bpy.ops.render.render(write_still=True); im=bpy.data.images.load('/tmp/env.exr'); im.colorspace_settings.name='Linear Rec.709' if 'Linear Rec.709' in [i.identifier for i in im.colorspace_settings.bl_rna.properties['name'].enum_items] else im.colorspace_settings.name
a=np.empty(1024*512*im.channels,np.float32); im.pixels.foreach_get(a); a=a.reshape(512,1024,im.channels)[::-1,:,:3]; np.save(os.environ.get('OUT',ROOT)+('env.npy' if MODE=='on' else 'env_off.npy'),a.astype(np.float16)); print('ENV',round(time.time()-t),'s  mean',a.mean((0,1)).round(3),'max',a.max().round(1),flush=True)
from PIL import Image
Image.fromarray((np.clip(a*.8,0,1)**(1/2.2)*255).astype(np.uint8)).save('/tmp/env_'+MODE+'.jpg',quality=88)
