#!/bin/bash
# Builds the Rattle film: picture in 4 parts at once, the sound mix, then one MP4 at -14 LUFS.
#   make.sh <work-dir> <out.mp4>
set -e
HERE=$(cd "$(dirname "$0")" && pwd); WORK=$1; OUT=$2; PY=${PY:-/home/user/vr/bin/python}
mkdir -p "$WORK/parts"
for p in 0 1 2 3; do "$PY" "$HERE/film.py" render "$WORK/parts/p$p.mp4" $p 4 > "$WORK/parts/p$p.log" 2>&1 & done
"$PY" "$HERE/sound.py" "$WORK/voice/voice.wav" "$WORK/mix.wav"
wait
printf "file '%s'\n" "$WORK"/parts/p0.mp4 "$WORK"/parts/p1.mp4 "$WORK"/parts/p2.mp4 "$WORK"/parts/p3.mp4 > "$WORK/parts/list.txt"
ffmpeg -y -loglevel error -f concat -safe 0 -i "$WORK/parts/list.txt" -c copy "$WORK/picture.mp4"
ffmpeg -y -loglevel error -i "$WORK/picture.mp4" -i "$WORK/mix.wav" -map 0:v -map 1:a -c:v copy \
  -af "loudnorm=I=-14:TP=-1.5:LRA=11" -c:a aac -b:a 192k -ar 48000 -shortest -movflags +faststart "$OUT"
echo "made $OUT"
