import soundfile as sf,numpy as np
from scipy.signal import resample_poly
from faster_whisper import WhisperModel
x,R=sf.read('n.wav');m=WhisperModel('small.en',compute_type='int8',cpu_threads=4)
def tight(y):
    e=np.sqrt(np.convolve(y**2,np.ones(960)/960,'same'));on=np.where(e>e.max()*.02)[0];o=[];s=max(0,on[0]-1500)
    for a,b in zip(on,on[1:]):
        if b-a>.4*R:o.append(y[s:a+int(.17*R)]);s=b-int(.17*R)
    o.append(y[s:on[-1]+2000]);return np.concatenate(o)
P=[]
for a,b in [(31.0,34.6),(37.9,45.9),(108.0,113.7)]:
    y=tight(x[int(a*R):int(b*R)]);P+=[y,np.zeros(int(.3*R))]
    g=[w for s in m.transcribe(resample_poly(y,1,3).astype('f4'),word_timestamps=True)[0] for w in s.words];print(round(len(y)/R,2),' '.join(f"{w.word.strip()}@{w.start:.2f}" for w in g))
y=np.concatenate(P);y=y/abs(y).max()*.7;sf.write('ref2.wav',y,R);print(len(y)/R)
a,c=P[0],P[4];c=c[int(.9*R):];c[:240]*=np.linspace(0,1,240)
y=np.concatenate([a,np.zeros(int(.3*R)),c]);y=y/abs(y).max()*.7;sf.write('ref2.wav',y,R);print(round(len(y)/R,2),' '.join(s.text for s in m.transcribe(resample_poly(y,1,3).astype('f4'))[0]))
