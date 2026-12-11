"""Pack the approved Sculta OBJ exports and Wedeo RGBA/WAV decode into GPU assets."""
import gzip, json, math, struct, sys, wave
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw
import cairosvg,io

scene,logos,dest=map(Path,sys.argv[1:])
atlas=Image.new('RGBA',(2048,1024))
buffer=bytearray()
def vert(p,uv=(0,0),kind=0,color=(1,1,1)):
    buffer.extend(struct.pack('<9f',*p,*uv,kind,*color))
def art(name):
    png=cairosvg.svg2png(url=str(logos/(name+'.svg')),output_width=384)
    im=Image.open(io.BytesIO(png)).convert('RGBA')
    return im.crop(im.getbbox())
def quad(pos,w,h,rect,kind):
    x,y,z=pos
    u,v,du,dv=rect
    for a,b in [(0,0),(0,1),(1,1),(0,0),(1,1),(1,0)]:
        vert((x+(a-.5)*w,y+(.5-b)*h,z),((u+a*du)/2048,(v+b*dv)/1024),kind)
def mesh(name):
    vertices=[]
    for line in (scene/(name+'-world.obj')).read_text().splitlines():
        t=line.split()
        if not t:continue
        if t[0]=='o': key=t[1]
        if t[0]=='v': vertices.append(tuple(map(float,t[1:])))
        if t[0]!='f':continue
        p=np.array([vertices[int(i)-1] for i in t[1:]])
        # Sculta triangulates caps with holes; the textured front is drawn separately.
        if key.startswith('mark_') and np.ptp(p[:,2])<.00001:continue
        tint='475563'
        for prefix,col in [('rail','658798'),('foot','26363f'),('rim','70a1a8'),('mast','51636e'),('packet','967bb4'),('monitor','37444c'),('object','87a8b4')]:
            if key.startswith(prefix):tint=col
        n=np.cross(p[1]-p[0],p[2]-p[0]); n/=max(np.linalg.norm(n),1e-9)
        shade=.6+.4*max(0,n@[-.25,.7,.6])
        color=np.array(list(bytes.fromhex(tint)))/255*shade
        for i in range(1,len(p)-1):
            for v in (p[0],p[i],p[i+1]):vert(v,color=color)
positions={'python':(-4.7,2.5,1.6,1.42),'ruff':(-3.2,3.8,.5,.85),'ty':(-1.9,4.6,-.35,.86),'imre':(-.15,4.05,.15,1.42),'llvm':(1.65,5.5,-1.6,1.8),'wasm':(4.55,6.4,-2.6,1.06),'dotnet':(2.6,2.6,1.85,1.06),'ffmpeg':(-.48,3.25,-.6,1.7)}
ranges=[]
for name in ['imre','wedeo']:
    start=len(buffer)//36
    mesh(name)
    for i,(key,(x,y,z,size)) in enumerate(positions.items()):
        if (key=='ffmpeg')!=(name=='wedeo'):continue
        im=art(key); im.thumbnail((245,245))
        sx=i*256+4; sy=4
        atlas.paste(im,(sx,sy))
        scale=size/max(im.size)
        quad((x,y,z+size*.17+.006),im.width*scale,im.height*scale,(sx,sy,im.width,im.height),1)
    if name=='wedeo':
        quad((2.95,3.9,-1.025),2.98,1.68,(.5,256.5,159,89),2)
        quad((2.2,1.22,1.75),1.85,.92,(1280.5,256.5,87,35),3)
    ranges.append([start,len(buffer)//36-start])
with wave.open(str(scene/'decoded.wav')) as f:pcm=np.frombuffer(f.readframes(f.getnframes()),dtype='<i2')/32768
for i in range(48):
    pos=(i%8,i//8)
    f=Image.frombytes('RGBA',(320,180),(scene/f'{i}.rgba').read_bytes())
    atlas.paste(f.resize((160,90)),(160*pos[0],256+90*pos[1]))
    waveim=Image.new('RGBA',(88,36));draw=ImageDraw.Draw(waveim)
    draw.line([(j,18-v*26) for j,v in enumerate(pcm[i*4000:i*4000+528:6])],fill='#a2dbbd',width=2)
    atlas.paste(waveim,(1280+88*pos[0],256+36*pos[1]))
(dest/'models.bin').write_bytes(struct.pack('<4I',*ranges[0],*ranges[1])+buffer)
(dest/'models.bin.gz').write_bytes(gzip.compress((dest/'models.bin').read_bytes(), compresslevel=9, mtime=0))
atlas.save(dest/'models.webp',lossless=True)
