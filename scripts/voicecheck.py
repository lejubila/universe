# Listens to the Italian narration with a speech recogniser (faster-whisper, MIT) and compares what it hears with the text: python scripts/voicecheck.py <limit> [part/parts | keys,with,commas] prints the readings less like it than the limit (0 to 1), to be heard, or removed and made again with another SEED by voice.py. Names and unusual words lower the figure even when they are read well.
import difflib, json, os, re, sys
os.environ['PRINT'] = '1'; here = os.path.dirname(os.path.abspath(__file__)) + '/../'; limit = float(sys.argv[1]); some = sys.argv[2] if len(sys.argv) > 2 else '0/1'; part, parts = map(int, some.split('/')) if '/' in some else (0, 1); some = [] if '/' in some else some.split(',')
code = open(here + 'scripts/voice.py').read(); ns = {'__file__': here + 'scripts/voice.py'}; sys.argv = ['', 'it']; exec(code[:code.index("def sounds")], ns); L, spell = ns['L'], ns['spell']
import numpy as np, soundfile as sf
from faster_whisper import WhisperModel
def load(f): a, r = sf.read(f, dtype='float32'); a = np.convolve(a, np.hanning(5) / np.hanning(5).sum(), 'same') if r > 16000 else a; return np.interp(np.arange(0, len(a) / r, 1 / 16000), np.arange(len(a)) / r, a).astype(np.float32)
w = WhisperModel('small', device='cpu', compute_type='int8', cpu_threads=int(os.environ.get('OMP_NUM_THREADS', 2))); seen = here + 'raw/voice/heard.json'; H = {}
plain = lambda s: re.sub(r'[^a-zàèéìòù]', '', spell(s, 'it').lower().replace('à', 'a').replace('è', 'e').replace('é', 'e').replace('ì', 'i').replace('ò', 'o').replace('ù', 'u'))
for k in some or sorted(k for k in L if L[k]['g'] == 'it')[part::parts]:
    f = here + 'public/voice/' + k + '.mp3'
    if not os.path.exists(f): continue
    h = ' '.join(s.text for s in w.transcribe(load(f), language=L[k]['g'], beam_size=1)[0]).strip(); t = L[k]['name'] + '. ' + L[k]['text']; r = difflib.SequenceMatcher(None, plain(t), plain(h), autojunk=False).ratio(); H[k] = [round(r, 3), h]
    if r < limit: print(k, round(r, 3), '\n  text ', t, '\n  heard', h, flush=True)
    json.dump(H, open(seen + ('x' if some else str(part)), 'w'), ensure_ascii=False)
print('heard', len(H), 'below the limit', sum(v[0] < limit for v in H.values()), 'median', sorted(v[0] for v in H.values())[len(H) // 2] if H else 0)
