"""Assemble the demo video from captured frames, narration and captions.

    python3 tools/video/assemble.py CAPTURE_DIR TTS_DIR OUT.mp4

Frames keep their real screencast timing (converted to constant 30 fps). Each scene's narration starts
AUDIO_DELAY seconds after the scene cut; captions use the same timing and are written as OUT.srt and
embedded as a soft subtitle track. Captions are also burned into the picture by the director page.
"""
import json, subprocess, sys
from pathlib import Path

cap, tts, out = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
AUDIO_DELAY = 0.5
frames = json.loads((cap / 'frames.json').read_text())
timeline = json.loads((cap / 'timeline.json').read_text())
t0 = frames[0]['t']
end = timeline[-1]['start'] + timeline[-1]['length']
total = end - t0

with open(cap / 'frames.txt', 'w') as f:
    for a, b in zip(frames, frames[1:] + [{'t': end}]):
        f.write(f"file 'frames/{a['name']}'\nduration {max(b['t'] - a['t'], 0.001):.4f}\n")
    f.write(f"file 'frames/{frames[-1]['name']}'\n")

def stamp(s):
    ms = int(round(s * 1000)); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s, ms = divmod(ms, 1000)
    return f'{h:02}:{m:02}:{s:02},{ms:03}'

cues = []
for scene in timeline:
    base = scene['start'] - t0
    for at, text, until in scene['captions']:
        cues.append((base + at, base + until + 0.25, text))
srt = out.with_suffix('.srt')
srt.write_text(''.join(f'{i}\n{stamp(a)} --> {stamp(min(b, cues[i][0] if i < len(cues) else b))}\n{t}\n\n'
                       for i, (a, b, t) in enumerate(cues, 1)))

inputs, chains = [], []
for i, scene in enumerate(timeline):
    inputs += ['-i', str(tts / f"{scene['id']}.aiff")]
    ms = int((scene['start'] - t0 + AUDIO_DELAY) * 1000)
    chains.append(f'[{i + 1}:a]aresample=48000,adelay={ms}|{ms}[a{i}]')
mix = ';'.join(chains) + ';' + ''.join(f'[a{i}]' for i in range(len(timeline))) + \
      f'amix=inputs={len(timeline)}:normalize=0:duration=longest,apad,atrim=0:{total:.3f},loudnorm=I=-16:TP=-1.5:LRA=11[aout]'

subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', str(cap / 'frames.txt'), *inputs,
                '-i', str(srt), '-filter_complex', mix, '-map', '0:v', '-map', '[aout]', '-map', f'{len(timeline) + 1}:s',
                '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-profile:v', 'high',
                '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-c:s', 'mov_text', '-metadata:s:s:0', 'language=eng',
                '-t', f'{total:.3f}', '-movflags', '+faststart', str(out)], check=True)
print(f'{out}: {total:.1f} s, {len(cues)} captions')
