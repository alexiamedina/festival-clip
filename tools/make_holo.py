# Generates the liquid holographic chrome texture used across the app (web-app/img/holo.jpg).
# A smooth random height field is lit like polished metal, and a thin-film rainbow is
# added where the surface curves, like oil on chrome. No stock images, just numpy.
#   python tools/make_holo.py
import numpy as np, colorsys
from PIL import Image
def field(W,H,seed,scale):
    r=np.random.default_rng(seed); n=r.standard_normal((H,W))
    fy=np.fft.fftfreq(H)[:,None]; fx=np.fft.fftfreq(W)[None,:]
    # anisotropic: stretched horizontally like her photo
    g=np.exp(-((fx*scale*2.2)**2+(fy*scale)**2))
    f=np.real(np.fft.ifft2(np.fft.fft2(n)*g)); f=(f-f.mean())/f.std(); return f
def hsv2rgb(h,s,v):
    i=(h*6).astype(int)%6; f=h*6-np.floor(h*6)
    p=v*(1-s); q=v*(1-f*s); t=v*(1-(1-f)*s)
    r=np.choose(i,[v,q,p,p,t,v]); g=np.choose(i,[t,v,v,q,p,p]); b=np.choose(i,[p,p,t,v,v,q]); return np.stack([r,g,b],-1)
def make(W,H,seed,light,out):
    h=field(W,H,seed,300)+0.3*field(W,H,seed+1,110)
    gy,gx=np.gradient(h); s0=np.sqrt(gx**2+gy**2).std(); gx=gx/s0*0.55; gy=gy/s0*0.55
    nz=1/np.sqrt(gx**2+gy**2+1); nx=-gx*nz; ny=-gy*nz
    L=np.array([-.35,-.55,.76]); L/=np.linalg.norm(L); V=np.array([0,0,1.]); Hh=(L+V)/np.linalg.norm(L+V)
    nh=np.clip(nx*Hh[0]+ny*Hh[1]+nz*Hh[2],0,1); nl=np.clip(nx*L[0]+ny*L[1]+nz*L[2],0,1)
    spec=nh**40; sheen=nh**6
    # thin-film hue driven by surface angle + height -> rainbow edges around highlights
    hue=(h*0.22+ (1-nz)*2.4 + 0.6)%1
    rb=hsv2rgb(hue,np.full_like(hue,.85),np.ones_like(hue))
    film=np.clip((sheen-spec*0.6),0,1)[...,None]
    if light:
        base=(0.80+0.14*nl)[...,None]*np.array([.93,.93,.96])
        img=base*(1-film*0.75)+rb*film*0.75*1.05+spec[...,None]*0.35
    else:
        base=(0.10+0.22*nl)[...,None]*np.array([.75,.75,.85])
        img=base+rb*film*1.1+spec[...,None]*0.9
    rng=np.random.default_rng(9); img+=rng.normal(0,.018,img.shape)  # fine grain
    Image.fromarray((np.clip(img,0,1)*255).astype(np.uint8)).save(out,quality=88)
import os
out = os.path.join(os.path.dirname(__file__), '..', 'web-app', 'img')
make(780, 1100, 4, True, os.path.join(out, 'holo.jpg'))
