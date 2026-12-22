#!/bin/bash
# make2.sh <narration name> <module> <link text>  -> /home/user/reel/<name>.mp4
set -e
N=$1; M=$2; L=$3; cd "$(dirname "$0")"; mkdir -p $N; cp $(git rev-parse --show-toplevel)/reelmap-out/$N.* $N/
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
export REEL_LINK="$L"
python common.py $M $N/timing.json $N/events.json --events $N/events.json 2>&1 | grep -v Fontconfig || true
python sound2.py $N/events.json $N/voice.wav $N/mix.wav
for p in "0 20" "20 40" "40 70"; do set -- $p; python common.py $M $N/timing.json $N/p$1.mp4 --voice $N/voice.wav --from $1 --to $2 > $N/log$1.txt 2>&1 & done; wait
printf "file p0.mp4\nfile p20.mp4\nfile p40.mp4\n" > $N/parts.txt
ffmpeg -loglevel error -y -f concat -safe 0 -i $N/parts.txt -i $N/mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart $N.mp4
echo done $N
