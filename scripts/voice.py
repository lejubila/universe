# Reads the guided tours, the missions and the films of births and ends aloud, once: public/voice/<key>.mp3 and src/data/voice.json (seconds of each), from raw/voice/voice.json (scripts/voice.mjs). Title first, then the text. Only new or changed texts are recorded.
#   python scripts/voice.py it <folder> [part/parts]   Italian: Pocket TTS by Kyutai (CC BY 4.0), voice "giovanni" (Mozilla Common Voice, CC0). Needs pocket-tts, num2words, soundfile; folder is not used. What is heard is checked by voicecheck.py.
#   python scripts/voice.py en <folder> [part/parts]   English: Kokoro-82M (Apache 2.0), voice am_michael. Needs kokoro-onnx, soundfile, and kokoro.onnx and voices.bin in the folder
#   python scripts/voice.py end                        removes the recordings no longer used and writes the seconds
# PRINT=1 shows what is given to the reader only. SEED=n: another reading of the Italian texts.
import json, os, re, sys
here = os.path.dirname(os.path.abspath(__file__)) + '/../'; what = sys.argv[1]; src = sys.argv[2] if len(sys.argv) > 2 else ''; part, parts = map(int, (sys.argv[3] if len(sys.argv) > 3 else '0/1').split('/'))
L = json.load(open(here + 'raw/voice/voice.json')); out = here + 'public/voice/'
# how signs and abbreviations are said
SAY = {'it': [(r'\bgeyser\b', 'gheiser'), (r'MPG/ESO 2\.2 m', 'Osservatorio europeo australe'), (r'\bV404\b', 'vi quattro zero quattro'), (r'K2-(\d+) b', r'cappa due \1 bi'), (r'WASP-76 b', 'Uòsp 76 bi'), (r'KELT-9 b', 'Chelt 9 bi'), (r'LHS 1140 b', 'elle acca esse 1140 bi'), (r'TRAPPIST-1 e\b', 'Trappist 1 e,'), (r'TRAPPIST-1', 'Trappist 1'), (r'Pegasi b\b', 'Pegasi bi'), (r'Proxima b\b', 'Proxima bi'), (r'Chasma', 'Casma'), (r'Michel Mayor e Didier Queloz', 'Miscèl Maiòr e Didié Chelò'), (r'Le Verrier', 'Le Verié'), (r'[«»“”]', ''), (r'(\d)\.(?=\d{3})', r'\1'), (r'km/h', 'chilometri orari'), (r'km/s', 'chilometri al secondo'), (r'°C', ' gradi'), (r'\b1°', 'primo'), (r'(\d+):0?(\d+)', r'\1 e \2'), (r'\bkm\b', 'chilometri'), (r'\bkg\b', 'chili'), (r'\bcm\b', 'centimetri'), (r'%', ' per cento'), (r'10-15', 'da dieci a quindici'), (r'Artemis II', 'Artemis due'), (r'1998 KY26', '1998 cappa ipsilon 26'), (r'\bAMS\b', 'a emme esse'), (r'\bL2\b', 'elle due'), (r'(Canadarm|Hayabusa)2', r'\1 due'), (r'HDE 226868', 'acca di e, 22 68 68'), (r'MoM-z14', 'Mom zeta 14'), (r'\bVY\b', 'Vu Ipsilon'), (r'\bTON\b', 'Ton'), (r'\bBH1\b', 'bi acca uno'), (r'\bX-1\b', 'ics uno'), (r'\b67P\b', '67 pi'), (r'\bM87\b', 'Emme 87'), (r'\bA\*', 'A star'), (r'\*', ' star'), (r'TMA-15M', 'ti emme a 15 emme'), (r'OSIRIS-REx', 'Osiris Rex'), (r'OSIRIS-APEX', 'Osiris Apex'), (r'\b(MESSENGER|JUICE|NASA|ALMA|NEAR)\b', lambda m: m[0].capitalize()), (r'Terra-Sole', 'Terra Sole'), (r'\((.*?)\)', r', \1,'), (r'’', "'")],
       'en': [(r'MPG/ESO 2\.2 m', 'European Southern Observatory'), (r'\bV404\b', 'V four oh four'), (r'K2-(\d+) b', r'K two, \1 b'), (r'LHS 1140 b', 'L H S eleven forty b'), (r'WASP-76 b', 'Wasp seventy-six b'), (r'KELT-9 b', 'Kelt nine b'), (r'TRAPPIST-1', 'Trappist one'), (r'[“”]', ''), (r'Canadarm2', 'Canadarm two'), (r'KY26', 'K Y 26'), (r'-APEX', ' Apex'), (r'km/h', 'kilometres per hour'), (r'km/s', 'kilometres per second'), (r'\b1054\b', 'ten fifty-four'), (r'\bkg\b', 'kilograms'), (r'°C', ' degrees Celsius'), (r'(\d+):0(\d)', r'\1 oh \2'), (r'(\d+):(\d\d)', r'\1 \2'), (r'Artemis II', 'Artemis two'), (r'\bL2\b', 'L two'), (r'Hayabusa2', 'Hayabusa two'), (r'\bAMS\b', 'A M S'), (r'\bkm\b', 'kilometres'), (r'\bcm\b', 'centimetres'), (r'(\d)-(\d)', r'\1 to \2'), (r'\b1610\b', 'sixteen ten'), (r'\*', ' star'), (r'HDE 226868', 'H D E, 22 68 68'), (r'MoM-z14', 'mom Z fourteen'), (r'\bVY\b', 'V Y')]}
# English words the reader gets wrong, as sounds
WORD = {'Swigert': 'swˈaɪɡɚt', 'Tianhe': 'tjˈɛnhə', 'Xuzhe': 'ʃˌuːdʒˈʌ', 'Koch': 'kˈʊk', 'Eurybates': 'jʊɹˈɪbətiːz', 'Polymele': 'pˌɑːlɪmˈiːli', 'Ryugu': 'ɹiˈuːɡuː', 'Io': 'ˈaɪoʊ', 'Shkaplerov': 'ʃkˈæplɚɹˌɔːf', 'Shenzhou': 'ʃˌʌndʒˈoʊ', 'Tianzhou': 'tjˌɛndʒˈoʊ', 'Cai': 'tsˈaɪ', 'Haisheng': 'hˌaɪʃˈɛŋ', 'Soyuz': 'sˈɔɪjuːz', 'Torifune': 'tˌoʊɹɪfˈuːneɪ', 'Tanegashima': 'tˌɑːnəɡˈɑːʃɪmə', 'Yaping': 'jˌɑːpˈɪŋ', 'Wang': 'wˈɑːŋ', 'Yangzhu': 'jˌɑːŋdʒˈuː', 'Prichal': 'pɹitʃˈɑːl', 'Behnken': 'bˈɛŋkən', 'Harrison': 'hˈæɹɪsən', 'Mauro': 'mˈaʊɹoʊ', 'Zvezda': 'zvɛzdˈɑː', 'Schweickart': 'ʃwˈaɪkɚt', 'Pensacola': 'pˌɛnsəkˈoʊlə', 'Mengtian': 'mˌʌŋtjˈɛn', 'Dinkinesh': 'dˈɪŋkɪnˌɛʃ', 'Kuiper': 'kˈaɪpɚ', 'Zhu': 'dʒˈuː', 'Liu': 'ljˈuː', 'Nie': 'njˈɛ', 'Worden': 'wˈɔːɹdən', 'Turin': 'tˈʊɹɪn', 'Philae': 'fˈiːleɪ', 'Dubhe': 'dˈʌbi', 'Ophiuchus': 'ˌɑːfiˈuːkəs', 'Alnilam': 'ælnˈaɪlæm', 'Valles': 'vˈælɪs', 'Marineris': 'mˌæɹɪnˈɛɹɪs'}
def spell(s, g):
    for a, b in SAY[g]: s = re.sub(a, b, s)
    if g == 'it':
        from num2words import num2words as n
        s = re.sub(r'(\d+),(\d+)', lambda m: n(int(m[1]), lang='it') + ' virgola ' + 'zero ' * (len(m[2]) - len(m[2].lstrip('0'))) + n(int(m[2]), lang='it'), s); s = re.sub(r'\d+', lambda m: n(int(m[0]), lang='it'), s); s = re.sub(r'(?<=[,;:]) ?,', '', re.sub(r' +([,.;:])', r'\1', s))
    s = re.sub(r'\s+', ' ', s).strip(); return s[0].upper() + s[1:]
def sounds(s):
    own = []
    def keep(m):
        w = m.group(0); p = WORD.get(w); p = WORD[w[:-2]] + 'z' if w.endswith('’s') and w[:-2] in WORD else p
        if p is None: return w
        own.append(p); return f' QZ{len(own) - 1}Q '
    s = re.sub(r"[A-Za-zÀ-ÿ]+(?:’s)?", keep, s); o = ''
    for x in re.split(r'( ?QZ\d+Q ?)', s):
        m = re.fullmatch(r' ?QZ(\d+)Q ?', x)
        if m: o += own[int(m[1])]; continue
        if not x.strip(): o += x; continue
        if not re.search(r'\w', x): o += {'’': '', '(': ' (', ')': ')'}.get(x.strip(), x.replace('’', '')); continue
        lead, tail = re.match(r'[\s’:;,.!?…()“”-]*', x)[0], re.search(r'[\s’:;,.!?…()“”-]*$', x)[0]; p = t.phonemize(x[len(lead):len(x) - len(tail)] if tail else x[len(lead):], 'en-us'); o += lead.replace('’', '') + p + tail.replace('’', '')
    return re.sub(r'\s+', ' ', o).strip()
if os.environ.get('PRINT'):
    for x in L.values():
        if x['g'] == what: print(spell(x['name'] + '.', what), '|', spell(x['text'], what))
    sys.exit()
import soundfile as sf
if what == 'end':
    for f in os.listdir(out):
        if f[:-4] not in L: os.remove(out + f)
    D = {k: round(sf.info(out + k + '.mp3').duration, 1) for k in sorted(L) if os.path.exists(out + k + '.mp3')}; json.dump({n: {k: d for k, d in D.items() if n[:-1] in L[k]} for n in ('tours', 'missions', 'films')}, open(here + 'src/data/voice.json', 'w'), separators=(',', ':')); print(len(D), 'of', len(L), 'recorded,', round(sum(D.values()) / 60, 1), 'minutes,', round(sum(os.path.getsize(out + k + '.mp3') for k in D) / 1e6, 2), 'MB'); sys.exit()
import numpy as np
if what == 'it':
    import torch, zlib
    from pocket_tts import TTSModel
    torch.set_num_threads(int(os.environ.get('OMP_NUM_THREADS', 2))); m = TTSModel.load_model(language='italian_24l'); who = m.get_state_for_audio_prompt('giovanni')
    def read(s, key): torch.manual_seed(zlib.crc32((key + s[:9]).encode()) % 99991 + int(os.environ.get('SEED', 0))); return m.generate_audio(who, spell(s, 'it')).numpy().astype(np.float32), m.sample_rate
else:
    from kokoro_onnx import Kokoro
    from kokoro_onnx.tokenizer import Tokenizer
    t = Tokenizer(); k = Kokoro(src + '/kokoro.onnx', src + '/voices.bin')
    def read(s, key): return k.create(sounds(spell(s, 'en')), voice='am_michael', speed=.97, lang='en-us', is_phonemes=True)
def trim(a): i = np.where(abs(a) > .01)[0]; return a[max(0, i[0] - 600):i[-1] + 2000]
for key in sorted(k for k in L if L[k]['g'] == what)[part::parts]:
    f = out + key + '.mp3'; x = L[key]
    if os.path.exists(f): continue
    n = x['name']; (a, r), (b, r) = read(n if n[-1] in '.!?…' else n + '.', key), read(x['text'], key); a = np.concatenate([trim(a), np.zeros(int(.55 * r), np.float32), trim(b), np.zeros(int(.15 * r), np.float32)])
    sf.write(f + '.part', a / abs(a).max() * .85, r, format='MP3', bitrate_mode='VARIABLE', compression_level=.72 if 'tour' in x else .9); os.rename(f + '.part', f); print(key, round(len(a) / r, 1), flush=True)
