#!/usr/bin/env python3
"""
Synthesizes an original, royalty-free 116.0 BPM stereo Electro-Swing / Gentleman Waltz BGM
(`games/track2-06-elegance-rhythm/assets/elegance_bgm.mp3`, 44.1 kHz 128 kbps MP3)
and exports its sample-accurate 3-lane beatmap (`games/track2-06-elegance-rhythm/beatmap.js`).

Musical style:
  - Upbeat 116.0 BPM French-Cafe Electro-Swing / Gentleman Groove (16 bars = 64 beats, ~34.85s)
  - Punchy Electro-Swing kick on 1 & 3 (+ club four-on-the-floor lift in Acts 3-4)
  - Crisp snappy handclap + gentleman finger-snap on 2 & 4 + swung off-beat brushed hats
  - Bouncy upright pizzicato walking bass + syncopated Rhodes & French-Cafe chord stabs
  - Bright memorable Celesta + Brass-Bell lead melody & 360-spin pirouette arpeggios
  - +2 semitone Golden Hall key modulation on Bars 12-15 resolving to Beat 64.0 Grand Finale Bow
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
BPM = 116.0
BEAT = 60.0 / BPM  # 0.5172413793103449 s
TOTAL_BEATS = 64
DURATION = TOTAL_BEATS * BEAT + 1.75  # ~34.853 s


def clamp(v: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, v))


def midi_to_hz(m: float) -> float:
    return 440.0 * (2.0 ** ((m - 69.0) / 12.0))


def midi_to_pitch_rate(midi_n: int) -> float:
    """Compute harmonious playbackRate in [0.88, 1.52] relative to E5 (76) with octave folding."""
    eff = midi_n - 12 if midi_n >= 85 else midi_n
    rate = 2.0 ** ((eff - 76.0) / 12.0)
    return round(clamp(rate, 0.88, 1.52), 4)


def add_rhodes_stab(buf_l, buf_r, start_s: float, dur_s: float, midi: int, amp: float, pan: float = 0.0):
    """Crisp Electro-Swing Rhodes / Electric Piano chord stab with warm stereo tremolo."""
    n0 = int(start_s * SR)
    n1 = min(len(buf_l), int((start_s + dur_s + 0.24) * SR))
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
        att = min(1.0, dt / 0.005)
        env = att * math.exp(-dt * 2.35)
        if dt > dur_s:
            env *= math.exp(-(dt - dur_s) * 14.0)
        tine_env = math.exp(-dt * 22.0) * 0.22
        mod = 0.48 * math.exp(-dt * 5.5) * math.sin(w2 * (i - n0))
        sample = (
            math.sin(w1 * (i - n0) + mod)
            + 0.26 * math.sin(w2 * (i - n0))
            + 0.09 * math.sin(w3 * (i - n0))
            + tine_env * math.sin(w_tine * (i - n0))
        ) * env
        trem = 0.10 * math.sin(2.0 * math.pi * 4.8 * (i * inv_sr))
        buf_l[i] += sample * gl * (1.0 + trem)
        buf_r[i] += sample * gr * (1.0 - trem)


def add_lead_bell_brass(
    buf_l,
    buf_r,
    start_s: float,
    dur_s: float,
    midi: int,
    amp: float,
    pan: float = 0.0,
    brass_boost: float = 0.35,
):
    """Bright memorable Celesta + Electro-Swing Muted Brass-Bell lead tone."""
    n0 = int(start_s * SR)
    n1 = min(len(buf_l), int((start_s + dur_s + 0.24) * SR))
    if n0 >= n1 or n0 < 0:
        return
    freq = midi_to_hz(midi)
    w1 = 2.0 * math.pi * freq / SR
    w2 = w1 * 2.0
    w3 = w1 * 3.0
    w_bell = w1 * 4.01
    gl = amp * math.sqrt(0.5 * (1.0 - pan))
    gr = amp * math.sqrt(0.5 * (1.0 + pan))
    inv_sr = 1.0 / SR

    for i in range(n0, n1):
        dt = (i - n0) * inv_sr
        att = min(1.0, dt / 0.0025)
        env = att * math.exp(-dt * 4.6)
        if dt > dur_s:
            env *= math.exp(-(dt - dur_s) * 12.0)
        # Brass FM bite in first 90ms + sparkling celesta chime overtone
        fm_idx = brass_boost * (1.0 - math.exp(-dt * 55.0)) * math.exp(-dt * 9.0)
        chime = math.exp(-dt * 18.0) * 0.32 * math.sin(w_bell * (i - n0))
        s = (
            math.sin(w1 * (i - n0) + fm_idx * math.sin(w1 * (i - n0)))
            + 0.30 * math.sin(w2 * (i - n0))
            + 0.12 * brass_boost * math.sin(w3 * (i - n0))
            + chime
        ) * env
        buf_l[i] += s * gl
        buf_r[i] += s * gr


def add_upright_bass(buf_l, buf_r, start_s: float, dur_s: float, midi: int, amp: float):
    """Bouncy plucked Electro-Swing upright bass with punchy low end."""
    n0 = int(start_s * SR)
    n1 = min(len(buf_l), int((start_s + dur_s + 0.09) * SR))
    if n0 >= n1 or n0 < 0:
        return
    freq = midi_to_hz(midi)
    w1 = 2.0 * math.pi * freq / SR
    w2 = w1 * 2.0
    w3 = w1 * 3.0
    inv_sr = 1.0 / SR
    for i in range(n0, n1):
        dt = (i - n0) * inv_sr
        att = min(1.0, dt / 0.0045)
        env = att * math.exp(-dt * 4.4)
        if dt > dur_s:
            env *= math.exp(-(dt - dur_s) * 18.0)
        pluck = math.exp(-dt * 19.0) * 0.42
        s = (
            math.sin(w1 * (i - n0))
            + (0.42 + pluck) * math.sin(w2 * (i - n0))
            + 0.16 * math.sin(w3 * (i - n0))
        ) * env * amp
        buf_l[i] += s
        buf_r[i] += s


def add_punchy_kick(buf_l, buf_r, start_s: float, amp: float = 0.34):
    """Punchy Electro-Swing kick drum with tight transient click and warm sub thump."""
    n0 = int(start_s * SR)
    n1 = min(len(buf_l), n0 + int(0.19 * SR))
    if n0 >= n1 or n0 < 0:
        return
    phase = 0.0
    inv_sr = 1.0 / SR
    w_click = 2.0 * math.pi * 1450.0 * inv_sr
    for i in range(n0, n1):
        dt = (i - n0) * inv_sr
        f = 50.0 + 128.0 * math.exp(-dt * 42.0)
        phase += 2.0 * math.pi * f * inv_sr
        env = math.exp(-dt * 18.5)
        click = 0.22 * math.exp(-dt * 160.0) * math.sin(w_click * (i - n0))
        s = (math.sin(phase) * env + click) * amp
        buf_l[i] += s
        buf_r[i] += s


def add_clap_snap(buf_l, buf_r, start_s: float, amp: float = 0.26):
    """Crisp Electro-Swing layered handclap + gentleman finger-snap on beats 2 & 4."""
    rng = random.Random(int(start_s * 1000) + 91)
    n0 = int(start_s * SR)
    n1 = min(len(buf_l), n0 + int(0.085 * SR))
    if n0 >= n1 or n0 < 0:
        return
    inv_sr = 1.0 / SR
    w_body = 2.0 * math.pi * 1880.0 * inv_sr
    w_pop = 2.0 * math.pi * 1120.0 * inv_sr
    prev = 0.0
    for i in range(n0, n1):
        dt = (i - n0) * inv_sr
        # Classic multi-tap clap flam (0ms, 6ms, 12ms) + crisp tail
        flam = (
            math.exp(-dt * 85.0)
            + (0.75 * math.exp(-(dt - 0.006) * 75.0) if dt >= 0.006 else 0.0)
            + (0.62 * math.exp(-(dt - 0.012) * 52.0) if dt >= 0.012 else 0.0)
        )
        raw = rng.random() * 2.0 - 1.0
        bp = raw - 0.55 * prev
        prev = raw
        tonal = (0.55 * math.sin(w_body * (i - n0)) + 0.45 * math.sin(w_pop * (i - n0))) * math.exp(-dt * 78.0)
        s = (0.64 * bp * flam + 0.52 * tonal) * amp
        buf_l[i] += s * 0.93
        buf_r[i] += s * 1.07


def add_swing_hat(buf_l, buf_r, start_s: float, amp: float = 0.055, open_hat: bool = False, pan: float = 0.22):
    """Crisp brushed jazz hi-hat / shaker for infectious off-beat Electro-Swing bounce."""
    rng = random.Random(int(start_s * 1000) + 31)
    dur = 0.095 if open_hat else 0.040
    decay = 38.0 if open_hat else 98.0
    n0 = int(start_s * SR)
    n1 = min(len(buf_l), n0 + int(dur * SR))
    if n0 >= n1 or n0 < 0:
        return
    inv_sr = 1.0 / SR
    prev = 0.0
    for i in range(n0, n1):
        dt = (i - n0) * inv_sr
        raw = rng.random() * 2.0 - 1.0
        hp = raw - prev
        prev = raw
        s = hp * math.exp(-dt * decay) * amp
        buf_l[i] += s * (1.0 - pan * 0.5)
        buf_r[i] += s * (1.0 + pan * 0.5)


def build_song_and_beatmap():
    total_samples = int(DURATION * SR)
    buf_l = [0.0] * total_samples
    buf_r = [0.0] * total_samples

    # 16 Bars (64 beats @ 116.0 BPM):
    # French-Cafe / Electro-Swing Gentleman Progression (4-bar loop):
    #   Bar % 4 == 0: Am9   (A2=45 | A3 C4 E4 G4 B4)
    #   Bar % 4 == 1: Dm9   (D2=38 | F3 A3 C4 E4 A4)
    #   Bar % 4 == 2: G13   (G2=43 | F3 A3 B3 E4 G4)
    #   Bar % 4 == 3: Cmaj9 -> E7b9 turnaround!
    # Bars 12..15 lift +2 semitones (Bm9 -> Em9 -> A13 -> Dmaj9 / F#7b9) for Golden Hall Climax!
    bar_chords = [
        # Each bar has two 2-beat halves: [(bass_m, fifth_m, chord_ms), (bass_m, fifth_m, chord_ms)]
        [(45, 52, [57, 60, 64, 67, 71]), (45, 48, [57, 60, 64, 67, 71])],  # Am9
        [(38, 45, [53, 57, 60, 64, 69]), (38, 41, [53, 57, 60, 64, 69])],  # Dm9
        [(43, 50, [55, 59, 62, 64, 69]), (43, 47, [55, 59, 62, 65, 69])],  # G13
        [(36, 43, [55, 59, 62, 64, 67]), (40, 47, [56, 59, 62, 65, 68])],  # Cmaj9 -> E7b9
    ]

    for bar in range(16):
        shift = 2 if bar >= 12 else 0
        halves = bar_chords[bar % 4]
        b_bar = bar * 4

        for half_idx in range(2):
            bass_m, alt_m, chord_ms = halves[half_idx]
            b0 = b_bar + half_idx * 2

            # Walking / bouncing Electro-Swing upright bass on every beat + off-beat pickup
            add_upright_bass(buf_l, buf_r, b0 * BEAT, BEAT * 0.84, bass_m + shift, 0.23)
            add_upright_bass(buf_l, buf_r, (b0 + 1.0) * BEAT, BEAT * 0.78, alt_m + shift, 0.19)
            if bar >= 4:
                add_upright_bass(buf_l, buf_r, (b0 + 1.5) * BEAT, BEAT * 0.42, bass_m + 7 + shift, 0.13)

            # Bouncy Rhodes chord stabs: downbeat + off-beat Electro-Swing syncopation (beat + 0.5 / + 1.0)
            stab_offsets = [(0.0, 0.75, 0.082), (1.0, 0.68, 0.088)] if bar < 4 else [
                (0.0, 0.62, 0.082),
                (0.5, 0.42, 0.068),
                (1.0, 0.68, 0.092),
            ]
            for off_b, dur_mult, base_amp in stab_offsets:
                st_t = (b0 + off_b) * BEAT
                amp = base_amp * (1.12 if bar >= 12 else 1.0)
                for k, cm in enumerate(chord_ms):
                    add_rhodes_stab(
                        buf_l,
                        buf_r,
                        st_t + k * 0.008,
                        BEAT * dur_mult,
                        cm + shift,
                        amp=amp,
                        pan=-0.24 + k * 0.12,
                    )

        # Electro-Swing Drum & Snap Groove
        for sub in range(4):
            bt = b_bar + sub
            ts = bt * BEAT
            # Kick on 1 & 3 in Stages 1-2; full four-on-the-floor Electro-Swing pump in Stages 3-4!
            if sub in (0, 2):
                add_punchy_kick(buf_l, buf_r, ts, 0.34 if bar > 0 else 0.27)
            elif bar >= 8:
                add_punchy_kick(buf_l, buf_r, ts, 0.26)

            # Crisp handclap + gentleman snap on 2 & 4
            if sub in (1, 3):
                add_clap_snap(buf_l, buf_r, ts, 0.27 if bar < 12 else 0.30)

            # Off-beat open jazz hat ("oom-PAH-oom-PAH" electro-swing lift!) + subtle swing 16th tick
            add_swing_hat(
                buf_l,
                buf_r,
                ts + BEAT * 0.5,
                amp=0.062 if bar >= 4 else 0.044,
                open_hat=(bar >= 4),
                pan=0.24 if sub % 2 == 0 else -0.24,
            )
            if bar >= 8 and sub in (1, 3):
                add_swing_hat(buf_l, buf_r, ts + BEAT * 0.83, amp=0.034, open_hat=False, pan=-0.18)

    # Catchy 2-beat Intro Count-In Pickup (Beats 0.0, 0.5, 1.0, 1.5) so player locks onto 116 BPM immediately!
    for ib, im in [(0.0, 76), (0.5, 78), (1.0, 80), (1.5, 76)]:
        add_lead_bell_brass(buf_l, buf_r, ib * BEAT, 0.24, im, 0.125, (ib - 0.75) * 0.22, brass_boost=0.25)

    # Sample-Locked 78-Note 3-Lane Rhythm Chart!
    # Format: (beat, lane, type, dur_beats, melody_midi, stage, cue)
    #   lane: 0 = Left (Cyan), 1 = Center (Gold), 2 = Right (Rose)
    #   type: 'tap' | 'gold' | 'spin'
    chart_spec = [
        # === Stage 1: 第一幕 · 晚风霓虹巷 (Bars 0..3, 15 notes — teaches 3 lanes, gold accent, & rose spin!) ===
        (2.0,  0, "tap",  0.0, 81, 1, "优雅起步"),
        (3.0,  2, "tap",  0.0, 79, 1, ""),
        (4.0,  1, "tap",  0.0, 77, 1, ""),
        (5.0,  0, "tap",  0.0, 81, 1, ""),
        (6.0,  2, "tap",  0.0, 76, 1, ""),
        (7.0,  1, "tap",  0.0, 74, 1, ""),
        (8.0,  0, "tap",  0.0, 79, 1, ""),
        (9.0,  1, "tap",  0.0, 81, 1, ""),
        (9.5,  2, "tap",  0.0, 83, 1, "轻巧垫步"),
        (10.0, 1, "tap",  0.0, 79, 1, ""),
        (11.0, 0, "tap",  0.0, 74, 1, ""),
        (12.0, 2, "tap",  0.0, 76, 1, ""),
        (12.5, 1, "tap",  0.0, 79, 1, ""),
        (13.0, 0, "gold", 0.0, 84, 1, "重拍暴击!"),
        (14.0, 1, "spin", 1.5, 83, 1, "展臂360°转圈!"),

        # === Stage 2: 第二幕 · 雨夜小丑同台 (Bars 4..7, 19 notes — 0-1-2-1 staircases & dual waltz!) ===
        (16.0, 0, "tap",  0.0, 81, 2, "小丑同台齐舞!"),
        (17.0, 1, "tap",  0.0, 79, 2, ""),
        (17.5, 2, "tap",  0.0, 81, 2, ""),
        (18.0, 1, "tap",  0.0, 84, 2, ""),
        (19.0, 0, "tap",  0.0, 83, 2, ""),
        (20.0, 2, "tap",  0.0, 81, 2, ""),
        (20.5, 1, "tap",  0.0, 77, 2, "摇摆垫步!"),
        (21.0, 0, "gold", 0.0, 84, 2, "优雅暴击!"),
        (22.0, 2, "spin", 1.5, 81, 2, "右翼玫瑰旋!"),
        (24.0, 0, "tap",  0.0, 79, 2, ""),
        (24.5, 1, "tap",  0.0, 81, 2, ""),
        (25.0, 2, "tap",  0.0, 83, 2, ""),
        (26.0, 1, "tap",  0.0, 81, 2, ""),
        (26.5, 0, "tap",  0.0, 79, 2, ""),
        (27.0, 2, "gold", 0.0, 86, 2, "双人闪光!"),
        (28.0, 0, "tap",  0.0, 84, 2, ""),
        (28.5, 1, "tap",  0.0, 83, 2, ""),
        (29.0, 2, "tap",  0.0, 79, 2, ""),
        (30.0, 1, "spin", 1.5, 80, 2, "双人360°华尔兹!"),

        # === Stage 3: 第三幕 · 红毯墨镜男团 (Bars 8..11, 21 notes — boyband syncopated gold hits & waves!) ===
        (32.0, 1, "gold", 0.0, 84, 3, "墨镜男团登场!"),
        (33.0, 0, "tap",  0.0, 83, 3, ""),
        (33.5, 1, "tap",  0.0, 81, 3, ""),
        (34.0, 2, "tap",  0.0, 79, 3, ""),
        (34.5, 1, "tap",  0.0, 81, 3, ""),
        (35.0, 0, "tap",  0.0, 84, 3, ""),
        (36.0, 2, "tap",  0.0, 81, 3, ""),
        (36.5, 1, "tap",  0.0, 84, 3, ""),
        (37.0, 2, "gold", 0.0, 86, 3, "红毯快门!"),
        (38.0, 0, "spin", 1.5, 81, 3, "左翼潇洒旋!"),
        (40.0, 2, "tap",  0.0, 83, 3, ""),
        (40.5, 1, "tap",  0.0, 81, 3, ""),
        (41.0, 0, "tap",  0.0, 79, 3, ""),
        (41.5, 1, "tap",  0.0, 81, 3, ""),
        (42.0, 2, "gold", 0.0, 86, 3, "全团齐步!"),
        (42.5, 1, "tap",  0.0, 83, 3, ""),
        (43.0, 0, "tap",  0.0, 79, 3, ""),
        (44.0, 1, "tap",  0.0, 84, 3, ""),
        (44.5, 2, "tap",  0.0, 83, 3, ""),
        (45.0, 0, "gold", 0.0, 88, 3, "闪光定格!"),
        (46.0, 1, "spin", 1.5, 83, 3, "全团360°旋风转!"),

        # === Stage 4: 终幕高潮 · 金色维也纳殿堂 (Bars 12..16, +2 key lift, 23 notes + Finale Gentleman Bow!) ===
        (48.0, 1, "gold", 0.0, 86, 4, "升调金色殿堂!"),
        (49.0, 0, "tap",  0.0, 85, 4, ""),
        (49.5, 1, "tap",  0.0, 83, 4, ""),
        (50.0, 2, "tap",  0.0, 81, 4, ""),
        (50.5, 1, "tap",  0.0, 83, 4, ""),
        (51.0, 0, "gold", 0.0, 86, 4, "金殿重拍!"),
        (52.0, 2, "tap",  0.0, 83, 4, ""),
        (52.5, 1, "tap",  0.0, 86, 4, ""),
        (53.0, 0, "tap",  0.0, 88, 4, ""),
        (53.5, 1, "tap",  0.0, 86, 4, ""),
        (54.0, 2, "spin", 1.5, 83, 4, "金色流光旋!"),
        (56.0, 0, "gold", 0.0, 85, 4, "华尔兹高潮!"),
        (56.5, 1, "tap",  0.0, 83, 4, ""),
        (57.0, 2, "tap",  0.0, 81, 4, ""),
        (57.5, 1, "tap",  0.0, 83, 4, ""),
        (58.0, 0, "gold", 0.0, 85, 4, "优雅狂飙!"),
        (58.5, 1, "tap",  0.0, 86, 4, ""),
        (59.0, 2, "tap",  0.0, 88, 4, ""),
        (59.5, 0, "tap",  0.0, 85, 4, ""),
        (60.0, 2, "gold", 0.0, 86, 4, "荣耀前奏!"),
        (60.5, 0, "tap",  0.0, 88, 4, ""),
        (61.0, 1, "spin", 2.0, 90, 4, "终极玫瑰大回旋!"),
        (64.0, 1, "gold", 0.0, 86, 4, "优雅谢幕定格!"),
    ]

    exported_notes = []
    for idx, (bt, lane, kind, dur_b, midi_n, stg, cue) in enumerate(chart_spec):
        ts = bt * BEAT
        dur_s = dur_b * BEAT
        lane_pan = (lane - 1) * 0.24

        if kind == "spin":
            # Sparkling ascending French-Waltz pirouette arpeggio across the entire hold ribbon!
            steps = 7 if dur_b <= 1.6 else 9
            arp_intervals = [0, 2, 4, 7, 9, 12, 14, 16, 19]
            for s_i in range(steps):
                st_t = ts + (dur_s * s_i / steps)
                add_lead_bell_brass(
                    buf_l,
                    buf_r,
                    st_t,
                    0.34,
                    midi_n - 7 + arp_intervals[s_i % len(arp_intervals)],
                    0.135,
                    pan=clamp(lane_pan + math.sin(s_i * 1.1) * 0.28, -0.45, 0.45),
                    brass_boost=0.38,
                )
        elif kind == "gold":
            # Radiant brass-bell octave chord hit + crisp snap accent!
            add_lead_bell_brass(buf_l, buf_r, ts, 0.44, midi_n, 0.165, pan=lane_pan, brass_boost=0.65)
            add_lead_bell_brass(buf_l, buf_r, ts + 0.012, 0.38, midi_n - 12, 0.125, pan=-lane_pan * 0.5, brass_boost=0.72)
            add_clap_snap(buf_l, buf_r, ts, 0.18)
        else:
            add_lead_bell_brass(buf_l, buf_r, ts, 0.34, midi_n, 0.145, pan=lane_pan, brass_boost=0.34)

        exported_notes.append({
            "id": idx,
            "beat": bt,
            "time": round(ts, 4),
            "lane": lane,
            "type": kind,
            "dur": round(dur_s, 4),
            "pitchRate": midi_to_pitch_rate(midi_n),
            "stage": stg,
            "cue": cue,
        })

    # Grand Finale Beat 64.0 Golden Hall Resolving Major-9th Cadence (Dmaj9 / Bm9)!
    t_end = 64.0 * BEAT
    add_punchy_kick(buf_l, buf_r, t_end, 0.38)
    add_clap_snap(buf_l, buf_r, t_end, 0.32)
    add_upright_bass(buf_l, buf_r, t_end, 1.45, 38, 0.26)
    for k, cm in enumerate([57, 62, 66, 69, 73, 74]):
        add_rhodes_stab(buf_l, buf_r, t_end + k * 0.022, 1.45, cm, 0.095, -0.28 + k * 0.11)
        add_lead_bell_brass(buf_l, buf_r, t_end + k * 0.026, 1.25, cm + 12, 0.088, 0.28 - k * 0.11, brass_boost=0.55)

    # Soft master limiter / normalization to -1.3 dBFS (punchy, loud, crystal-clear, zero clipping)
    peak = max(
        max(abs(x) for x in buf_l),
        max(abs(x) for x in buf_r),
        1e-6,
    )
    gain = 0.86 / peak
    pcm = array.array("h")
    fade_out_start = int((DURATION - 0.50) * SR)
    for i in range(total_samples):
        env_end = 1.0
        if i > fade_out_start:
            env_end = max(0.0, (total_samples - i) / max(1, total_samples - fade_out_start))
        sl = max(-0.98, min(0.98, math.tanh(buf_l[i] * gain * 1.12) * env_end))
        sr_v = max(-0.98, min(0.98, math.tanh(buf_r[i] * gain * 1.12) * env_end))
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
        "// Auto-generated sample-accurate 116.0 BPM 3-lane beatmap for 《蛋仔节奏秀：优雅永不过时》",
        f"export const ELEGANCE_BPM = {BPM};",
        f"export const ELEGANCE_BEAT_SEC = {BEAT:.7f};",
        f"export const ELEGANCE_DURATION = {DURATION:.3f};",
        "export const ELEGANCE_BEATMAP = [",
    ]
    for n in exported_notes:
        cue_escaped = n["cue"].replace("'", "\\'")
        lines.append(
            f"  {{ id: {n['id']}, beat: {n['beat']}, time: {n['time']}, lane: {n['lane']}, "
            f"type: '{n['type']}', dur: {n['dur']}, pitchRate: {n['pitchRate']}, "
            f"stage: {n['stage']}, cue: '{cue_escaped}' }},"
        )
    lines.append("];\n")
    (GAME_DIR / "beatmap.js").write_text("\n".join(lines), encoding="utf-8")

    print(
        f"Generated {mp3_path.relative_to(ROOT)} ({mp3_path.stat().st_size / 1024:.1f} KB, {DURATION:.2f}s @ {BPM} BPM) "
        f"with {len(exported_notes)} sample-locked 3-lane rhythm notes!"
    )


if __name__ == "__main__":
    build_song_and_beatmap()
