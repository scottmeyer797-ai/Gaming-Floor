# Video tools log

Tools for making the game's short videos. Last updated 2026-12-24 (Pacific).
The cloud machine is wiped now and then, so "installed" means "tested there, and these steps bring it back".
Rules: free parts only, no sign-ups, no paid keys, nothing posted automatically.

| Tool | What it is for | Cost and licence | Status |
|---|---|---|---|
| [HyperFrames](https://github.com/heygen-com/hyperframes) | Draws subtitles and motion over our footage, then renders the video | Free, Apache 2.0 | **Main tool.** Made video 5 |
| [Earshot](https://github.com/Leonxlnx/earshot) | Makes sound effects from a description | Free, MIT; sounds are ours to use, no credit needed | **Use it.** Tried on video 6 |
| [OpenMontage](https://github.com/calesthio/OpenMontage) | Large kit that plans and assembles whole videos | Free, AGPL 3.0; most of its generators need paid keys | Tried, not used for edits. Its video analyzer is worth keeping |
| [Remotion](https://github.com/remotion-dev/remotion) | Motion graphics in code, same job as HyperFrames | Free for individuals and companies of up to 3 people, paid above that | Noted. Only ran as a part of OpenMontage |
| [Lemo Opuscar](https://github.com/lemomo-ai/lemo-opuscar) | 99 animated film styles made in code | Free for films we make, also commercial; code MIT, guides may not be resold | Noted, not installed. Could suit a lore or trailer clip, not gameplay edits |
| [VideoLingo](https://github.com/Huanshere/VideoLingo) | Translates and dubs a video into other languages | App is free, Apache 2.0; needs an AI model key, which normally costs money | Noted, not installed. Only for other languages |

Also used: ffmpeg (cutting, loudness), faster-whisper (word timings for subtitles).

## Setup steps

Needs Node 22, Python 3.10 or newer, and ffmpeg. All were already on the cloud machine.

**HyperFrames** (tested version 0.10.70)
```
export HYPERFRAMES_NO_TELEMETRY=1     # turns off its usage reporting
npm install hyperframes@0.10.70 gsap @fontsource/montserrat
npx hyperframes lint
npx hyperframes render . -o out.mp4 --fps 60 --crf 18 --max-bitrate 18M --video-frame-format jpg --workers 4 --quiet
```
Our editing scripts are in `gaming/shorts/source/`. `mine.py` and `myvoice.py` made video 5. They read from `/tmp`, so put the footage back there first.

**Earshot** (tested version 1.0.0, commit 613c867). Install from GitHub: the `earshot` on PyPI is a different project.
```
python3 -m venv earv
earv/bin/pip install "earshot @ git+https://github.com/Leonxlnx/earshot@613c867"
earv/bin/earshot make "three variations of a sword clash" -o clash.wav
earv/bin/earshot sounds --search "sword"
```
`gaming/shorts/source/earshot/sfx.sh` places the sounds in video 6.

**OpenMontage** (tested commit cdf36a0). Skip its `make setup`, which installs more than we need.
```
git clone https://github.com/calesthio/openmontage && cd openmontage && git checkout cdf36a0
python3 -m venv omv && omv/bin/pip install -r requirements.txt faster-whisper scenedetect opencv-python-headless "av<16"
cd remotion-composer && npm install --ignore-scripts
```
- `av<16` is needed: with the newer one its transcriber crashed.
- Remotion's own browser download is blocked on the cloud machine. Add `remotion-composer/remotion.config.ts` with `import {Config} from '@remotion/cli/config'; Config.setBrowserExecutable('<path to chrome-headless-shell>');`
- Do not add keys to its `.env`. Keys are what turn on the paid services.

## What was checked and how it went

**OpenMontage, 2026-12-24.** Searched its code for tracking and hidden commands, and found none; this was a search, not a full audit. 41 of its 166 tools ran without keys or extra installs.
Test: the same cuts, voice and sound as video 5, using its own tools (picture: `gaming/shorts/tests/openmontage-vs-ours.jpg`, ours on top).
- It worked, but its cutter only crops the middle of the picture. The player was cut off at the left and Scott's bookmarks bar showed.
- Its cutter and subtitle tool work at 30 frames a second. Ours is 60.
- Its subtitles can recolour the spoken word but have no purple box (style B). The plain font in the picture is because Montserrat was not installed for that test.
- It includes HyperFrames as one of its two renderers, so its best part is what we already use.
- Worth keeping: `tools/analysis/video_analyzer.py` breaks a local video into scenes, pacing and words. Useful if Scott likes a creator's style and has the clip.

**Earshot, 2026-12-24.** Making sounds runs on the machine itself. Only its optional Gemini review would send anything out, and it needs a key we do not use. The optional listening part downloads about 1.1 GB and was not installed.
- It has real sword clash and sword swing sounds. A request for a stab into flesh gave the wrong sound, so read which sound it says it picked.
- Video 6 adds three clashes on blocks and two swings on strikes.

**Lemo Opuscar and VideoLingo, 2026-12-24.** Read the licence and readme only. Neither was run.

## Voices (added 2026-12-24)

| Voice engine | Licence | Status |
|---|---|---|
| [Qwen3-TTS](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign) | Apache 2.0, commercial use allowed | Tried. Makes a voice from a written description. Voices 1 to 6 on the picker |
| [Chatterbox](https://github.com/resemble-ai/chatterbox) | MIT, commercial use allowed. Adds a hidden "made by AI" mark that people should not hear | Tried. Copies a voice from a 10 second clip. Voices 7 to 12 |
| [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) | Apache 2.0, commercial use allowed | Tried. Fastest. Scott disliked the first set. Voices 13 and 14 |
| [Donated voices](https://huggingface.co/kyutai/tts-voices) | Only the `voice-donations` folder is CC0. Other folders there ban commercial use | Source clips for voices 8 to 12 |

Setup, no account needed:
```
python3 -m venv qv && qv/bin/pip install qwen-tts soundfile
uv venv --python 3.11 cv && uv pip install --python cv/bin/python chatterbox-tts "setuptools<81"
```
Each clip of about 9 seconds takes roughly 40 seconds to make on the cloud machine.
Scripts, clips and the donated source clips are in `gaming/shorts/source/voices/`.
To reuse one voice for every video, give Chatterbox the chosen clip. Tested on voice 1 with new text: 0.94 likeness, against 0.70 to 0.78 for the other clips compared.
Picker page: https://claude.ai/artifact/3mj9T35vhaCJgFvux5iGSs
