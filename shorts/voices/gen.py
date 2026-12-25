import torch,soundfile as sf,time,sys,os
from qwen_tts import Qwen3TTSModel as M
from huggingface_hub import snapshot_download as d
torch.set_num_threads(4)
L=["So, I've been making a sword fighting game with AI.","This was the first version. It's literally two circles.","Then the two circles got swords.","And this is what it looks like now.","Same day, by the way.","So you pick a spot to hit, and the other guy has to block it in time.","If you bleed out, you get ten seconds to try and take him with you.","I had, like, one second left here, and he blocked it anyway.","What should I add next?"]
m=M.from_pretrained(d("Qwen/Qwen3-TTS-12Hz-1.7B-Base"),device_map="cpu",dtype=torch.float32)
RT="So, I've been making a sword fighting game with AI. This was the first version... it's literally two circles. And this is what it looks like now."
for v,r in (("2","d_dry_2"),("3","d_raspy_2")):
    p=m.create_voice_clone_prompt(ref_audio=f"/tmp/sv/{r}.wav",ref_text=RT)
    for i,l in enumerate(L):
        for s in (1,2):
            f=f"/tmp/s6/{v}-{i}-{s}.wav"
            if os.path.exists(f): continue
            torch.manual_seed(s);t=time.time();w,sr=m.generate_voice_clone(text=l,language="English",voice_clone_prompt=p);sf.write(f,w[0],sr);print(v,i,s,round(len(w[0])/sr,2),round(time.time()-t),flush=True)
