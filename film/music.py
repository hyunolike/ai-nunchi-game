"""영상 음악과 효과음을 직접 합성한다. 외부 음원을 쓰지 않는다.
사용: python film/music.py plan.json out.wav"""
import json, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile
SR = 48000
plan = json.load(open(sys.argv[1])); LEN = plan['length']; BEAT = 0.5
N = int((LEN + 0.5) * SR); rng = np.random.default_rng(3)
buses = {k: np.zeros((N, 2)) for k in ('music', 'low', 'drum', 'fx')}
def put(bus, at, x, vol=1, pan=0.0):
    i = int(at * SR)
    if i < 0: x = x[-i:]; i = 0
    if i >= N: return
    x = x[:N - i]; a = (pan + 1) * np.pi / 4
    buses[bus][i:i+len(x), 0] += x * vol * np.cos(a) * 1.414; buses[bus][i:i+len(x), 1] += x * vol * np.sin(a) * 1.414
def t_(s): return np.arange(int(s * SR)) / SR
def filt(x, kind, f): return sosfilt(butter(2, f, kind, fs=SR, output='sos'), x)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def marimba(m, vel=1):
    t = t_(0.9); f = hz(m); d = 5 + f / 160
    x = np.sin(2*np.pi*f*t) * np.exp(-t*d) + 0.32*np.sin(2*np.pi*f*3.93*t) * np.exp(-t*d*3.2) + 0.1*np.sin(2*np.pi*f*9.5*t) * np.exp(-t*60)
    x += filt(rng.standard_normal(len(t)), 'bandpass', [900, 3500]) * np.exp(-t*220) * 0.25
    return x * vel * np.minimum(1, t / 0.0015)
def pluck(m, s=1.1, bright=0.5):
    f = hz(m); p = int(SR / f); n = int(s * SR); buf = filt(rng.uniform(-1, 1, p + 64), 'lowpass', 2500 + 5000*bright)[64:]; buf -= buf.mean()
    out = np.empty(n); prev = 0.0
    for k in range(0, n, p):
        out[k:k+p] = buf[:min(p, n-k)]; buf = 0.4985 * (buf + np.roll(buf, 1))
    return out * np.exp(-t_(s)[:n] * 2.6) / (np.abs(out).max() + 1e-9)
def bass(m, s=0.45):
    t = t_(s); f = hz(m); x = np.sin(2*np.pi*f*t) + 0.35*np.sin(4*np.pi*f*t)*np.exp(-t*9) + 0.12*np.sin(6*np.pi*f*t)*np.exp(-t*16)
    return x * np.minimum(1, t/0.004) * np.exp(-t*3.4) * np.minimum(1, (s-t)/0.03)
def kick(): t = t_(0.28); return np.sin(2*np.pi*(52*t + 9*(1-np.exp(-t*34)))) * np.exp(-t*15)
def clap():
    t = t_(0.22); n = filt(rng.standard_normal(len(t)), 'bandpass', [900, 4200]); e = np.exp(-t*30)
    for d in (0.011, 0.022): e += np.where(t > d, np.exp(-(t-d)*90), 0) * 0.7
    return n * e * 0.5
def shaker(v): t = t_(0.07); return filt(rng.standard_normal(len(t)), 'highpass', 6500) * np.sin(np.pi*np.minimum(1, t/0.07))**1.5 * v
def whistle(m, s):
    t = t_(s); f = hz(m) * (1 + 0.006*np.sin(2*np.pi*5.6*t)*np.minimum(1, t/0.25)); ph = 2*np.pi*np.cumsum(f)/SR
    return (np.sin(ph) + 0.05*np.sin(2*ph) + 0.03*filt(rng.standard_normal(len(t)), 'bandpass', [1500, 5000])) * np.minimum(1, t/0.03) * np.minimum(1, (s-t)/0.06)

# A장조. 별 도장 소리(라 음에서 시작하는 다섯 음계)와 어울린다. 한 마디 2초.
CHORDS = [[57, 61, 64], [54, 57, 61], [50, 57, 62], [52, 56, 59]]; ROOT = [45, 42, 38, 40]
RIFF = [(0, 73), (0.75, 76), (1.5, 73), (2, 78), (2.5, 76), (3.5, 73)], [(0, 73), (0.75, 69), (1.5, 73), (2.5, 76), (3, 78)], [(0, 78), (0.75, 76), (1.5, 74), (2, 73), (3, 69), (3.5, 71)], [(0, 71), (0.75, 74), (1.5, 76), (2.5, 80), (3, 78), (3.5, 76)]
TUNE = [(0, 81, 1.4), (1.5, 85, .45), (2, 88, 1.9)], [(0, 85, .9), (1, 81, .9), (2, 78, 1.9)], [(0, 78, .9), (1, 81, .45), (1.5, 83, .45), (2, 85, 1.9)], [(0, 83, 1.4), (1.5, 80, .45), (2, 76, 1.9)]
def level(at):
    v = 0
    for s in plan['levels']:
        if at >= s[0] - 1e-6: v = s[1]
    return v
rests = plan.get('rests', [])
quiet = lambda at: any(a - 1e-6 <= at < b - 1e-6 for a, b in rests)
bars = int(np.ceil(plan['ending'] / 2))
for b in range(bars):
    c = (b - bars) % 4  # 마지막 마디가 늘 제자리 화음으로 이어지게 뒤에서부터 센다.
    for beat, m in RIFF[c]:
        at = b*2 + beat*BEAT
        if at < plan['ending'] and not quiet(at) and level(at) >= 1: put('music', at, marimba(m, 0.9 if beat % 1 == 0 else 0.7), 0.15, -0.28)
    for k in range(8):
        at = b*2 + k*BEAT/2*1.0*2/2
        if at >= plan['ending'] or quiet(at): continue
        L = level(at)
        if L >= 2 and k % 2 == 1:
            for j, m in enumerate(CHORDS[c]): put('music', at + j*0.007, pluck(m + 12, 0.5), 0.085, 0.32)
        if L >= 1 and k in (0, 3, 4, 7): put('low', at, bass(ROOT[c] if k != 7 else ROOT[(c+1) % 4] + (2 if c != 3 else 0)), 0.30 if k == 0 else 0.22)
        if L >= 2 and k in (0, 4): put('drum', at, kick(), 0.42)
        if L >= 2 and k in (2, 6): put('drum', at, clap(), 0.13, 0.08)
        if L >= 1: put('drum', at, shaker(0.05 if k % 2 else 0.028), 1, 0.4)
        if L >= 2: put('drum', at + 0.125*1.08, shaker(0.02), 1, 0.4)
    for beat, m, s in TUNE[c]:
        at = b*2 + beat*BEAT
        if at < plan['ending'] and level(at) >= 3 and not quiet(at): put('music', at, whistle(m, s*BEAT), 0.05, -0.08)
# 끝맺음
e = plan['ending']
for j, m in enumerate([57, 61, 64, 69, 73]): put('music', e + j*0.03, pluck(m, 2.4), 0.13, -0.3 + j*0.15)
for j, m in enumerate([81, 85, 88]): put('music', e + j*0.03, marimba(m), 0.14, 0.1)
put('low', e, bass(33, 1.6), 0.4); put('drum', e, kick(), 0.4)

# 게임이 실제로 낸 소리를 같은 음으로 다시 만든다.
def tone(e):
    s = max(0.03, e['length']); t = t_(s + 0.02); r = np.log(e.get('to', e['hz']) / e['hz'])
    p = 2*np.pi*e['hz'] * (t if abs(r) < 1e-6 else s/r * (np.exp(r*t/s) - 1))  # 음이 미끄러지는 소리도 게임처럼 만든다.
    x = np.sin(p) if e['type'] == 'sine' else (np.sin(p) - np.sin(3*p)/9 + np.sin(5*p)/25) if e['type'] == 'triangle' else sum(np.sin(k*p)/k for k in range(1, 9))*0.6
    v = e['volume']; return x * v * np.maximum(0.001/v, 1) ** 0 * (0.001/v) ** (t/s) * np.minimum(1, t/0.002)
def rip(s, v=0.28):
    t = t_(s); g = np.repeat(rng.uniform(0.25, 1, len(t)//220 + 1), 220)[:len(t)]
    return filt(rng.uniform(-1, 1, len(t)), 'highpass', 1500) * g * (1 - t/s) * v
def swish(s=0.28, v=0.1):
    t = t_(s); return filt(rng.standard_normal(len(t)), 'bandpass', [500, 3200]) * np.sin(np.pi*t/s)**2 * v
def tap_(): t = t_(0.06); return (np.sin(2*np.pi*(1500*t - 6000*t*t)) * np.exp(-t*85)) * 0.2
def pop(m): t = t_(0.14); return np.sin(2*np.pi*(hz(m)*t + 1.2*(1-np.exp(-t*40)))) * np.exp(-t*26) * 0.2
def clip(e):
    """scripts/sounds.py가 만든 게임 효과음. 게임처럼 음 높이만 바꾼다."""
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f"public/sfx/{e['name']}.mp3", '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, 'f4').astype(float); return np.interp(np.arange(0, len(x) - 1, e['rate']), np.arange(len(x)), x) * 0.55
def wav(e):
    x = wavfile.read(e['file'])[1].astype(float); f = int(0.25 * SR); x[-f:] *= np.linspace(1, 0, f); return x
for x in plan['fx']:
    k = x['kind']; pan = x.get('pan', 0.25)
    y = wav(x) if k == 'wav' else tone(x) if k == 'tone' else clip(x) if k == 'sfx' else rip(x['length']) if k == 'rip' else swish(x.get('length', 0.28)) if k == 'swish' else tap_() if k == 'tap' else pop(x.get('m', 81))
    put('fx', x['at'], y, x.get('gain', 1) * (0.8 if k in ('tone', 'rip') else 1), pan)

# 작은 방의 울림
ir_t = t_(0.55); ir = np.stack([filt(rng.standard_normal(len(ir_t)), 'bandpass', [300, 6000]) * np.exp(-ir_t*11) for _ in (0, 1)], 1); ir /= np.sqrt((ir**2).sum(0))
wet = lambda b, a: buses[b] + a * np.stack([fftconvolve(buses[b][:, c], ir[:, c])[:N] for c in (0, 1)], 1)
music = wet('music', 0.22) + buses['low'] + wet('drum', 0.08); fx = wet('fx', 0.16)
# 효과음이 크면 음악이 살짝 비켜 준다.
env = np.abs(fx).max(1); w = int(0.12*SR); env = np.convolve(env, np.ones(w)/w, 'same'); duck = 1 - np.clip(env*2.2, 0, 0.4)
mix = music * duck[:, None] + fx
fade = np.ones(N); k = int(LEN*SR); f = int(0.6*SR); fade[k-f:k] = np.linspace(1, 0, f)**1.5; fade[k:] = 0
for name, x in (('mix', mix), ('fx', fx)):
    y = np.tanh(x * 1.25)[:k] * fade[:k, None]
    if name == 'mix': peak = np.abs(y).max()
    wavfile.write(sys.argv[2] if name == 'mix' else sys.argv[2].replace('.wav', '-fx.wav'), SR, (y / peak * 0.8 * 32767).astype(np.int16))
print('길이', LEN, '최고', round(float(peak), 3))
