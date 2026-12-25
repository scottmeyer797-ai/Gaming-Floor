# original track, written for this video: taiko, bass, plucked string (Karplus-Strong), pad. No samples used.
import numpy as np,soundfile as sf
from scipy.signal import butter,sosfilt,fftconvolve
R=48000;T=31.5;N=int(R*T);rng=np.random.default_rng(7);mix=np.zeros((N,2));bt=60/130;D=7.9
def lp(x,f,o=2):return sosfilt(butter(o,f,"low",fs=R,output="sos"),x)
def hp(x,f,o=2):return sosfilt(butter(o,f,"high",fs=R,output="sos"),x)
def put(x,t,g=1,p=0,b=None):
    b=mix if b is None else b;i=int(t*R)
    if i<0 or i>=N:return
    x=x[:N-i];b[i:i+len(x),0]+=x*g*np.sqrt((1-p)/2)*1.414;b[i:i+len(x),1]+=x*g*np.sqrt((1+p)/2)*1.414
def tv(d):return np.arange(int(d*R))/R
def taiko(f=62,d=.7):
    t=tv(d);ph=2*np.pi*np.cumsum(f*(1+1.6*np.exp(-t*38)))/R
    return np.tanh(1.7*np.sin(ph)*np.exp(-t*6.5))+.35*lp(rng.normal(size=len(t)),1800)*np.exp(-t*45)
def rim():t=tv(.09);return hp(rng.normal(size=len(t)),1500)*np.exp(-t*70)*.6+np.sin(2*np.pi*820*t)*np.exp(-t*60)*.5
def hat():t=tv(.06);return hp(rng.normal(size=len(t)),7000)*np.exp(-t*85)
def pluck(f,d=1.1):
    n=int(R/f);b=lp(rng.uniform(-1,1,n),6500);o=np.empty(int(d*R));
    for i in range(0,len(o),n):
        k=min(n,len(o)-i);o[i:i+k]=b[:k];b=.5*(b+np.roll(b,1))*.996
    return o*np.minimum(1,(len(o)-np.arange(len(o)))/2000)
def bass(f,d):
    t=tv(d);x=sum(np.sin(2*np.pi*f*k*t)/k for k in range(1,9));return np.tanh(lp(x,420)*1.3)*np.minimum(1,t*90)*np.minimum(1,(d-t)*25)
def pad(fs,d):
    t=tv(d);x=sum(np.sin(2*np.pi*f*(1+c)*t*1+k)/k for f in fs for c in(-.004,.003) for k in(1,2,3));return lp(x,900)*np.minimum(1,t/.5)*np.minimum(1,(d-t)/.5)
def riser(d):t=tv(d);return hp(rng.normal(size=len(t)),1200)*(t/d)**2.5
def boom():t=tv(2.2);return np.tanh(2*np.sin(2*np.pi*np.cumsum(30+45*np.exp(-t*9))/R)*np.exp(-t*2.1))
A,B,C,E,F=220,246.94,261.63,329.63,349.23
dr=np.zeros((N,2));mu=np.zeros((N,2))
# intro: soft pulse and a few plucks
for i in range(17):
    t=D-(17-i)*bt
    put(rim(),t,.16 if i%2 else .28,.2,dr)
    if i%4==1:put(taiko(55),t,.45,0,dr)
for i,f in enumerate([A,C,B,E,A,F/1,E,C]):put(pluck(f),D-(17-2*i-1)*bt,.35,-.25,mu)
put(riser(2*bt*2),D-4*bt,.22,0,dr)
# main groove
roots=[110,110,87.31,82.41];mel=[[A*2,0,E,0,F,E,C,0],[B,0,C,E,0,C,B,A],[F,0,F,E,C,0,A,0],[E,0,C,B,0,A,B,0]]
t=D;bar=0
while t<20.5:
    r=roots[bar%4]
    for s in range(16):
        u=t+s*bt/4
        if u>=20.55:break
        if s in(0,6,10):put(taiko(58),u,.95,0,dr)
        if s in(3,14):put(taiko(95,.4),u,.42,.3,dr)
        if s in(4,12):put(rim(),u,.75,-.1,dr)
        if s%2==0:put(hat(),u,.20 if s%4 else .12,.35,dr)
        if s in(0,3,6,8,11,14):put(bass(r/1 if r>85 else r,bt*.45),u,.34,0,mu)
        if s%2==0:
            f=mel[bar%4][s//2]
            if f:put(pluck(f*(2 if bar%8>3 else 1)),u,.42,-.3 if s%4 else .3,mu)
    put(pad([r*2,r*3],4*bt),t,.045,0,mu);t+=4*bt;bar+=1
put(boom(),D,.9,0,dr)
# last stand: heartbeat, rising pad, riser
u=20.55;put(boom(),u,.7,0,dr);g=.62
while u<24.7:put(taiko(48),u,.8,0,dr);put(taiko(48),u+.16,.5,0,dr);u+=g;g*=.93
put(pad([110,116.54,164.8],4.25),20.55,.09,0,mu);put(riser(2.4),22.4,.34,0,dr)
put(boom(),24.8,1.0,0,dr)
put(pad([110,130.8,164.8],4.6),25.0,.07,0,mu)
for i,f in enumerate([E,C,B,A,F/2*1,A]):put(pluck(f,2),25.6+i*2*bt/1.5,.4,.2*(-1)**i,mu)
for i in range(4):put(taiko(58+i*8),29.3-(4-i)*bt/4,.5+.1*i,0,dr)
put(boom(),29.3,.95,0,dr);put(taiko(58),29.3,.9,0,dr);put(pluck(A,2.2),29.3,.6,0,mu);put(pluck(A*2,2.2),29.3,.4,0,mu);put(pad([110,164.8,220],2.2),29.3,.07,0,mu)
ir=rng.normal(size=(int(.9*R),2))*np.exp(-np.arange(int(.9*R))/R*6)[:,None];ir/=np.sqrt((ir**2).sum(0))
wet=np.stack([hp(fftconvolve(mu[:,c]+.25*dr[:,c],ir[:,c])[:N],200) for c in(0,1)],1)
o=dr*.8+mu+.22*wet;o=np.tanh(o*.8);o/=abs(o).max()/.85
o[-int(.5*R):]*=np.linspace(1,0,int(.5*R))[:,None];sf.write("/tmp/s/music.wav",o.astype("f4"),R)
print("rms",np.sqrt((o**2).mean()).round(3),[float(np.sqrt((o[int(a*R):int((a+2)*R)]**2).mean()).round(3)) for a in range(0,30,2)])
