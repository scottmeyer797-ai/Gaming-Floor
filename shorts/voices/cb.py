import torch,time,torchaudio as ta
from chatterbox.tts import ChatterboxTTS
torch.set_num_threads(4)
m=ChatterboxTTS.from_pretrained(device="cpu")
T="So, I've been making a sword fighting game with AI. This was the first version, it's literally two circles. And this is what it looks like now."
R=dict(default=None,hypo="BrokenHypocrite",wizard="ClassicWizard",james="James",cicada="Cicada",jimmy="Jimmy",greggy="Greggy",f4b70="4b70")
for n,r in R.items():
    torch.manual_seed(1);t=time.time()
    w=m.generate(T,exaggeration=.45,cfg_weight=.4,**({"audio_prompt_path":f"don/{r}_enhanced.wav"} if r else {}))
    ta.save(f"c_{n}_1.wav",w,m.sr);print(n,round(w.shape[1]/m.sr,1),round(time.time()-t),flush=True)
