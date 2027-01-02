#!/bin/bash
set -euo pipefail
dest="$(cd "$(dirname "$0")/../.." && pwd)/public/music"
work=$(mktemp -d)
cd "$work"
mkdir -p "$dest"

cat > day.plan <<'EOF'
caption: A mellow and introspective instrumental piece with a lo-fi hip-hop feel. The track is built around a clean electric guitar playing jazzy chords and melodic fills over a steady, relaxed drum machine beat and a smooth bassline. A second acoustic guitar adds rhythmic texture, while subtle atmospheric pads provide depth to the background. The arrangement evolves through various sections, including brief breakdowns where the drums drop out for reflective moments featuring just guitars and ambient textures before returning to its gentle groove.
bpm: 77
keyscale: A major
timesignature: 4
duration: 140
language: unknown
EOF
cat > closing.plan <<'EOF'
caption: A gentle and introspective instrumental piece led by a soft, felt-like piano playing delicate arpeggios and thoughtful chord progressions with a generous amount of reverb, creating a spacious and dreamy atmosphere. The composition begins with sparse, questioning notes that gradually build into more complex melodic phrases. Around the midpoint, subtle synth pads or string layers enter underneath the piano, adding harmonic depth and emotional weight to the arrangement. The mood is consistently melancholic, pensive, and cinematic, flowing seamlessly until it resolves back to its initial simple motif before fading out completely.
bpm: 62
keyscale: B♭ major
timesignature: 4
duration: 140
language: unknown
EOF

acemusic run "calm lo-fi hip hop, warm nylon guitar and soft electric piano, light dusty drums, sunny late afternoon, relaxed, 76 BPM, instrumental" \
  --plan day.plan --duration 140 --seed 11 --abc --score-output day.abc -o day.flac
acemusic run "slow lo-fi, solo felt piano, soft vinyl crackle, no drums, tired but content, end of the night, 64 BPM, instrumental" \
  --plan closing.plan --duration 140 --seed 14 -o closing.flac
acemusic run "warm nostalgic lo-fi, the same gentle melody on nylon guitar and felt piano with soft strings, mellow upright bass, brushed drums, golden evening glow, content and celebratory, 76 BPM, instrumental" \
  --score day.abc --duration 140 --seed 11 -o warm.flac

loop_seamlessly() {
  local name=$1 bpm=$2 bars=$3 intro_bars=2
  local bar start head end tail
  bar=$(echo "scale=6; 240/$bpm" | bc)
  start=$(echo "scale=6; $intro_bars*$bar" | bc)
  head=$(echo "scale=6; $start+$bar" | bc)
  end=$(echo "scale=6; $start+$bars*$bar" | bc)
  tail=$(echo "scale=6; $end+$bar" | bc)
  ffmpeg -y -v error -i "$name.flac" -filter_complex "
    [0:a]atrim=$end:$tail,asetpts=N/SR/TB[t];
    [0:a]atrim=$start:$head,asetpts=N/SR/TB[h];
    [t][h]acrossfade=d=$bar:c1=qsin:c2=qsin[x];
    [0:a]atrim=$head:$end,asetpts=N/SR/TB[b];
    [x][b]concat=n=2:v=0:a=1,loudnorm=I=-18:TP=-2:LRA=11[o]
  " -map "[o]" -ar 44100 -b:a 128k "$dest/$name.mp3"
}
loop_seamlessly day 77 38
loop_seamlessly closing 62 31
loop_seamlessly warm 77 38
