#!/bin/bash
# finish.sh <slug>: render the film in 4 parts, then the music, the effects and the mix -> out/<slug>/<slug>.mp4
set -e
cd "$(dirname "$0")"; S=$1; O=out/$S; mkdir -p $O
python3 course.py $S plan
for k in 0 1 2 3; do python3 course.py $S film $k 4 > $O/log$k.txt 2>&1 & done; wait
printf "file 'part%d.mp4'\n" 0 1 2 3 > $O/parts.txt
ffmpeg -y -loglevel error -f concat -safe 0 -i $O/parts.txt -c copy $O/picture.mp4
cp voice/$S.timing.json $O/timing.json
python3 sfx_course.py $O
python3 music_course.py $O/timing.json $O/music.wav
ffmpeg -y -loglevel error -i $O/picture.mp4 -i voice/$S.voice.wav -i $O/music.wav -i $O/sfx.wav -filter_complex "[1:a]aresample=48000,pan=stereo|c0=0.8*c0|c1=0.8*c0,asplit=2[v][key];[2:a]aresample=48000,volume=1.15[m];[m][key]sidechaincompress=threshold=0.025:ratio=3:attack=60:release=700:makeup=1[bed];[3:a]aresample=48000,volume=0.8[fx];[v][bed][fx]amix=inputs=3:normalize=0:duration=first,loudnorm=I=-14:TP=-1.5:LRA=11,alimiter=limit=0.95[a]" -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k -ar 48000 -movflags +faststart $O/$S.mp4
for t in $(python3 -c "import json;d=json.load(open('$O/timing.json'))['duration'];print(' '.join(str(round(x,1)) for x in [i*d/24 for i in range(1,24)]))"); do ffmpeg -y -loglevel error -ss $t -i $O/$S.mp4 -frames:v 1 -vf scale=480:270 $O/f$(printf %06.1f $t).jpg; done
echo done $S
