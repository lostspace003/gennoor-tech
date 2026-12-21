#!/bin/bash
# make.sh <name> <link text>   -> /home/user/reel/<name>.mp4
set -e
N=$1; L=$2; cd /home/user/reel; mkdir -p $N; cp /home/user/gennoor-tech/reelmap-out/$N.* $N/
python3 - $N <<'PY'
import json,sys
K=1.07; n=sys.argv[1]
d=json.load(open(f'{n}/{n}.timing.json'))
for l in d['lines']:
    l['start']=round(l['start']/K,3); l['end']=round(l['end']/K,3)
    for w in l['words']: w['start']=round(w['start']/K,3); w['end']=round(w['end']/K,3)
d['duration']=round(d['lines'][-1]['end']+1.9,3)
json.dump(d,open(f'{n}/timing.json','w'),indent=1); print(n, d['duration'])
PY
ffmpeg -loglevel error -y -i $N/$N.voice.wav -af atempo=1.07 $N/voice.wav
/home/user/vr/bin/python sound.py $N/timing.json $N/voice.wav $N/mix.wav 2>&1 | grep -v Fontconfig
for p in "0 20" "20 40" "40 64"; do set -- $p; REEL_LINK="$L" /home/user/vr/bin/python render.py $N/timing.json $N/p$1.mp4 --voice $N/voice.wav --from $1 --to $2 > $N/log$1.txt 2>&1 & done; wait
printf "file p0.mp4\nfile p20.mp4\nfile p40.mp4\n" > $N/parts.txt
ffmpeg -loglevel error -y -f concat -safe 0 -i $N/parts.txt -i $N/mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart $N.mp4
echo done $N
