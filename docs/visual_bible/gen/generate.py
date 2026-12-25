import sys, time, json, torch
from diffusers import StableDiffusionXLPipeline, EulerAncestralDiscreteScheduler
torch.set_num_threads(4)
p = StableDiffusionXLPipeline.from_single_file('model/ani.safetensors', torch_dtype=torch.bfloat16)
p.scheduler = EulerAncestralDiscreteScheduler.from_config(p.scheduler.config)
neg = 'nsfw, child, loli, shota, dual wielding, multiple swords, lowres, bad anatomy, bad hands, extra digits, fewer digits, cropped, worst quality, low quality, low score, bad score, signature, watermark, username, blurry, text'
q = ', masterpiece, high score, great score, absurdres'
jobs = [(n, p + ', ' + 'solo, original, adult, safe, full body, standing, front view, arms at sides, no weapon, simple white background, clean lineart, anime character design' + q, 832, 1216) for n, p in [('skin1', '1boy, short messy black hair, green eyes, tan skin, brown leather traveller jacket, teal sash, linen trousers, tall boots'), ('skin2', '1girl, long high ponytail crimson hair, golden eyes, cream tunic, short dark green cape, leather corset belt, trousers, tall boots'), ('skin3', '1boy, mature male, shaved head, short beard, dark skin, broad shoulders, sleeveless ochre gambeson, wrapped forearms, dark trousers, boots'), ('skin4', '1girl, bob cut silver hair, violet eyes, navy hooded short coat, high collar, black trousers, buckled boots'), ('skin5', '1boy, long straight white hair tied back, red eyes, pale skin, black and burgundy long coat, silver clasps, black trousers'), ('skin6', '1girl, mature female, braided blonde hair, blue eyes, freckles, sturdy blue wool surcoat, fur collar, leather bracers, trousers, boots'), ('skin7', '1boy, fluffy orange hair, brown eyes, mustard yellow scarf, patched sky blue tunic, rolled sleeves, satchel, brown trousers, boots'), ('skin8', '1girl, dark skin, black twin braids, amber eyes, white and coral wrap tunic, gold trim, loose trousers, sandal boots')]]
jobs.insert(0, ('ren-episode2', '1boy, solo, original, adult, young swordsman wanderer, spiky dark navy blue hair, amber eyes, blue long coat with gold trim, red scarf, single silver shoulder pauldron, brown gloves, holding one longsword with both hands, dynamic pose, mid swing, ruined stone arena, crimson sky, floating embers, cinematic anime screencap, dramatic lighting' + q, 1216, 832))
for i, (n, prompt, w, h) in enumerate(jobs):
    if len(sys.argv) > 1 and n not in sys.argv[1:]: continue
    t = time.time()
    def cb(pipe, step, ts, kw): print(n, step, round(time.time() - t), flush=True); return kw
    p(prompt=prompt, negative_prompt=neg, width=w, height=h, num_inference_steps=26, guidance_scale=5.5, generator=torch.Generator().manual_seed(7), callback_on_step_end=cb).images[0].save(n + '.png')
    print('saved', n, round(time.time() - t), flush=True)
