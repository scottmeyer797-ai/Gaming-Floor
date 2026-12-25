import soundfile as sf,numpy as np,json
from scipy.signal import resample_poly
from faster_whisper import WhisperModel
x,R=sf.read("/tmp/vo/clean.wav")
C=[(25.74,29.36),(30.11,34.56),(34.71,37.28),(37.70,40.03),(41.19,42.10),(42.42,43.26),(44.20,50.10),(50.73,56.40),(59.57,64.42),(65.09,66.76)]
P=[.1,3.85,8.4,11.05,13.5,14.5,15.6,21.65,27.45,32.4];T=35.2
o=np.zeros(int(T*R));m=WhisperModel("small.en",compute_type="int8");J=[]
for (a,b),t in zip(C,P):
    s=x[int(a*R):int(b*R)].copy();n=int(.015*R);s[:n]*=np.linspace(0,1,n);s[-2*n:]*=np.linspace(1,0,2*n)
    i=int(t*R);o[i:i+len(s)]+=s
    w=[(z.word.strip(),round(t+z.start,2),round(t+z.end,2)) for g in m.transcribe(resample_poly(s,1,3).astype("f4"),word_timestamps=True,condition_on_previous_text=False)[0] for z in g.words]
    J.append(w);print(t,round(t+b-a,2)," ".join(f"{q}@{c}" for q,c,_ in w))
sf.write("/tmp/vo/voice.wav",o/abs(o).max()*.95,R);json.dump(J,open("/tmp/vo/words.json","w"))
