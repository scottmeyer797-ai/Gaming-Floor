import soundfile as sf,sys,numpy as np
from kokoro_onnx import Kokoro
k=Kokoro("/tmp/k/m.onnx","/tmp/k/v.bin")
L=["I'm building a sword fighting game with AI.",
"This was version one. Two circles.",
"Version two. The circles got swords.",
"And this, is version three.",
"All built on the same day.",
"You pick a weak spot, and the other guy has to guard it in time.",
"Block at the last split second, and he's wide open.",
"And if you bleed out? You get ten seconds. One last stand.",
"I had one second left, and he blocked it.",
"So, what should I add next?"]
for v in sys.argv[1:]:
    t=0
    for i,l in enumerate(L):
        a,sr=k.create(l,voice=v,speed=1.08,lang="en-us")
        nz=np.where(abs(a)>.01)[0];a=a[max(0,nz[0]-400):nz[-1]+1500]
        sf.write(f"/tmp/k/{v}-{i}.wav",a,sr);t+=len(a)/sr;print(v,i,round(len(a)/sr,2))
    print(v,round(t,2))
