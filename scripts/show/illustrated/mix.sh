#!/bin/bash
# mix.sh <workdir> <out.mp4> [music_gain]   voice + ducked music + effects -> loudness -14 LUFS, joined to the rendered parts
set -e
D=$1; OUT=$2; MG=${3:-0.55}
cd $D
ls parts/part*.mp4 | sort -V | sed "s/^/file '/;s/$/'/" > parts.txt
ffmpeg -y -loglevel error -f concat -safe 0 -i parts.txt -c copy video.mp4
ffmpeg -y -loglevel error -i full.voice.wav -i music.wav -i sfx.wav -filter_complex \
 "[0:a]aresample=48000,aformat=channel_layouts=stereo,asplit=2[v][vk];[1:a]volume=$MG[m];[m][vk]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=400[md];[v][md][2:a]amix=inputs=3:normalize=0:duration=longest,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[a]" \
 -map "[a]" -c:a pcm_s16le mix.wav
ffmpeg -y -loglevel error -i video.mp4 -i mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart "$OUT"
ffmpeg -hide_banner -i "$OUT" -af ebur128 -f null - 2>&1 | grep -E "^\s+I:" | tail -1
