"""Narration audio for the demo videos.

Uses Deepgram Aura 2 (a natural male voice) when DEEPGRAM_API_KEY is set, in the environment or in a `.env` file
one level above the repository (kept out of git). Falls back to macOS `say` otherwise. The key is never printed.
Only the narration text, which is public (tools/video/script*.json), is sent to the service.
"""
import json, os, subprocess, urllib.request
from pathlib import Path

VOICE = os.environ.get('DEEPGRAM_VOICE', 'aura-2-orion-en')

def _key():
    if os.environ.get('DEEPGRAM_API_KEY'):
        return os.environ['DEEPGRAM_API_KEY']
    env = Path(__file__).resolve().parents[3] / '.env'
    if env.exists():
        for line in env.read_text().splitlines():
            if line.startswith('DEEPGRAM_API_KEY='):
                return line.split('=', 1)[1].strip().strip('"\'')
    return None

def speak(text: str, out_aiff: str, say_voice: str = 'Samantha', say_rate: int = 178) -> str:
    key = _key()
    if key:
        req = urllib.request.Request(
            f'https://api.deepgram.com/v1/speak?model={VOICE}&encoding=linear16&sample_rate=24000&container=wav',
            data=json.dumps({'text': text}).encode(), method='POST',
            headers={'Authorization': f'Token {key}', 'Content-Type': 'application/json'})
        wav = Path(out_aiff).with_suffix('.wav')
        with urllib.request.urlopen(req, timeout=60) as r:
            wav.write_bytes(r.read())
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', str(wav), '-ar', '44100', '-ac', '1', '-c:a', 'pcm_s16be', out_aiff], check=True)
        wav.unlink()
        return f'deepgram:{VOICE}'
    subprocess.run(['say', '-v', say_voice, '-r', str(say_rate), '-o', out_aiff, text], check=True)
    return f'say:{say_voice}'
