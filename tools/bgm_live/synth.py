"""真实乐器感的离线合成器：拨弦、失真吉他、电钢琴、风琴、管弦、人声合唱和整套鼓。

旧配乐用方波 / 三角波直出，听起来是 8 位机。这里不用任何采样，全部按乐器的发声方式算：
拨弦用延迟线（Karplus-Strong），鼓和键盘用模态叠加，管弦用多个略微走音的声部叠出合奏感，
电吉他再过一遍失真和箱体。没有外部素材，所以也没有授权问题。
"""
import sys

sys.dont_write_bytecode = True

import numba as nb  # noqa: E402
import numpy as np  # noqa: E402
from scipy.signal import butter, fftconvolve, lfilter, resample_poly, sosfilt  # noqa: E402

SR = 44100
TAU = 2 * np.pi
LOOP = 60.0            # 当前曲子的循环秒数，由 Song 写入


def lfo(rate):
    """把慢速调制凑成每个循环整数圈，否则接缝处左右摆动的位置对不上，会听到一下跳变。"""
    return max(1, round(rate * LOOP)) / LOOP


def mtof(m):
    return 440.0 * 2 ** ((np.asarray(m, float) - 69) / 12)


def rng(*key):
    """同一个音每次渲染都一样：循环两遍时接缝处的噪声也要对得上。"""
    return np.random.default_rng(abs(hash(tuple(int(k * 1000) for k in key))) % (2 ** 32))


# ---------------------------------------------------------------- 滤波
def filt(x, kind, fc, order=2):
    fc = np.clip(np.asarray(fc, float), 10, SR * 0.49)
    return sosfilt(butter(order, fc, kind, fs=SR, output='sos'), x, axis=0)


def peak(x, fc, gain_db, q=1.0):
    a = 10 ** (gain_db / 40)
    w = TAU * fc / SR
    al = np.sin(w) / (2 * q)
    b = np.array([1 + al * a, -2 * np.cos(w), 1 - al * a])
    d = np.array([1 + al / a, -2 * np.cos(w), 1 - al / a])
    return lfilter(b / d[0], d / d[0], x, axis=0)


def shelf(x, fc, gain_db, high=True):
    a = 10 ** (gain_db / 40)
    w = TAU * fc / SR
    c, al = np.cos(w), np.sin(w) / 2 * np.sqrt(2)
    s = 1 if high else -1
    k = 2 * np.sqrt(a) * al
    b = np.array([a * ((a + 1) + s * (a - 1) * c + k), -2 * s * a * ((a - 1) + s * (a + 1) * c),
                  a * ((a + 1) + s * (a - 1) * c - k)])
    d = np.array([(a + 1) - s * (a - 1) * c + k, 2 * s * ((a - 1) - s * (a + 1) * c),
                  (a + 1) - s * (a - 1) * c - k])
    return lfilter(b / d[0], d / d[0], x, axis=0)


# ---------------------------------------------------------------- 基本发声
@nb.njit(cache=True, fastmath=True)
def _ks(exc, freq, loss, s, n):
    """拨弦：延迟线 + 一阶阻尼。freq 逐样本可变（揉弦、滑音），用四点插值免得音高发闷。"""
    size = 8192
    buf = np.zeros(size)
    out = np.zeros(n)
    prev = 0.0
    for i in range(n):
        d = SR / freq[i] - s
        di = int(d)
        fr = d - di
        a = buf[(i - di + 1) % size]
        b = buf[(i - di) % size]
        c = buf[(i - di - 1) % size]
        e = buf[(i - di - 2) % size]
        x = (-fr * (fr - 1) * (fr - 2) / 6 * a + (fr + 1) * (fr - 1) * (fr - 2) / 2 * b
             - (fr + 1) * fr * (fr - 2) / 2 * c + (fr + 1) * fr * (fr - 1) / 6 * e)
        v = loss[i] * ((1 - s) * x + s * prev)
        prev = x
        if i < exc.shape[0]:
            v += exc[i]
        buf[i % size] = v
        out[i] = v
    return out


@nb.njit(cache=True, fastmath=True)
def _modal(freqs, amps, taus, phases, n):
    out = np.zeros(n)
    for k in range(freqs.shape[0]):
        if freqs[k] >= SR * 0.47:
            continue
        w = 2 * np.pi * freqs[k] / SR
        r = np.exp(-1.0 / (taus[k] * SR))
        c = 2 * r * np.cos(w)
        r2 = r * r
        y1 = amps[k] * np.sin(phases[k] - w) / r
        y2 = amps[k] * np.sin(phases[k] - 2 * w) / r2
        for i in range(n):
            y = c * y1 - r2 * y2
            out[i] += y
            y2 = y1
            y1 = y
    return out


@nb.njit(cache=True, fastmath=True)
def _saw(freq, ph):
    """限带锯齿（polyBLEP），不带混叠的毛刺。"""
    n = freq.shape[0]
    out = np.zeros(n)
    for i in range(n):
        dt = freq[i] / SR
        v = 2 * ph - 1
        if ph < dt:
            t = ph / dt
            v -= t + t - t * t - 1
        elif ph > 1 - dt:
            t = (ph - 1) / dt
            v -= t * t + t + t + 1
        out[i] = v
        ph += dt
        if ph >= 1:
            ph -= 1
    return out


@nb.njit(cache=True, fastmath=True)
def _svf(x, fc, q):
    """截止频率逐样本可变的低通：铜管“越吹越亮”靠它。"""
    out = np.zeros(x.shape[0])
    a = b = 0.0
    k = 1 / q
    for i in range(x.shape[0]):
        g = np.tan(np.pi * min(fc[i], SR * 0.45) / SR)
        h = 1 / (1 + g * (g + k))
        v3 = x[i] - b
        v1 = h * a + g * h * v3
        v2 = b + g * v1
        a = 2 * v1 - a
        b = 2 * v2 - b
        out[i] = v2
    return out


@nb.njit(cache=True, fastmath=True)
def _vdelay(x, d):
    """逐样本可变延迟（合唱、旋转音箱）。"""
    n = x.shape[0]
    out = np.zeros(n)
    for i in range(n):
        p = i - d[i]
        j = int(np.floor(p))
        if j >= 1:
            f = p - j
            out[i] = x[j] * (1 - f) + x[j + 1 if j + 1 < n else j] * f
    return out


def adsr(n, a, rel, gate, sus=1.0, dec=0.3):
    """n 样本；gate 秒后开始释放。"""
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4))
    e = np.sin(e * np.pi / 2) ** 2
    e *= sus + (1 - sus) * np.exp(-np.maximum(0, t - a) / dec)
    return e * np.where(t > gate, np.exp(-(t - gate) / (rel / 3)), 1)


# ---------------------------------------------------------------- 拨弦类
def pluck(m, dur, vel, *, t60=4.0, s=0.3, bright=4000, pos=0.13, noise=0.5, rel=0.08, pickup=0.0,
          bend=None, vib=0.0, vib_rate=5.4, vib_in=0.25, seed=0):
    f0 = float(mtof(m))
    n = int((dur + rel * 2.5) * SR)
    t = np.arange(n) / SR
    cents = np.zeros(n)
    if bend:                                   # (起点半音, 秒)：从下面推上来
        cents += bend[0] * 100 * np.exp(-t / (bend[1] / 3))
    if vib:
        cents += vib * 100 * np.sin(TAU * vib_rate * t) * np.clip((t - vib_in) / 0.2, 0, 1)
    freq = f0 * 2 ** (cents / 1200)
    loss = np.where(t < dur, 10 ** (-3 / (f0 * t60)), 10 ** (-3 / (f0 * rel)))
    p = int(SR / f0)
    r = rng(m, vel, seed, 7)
    e = r.standard_normal(p) * noise
    e[: max(2, p // 6)] += np.hanning(max(2, p // 6)) * (1 - noise) * 3
    e -= e.mean()
    fc = min(bright * (0.45 + 0.75 * vel), SR * 0.45)
    e = lfilter([1 - np.exp(-TAU * fc / SR)], [1, -np.exp(-TAU * fc / SR)], np.r_[e, np.zeros(p)])
    k = max(1, int(p * pos))
    e[k:] -= 0.85 * e[:-k]                     # 拨弦位置的梳状缺口
    e /= np.sqrt(np.mean(e ** 2)) + 1e-9
    y = _ks(e * 0.2 * vel, freq, loss, s, n)
    if pickup:
        k = max(1, int(p * pickup))
        y[k:] -= 0.8 * y[:-k].copy()
    return y


def nylon(m, dur, vel, seed=0):
    y = pluck(m, dur, vel, t60=2.6, s=0.42, bright=2600, pos=0.22, noise=0.35, rel=0.25, vib=0.06,
              vib_in=0.3, vib_rate=5.0, seed=seed)
    n = len(y)
    body = (filt(y, 'bandpass', (90, 130)) * 0.5 + filt(y, 'bandpass', (180, 250)) * 0.7)
    nail = rng(m, seed, 3).standard_normal(min(n, 500)) * np.exp(-np.arange(min(n, 500)) / 90)
    y = y + body
    y[: len(nail)] += filt(nail, 'bandpass', (1200, 4200)) * 0.03 * vel
    return y


def steel(m, dur, vel, seed=0):
    """钢弦木吉他，扫弦用。"""
    y = pluck(m, dur, vel, t60=3.0, s=0.24, bright=5200, pos=0.17, noise=0.5, rel=0.12, seed=seed)
    return y + filt(y, 'bandpass', (95, 200)) * 0.5


def oud(m, dur, vel, seed=0):
    """乌德琴：每个音两根弦，差几音分，拨片硬，尾巴短。"""
    a = pluck(m, dur, vel, t60=1.1, s=0.3, bright=4200, pos=0.08, noise=0.55, rel=0.09, bend=(-0.35, 0.03), seed=seed)
    b = pluck(m + 0.06, dur, vel * 0.8, t60=1.0, s=0.32, bright=3800, pos=0.1, noise=0.55, rel=0.09, seed=seed + 50)
    y = a + np.r_[np.zeros(330), b[:-330]][: len(a)] if len(b) >= len(a) else a
    return y + filt(y, 'bandpass', (140, 320)) * 0.7


def pizz(m, dur, vel, seed=0):
    """弦乐拨奏：三把琴略微不齐。"""
    n = int(0.55 * SR)
    out = np.zeros((n, 2))
    for v in range(3):
        y = pluck(m + (v - 1) * 0.05, 0.22, vel, t60=0.55, s=0.44, bright=1700, pos=0.25, noise=0.3, rel=0.12, seed=seed + v * 9)
        k = int(rng(m, seed, v, 61).uniform(0, 0.012) * SR)
        y = y[: n - k]
        out[k:k + len(y), 0] += y * (0.9, 0.6, 0.35)[v]
        out[k:k + len(y), 1] += y * (0.35, 0.6, 0.9)[v]
    return out


def ebass(m, dur, vel, seed=0, pick=False):
    y = pluck(m, dur, vel, t60=3.2, s=0.36, bright=2600 if pick else 1100, pos=0.1 if pick else 0.2,
              noise=0.3, rel=0.05, pickup=0.12, seed=seed)
    t = np.arange(len(y)) / SR
    f = float(mtof(m))
    sub = np.sin(TAU * f * t) * np.minimum(1, t / 0.012) * np.exp(-t / 0.9) * np.where(t > dur, np.exp(-(t - dur) / 0.02), 1)
    return y + 0.22 * vel * sub


def ubass(m, dur, vel, seed=0):
    """手指拨的低音提琴：起音软，尾巴短，带一点箱体。"""
    y = pluck(m, dur, vel, t60=1.5, s=0.48, bright=650, pos=0.3, noise=0.25, rel=0.09, bend=(-0.25, 0.05), seed=seed)
    y = y + filt(y, 'bandpass', (85, 140)) * 0.8
    t = np.arange(len(y)) / SR
    f = float(mtof(m))
    return y + 0.25 * vel * np.sin(TAU * f * t) * np.minimum(1, t / 0.015) * np.exp(-t / 0.5) * np.where(
        t > dur, np.exp(-(t - dur) / 0.03), 1)


def gtr(m, dur, vel, seed=0, mute=False, bend=None, vib=0.0):
    """电吉他的“干声”，要再过 amp()。mute 是手掌闷音。"""
    return pluck(m, dur, vel, t60=0.28 if mute else 7.0, s=0.34 if mute else 0.16, bright=3200 if mute else 5200,
                 pos=0.09, noise=0.45, rel=0.04, pickup=0.22, bend=bend, vib=vib, seed=seed)


def clav(m, dur, vel, seed=0):
    return pluck(m, dur, vel, t60=1.4, s=0.1, bright=9000, pos=0.06, noise=0.25, rel=0.025, pickup=0.09, seed=seed)


def amp(x, drive=14.0, low=110, tone=4300, mid=3.0):
    """失真 + 4x12 箱体。失真在四倍采样率里做，免得折出数码味的杂音；分块算，避免一次占几百兆内存。"""
    x = peak(filt(x, 'highpass', low), 800, 4, 0.7)
    x = x * (drive * 0.12 / (np.sqrt(np.mean(x ** 2)) + 1e-9))
    size, pad = 2 ** 19, 256
    p = np.r_[np.zeros(pad), x, np.zeros(pad)]
    for a in range(0, len(x), size):
        b = min(len(x), a + size)
        y = resample_poly(p[a:b + 2 * pad], 4, 1)
        y = np.tanh(1.8 * (np.tanh(y + 0.12) - np.tanh(0.12)))
        x[a:b] = resample_poly(y, 1, 4)[pad:pad + b - a]
    x = filt(x, 'highpass', 80)
    x = peak(x, 120, 3, 1.1)
    x = peak(x, 420, -3, 0.9)
    x = peak(x, 2300, mid, 1.2)
    return filt(x, 'lowpass', tone, 4)


# ---------------------------------------------------------------- 键盘
def rhodes(m, dur, vel, seed=0):
    f = float(mtof(m))
    rel = 0.14
    n = int((dur + rel * 2) * SR)
    t = np.arange(n + 1) / SR
    tau = 1.5 * (220 / f) ** 0.45
    x = (0.35 + 0.65 * vel) * np.sin(TAU * f * t) * np.exp(-t / tau)
    flux = 1 / (1 + 3.2 * (x - 0.42) ** 2)     # 音叉离拾音器的距离不对称，重弹才会“叫”
    y = np.diff(flux) * SR / (TAU * f) * 1.1
    t = t[:-1]
    y += 0.10 * vel ** 2 * np.sin(TAU * f * 6.27 * t) * np.exp(-t / 0.09)
    y += 0.03 * vel * np.sin(TAU * f * 17.5 * t) * np.exp(-t / 0.03) * (f * 17.5 < 15000)
    return y * 0.4 * np.minimum(1, t / 0.002) * np.where(t > dur, np.exp(-(t - dur) / (rel / 3)), 1)


def piano(m, dur, vel, seed=0):
    f = float(mtof(m))
    rel = 0.18
    n = int((dur + rel * 2) * SR)
    k = np.arange(1, min(44, int(15000 / f)) + 1)
    b = 0.00035 * (f / 261) ** 1.3
    r = rng(m, 11)
    fs, am, ta = [], [], []
    a = k ** -0.9 * np.exp(-k * f / (900 + 4200 * vel ** 1.5)) * (np.abs(np.sin(np.pi * k / 7.6)) + 0.1)
    for det, g in ((-0.5, 0.5), (0.45, 0.5)):
        fs.append(k * f * np.sqrt(1 + b * k * k) * 2 ** (det / 1200))
        am.append(a * g)
        ta.append(3.2 * (220 / f) ** 0.55 / (1 + 0.12 * k) * r.uniform(0.75, 1.25, len(k)))
    y = _modal(np.concatenate(fs), np.concatenate(am), np.concatenate(ta), r.uniform(0, 0.4, 2 * len(k)), n)
    knock = filt(rng(m, seed, 5).standard_normal(2200), 'bandpass', (120, 1800)) * np.exp(-np.arange(2200) / 350)
    y[:2200] += knock[: min(2200, n)] * 0.05 * vel
    t = np.arange(n) / SR
    return y * vel * 0.3 * np.minimum(1, t / 0.001) * np.where(t > dur, np.exp(-(t - dur) / (rel / 3)), 1)


def vibes(m, dur, vel, seed=0):
    f = float(mtof(m))
    n = int((dur + 1.4) * SR)
    y = _modal(np.array([f, f * 3.98, f * 10.1]), np.array([1, 0.22 * vel, 0.06 * vel]),
               np.array([1.5, 0.45, 0.08]) * (440 / f) ** 0.3, np.zeros(3), n)
    t = np.arange(n) / SR
    y *= 1 - 0.22 * (0.5 + 0.5 * np.sin(TAU * 4.6 * t))
    return y * vel * 0.3 * np.where(t > dur, np.exp(-(t - dur) / 0.25), 1)


def xylo(m, dur, vel, seed=0):
    f = float(mtof(m))
    n = int(0.6 * SR)
    y = _modal(np.array([f, f * 3.01, f * 6.1]), np.array([1, 0.4 * vel, 0.15 * vel]), np.array([0.16, 0.05, 0.02]) * (700 / f) ** 0.4,
               np.zeros(3), n)
    return y * vel * 0.35


def musicbox(m, dur, vel, seed=0):
    """八音盒：金属簧片，泛音不成整数倍，每个音固定地偏一点点，听着甜但不对劲。"""
    f = float(mtof(m + rng(m, 71).normal(0, 0.05)))
    n = int(2.2 * SR)
    y = _modal(f * np.array([1, 2.0, 5.95, 11.2]), np.array([1, 0.25, 0.22 * vel, 0.1 * vel]), np.array([0.7, 0.4, 0.14, 0.05]) * (900 / f) ** 0.4,
               np.zeros(4), n)
    i = np.arange(n)
    return y * vel * 0.3 * np.minimum(1, (n - i) / (0.3 * n))


def organ(m, dur, vel, seed=0, bars=(8, 8, 8, 4, 2, 1, 1, 1, 2)):
    f = float(mtof(m))
    n = int((dur + 0.045) * SR)
    t = np.arange(n) / SR
    y = np.zeros(n)
    for r, b in zip((0.5, 1.498, 1, 2, 2.997, 4, 5.04, 5.995, 8), bars):
        if b and f * r < 15000:
            y += b / 8 * np.sin(TAU * f * r * t + r)
    c = min(n, 180)
    y[:c] += rng(m, seed, 9).standard_normal(c) * np.hanning(c) * 0.35
    return y * 0.07 * vel * np.minimum(1, t / 0.004) * np.where(t > dur, np.exp(-(t - dur) / 0.006), 1)


def leslie(x, rate=6.7, depth=1.0):
    """旋转音箱：高低频分开转，左右耳听到的相位相反。x 单声道 → 立体声。"""
    lo = filt(x, 'lowpass', 800)
    hi = x - lo
    slow = lfo(rate * 0.86)
    rate = lfo(rate)
    t = np.arange(len(x)) / SR
    out = []
    for ph in (0, np.pi / 1.15):
        m = np.sin(TAU * rate * t + ph)
        h = _vdelay(hi, 30 + 16 * depth * (1 + m)) * (1 - 0.28 * depth * (0.5 + 0.5 * np.cos(TAU * rate * t + ph)))
        w = np.sin(TAU * slow * t + ph)
        out.append(h + lo * (1 - 0.18 * depth * (0.5 + 0.5 * w)))
    return np.tanh(np.stack(out, 1) * 1.6) / 1.6


def chorus(x, rate=0.6, depth=0.0022, mix=0.5):
    t = np.arange(len(x)) / SR
    rate = lfo(rate)
    return np.stack([x * (1 - mix * 0.4) + mix * _vdelay(x, SR * (0.011 + depth * np.sin(TAU * rate * t + p)))
                     for p in (0, 2.1)], 1)


# ---------------------------------------------------------------- 合奏类（返回立体声）
def _ens(m, dur, vel, seed, voices, det, vib, a, rel, sus=1.0, dec=0.3, scoop=0.0, spread=0.8, cutoff=None):
    f = float(mtof(m))
    n = int((dur + rel * 2.4) * SR)
    t = np.arange(n) / SR
    r = rng(m, dur, vel, seed, 21)
    out = np.zeros((n, 2))
    for v in range(voices):
        late = r.uniform(0, 0.018)
        slow = np.interp(t, np.arange(0, t[-1] + 0.6, 0.25), r.normal(0, 3, int((t[-1] + 0.6) / 0.25) + 1)[
            : len(np.arange(0, t[-1] + 0.6, 0.25))])
        c = (r.normal(0, det) + slow + vib * np.sin(TAU * r.uniform(5.0, 6.1) * t + r.uniform(0, 6.28))
             * np.clip((t - 0.12) / 0.3, 0, 1) + scoop * np.exp(-t / 0.03))
        y = _saw(f * 2 ** (c / 1200), r.uniform(0, 1))
        y *= adsr(n, a * r.uniform(0.8, 1.25) + late, rel, dur, sus, dec)
        p = 0.5 + spread * 0.5 * ((v + 0.5) / voices * 2 - 1)
        out[:, 0] += y * np.cos(p * np.pi / 2)
        out[:, 1] += y * np.sin(p * np.pi / 2)
    out *= 0.16 / np.sqrt(voices)
    if cutoff is not None:
        fc = cutoff(t, vel, f)
        out = np.stack([_svf(out[:, c].copy(), fc, 0.75) for c in (0, 1)], 1)
    return out * vel


def strings(m, dur, vel, seed=0, short=False):
    def cut(t, v, f):
        return np.full(len(t), 1500 + 2600 * v + 1.2 * f)
    if short:
        return _ens(m, min(dur, 0.16), vel, seed, 6, 7, 0, 0.012, 0.16, 0.45, 0.08, 0, 0.9, cut)
    return _ens(m, dur, vel, seed, 7, 7, 11, 0.09, 0.28, 0.9, 0.5, 0, 0.9, cut)


def brass(m, dur, vel, seed=0):
    def cut(t, v, f):
        up = 1 - np.exp(-t / 0.035)
        return 350 + f * 1.5 + (1500 + 4200 * v) * up * (0.55 + 0.45 * np.exp(-t / 0.25))
    return _ens(m, dur, vel, seed, 5, 5, 7, 0.022, 0.1, 0.82, 0.25, -45, 0.6, cut)


def choir(m, dur, vel, seed=0):
    return _ens(m, dur, vel, seed, 7, 9, 16, 0.16, 0.35, 1.0, 0.5, -25, 0.95, None)


def choir_body(x):
    """“啊”的共振峰。"""
    y = np.zeros_like(x)
    for fc, bw, g in ((700, 130, 1.0), (1120, 150, 0.7), (2600, 260, 0.28), (3400, 400, 0.16)):
        y += g * filt(x, 'bandpass', (fc - bw, fc + bw), 1)
    return y + 0.12 * filt(x, 'lowpass', 500)


def string_body(x):
    x = filt(x, 'highpass', 90)
    x = peak(x, 300, 2, 1.0)
    x = peak(x, 1100, -2, 0.8)
    return peak(x, 2700, 2, 1.2)


def brass_body(x):
    x = filt(x, 'highpass', 110)
    x = peak(x, 620, 3, 1.0)
    return peak(x, 1500, 3, 1.1)


# ---------------------------------------------------------------- 鼓
def _noise(n, *k):
    return rng(*k).standard_normal(n)


def _env(n, tau):
    return np.exp(-np.arange(n) / SR / tau)


def _cymbal(n, lo, hi, count, tau_lo, tau_hi, seed):
    r = rng(seed, 77)
    f = np.exp(r.uniform(np.log(lo), np.log(hi), count))
    k = np.log(f / lo) / np.log(hi / lo)
    return _modal(f, r.uniform(0.3, 1, count) / np.sqrt(count), tau_lo + (tau_hi - tau_lo) * k, r.uniform(0, 6.28, count), n)


def drum(name, vel, rr=0):
    """单件鼓。rr 是轮换编号：连着敲时每一下略有不同，不会像机关枪。"""
    r = rng(rr, 31)
    j = 1 + r.normal(0, 0.012)
    if name == 'kick':
        n = int(0.42 * SR)
        t = np.arange(n) / SR
        ph = TAU * (47 * j * t + 115 * 0.022 * (1 - np.exp(-t / 0.022)))
        y = np.sin(ph) * _env(n, 0.13) + 0.5 * np.sin(1.0 + ph * 1.52) * _env(n, 0.03)
        y += filt(_noise(n, rr, 1), 'bandpass', (1800, 6000)) * _env(n, 0.006) * (0.25 + 0.5 * vel)
        y = np.tanh(y * 1.7)
    elif name in ('snare', 'ghost'):
        n = int(0.38 * SR)
        y = _modal(np.array([188, 276, 345, 480, 610]) * j, np.array([1, 0.55, 0.6, 0.3, 0.2]),
                   np.array([0.075, 0.05, 0.045, 0.03, 0.025]), np.full(5, 0.3), n)
        w = filt(_noise(n, rr, 2), 'bandpass', (1100, 9500))
        y += w * (0.85 * _env(n, 0.075) + 0.5 * _env(n, 0.018)) * (0.45 + 0.55 * vel)
        y = np.tanh(y * 1.25) * 0.8
    elif name == 'rim':
        n = int(0.12 * SR)
        y = _modal(np.array([420, 1030, 1720, 2600]) * j, np.array([0.7, 1, 0.6, 0.3]),
                   np.array([0.022, 0.014, 0.01, 0.006]), np.zeros(4), n)
    elif name == 'brush':
        n = int(0.3 * SR)
        e = np.minimum(1, np.arange(n) / SR / 0.025) * _env(n, 0.07)
        y = filt(_noise(n, rr, 3), 'bandpass', (900, 7000)) * e * 0.6
    elif name in ('hat', 'hato', 'pedal'):
        tau = {'hat': 0.028, 'hato': 0.2, 'pedal': 0.018}[name] * (0.75 + 0.5 * vel)
        n = int(min(0.9, tau * 7) * SR)
        y = _cymbal(n, 2800, 15500, 90, tau * 0.8, tau, 400 + rr)
        y = filt(y + 0.5 * filt(_noise(n, rr, 4), 'highpass', 7500) * _env(n, tau * 0.7), 'highpass', 5200)
    elif name == 'ride':
        n = int(1.5 * SR)
        y = _cymbal(n, 420, 14000, 170, 0.9, 0.32, 700) * 0.8
        y += _modal(np.array([3150, 4720, 5900.0]), np.array([0.25, 0.3, 0.2]), np.array([0.05, 0.035, 0.03]), np.zeros(3), n)
        y = filt(y, 'highpass', 350)
    elif name in ('crash', 'crash2'):
        n = int(2.6 * SR)
        y = _cymbal(n, 320, 15000, 260, 1.1, 0.5, 900 if name == 'crash' else 950)
        y += filt(_noise(n, rr, 5), 'highpass', 3500) * _env(n, 0.28) * 0.5
        y = filt(y, 'highpass', 300)
    elif name in ('tom1', 'tom2', 'tom3', 'taiko'):
        f, tau = {'tom1': (168, 0.17), 'tom2': (122, 0.22), 'tom3': (84, 0.28), 'taiko': (58, 0.5)}[name]
        n = int(tau * 5 * SR)
        t = np.arange(n) / SR
        y = np.zeros(n)
        for q, a, d in ((1, 1, 1), (1.593, 0.45, 0.5), (2.136, 0.3, 0.35), (2.653, 0.18, 0.25)):
            y += a * np.sin(TAU * f * j * q * (t + 0.35 * 0.03 * (1 - np.exp(-t / 0.03)))) * np.exp(-t / tau / d)
        y += filt(_noise(n, rr, 6), 'bandpass', (500, 4000)) * _env(n, 0.012) * 0.7
        y = np.tanh(y * 1.2)
    elif name == 'shaker':
        n = int(0.12 * SR)
        e = np.minimum(1, np.arange(n) / SR / 0.016) * _env(n, 0.024)
        y = filt(_noise(n, rr, 8), 'bandpass', (4200, 11000)) * e
    elif name in ('conga', 'congal', 'slap'):
        f = {'conga': 232, 'congal': 172, 'slap': 300}[name]
        n = int(0.35 * SR)
        y = _modal(np.array([1, 1.5, 2.1, 2.9]) * f * j, np.array([1, 0.35, 0.25, 0.12]),
                   np.array([0.1, 0.05, 0.035, 0.02]), np.zeros(4), n)
        y += filt(_noise(n, rr, 9), 'bandpass', (900, 5000)) * _env(n, 0.01) * (1.4 if name == 'slap' else 0.35)
    elif name == 'timp':
        n = int(2.0 * SR)
        y = _modal(73.4 * np.array([1, 1.5, 1.98, 2.44, 2.9]), np.array([1, 0.6, 0.35, 0.2, 0.1]),
                   np.array([0.75, 0.5, 0.35, 0.25, 0.2]), np.zeros(5), n)
        y += filt(_noise(n, rr, 10), 'bandpass', (80, 900)) * _env(n, 0.03) * 0.5
    elif name == 'gong':
        n = int(4.5 * SR)
        y = _cymbal(n, 70, 5200, 160, 1.9, 0.5, 1200) * np.minimum(1, 0.35 + np.arange(n) / SR / 0.25)
    else:
        raise KeyError(name)
    i = np.arange(len(y))
    # 头 0.7 毫秒爬升、尾巴收干净：少了这两处，每一下都会带“咔”的断声
    return y * vel * np.minimum(1, i / (0.0007 * SR)) * np.minimum(1, (len(y) - i) / (0.25 * len(y)))


# ---------------------------------------------------------------- 空间和总线
def make_ir(sec, seed, pre=0.012, bright=6500, dark=1800):
    """合成混响：前面几下早期反射，后面是越来越暗的漫射尾巴。"""
    n = int(sec * 1.25 * SR)
    t = np.arange(n) / SR
    out = []
    for ch in (0, 1):
        r = rng(seed, ch, 55)
        w = r.standard_normal(n)
        hi = filt(w, 'lowpass', bright) * np.exp(-6.9 * t / (sec * 0.55))
        lo = filt(w, 'lowpass', dark) * np.exp(-6.9 * t / sec)
        y = (0.6 * hi + lo) * np.minimum(1, t / 0.02)
        for _ in range(9):
            y[int(r.uniform(0.004, 0.06) * SR)] += r.choice((-1, 1)) * r.uniform(1.5, 4)
        y = filt(np.r_[np.zeros(int(pre * SR)), y], 'highpass', 180)
        out.append(y / np.sqrt(np.sum(y ** 2)))
    return np.stack(out, 1)


def convolve(x, ir):
    return np.stack([fftconvolve(x[:, c], ir[:, c])[: len(x)] for c in (0, 1)], 1)


def echo(x, sec, fb=0.35, taps=5, tone=2600):
    d = int(sec * SR)
    out = np.zeros_like(x)
    y = filt(x, 'bandpass', (250, tone))
    for k in range(1, taps + 1):
        if k * d >= len(x):
            break
        out[k * d:] += (y[:-k * d] if k % 2 else y[:-k * d, ::-1]) * fb ** (k - 1)
    return out


_K1 = (np.array([1.53512485958697, -2.69169618940638, 1.19839281085285]), np.array([1, -1.69065929318241, 0.73248077421585]))
_K2 = (np.array([1.0, -2.0, 1.0]), np.array([1, -1.99004745483398, 0.99007225036621]))


def lufs(x):
    """BS.1770 响度（系数按 48k 给，44.1k 下误差约 0.1 dB，配平够用）。"""
    y = lfilter(*_K2, lfilter(*_K1, x, axis=0), axis=0)
    w, h = int(0.4 * SR), int(0.1 * SR)
    p = np.cumsum(np.r_[0, np.sum(y ** 2, 1)])
    i = np.arange(0, len(y) - w, h)
    e = (p[i + w] - p[i]) / w
    e = e[e > 10 ** ((-70 + 0.691) / 10)]
    if not len(e):
        return -99.0
    e = e[e > e.mean() * 0.1]
    return float(-0.691 + 10 * np.log10(e.mean()))


@nb.njit(cache=True, fastmath=True)
def _comp_gain(level, thr, ratio, att, rel):
    g = np.zeros(level.shape[0])
    s = 0.0
    for i in range(level.shape[0]):
        over = level[i] - thr
        want = over * (1 - 1 / ratio) if over > 0 else 0.0
        k = att if want > s else rel
        s += (want - s) * k
        g[i] = s
    return g


def compress(x, thr=-16, ratio=2.5, att=0.012, rel=0.16, key=None):
    k = x if key is None else key
    lv = 20 * np.log10(np.sqrt(lfilter([0.02], [1, -0.98], np.max(k ** 2, 1))) + 1e-7)
    g = _comp_gain(lv, thr, ratio, 1 - np.exp(-1 / (att * SR)), 1 - np.exp(-1 / (rel * SR)))
    return x * 10 ** (-g / 20)[:, None]


def limit(x, ceil=0.84):
    from scipy.ndimage import maximum_filter1d, uniform_filter1d
    pk = np.max(np.abs(x), 1)
    # 首尾当成一圈来看：曲尾要提前知道下一遍开头的重音，不然接缝两侧音量差一截
    need = np.minimum(1, ceil / (maximum_filter1d(pk, 441, mode='wrap') + 1e-9))
    return x * uniform_filter1d(need, 221, mode='wrap')[:, None]
