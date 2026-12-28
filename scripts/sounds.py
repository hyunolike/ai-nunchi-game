"""게임 효과음을 만든다. 외부 음원을 쓰지 않는다.
uv run --with numpy python scripts/sounds.py"""
import subprocess, sys, tempfile, wave
from pathlib import Path
import numpy as np

SR = 44100
OUT = Path(__file__).resolve().parent.parent / 'public' / 'sfx'
rng = np.random.default_rng(7)
t = lambda s: np.arange(int(SR * s)) / SR

def low(x, hz):
    """한 번 거르는 저역 통과. 주파수 쪽에서 부드럽게 깎는다."""
    f = np.fft.rfft(x); k = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(f / (1 + (k / hz) ** 4), len(x))

def bell(hz, s, bright=1.0):
    """장난감 실로폰. 배음마다 줄어드는 빠르기가 다르다."""
    x = t(s)
    parts = [(1, 1, 5), (2.76, .35 * bright, 11), (5.4, .16 * bright, 20)]
    return sum(a * np.sin(2 * np.pi * hz * m * x) * np.exp(-d * x / s * .9) for m, a, d in parts) * np.minimum(1, x / .002)

def thud(s=.3, hz=95):
    """나무 책상에 도장을 내리찍는 소리"""
    x = t(s)
    body = np.sin(2 * np.pi * (hz * x + 18 * (1 - np.exp(-x * 38)) / 6.28)) * np.exp(-x * 17)
    return body + low(rng.normal(size=len(x)), 1800) * np.exp(-x * 90) * 1.6

def put(total, *notes):
    out = np.zeros(int(SR * total))
    for at, x, g in notes:
        i = int(SR * at); n = min(len(x), len(out) - i); out[i:i + n] += x[:n] * g
    return out

def crackle(s, hz):
    x = t(s); grain = np.repeat(rng.uniform(.1, 1, len(x) // 260 + 1), 260)[:len(x)]
    n = rng.normal(size=len(x)); return (n - low(n, hz)) * grain * np.sin(np.pi * x / s) ** .6

C = 523.25
note = lambda n: C * 2 ** (n / 12)
SOUNDS = {
    # 혼자 맞힘: 도장이 찍히고 실로폰 두 음이 위로 튄다
    'solo': put(.75, (0, thud(), .8), (.03, bell(note(7), .5), .45), (.1, bell(note(12), .6), .5)),
    # 꽝: 낮게 꺼지는 북과 먼지
    'dud': put(.8, (0, thud(.5, 62), 1), (.02, low(rng.normal(size=int(SR * .7)), 700) * np.exp(-t(.7) * 6), 1.1)),
    # 스티커: 떼는 소리 뒤에 붙인다
    'stick': put(.55, (0, crackle(.16, 2600), .35), (.17, thud(.2, 150), .7), (.18, bell(note(16), .35), .3)),
    # 1등 팡파르
    'win': put(2.1, *[(i * .13, bell(note(n), .7), .4) for i, n in enumerate([0, 4, 7, 12])],
               *[(.62, bell(note(n), 1.4), .3) for n in [0, 7, 12, 16, 19]], (.62, thud(), .6)),
    # 진화: 음이 빠르게 올라가다 환하게 펼쳐진다
    'grow': put(1.7, *[(i * .06, bell(note(n), .3, .5), .3) for i, n in enumerate([-5, -3, 0, 2, 4, 7, 9])],
                *[(.5, bell(note(n), 1.1), .32) for n in [0, 7, 12, 16, 24]], (.5, thud(), .5)),
    # 작품이 곧 지나간다: 나무 시계의 짧은 똑딱
    'tick': put(.12, (0, bell(note(12), .08, .3) , .5), (0, thud(.08, 320), .6)),
}
OUT.mkdir(parents=True, exist_ok=True)
for name, x in SOUNDS.items():
    x = np.tanh(x * 1.1); x *= .7 / np.abs(x).max(); x[-400:] *= np.linspace(1, 0, 400)
    with tempfile.NamedTemporaryFile(suffix='.wav') as f:
        with wave.open(f.name, 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f.name, '-b:a', '96k', OUT / f'{name}.mp3'], check=True)
    print(name, f'{len(x) / SR:.2f}초', (OUT / f'{name}.mp3').stat().st_size, '바이트')
