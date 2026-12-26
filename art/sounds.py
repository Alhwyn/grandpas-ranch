"""Cuts the game's sounds out of free recordings and plays its guitar tunes: python3 art/sounds.py <recordings> src/sound

<recordings> holds clones of github.com/facebookincubator/meta-open-sound and github.com/robj1925/free-sfx-library.
Credits are in README.md. Needs numpy, scipy and ffmpeg.
"""
import glob
import os
import subprocess
import sys

import numpy as np
from scipy.signal import butter, fftconvolve, sosfiltfilt

RATE = 44100
home, out = sys.argv[1:3]
only = sys.argv[3:]
OCULUS = f'{home}/facebookincubator/meta-open-sound/corpora/oculus-audio-pack/ogg/'
NYLON = f'{home}/facebookincubator/meta-open-sound/systems/instruments/meta-nylon-guitar/ogg/'
FREE = f'{home}/robj1925/free-sfx-library/sounds/lavender-cc0-sounds/'
MUD, RPG, KENNEY = FREE + '25-CC0-mud-sfx/mud_', FREE + '80-CC0-RPG-SFX/', FREE + 'kenney_rpgaudio/Audio/'


def read(path, channels=1):
    data = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', str(channels), '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    sound = np.frombuffer(data, np.float32).astype(np.float64)
    return sound.reshape(-1, channels).T if channels > 1 else sound


def write(name, sound, kbps=64):
    peak = np.abs(sound).max()
    if peak > 0.97:
        sound = sound * 0.97 / peak
    channels = 1 if sound.ndim == 1 else 2
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', str(channels), '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', f'{out}/{name}.mp3'],
                   input=sound.T.astype(np.float32).tobytes(), check=True)
    print(f'{name:12} {sound.shape[-1] / RATE:6.2f} s  loudness {loudness(sound):.3f}')


def filtered(sound, kind, edge):
    return sosfiltfilt(butter(2, edge, kind, fs=RATE, output='sos'), sound)


def slower(sound, by):
    """Plays it at another speed, which also makes it deeper."""
    return np.interp(np.arange(0, len(sound) - 1, by), np.arange(len(sound)), sound)


def level(sound, span=0.04):
    n = int(span * RATE)
    return np.sqrt(np.maximum(0, np.convolve(sound * sound, np.ones(n) / n, 'same')))


def loudness(sound):
    return max(level(s).max() for s in np.atleast_2d(sound))


def cut(path, start=None, length=None, loud=0.2, low=None, high=None, speed=1, fade=0.06):
    """One take: from the moment it starts, at a set loudness, with soft ends."""
    sound = read(path) if isinstance(path, str) else path
    if speed != 1:
        sound = slower(sound, speed)
    if start is None:
        start = max(0, np.argmax(np.abs(sound) > np.abs(sound).max() * 0.06) / RATE - 0.004)
    sound = sound[int(start * RATE):][:int(length * RATE) if length else None]
    if low:
        sound = filtered(sound, 'lowpass', low)
    if high:
        sound = filtered(sound, 'highpass', high)
    end = max(np.nonzero(level(sound) > loudness(sound) * 0.015)[0].max(), int(0.05 * RATE))
    sound = sound[:end].copy()
    soft = min(int(fade * RATE), len(sound) // 2)
    sound[:88] *= np.linspace(0, 1, 88)
    sound[-soft:] *= np.linspace(1, 0, soft) ** 2
    return sound * loud / loudness(sound)


def louder_parts(path, length, count, **how):
    """The liveliest stretches of a long recording, apart from each other."""
    sound = read(path)
    n = int(length * RATE)
    energy = np.convolve(sound * sound, np.ones(n), 'valid')
    takes = []
    for _ in range(count):
        at = int(energy.argmax())
        takes.append(cut(sound, at / RATE, length, **how))
        energy[max(0, at - n):at + n] = 0
    return takes


def loop(path, start, length, loud, channels=2, blend=2.0, high=60):
    """A stretch that runs into itself. The player loops between 0.1 s and 0.1 s before the end, clear of the file's own padding."""
    sound = read(path, channels)[:, int(start * RATE):int((start + length + blend) * RATE)]
    sound = np.stack([filtered(s, 'highpass', high) for s in sound])
    n = int(blend * RATE)
    ring = sound[:, :-n].copy()
    t = np.linspace(0, np.pi / 2, n)
    ring[:, :n] = ring[:, :n] * np.sin(t) + sound[:, -n:] * np.cos(t)
    ring *= loud / np.sqrt((ring ** 2).mean())
    return np.concatenate([ring, ring[:, :int(0.2 * RATE)]], axis=1)


def layer(*parts):
    """Several takes on top of each other, each with its own start."""
    size = max(int(at * RATE) + len(s) for at, s in parts)
    mix = np.zeros(size)
    for at, s in parts:
        mix[int(at * RATE):int(at * RATE) + len(s)] += s
    return mix


def makes():
    """Every file, by name. Takes of one kind are numbered."""
    sounds = {}

    def takes(name, list_):
        for i, s in enumerate(list_, 1):
            sounds[f'{name}-{i}'] = lambda s=s: s

    if not only or any(name.startswith(tuple('grab tear plant step path splash drop page'.split())) for name in only):
        bush = [OCULUS + f'VEGELeaf_MovementThroughBushes_OS_0{i}.ogg' for i in (1, 2, 3)]
        takes('grab', [s for p in bush for s in louder_parts(p, 0.30, 2, loud=0.16, high=500, fade=0.12)])
        # Roots letting go of wet earth.
        takes('tear', [cut(f'{MUD}{n}.ogg', loud=0.24, low=6500) for n in ('02', '12', '20', '06', '13')])
        dirt = [OCULUS + f'FEETHmn_ShoeDirtWalk_OS_0{i}.ogg' for i in range(1, 6)]
        takes('plant', [layer((0, cut(dirt[i], loud=0.18, speed=0.72, low=3800)), (0.10, cut(f'{MUD}{n}.ogg', loud=0.10, low=3000))) for i, n in ((0, '25'), (2, '08'), (4, '10'))])
        takes('step', [cut(OCULUS + f'FEETHmn_ShoeGrassWalk_OS_0{i}.ogg', loud=0.15, low=7000, length=0.5) for i in range(1, 6)])
        takes('path', [cut(p, loud=0.15) for p in dirt])
        takes('splash', louder_parts(OCULUS + 'WATRPlmb_FaucetWaterRun_LOOP_01.ogg', 0.85, 3, loud=0.12, low=9000, fade=0.45))
        takes('drop', [cut(KENNEY + 'dropLeather.ogg', loud=0.2), cut(RPG + 'item_wood_02.ogg', loud=0.14, low=4000), cut(FREE + 'kenney_impactsounds/Audio/impactSoft_medium_001.ogg', loud=0.18)])
        takes('page', [cut(KENNEY + f'bookFlip{i}.ogg', loud=0.12) for i in (1, 2, 3)])
    plop = FREE + '100-CC0-SFX/plop_'
    sounds['pop-1'] = lambda: cut(plop + '01.ogg', loud=0.2)
    sounds['pop-2'] = lambda: cut(plop + '02.ogg', loud=0.2)
    sounds['coins-1'] = lambda: cut(KENNEY + 'handleCoins.ogg', loud=0.17)
    sounds['coins-2'] = lambda: cut(KENNEY + 'handleCoins2.ogg', loud=0.14)
    sounds['coins-3'] = lambda: cut(RPG + 'item_coins_02.ogg', loud=0.16)
    sounds['coin-1'] = lambda: cut(RPG + 'item_coins_01.ogg', loud=0.12)
    sounds['coin-2'] = lambda: cut(OCULUS + 'OBJCoin_CoinDrop_OS_01.ogg', loud=0.12)
    sounds['stamp-1'] = lambda: cut(KENNEY + 'bookPlace1.ogg', loud=0.3)
    sounds['thump-1'] = lambda: cut(OCULUS + 'WOODImpt_LargeWoodDrop_OS_01.ogg', loud=0.34)
    sounds['no-1'] = lambda: cut(OCULUS + 'UIClick_WoodBack_OS_01.ogg', loud=0.14)
    sounds['chime-1'] = lambda: cut(OCULUS + 'UIMisc_BelltreeUp_OS_01.ogg', length=3.2, loud=0.12, fade=1.6)
    sounds['chime-2'] = lambda: cut(OCULUS + 'MUSCChim_WindChimes_LOOP_01.ogg', start=5.9, length=2.4, loud=0.10, fade=1.2)
    sounds['bell-1'] = lambda: cut(FREE + '100-CC0-SFX/bell_01.ogg', loud=0.16)
    sounds['cheer-1'] = lambda: cut(OCULUS + 'MUSCStngr_AcousticGuitarPositive_OS_01.ogg', loud=0.24, fade=0.5)
    sounds['cheer-2'] = lambda: cut(OCULUS + 'MUSCStngr_AcousticGuitarPositive_OS_02.ogg', loud=0.24, fade=0.5)
    sounds['thunder-1'] = lambda: cut(FREE + '100-cc0-sfx-2/sfx100v2_thunder_01.ogg', loud=0.5, fade=1)
    sounds['fire-1'] = lambda: cut(FREE + '100-cc0-sfx-2/sfx100v2_air_01.ogg', loud=0.3, low=1500, speed=0.7, fade=0.7)
    sounds['hen-1'] = lambda: cut(OCULUS + 'BIRDFowl_Chicken_OS_01.ogg', start=0, loud=0.16)
    sounds['duck-1'] = lambda: cut(OCULUS + 'BIRDFowl_Duck_OS_01.ogg', length=1.3, loud=0.16, fade=0.1)
    sounds['pig-1'] = lambda: cut(OCULUS + 'ANMLFarm_PigSqueal_OS_01.ogg', loud=0.12, low=5000, speed=0.8)
    sounds['pig-2'] = lambda: cut(OCULUS + 'ANMLFarm_PigSqueal_OS_02.ogg', loud=0.12, low=5000, speed=0.8)
    sounds['sheep-1'] = lambda: cut(OCULUS + 'ANMLFarm_Sheep_OS_01.ogg', loud=0.17)
    sounds['sheep-2'] = lambda: cut(OCULUS + 'ANMLFarm_Sheep_OS_02.ogg', loud=0.17)
    # Nobody gives away a good cow, so she is a sheep played slowly.
    sounds['cow-1'] = lambda: cut(OCULUS + 'ANMLFarm_Sheep_OS_01.ogg', loud=0.22, speed=0.46, low=1300, fade=0.3)
    for i, n in enumerate((1, 2, 3), 1):
        sounds[f'bird-{i}'] = lambda n=n: cut(OCULUS + f'AMBForst_ForestBirds_OS_0{n}.ogg', loud=0.06, high=900, fade=0.6)
    return sounds


# ---- Guitar ----

NAMES = 'C Cs D Ds E F Fs G Gs A As B'.split()
STRINGS = {'LowE': 40, 'A': 45, 'D': 50, 'G': 55, 'B': 59, 'HighE': 64}
known = {}


def note(midi):
    """A played note of the nylon guitar. Missing ones are bent from the nearest."""
    if midi not in known:
        best = None
        for off in (0, -1, 1, -2, 2, -3, 3):
            name = f'{NAMES[(midi + off) % 12]}{(midi + off) // 12 - 1}'
            found = sorted(glob.glob(f'{NYLON}*Vel01Finger_{name}_01.ogg'))
            # An open or low position rings longest: that is the highest string that has the note.
            found.sort(key=lambda p: -max((v for k, v in STRINGS.items() if f'String{k}_' in p), default=0))
            if found:
                sound = read(found[0])
                sound = sound[max(0, np.argmax(np.abs(sound) > 0.02) - 60):]
                best = slower(sound, 2 ** (-off / 12)) if off else sound
                break
        # Strings drift, so each note is measured and bent true.
        ring = best[3000:3000 + RATE]
        power = np.abs(np.fft.rfft(ring * np.hanning(len(ring)), 1 << 18))
        pitch = np.fft.rfftfreq(1 << 18, 1 / RATE)
        want = 440 * 2 ** ((midi - 69) / 12)
        close = (pitch > want * 0.95) & (pitch < want * 1.05)
        best = slower(best, want / pitch[close][power[close].argmax()])
        known[midi] = best / loudness(best)
    return known[midi]


CHORDS = {  # bass, then the three the fingers roll over
    'C': (48, 55, 60, 64), 'G': (43, 55, 59, 62), 'Am': (45, 57, 60, 64), 'F': (41, 57, 60, 65), 'Em': (40, 55, 59, 64),
    'D': (50, 57, 62, 66), 'Dm': (50, 57, 62, 65), 'C/E': (40, 55, 60, 64), 'G/B': (47, 55, 59, 62), 'Bm': (47, 54, 59, 62), 'A': (45, 57, 61, 64), 'D/Fs': (42, 57, 62, 66),
}


def perform(beat, bars, seed, meter, tail=5.0):
    """bars: (chord, melody), where melody lists (beat, note, beats held). Eighths roll underneath."""
    rng = np.random.default_rng(seed)
    total = int((len(bars) * meter * beat + tail) * RATE)
    dry = np.zeros((2, total))

    def pluck(at, midi, loud, held, side):
        sound = note(midi)
        at = max(0, at + rng.normal(0, 0.007))
        start = int(at * RATE)
        n = min(len(sound), total - start, int((held + 0.25) * RATE))
        part = sound[:n] * loud * rng.uniform(0.86, 1.08)
        soft = min(n, int(0.22 * RATE))
        part[-soft:] *= np.linspace(1, 0, soft) ** 1.5
        dry[0, start:start + n] += part * np.sqrt(0.5 - side / 2)
        dry[1, start:start + n] += part * np.sqrt(0.5 + side / 2)

    roll = [0, 2, 1, 3, 2, 1] if meter == 3 else [0, 2, 1, 3, 0, 2, 3, 1]
    for b, (chord, melody) in enumerate(bars):
        start = b * meter * beat
        tones = CHORDS[chord]
        # Slows a touch into the last two bars.
        late = max(0, b - len(bars) + 2) * 0.12
        busy = {round(at * 2) for at, *_ in melody}
        if b == len(bars) - 1:
            for k, midi in enumerate(tones):
                pluck(start + late + k * 0.07, midi, 0.17, 4.5, -0.25 + k * 0.12)
        else:
            for k, tone in enumerate(roll):
                if k and k in busy and rng.random() < 0.6:
                    continue
                pluck(start + late + k * beat / 2, tones[tone], 0.19 if k == 0 else 0.10 if tone == 0 else 0.075, meter * beat - k * beat / 2 + 0.2, -0.25 + tone * 0.1)
        for at, midi, held in melody:
            pluck(start + late + at * beat, midi, 0.23, held * beat + 0.5, 0.2)
    # A small wooden room.
    n = int(1.3 * RATE)
    decay = np.exp(-np.arange(n) / RATE * 4.6)
    room = [filtered(rng.normal(size=n) * decay, 'lowpass', 3800) for _ in range(2)]
    wet = np.stack([fftconvolve(d, r / np.sqrt((r ** 2).sum()))[:total] for d, r in zip(dry, room)])
    mix = np.stack([filtered(s, 'highpass', 55) for s in dry + wet * 0.22])
    fade = int(1.5 * RATE)
    mix[:, -fade:] *= np.linspace(1, 0, fade)
    return mix * 0.24 / loudness(mix)


def morning():
    """A slow waltz in G for a day in the field."""
    G4, A4, B4, C5, D5, E5, Fs4, D4, E4 = 67, 69, 71, 72, 74, 76, 66, 62, 64
    a = [('G', [(0, B4, 2), (2, D5, 1)]), ('G/B', [(0, D5, 3)]), ('C', [(0, E5, 1), (1, D5, 1), (2, C5, 1)]), ('G', [(0, B4, 3)]),
         ('Am', [(0, C5, 2), (2, B4, 1)]), ('D', [(0, A4, 2), (2, Fs4, 1)]), ('G', [(0, G4, 3)]), ('D', [])]
    b = [('Em', [(0, G4, 1), (1, B4, 2)]), ('Bm', [(0, D5, 2), (2, B4, 1)]), ('C', [(0, C5, 1), (1, B4, 1), (2, A4, 1)]), ('G', [(0, B4, 3)]),
         ('Am', [(0, C5, 1), (1, E5, 2)]), ('D', [(0, D5, 2), (2, C5, 1)]), ('G', [(0, B4, 3)]), ('D', [(1, A4, 2)])]
    end = a[:6] + [('G', [(0, G4, 3)]), ('G', [])]
    return perform(60 / 92, a + b + end, 3, 3)


def porch():
    """An easier tune in C, for later in the day."""
    C5, D5, E5, G4, A4, B4, E4, F4, G5 = 72, 74, 76, 67, 69, 71, 64, 65, 79
    a = [('C', [(0, E5, 1.5), (1.5, D5, 0.5), (2, C5, 2)]), ('Am', [(1, A4, 1), (2, C5, 2)]), ('F', [(0, A4, 1.5), (1.5, C5, 0.5), (2, A4, 2)]), ('G', [(0, G4, 3)]),
         ('C', [(0, E5, 1.5), (1.5, D5, 0.5), (2, C5, 2)]), ('Em', [(1, B4, 1), (2, G4, 2)]), ('F', [(0, A4, 1), (1, G4, 1), (2, F4, 2)]), ('G', [(0, D5, 3)])]
    b = [('Am', [(0, C5, 2), (2, E5, 2)]), ('Em', [(0, D5, 1), (1, B4, 3)]), ('F', [(0, A4, 1), (1, C5, 1), (2, D5, 1), (3, C5, 1)]), ('C/E', [(0, G4, 4)]),
         ('Dm', [(0, F4, 1), (1, A4, 1), (2, D5, 2)]), ('G', [(0, D5, 1), (1, B4, 1), (2, G4, 2)]), ('C', [(0, C5, 4)]), ('C', [])]
    return perform(60 / 84, a + b, 8, 4)


sounds = makes()
loops = {
    'day': lambda: loop(OCULUS + 'WINDVege_LightWindTreesBirds_LOOP_01.ogg', 8, 40, 0.045),
    'rain': lambda: loop(OCULUS + 'RAINVege_ForestRain_LOOP_01.ogg', 2, 24, 0.07),
}
tunes = {'morning': morning, 'porch': porch}
os.makedirs(out, exist_ok=True)
for group, kbps in ((sounds, 80), (loops, 80), (tunes, 112)):
    for name, make in group.items():
        if only and not name.startswith(tuple(only)):
            continue
        write(name, make(), kbps)
