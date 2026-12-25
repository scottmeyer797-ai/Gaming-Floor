#!/bin/bash
# Adds Earshot sword sounds to the voice version, video untouched. Args: input.mp4 output.mp4 (run beside clash_1-3.wav, swing_1-2.wav)
# Blocks land at 15.23, 20.13, 30.00 s; swings at 17.40, 22.00 s. Delays are minus each sound's own peak offset (0.07 / 0.06 s).
ffmpeg -v error -y -i "$1" -i clash_1.wav -i clash_2.wav -i clash_3.wav -i swing_1.wav -i swing_2.wav -filter_complex "
[1:a]aresample=48000,aformat=channel_layouts=stereo,volume=0dB,adelay=15160:all=1[a];
[2:a]aresample=48000,aformat=channel_layouts=stereo,volume=0dB,adelay=20060:all=1[b];
[3:a]aresample=48000,aformat=channel_layouts=stereo,volume=0dB,adelay=29930:all=1[c];
[4:a]aresample=48000,aformat=channel_layouts=stereo,volume=-5dB,adelay=17340:all=1[d];
[5:a]aresample=48000,aformat=channel_layouts=stereo,volume=-5dB,adelay=21940:all=1[e];
[0:a][a][b][c][d][e]amix=6:normalize=0:duration=first,alimiter=limit=0.84:level=0[o]" \
-map 0:v -map "[o]" -c:v copy -c:a aac -b:a 256k -movflags +faststart "$2"
