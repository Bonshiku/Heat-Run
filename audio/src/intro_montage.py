import numpy as np,subprocess
sr=48000
a=np.fromfile('/tmp/mus/st.raw',dtype=np.float32).reshape(-1,2)
def seg(s0,s1):return a[int(round(s0*sr)):int(round(s1*sr))].copy()
# (cine_start, song_start, song_end, xfade_in_seconds)
P=[(0.0,4.64,None,0),
   (3.09,29.19,None,.006),
   (7.18,7.73,10.0,.006),
   (None,11.87,15.06-.004,.06),  # suite du break, coupe de 1,87 s
   (12.64-.004,15.06-.004,None,.006),
   (19.19,188.82,None,.006),
   (21.695,210.08,217.3,.006)]
out=np.zeros((int(30*sr),2),np.float32);cur=0.0
for i,(c0,s0,s1,xf) in enumerate(P):
    if c0 is None:c0=cur
    if s1 is None:
        nxt=P[i+1][0];s1=s0+(nxt-c0)
    x=seg(s0-xf,s1+ (P[i+1][3] if i+1<len(P) else 0))
    n=len(x);i0=int(round((c0-xf)*sr))
    if i==0:
        f=np.clip(np.arange(n)/sr/1.6,0,1)**2;x*=f[:,None]
    # fades: in over xf, out over next xf
    xi=int(xf*sr)
    if xi>0:x[:xi]*=np.sqrt(np.linspace(0,1,xi))[:,None]
    xo=int((P[i+1][3] if i+1<len(P) else 0)*sr)
    if xo>0:x[-xo:]*=np.sqrt(np.linspace(1,0,xo))[:,None]
    out[i0:i0+n]+=x;cur=c0+(s1-s0)
    print(f"cine {c0:6.3f} → {cur:6.3f}  chanson {s0:7.3f} → {s1:7.3f}")
end=int(cur*sr);out=out[:end]
fo=int(1.2*sr);out[-fo:]*=np.linspace(1,0,fo)[:,None]
out.tofile('/tmp/mus/intro.raw');print('durée',end/sr)
