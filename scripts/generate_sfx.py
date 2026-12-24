#!/usr/bin/env python3
"""
Generate 18 rich, studio-quality offline 44.1 kHz MP3 sound effects for all 15 games.
Douyin Xiaozhan forbids runtime Web Audio synthesis (common.runtime-audio), so all
layering, harmonics, envelopes, and filtering happen offline here into 44.1 kHz MP3s.
"""
import math
import pathlib
import random
import struct
import subprocess
import wave

SR = 44100
OUT = pathlib.Path("/home/antigravity/JihanZhuang/danzaixiaozhan/shared/sfx")
OUT.mkdir(parents=True, exist_ok=True)


def write_mp3(name: str, samples: list[float]):
    # Soft saturation + normalize to -1.5 dBFS so layered SFX never clip harshly
    peak = max((abs(x) for x in samples), default=1.0)
    scale = 0.84 / peak if peak > 1e-6 else 1.0
    # Tiny 2ms fade-in/out to prevent clicks
    fade = min(int(SR * 0.002), len(samples) // 4)
    pcm = bytearray()
    n = len(samples)
    for i, s in enumerate(samples):
        env = 1.0
        if i < fade:
            env = i / max(1, fade)
        elif i >= n - fade:
            env = (n - 1 - i) / max(1, fade)
        v = math.tanh(s * scale * 1.08) * env * 0.92
        pcm += struct.pack("<h", int(max(-1.0, min(1.0, v)) * 32767))
    wav_path = OUT / f"_{name}.wav"
    mp3_path = OUT / f"{name}.mp3"
    with wave.open(str(wav_path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm)
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav_path), "-ar", "44100", "-ac", "1", "-b:a", "96k", str(mp3_path)],
        check=True,
    )
    wav_path.unlink(missing_ok=True)
    return mp3_path.stat().st_size


def gen_click():
    # Crisp tactile wooden/plastic UI pop-click
    n = int(SR * 0.065)
    out = []
    phase = 0.0
    for i in range(n):
        t = i / SR
        f = 780 + 820 * math.exp(-t * 110)
        phase += 2 * math.pi * f / SR
        env = math.exp(-t * 68)
        body = math.sin(phase) + 0.35 * math.sin(2.02 * phase)
        out.append(body * env)
    return out


def gen_pop():
    # Juicy water-drop / bubble pop (Eggy Q-bounce signature)
    n = int(SR * 0.145)
    out = []
    phase = 0.0
    for i in range(n):
        t = i / SR
        f = 240 + 680 * ((t / 0.145) ** 0.55)
        phase += 2 * math.pi * f / SR
        attack = min(1.0, t / 0.008)
        env = attack * math.exp(-t * 25)
        out.append((math.sin(phase) + 0.28 * math.sin(2 * phase) * math.exp(-t * 40)) * env)
    return out


def gen_squish():
    # Soft rubbery jelly squish ("啵叽~") with warm formant wobble
    n = int(SR * 0.25)
    out = []
    phase = 0.0
    p2 = 0.0
    for i in range(n):
        t = i / SR
        f = 185 + 240 * math.sin(2 * math.pi * 5.8 * t) * math.exp(-t * 5.5) + 170 * math.exp(-t * 16)
        phase += 2 * math.pi * max(80, f) / SR
        p2 += 2 * math.pi * max(160, f * 1.98) / SR
        env = math.sin(min(1.0, t / 0.015) * math.pi / 2) * math.exp(-t * 9.5)
        out.append((0.8 * math.sin(phase) + 0.38 * math.sin(p2) + 0.15 * math.sin(3 * phase)) * env)
    return out


def gen_boing():
    # Classic bouncy silicone spring boing ("DUANG~")
    n = int(SR * 0.40)
    out = []
    phase = 0.0
    for i in range(n):
        t = i / SR
        base = 175 + 290 * (1 - math.exp(-t * 11))
        vib = 145 * math.sin(2 * math.pi * 15.5 * t) * math.exp(-t * 4.8)
        f = max(90, base + vib)
        phase += 2 * math.pi * f / SR
        env = math.sin(min(1.0, t / 0.008) * math.pi / 2) * math.exp(-t * 5.5)
        out.append((math.sin(phase) + 0.34 * math.sin(2 * phase) + 0.14 * math.sin(3 * phase)) * env)
    return out


def gen_jump():
    # Bright cheerful arcade upward chirp
    n = int(SR * 0.175)
    out = []
    phase = 0.0
    for i in range(n):
        t = i / SR
        f = 260 * (2.55 ** (t / 0.175))
        phase += 2 * math.pi * f / SR
        env = math.sin(min(1.0, t / 0.009) * math.pi / 2) * math.exp(-t * 13.5)
        out.append((math.sin(phase) + 0.25 * math.sin(2 * phase)) * env)
    return out


def gen_crack():
    # Crisp ASMR caramelized sugar-shell / biscuit crunch ("咔嚓!")
    rng = random.Random(42)
    n = int(SR * 0.22)
    out = []
    lp1 = 0.0
    lp2 = 0.0
    peaks = [(0.006, 1.0, 0.000018), (0.026, 0.9, 0.000025), (0.052, 0.78, 0.000035), (0.088, 0.65, 0.00005), (0.125, 0.45, 0.00006)]
    for i in range(n):
        t = i / SR
        env = sum(amp * math.exp(-((t - tc) ** 2) / w) for tc, amp, w in peaks)
        env += 0.12 * math.exp(-t * 18)
        noise = rng.uniform(-1, 1)
        lp1 = 0.72 * lp1 + 0.28 * noise
        lp2 = 0.35 * lp2 + 0.65 * noise
        crisp = (noise - lp1) * 0.9 + (lp2 - lp1) * 0.5
        ping = (math.sin(2 * math.pi * 2350 * t) * 0.25 + math.sin(2 * math.pi * 3800 * t) * 0.15) * math.exp(-t * 42)
        out.append((crisp + ping) * env)
    return out


def gen_fish_slap():
    # Punchy comical wet slap + bassy thwack ("啪!!")
    rng = random.Random(7)
    n = int(SR * 0.23)
    out = []
    phase = 0.0
    lp = 0.0
    for i in range(n):
        t = i / SR
        f = 480 * math.exp(-t * 22) + 88
        phase += 2 * math.pi * f / SR
        noise = rng.uniform(-1, 1)
        lp = 0.55 * lp + 0.45 * noise
        slap = (noise - lp * 0.3) * math.exp(-t * 44)
        thud = math.sin(phase) * math.exp(-t * 13)
        wobble = math.sin(2 * math.pi * (310 + 90 * math.sin(t * 50)) * t) * 0.25 * math.exp(-t * 16)
        out.append(slap * 0.85 + thud * 0.85 + wobble)
    return out


def gen_coin():
    # Sparkling golden chime (B5 -> E6 bell harmonics)
    n = int(SR * 0.38)
    out = []
    for i in range(n):
        t = i / SR
        if t < 0.07:
            env = math.sin(min(1.0, t / 0.004) * math.pi / 2) * math.exp(-t * 14)
            s = (math.sin(2 * math.pi * 987.77 * t) + 0.35 * math.sin(2 * math.pi * 1975.53 * t)) * env
        else:
            dt = t - 0.07
            env = math.sin(min(1.0, dt / 0.004) * math.pi / 2) * math.exp(-dt * 8.5)
            s = (math.sin(2 * math.pi * 1318.51 * dt) + 0.4 * math.sin(2 * math.pi * 2637.02 * dt) + 0.15 * math.sin(2 * math.pi * 3955.53 * dt)) * env
        out.append(s)
    return out


def gen_combo():
    # Warm bright marimba arpeggio (C5-E5-G5-C6) — sounds awesome pitch-shifted!
    notes = [523.25, 659.25, 783.99, 1046.50]
    n = int(SR * 0.40)
    out = [0.0] * n
    for idx, freq in enumerate(notes):
        start = int(idx * 0.055 * SR)
        for i in range(start, n):
            dt = (i - start) / SR
            env = math.sin(min(1.0, dt / 0.005) * math.pi / 2) * math.exp(-dt * 10.5)
            tone = math.sin(2 * math.pi * freq * dt) + 0.32 * math.sin(4 * math.pi * freq * dt) * math.exp(-dt * 18)
            out[i] += tone * env * 0.55
    return out


def gen_win():
    # Joyful celebratory chord fanfare (C5 -> E5 -> G5 -> C6 + warm harmony!)
    events = [
        (0.00, 523.25, 0.5),
        (0.08, 659.25, 0.5),
        (0.16, 783.99, 0.55),
        (0.25, 1046.50, 0.65),
        (0.25, 659.25, 0.35),
        (0.25, 783.99, 0.35),
        (0.36, 1318.51, 0.55),
    ]
    n = int(SR * 0.78)
    out = [0.0] * n
    for t0, freq, amp in events:
        start = int(t0 * SR)
        for i in range(start, n):
            dt = (i - start) / SR
            env = math.sin(min(1.0, dt / 0.008) * math.pi / 2) * math.exp(-dt * 4.5)
            tone = math.sin(2 * math.pi * freq * dt) + 0.28 * math.sin(4 * math.pi * freq * dt) + 0.1 * math.sin(6 * math.pi * freq * dt)
            out[i] += tone * env * amp
    return out


def gen_fail():
    # Funny comical cartoon fail ("wah-wah-waaah")
    notes = [(0.0, 392.0, 0.13), (0.12, 349.23, 0.13), (0.24, 311.13, 0.14), (0.36, 233.08, 0.30)]
    n = int(SR * 0.68)
    out = [0.0] * n
    for t0, freq, dur in notes:
        start = int(t0 * SR)
        end = min(n, int((t0 + dur) * SR))
        phase = 0.0
        for i in range(start, end):
            dt = (i - start) / SR
            bend = 1.0 - (0.12 if dur > 0.2 else 0.04) * (dt / dur)
            vib = 1.0 + (0.025 * math.sin(2 * math.pi * 7 * dt) if dur > 0.2 else 0.0)
            phase += 2 * math.pi * freq * bend * vib / SR
            env = math.sin(min(1.0, dt / 0.01) * math.pi / 2) * math.exp(-dt * (4.5 if dur > 0.2 else 8.0))
            out[i] += (math.sin(phase) + 0.35 * math.sin(2 * phase) + 0.2 * math.sin(3 * phase)) * env * 0.6
    return out


def gen_alarm():
    # Sharp urgent tension sting (hunter warning / alert)
    n = int(SR * 0.28)
    out = []
    for i in range(n):
        t = i / SR
        p1 = math.exp(-((t - 0.04) ** 2) / 0.0005)
        p2 = math.exp(-((t - 0.16) ** 2) / 0.0007)
        env = p1 + 0.9 * p2
        s = math.sin(2 * math.pi * 880 * t) + 0.45 * math.sin(2 * math.pi * 1318.5 * t) + 0.3 * math.sin(2 * math.pi * 440 * t)
        out.append(s * env)
    return out


def gen_heartbeat():
    # Cinematic deep lub-dub heartbeat (perfect for Closet Hide & Red Light!)
    n = int(SR * 0.42)
    out = []
    for i in range(n):
        t = i / SR
        lub = math.exp(-((t - 0.065) ** 2) / 0.00095) * math.sin(2 * math.pi * (56 + 24 * math.exp(-t * 14)) * t)
        dub = 0.78 * math.exp(-((t - 0.22) ** 2) / 0.00075) * math.sin(2 * math.pi * (48 + 20 * math.exp(-max(0, t - 0.15) * 16)) * t)
        out.append(lub + dub)
    return out


def gen_giggle():
    # Adorable cute 2-chirp Eggy happy giggle ("啾啾~")
    n = int(SR * 0.26)
    out = []
    phase = 0.0
    for i in range(n):
        t = i / SR
        if t < 0.12:
            u = t / 0.12
            f = 620 + 460 * math.sin(u * math.pi)
            env = math.sin(u * math.pi) * 0.85
        elif t < 0.14:
            f = 700
            env = 0.0
        else:
            u = (t - 0.14) / 0.12
            f = 760 + 540 * math.sin(u * math.pi)
            env = math.sin(u * math.pi)
        phase += 2 * math.pi * f / SR
        out.append((math.sin(phase) + 0.22 * math.sin(2 * phase)) * env)
    return out


def gen_slam():
    # Heavy security shutter / counter impact slam!
    rng = random.Random(31)
    n = int(SR * 0.26)
    out = []
    phase = 0.0
    lp = 0.0
    for i in range(n):
        t = i / SR
        f = 155 * math.exp(-t * 18) + 42
        phase += 2 * math.pi * f / SR
        noise = rng.uniform(-1, 1)
        lp = 0.7 * lp + 0.3 * noise
        clank = (math.sin(2 * math.pi * 620 * t) + 0.6 * math.sin(2 * math.pi * 980 * t)) * math.exp(-t * 28) * 0.45
        out.append(math.sin(phase) * math.exp(-t * 10) + lp * math.exp(-t * 22) * 0.8 + clank)
    return out


def gen_rocket():
    # Thrilling upward firework / salted-fish rocket boost whoosh!
    rng = random.Random(77)
    n = int(SR * 0.45)
    out = []
    phase = 0.0
    lp = 0.0
    for i in range(n):
        t = i / SR
        u = t / 0.45
        f = 320 + 1150 * (u ** 1.3)
        phase += 2 * math.pi * f / SR
        noise = rng.uniform(-1, 1)
        lp = 0.6 * lp + 0.4 * noise
        fizz = (noise - lp * 0.4) * (0.4 + 0.6 * math.sin(u * math.pi))
        whistle = math.sin(phase) * 0.38 * math.sin(u * math.pi)
        out.append((fizz * 0.65 + whistle) * math.exp(-max(0, u - 0.72) * 8))
    return out


def gen_slice():
    # Silky samurai / firework blade swoosh!
    rng = random.Random(19)
    n = int(SR * 0.17)
    out = []
    lp = 0.0
    for i in range(n):
        t = i / SR
        u = t / 0.17
        noise = rng.uniform(-1, 1)
        alpha = 0.12 + 0.72 * (1 - u)
        lp = (1 - alpha) * lp + alpha * noise
        whoosh = (noise - lp * 0.45) * math.sin(u * math.pi)
        zing = math.sin(2 * math.pi * (2100 - 1100 * u) * t) * math.exp(-t * 20) * 0.32
        out.append(whoosh * 0.78 + zing)
    return out


def gen_firework():
    # Deep festive firework bloom + shimmering golden crackle sparkles!
    rng = random.Random(99)
    n = int(SR * 0.64)
    out = []
    lp = 0.0
    for i in range(n):
        t = i / SR
        noise = rng.uniform(-1, 1)
        lp = 0.90 * lp + 0.10 * noise
        boom = (lp * 1.55 + math.sin(2 * math.pi * (62 * math.exp(-t * 3) + 34) * t) * 0.8) * math.exp(-t * 7.5)
        crackle = 0.0
        if t > 0.07 and rng.random() < 0.048 * math.exp(-(t - 0.07) * 3.4):
            crackle = rng.uniform(-1, 1) * 1.35
        shimmer = math.sin(2 * math.pi * 2400 * t) * 0.06 * math.exp(-max(0, t - 0.06) * 5) if t > 0.06 else 0.0
        out.append(boom + crackle * 0.65 + shimmer)
    return out


def main():
    gens = {
        "click": gen_click,
        "pop": gen_pop,
        "squish": gen_squish,
        "boing": gen_boing,
        "jump": gen_jump,
        "crack": gen_crack,
        "fish_slap": gen_fish_slap,
        "coin": gen_coin,
        "combo": gen_combo,
        "win": gen_win,
        "fail": gen_fail,
        "alarm": gen_alarm,
        "heartbeat": gen_heartbeat,
        "giggle": gen_giggle,
        "slam": gen_slam,
        "rocket": gen_rocket,
        "slice": gen_slice,
        "firework": gen_firework,
    }
    total = 0
    for name, fn in gens.items():
        sz = write_mp3(name, fn())
        total += sz
        print(f"  {name}.mp3 -> {sz/1024:.1f} KB")
    print(f"Total {len(gens)} SFX MP3 size: {total/1024:.1f} KB")


if __name__ == "__main__":
    main()
