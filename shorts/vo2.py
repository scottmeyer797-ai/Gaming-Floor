import soundfile as sf,numpy as np,json,sys
from kokoro_onnx import Kokoro
from scipy.signal import resample_poly
k=Kokoro("/tmp/k/m.onnx","/tmp/k/v.bin")
L=["Block at the last split second, and he's wide open.","And if you bleed out? You get ten seconds. One last stand."]
V=dict(now=("am_michael",1.08,1),a=("am_puck",1.08,1),b=("am_fenrir",1.0,1),c=("am_onyx",1.12,.88),d=("bm_george",1.08,1),e=("af_heart",1.08,1),f=("af_bella",1.08,1))
from faster_whisper import WhisperModel
m=WhisperModel("base.en",compute_type="int8");J={}
for n,(v,s,p) in V.items():
    out=np.zeros(0);W=[]
    for i,l in enumerate(L):
        a,sr=k.create(l,voice=v,speed=s,lang="en-gb" if v[0]=="b" else "en-us")
        if p!=1:a=resample_poly(a,100,int(100*p))   # slower and deeper
        z=np.where(abs(a)>.01)[0];a=a[max(0,z[0]-400):z[-1]+1500]
        t0=max(.15 if i==0 else 3.7,len(out)/sr+.25);out=np.concatenate([out,np.zeros(int(t0*sr)-len(out)),a])
        w=[x for g in m.transcribe(resample_poly(a,2,3).astype("f4"),word_timestamps=True)[0] for x in g.words]
        W.append([l.split(),[round(t0+x.start,2) for x in w],round(t0+len(a)/sr,2)]);print(n,v,i,len(l.split()),len(w),round(t0+len(a)/sr,2)," ".join(x.word.strip() for x in w))
    J[n]=W;sf.write(f"/tmp/k/pick-{n}.wav",out/abs(out).max()*.9,sr)
json.dump(J,open("/tmp/k/pick.json","w"))
