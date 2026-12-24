#!/usr/bin/env python3
"""
Synthesizes an original, royalty-free 84.0 BPM stereo pure-music BGM
(`games/track2-06-elegance-rhythm/assets/elegance_bgm.mp3`, 44.1 kHz 128 kbps MP3)
and exports its sample-accurate beatmap (`games/track2-06-elegance-rhythm/beatmap.js`).

Musical style:
  - Warm Neo-Soul / French-Cafe Rhodes Electric Piano 9th chords with stereo tremolo
  - Sparkling Celesta / Music-Box syncopated melody & 360-spin ascending arpeggio flourishes
  - Upright pizzicato bass bounce + soft velvet kick + crisp Beat 2 & 4 finger-snaps
  - 12-bar (48-beat, ~36.2s) 4-Stage arc with +2 semitone Golden Waltz climax on Bars 10-12
"""
import array
import math
import pathlib
import random
import subprocess
import tempfile
import wave

ROOT = pathlib.Path("/home/antigravity/JihanZhuang/danzaixiaozhan")
GAME_DIR = ROOT / "games" / "track2-06-elegance-rhythm"
ASSETS_DIR = GAME_DIR / "assets"

SR = 44100
BPM = 84.0
BEAT = 60.0 / BPM  # 0.7142857142857143 s
TOTAL_BEATS = 48
DURATION = TOTAL_BEATS * BEAT + 1.9  # ~36.18 s


def midi_to_hz(m: float) -> float:
    return 440.0 * (2.0 ** ((m - 69.0) / 12.0))


def add_rhodes_note(buf_l, buf_r, start_s: float, dur_s: float, midi: int, amp: float, pan: float = 0.0):
    """Warm FM-tinged Rhodes electric piano tine + body with gentle stereo tremolo."""
    n0 = int(start_s * SR)
    n1 = min(len(buf_l), int((start_s + dur_s + 0.35) * SR))
    if n0 >= n1 or n0 < 0:
        return
    freq = midi_to_hz(midi)
    w1 = 2.0 * math.pi * freq / SR
    w2 = w1 * 2.0
    w3 = w1 * 3.0
    w_tine = w1 * 7.0
    gl = amp * math.sqrt(0.5 * (1.0 - pan))
    gr = amp * math.sqrt(0.5 * (1.0 + pan))
    inv_sr = 1.0 / SR

    for i in range(n0, n1):
        dt = (i - n0) * inv_sr
        if dt < 0.008:
            env = dt / 0.008
        else:
            env = math.exp(-dt * 1.65)
        if dt > dur_s:
            env *= math.exp(-(dt - dur_s) * 9.5)
        tine_env = math.exp(-dt * 18.0) * 0.20
        mod = 0.42 * math.exp(-dt * 4.2) * math.sin(w2 * (i - n0))
        sample = (
            math.sin(w1 * (i - n0) + mod)
            + 0.24 * math.sin(w2 * (i - n0))
            + 0.07 * math.sin(w3 * (i - n0))
            + tine_env * math.sin(w_tine * (i - n0))
        ) * env
        # Subtle 4.2 Hz stereo autopan tremolo
        trem = 0.11 * math.sin(2.0 * math.pi * 4.2 * (i * inv_sr))
        buf_l[i] += sample * gl * (1.0 + trem)
        buf_r[i] += sample * gr * (1.0 - trem)


def add_celesta_note(buf_l, buf_r, start_s: float, dur_s: float, midi: int, amp: float, pan: float = 0.0):
    """Sparkling bell / music-box tone with crystalline overtone."""
    n0 = int(start_s * SR)
    n1 = min(len(buf_l), int((start_s + dur_s + 0.28) * SR))
    if n0 >= n1 or n0 < 0:
        return
    freq = midi_to_hz(midi)
    w1 = 2.0 * math.pi * freq / SR
    w_bell = w1 * 4.01  # Slight inharmonic chime shimmer
    w_oct = w1 * 2.0
    gl = amp * math.sqrt(0.5 * (1.0 - pan))
    gr = amp * math.sqrt(0.5 * (1.0 + pan))
    inv_sr = 1.0 / SR

    for i in range(n0, n1):
        dt = (i - n0) * inv_sr
        att = min(1.0, dt / 0.003)
        env = att * math.exp(-dt * 4.2)
        chime = math.exp(-dt * 16.0) * 0.34 * math.sin(w_bell * (i - n0))
        s = (math.sin(w1 * (i - n0)) + 0.26 * math.sin(w_oct * (i - n0)) + chime) * env
        buf_l[i] += s * gl
        buf_r[i] += s * gr


def add_upright_bass(buf_l, buf_r, start_s: float, dur_s: float, midi: int, amp: float):
    """Plucked warm acoustic upright bass."""
    n0 = int(start_s * SR)
    n1 = min(len(buf_l), int((start_s + dur_s + 0.12) * SR))
    if n0 >= n1 or n0 < 0:
        return
    freq = midi_to_hz(midi)
    w1 = 2.0 * math.pi * freq / SR
    w2 = w1 * 2.0
    w3 = w1 * 3.0
    inv_sr = 1.0 / SR
    for i in range(n0, n1):
        dt = (i - n0) * inv_sr
        att = min(1.0, dt / 0.006)
        env = att * math.exp(-dt * 3.4)
        if dt > dur_s:
            env *= math.exp(-(dt - dur_s) * 14.0)
        pluck = math.exp(-dt * 14.0) * 0.35
        s = (math.sin(w1 * (i - n0)) + (0.38 + pluck) * math.sin(w2 * (i - n0)) + 0.14 * math.sin(w3 * (i - n0))) * env * amp
        buf_l[i] += s
        buf_r[i] += s


def add_soft_kick(buf_l, buf_r, start_s: float, amp: float = 0.28):
    n0 = int(start_s * SR)
    n1 = min(len(buf_l), n0 + int(0.18 * SR))
    if n0 >= n1 or n0 < 0:
        return
    phase = 0.0
    inv_sr = 1.0 / SR
    for i in range(n0, n1):
        dt = (i - n0) * inv_sr
        f = 52.0 + 92.0 * math.exp(-dt * 34.0)
        phase += 2.0 * math.pi * f * inv_sr
        env = math.exp(-dt * 17.0)
        s = math.sin(phase) * env * amp
        buf_l[i] += s
        buf_r[i] += s


def add_finger_snap(buf_l, buf_r, start_s: float, amp: float = 0.22):
    """Crisp gentleman finger-snap / rim click on beats 2 & 4."""
    rng = random.Random(int(start_s * 1000) + 77)
    n0 = int(start_s * SR)
    n1 = min(len(buf_l), n0 + int(0.075 * SR))
    if n0 >= n1 or n0 < 0:
        return
    inv_sr = 1.0 / SR
    w_body = 2.0 * math.pi * 1920.0 * inv_sr
    w_pop = 2.0 * math.pi * 1080.0 * inv_sr
    for i in range(n0, n1):
        dt = (i - n0) * inv_sr
        # Tiny 7ms pre- transient + main snap click (classic human finger snap!)
        snap_env = math.exp(-dt * 68.0) + (0.85 * math.exp(-(dt - 0.007) * 55.0) if dt >= 0.007 else 0.0)
        noise = (rng.random() * 2.0 - 1.0) * snap_env
        tonal = (0.55 * math.sin(w_body * (i - n0)) + 0.45 * math.sin(w_pop * (i - n0))) * math.exp(-dt * 75.0)
        s = (0.62 * noise + 0.58 * tonal) * amp
        buf_l[i] += s * 0.94
        buf_r[i] += s * 1.06


def add_shaker_tick(buf_l, buf_r, start_s: float, amp: float = 0.045, pan: float = 0.25):
    rng = random.Random(int(start_s * 1000) + 19)
    n0 = int(start_s * SR)
    n1 = min(len(buf_l), n0 + int(0.038 * SR))
    if n0 >= n1 or n0 < 0:
        return
    inv_sr = 1.0 / SR
    prev = 0.0
    for i in range(n0, n1):
        dt = (i - n0) * inv_sr
        raw = rng.random() * 2.0 - 1.0
        hp = raw - prev
        prev = raw
        s = hp * math.exp(-dt * 95.0) * amp
        buf_l[i] += s * (1.0 - pan * 0.5)
        buf_r[i] += s * (1.0 + pan * 0.5)


def build_song_and_beatmap():
    total_samples = int(DURATION * SR)
    buf_l = [0.0] * total_samples
    buf_r = [0.0] * total_samples

    # 12 Bars (4 beats per bar = 48 beats):
    # Bars 0..8 in C major / A minor neo-soul (Fmaj9 - G13 - Em9 - Am9),
    # Bars 9..11 lift +2 semitones to D major / B minor (Gmaj9 - A13 - F#m9 - Bm9) for Golden Climax!
    base_prog = [
        # (bass_midi, chord_midis)
        (41, [57, 60, 64, 67]),  # Fmaj9: F2 + A3 C4 E4 G4
        (43, [59, 62, 64, 67]),  # G6/9:  G2 + B3 D4 E4 G4
        (40, [59, 62, 64, 67]),  # Em7:   E2 + B3 D4 E4 G4
        (45, [60, 64, 67, 71]),  # Am9:   A2 + C4 E4 G4 B4
    ]

    for bar in range(12):
        shift = 2 if bar >= 9 else 0
        # 2 chords per bar (2 beats each) for rich French-cafe harmonic motion!
        for half in range(2):
            chord_idx = (bar * 2 + half) % 4
            bass_m, chord_ms = base_prog[chord_idx]
            b0 = bar * 4 + half * 2
            t0 = b0 * BEAT

            # Rolled lush Rhodes chord
            for k, cm in enumerate(chord_ms):
                add_rhodes_note(
                    buf_l, buf_r,
                    t0 + k * 0.024,
                    BEAT * 1.92,
                    cm + shift,
                    amp=0.095 if bar < 9 else 0.11,
                    pan=-0.22 + k * 0.15,
                )

            # Bouncy walking upright bass (root on beat, fifth/octave bounce on off-beat)
            add_upright_bass(buf_l, buf_r, t0, BEAT * 0.88, bass_m + shift, 0.21)
            add_upright_bass(buf_l, buf_r, (b0 + 1.0) * BEAT, BEAT * 0.72, bass_m + 7 + shift, 0.16)
            if bar >= 3:
                add_upright_bass(buf_l, buf_r, (b0 + 1.5) * BEAT, BEAT * 0.42, bass_m + 5 + shift, 0.12)

        # Groove percussion per bar
        for sub in range(4):
            bt = bar * 4 + sub
            ts = bt * BEAT
            if sub in (0, 2):
                add_soft_kick(buf_l, buf_r, ts, 0.27 if bar > 0 else 0.19)
            if sub in (1, 3):
                add_finger_snap(buf_l, buf_r, ts, 0.25)
            add_shaker_tick(buf_l, buf_r, ts + BEAT * 0.5, 0.042 if bar >= 3 else 0.025, 0.25 if sub % 2 == 0 else -0.25)

    # Final resolving velvet major-9th cadence on Beat 48.0 (bar 12 downbeat)
    t_end = 48.0 * BEAT
    add_upright_bass(buf_l, buf_r, t_end, 1.5, 43, 0.22)
    for k, cm in enumerate([59, 62, 66, 69, 74]):
        add_rhodes_note(buf_l, buf_r, t_end + k * 0.03, 1.55, cm, 0.095, -0.25 + k * 0.12)
        add_celesta_note(buf_l, buf_r, t_end + k * 0.035, 1.35, cm + 12, 0.085, 0.25 - k * 0.12)

    # Catchy Celesta / Music-Box Melody + Interactive Beatmap!
    # Every tap/spin note coincides 100% with an audible sparkling melody note or spin arpeggio!
    # Format: (beat, type, dur_beats, melody_midi, stage, cue)
    chart_spec = [
        # --- Stage 1: 海边晚风步道 (Bars 0..2, gentle swagger taps + Spin #1) ---
        (2.0,  "tap",  0.0, 76, 1, "优雅起步"),
        (3.0,  "tap",  0.0, 79, 1, ""),
        (4.0,  "tap",  0.0, 81, 1, ""),
        (5.0,  "tap",  0.0, 79, 1, ""),
        (6.0,  "tap",  0.0, 76, 1, ""),
        (7.0,  "tap",  0.0, 74, 1, ""),
        (8.0,  "tap",  0.0, 76, 1, ""),
        (9.0,  "tap",  0.0, 79, 1, ""),
        (10.0, "spin", 1.5, 84, 1, "展臂360°转圈!"),

        # --- Stage 2: 雨夜路灯·惊魂小丑同台! (Bars 3..5, syncopated swagger + Spin #2) ---
        (12.0, "tap",  0.0, 81, 2, "小丑同台齐舞!"),
        (13.0, "tap",  0.0, 79, 2, ""),
        (14.0, "tap",  0.0, 76, 2, ""),
        (15.0, "tap",  0.0, 79, 2, ""),
        (16.0, "tap",  0.0, 81, 2, ""),
        (16.5, "tap",  0.0, 83, 2, "垫步!"),
        (17.0, "tap",  0.0, 84, 2, ""),
        (18.0, "tap",  0.0, 83, 2, ""),
        (19.0, "tap",  0.0, 79, 2, ""),
        (20.0, "tap",  0.0, 76, 2, ""),
        (21.0, "tap",  0.0, 79, 2, ""),
        (22.0, "spin", 1.5, 86, 2, "双人360°华尔兹!"),

        # --- Stage 3: 红毯闪光灯·墨镜六小只伴舞! (Bars 6..8, catchy groove + Spin #3) ---
        (24.0, "tap",  0.0, 84, 3, "墨镜男团登场!"),
        (25.0, "tap",  0.0, 83, 3, ""),
        (25.5, "tap",  0.0, 81, 3, ""),
        (26.0, "tap",  0.0, 79, 3, ""),
        (27.0, "tap",  0.0, 81, 3, ""),
        (28.0, "tap",  0.0, 84, 3, ""),
        (29.0, "tap",  0.0, 83, 3, ""),
        (29.5, "tap",  0.0, 84, 3, "闪光垫步!"),
        (30.0, "tap",  0.0, 88, 3, ""),
        (31.0, "tap",  0.0, 84, 3, ""),
        (32.0, "tap",  0.0, 81, 3, ""),
        (33.0, "tap",  0.0, 83, 3, ""),
        (34.0, "spin", 1.5, 88, 3, "全团360°旋风转!"),

        # --- Stage 4: 金色维也纳殿堂·升调高潮! (Bars 9..11, +2 key lift + Finale Spin #4 + Gentleman Bow!) ---
        (36.0, "tap",  0.0, 86, 4, "升调金色殿堂!"),
        (37.0, "tap",  0.0, 85, 4, ""),
        (37.5, "tap",  0.0, 83, 4, ""),
        (38.0, "tap",  0.0, 81, 4, ""),
        (39.0, "tap",  0.0, 83, 4, ""),
        (40.0, "tap",  0.0, 86, 4, ""),
        (40.5, "tap",  0.0, 88, 4, "优雅连步!"),
        (41.0, "tap",  0.0, 90, 4, ""),
        (42.0, "tap",  0.0, 88, 4, ""),
        (43.0, "tap",  0.0, 86, 4, ""),
        (44.0, "spin", 2.0, 90, 4, "终极玫瑰大回旋!"),
        (47.0, "bow",  0.0, 86, 4, "优雅谢幕定格!"),
    ]

    # Gentle intro celesta pick-up notes on beats 0.0, 0.5, 1.0 so player immediately feels the 84 BPM pulse!
    for ib, im in [(0.0, 72), (0.5, 74), (1.0, 76), (1.5, 79)]:
        add_celesta_note(buf_l, buf_r, ib * BEAT, 0.35, im, 0.11, (ib - 0.75) * 0.2)

    exported_notes = []
    for idx, (bt, kind, dur_b, midi_n, stg, cue) in enumerate(chart_spec):
        ts = bt * BEAT
        dur_s = dur_b * BEAT
        if kind == "spin":
            # Sparkling music-box ascending pirouette arpeggio across the spin hold!
            steps = 7 if dur_b <= 1.6 else 9
            arp_intervals = [0, 2, 4, 7, 9, 12, 14, 16, 19]
            for s_i in range(steps):
                st_t = ts + (dur_s * s_i / steps)
                add_celesta_note(
                    buf_l, buf_r,
                    st_t,
                    0.42,
                    midi_n - 5 + arp_intervals[s_i % len(arp_intervals)],
                    0.135,
                    math.sin(s_i * 0.9) * 0.35,
                )
        elif kind == "bow":
            for k, off in enumerate([0, 4, 7, 12]):
                add_celesta_note(buf_l, buf_r, ts + k * 0.03, 0.95, midi_n + off - 7, 0.14, -0.2 + k * 0.13)
            add_finger_snap(buf_l, buf_r, ts, 0.28)
        else:
            add_celesta_note(buf_l, buf_r, ts, 0.45, midi_n, 0.145, 0.18 if idx % 2 == 0 else -0.18)

        exported_notes.append({
            "id": idx,
            "beat": bt,
            "time": round(ts, 4),
            "type": kind,
            "dur": round(dur_s, 4),
            "stage": stg,
            "cue": cue,
        })

    # Soft master limiter / normalization to -1.5 dBFS (crystal-clear, zero clipping)
    peak = max(
        max(abs(x) for x in buf_l),
        max(abs(x) for x in buf_r),
        1e-6,
    )
    gain = 0.84 / peak
    pcm = array.array("h")
    fade_out_start = int((DURATION - 0.55) * SR)
    for i in range(total_samples):
        env_end = 1.0
        if i > fade_out_start:
            env_end = max(0.0, (total_samples - i) / max(1, total_samples - fade_out_start))
        sl = max(-0.98, min(0.98, math.tanh(buf_l[i] * gain * 1.08) * env_end))
        sr_v = max(-0.98, min(0.98, math.tanh(buf_r[i] * gain * 1.08) * env_end))
        pcm.append(int(sl * 32760))
        pcm.append(int(sr_v * 32760))

    ASSETS_DIR.mkdir(parents=True, exist_ok=True)
    mp3_path = ASSETS_DIR / "elegance_bgm.mp3"
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tf:
        wav_path = pathlib.Path(tf.name)

    try:
        with wave.open(str(wav_path), "wb") as wf:
            wf.setnchannels(2)
            wf.setsampwidth(2)
            wf.setframerate(SR)
            wf.writeframes(pcm.tobytes())

        subprocess.run(
            [
                "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
                "-i", str(wav_path),
                "-ar", "44100", "-ac", "2", "-b:a", "128k",
                str(mp3_path),
            ],
            check=True,
        )
    finally:
        wav_path.unlink(missing_ok=True)

    # Write sample-accurate ES module beatmap.js
    lines = [
        "// Auto-generated sample-accurate 84.0 BPM beatmap for 《蛋仔节奏秀：优雅永不过时》",
        f"export const ELEGANCE_BPM = {BPM};",
        f"export const ELEGANCE_BEAT_SEC = {BEAT:.7f};",
        f"export const ELEGANCE_DURATION = {DURATION:.3f};",
        "export const ELEGANCE_BEATMAP = [",
    ]
    for n in exported_notes:
        cue_escaped = n["cue"].replace("'", "\\'")
        lines.append(
            f"  {{ id: {n['id']}, beat: {n['beat']}, time: {n['time']}, type: '{n['type']}', dur: {n['dur']}, stage: {n['stage']}, cue: '{cue_escaped}' }},"
        )
    lines.append("];\n")
    (GAME_DIR / "beatmap.js").write_text("\n".join(lines), encoding="utf-8")

    print(
        f"Generated {mp3_path.relative_to(ROOT)} ({mp3_path.stat().st_size / 1024:.1f} KB, {DURATION:.2f}s @ {BPM} BPM) "
        f"with {len(exported_notes)} sample-locked rhythm notes!"
    )


if __name__ == "__main__":
    build_song_and_beatmap()
