"""Cut generated voice recordings into phrase clips.

Reads voices/import.json: { "<lang>": { "url": "<mp3>", "cuts": { "<phrase key>": [start, end] } } }
Downloads each recording, cuts one MP3 per phrase into public/audio/<lang>/ and writes manifest.json.
Run by .github/workflows/import-voices.yml.
"""
import json, pathlib, subprocess, urllib.request

LANGS = {'en', 'pcm', 'ig', 'yo', 'ha'}
spec = json.loads(pathlib.Path('voices/import.json').read_text())
for lang, item in spec.items():
    if lang not in LANGS:
        raise SystemExit(f'Unknown language: {lang}')
    src = pathlib.Path(f'/tmp/{lang}.mp3')
    urllib.request.urlretrieve(item['url'], src)
    out = pathlib.Path('public/audio') / lang
    for old in out.glob('*.mp3'):
        old.unlink()
    out.mkdir(parents=True, exist_ok=True)
    clips = {}
    for key, (start, end) in item['cuts'].items():
        if not key.replace('_', '').replace('@', '', 1).isalnum():
            raise SystemExit(f'Bad key: {key}')
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-ss', str(start), '-to', str(end), '-i', str(src),
                        '-ac', '1', '-b:a', '48k', str(out / f"{key.replace('@', '-')}.mp3")], check=True)
        clips[key] = f"{key.replace('@', '-')}.mp3"
    (out / 'manifest.json').write_text(json.dumps({'clips': clips, 'captions': {}}, indent=1) + '\n')
    print(f'{lang}: {len(clips)} clips')
