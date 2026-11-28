# Cuts the openly licensed recordings from the Blanket project into small seamless loops (assets/snd-*.mp3).
# Usage: python3 tools/sounds.py path/to/blanket/data/resources/sounds      (credits: assets/SOUNDS.md)
import subprocess, sys, numpy as np
SRC, SR, PAD = sys.argv[1], 44100, 1.0

def load(name, start, length, filters):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(start), '-t', str(length), '-i', f'{SRC}/{name}.ogg', '-af', filters,
                          '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).copy()

def level(x, rms_db, peak_db=-2.5):
    x *= 10 ** (rms_db / 20) / np.sqrt(np.mean(x ** 2))
    # Round off only the rare peaks above the ceiling, so the rest stays untouched.
    top = 10 ** (peak_db / 20); knee = top * .7; over = np.abs(x) > knee
    x[over] = np.sign(x[over]) * (knee + (top - knee) * np.tanh((np.abs(x[over]) - knee) / (top - knee)))
    return x

def save(name, x, kbps):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k',
                    f'assets/snd-{name}.mp3'], input=x.astype(np.float32).tobytes(), check=True)

def loop(name, source, start, length, fade, rms, kbps, filters):
    x = load(source, start, length + fade + 1, filters); n, f = int(length * SR), int(fade * SR); assert len(x) >= n + f, (name, len(x))
    out = x[:n].copy(); k = np.linspace(0, 1, f)[:, None]
    # The tail fades into the head, so the end of the loop runs straight into its beginning.
    out[:f] = x[:f] * np.sqrt(k) + x[n:n + f] * np.sqrt(1 - k)
    out = level(out, rms)
    # A copy of the first second follows the loop; the player loops a window of exactly `length` seconds inside the file.
    save(name, np.concatenate([out, out[:int(PAD * SR)]]), kbps)

# rain: a little less top end, so it never sounds like radio hiss
loop('rain', 'rain', 4, 45, 3, -24, 128, 'highpass=f=60,treble=g=-5:f=7000,lowpass=f=12000')
loop('waves', 'waves', 8, 70, 3, -23, 112, 'highpass=f=40')
loop('birds', 'birds', 50, 70, 3, -30, 112, 'highpass=f=150')
loop('stream', 'stream', 20, 24, 3, -30, 96, 'highpass=f=80,lowpass=f=9000')
t = load('storm', 1.55, 8.8, 'highpass=f=30'); f = int(.25 * SR); t[:f] *= np.linspace(0, 1, f)[:, None]; g = int(1.2 * SR); t[-g:] *= np.linspace(1, 0, g)[:, None]
save('thunder', level(t, -19), 112)
