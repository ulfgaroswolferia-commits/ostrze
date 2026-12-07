"""Podgląd: contact sheet w docelowej skali i strona HTML odtwarzająca arkusze jak w grze."""
import json
import os

import numpy as np


def _wczytaj(sciezka):
    import OpenImageIO as oiio
    return oiio.ImageBuf(sciezka).get_pixels(oiio.FLOAT)


def _klatka(arkusz, j, d, i):
    r = j['frameW']
    w, c = d * j['rowsPerDirection'] + i // j['columns'], i % j['columns']
    return arkusz[w * r:(w + 1) * r, c * r:(c + 1) * r]


def _wysokosc_sylwetki(klatka):
    wiersze = np.where((klatka[..., 3] > 0.5).any(axis=1))[0]
    return (wiersze.max() - wiersze.min() + 1) if len(wiersze) else 1


def contact_sheet(arkusze_json, wysokosc_px, sciezka):
    """Klatka 0 każdego klipu (wiersze) we wszystkich kierunkach (kolumny), w skali docelowej, na szarym tle."""
    import OpenImageIO as oiio
    dane = []
    for js in arkusze_json:
        with open(js, encoding='utf-8') as f:
            dane.append((json.load(f), _wczytaj(js[:-5] + '.webp')))
    j0, a0 = dane[0]
    d_s = j0['directions'].index(2) if 2 in j0['directions'] else 0
    skala = wysokosc_px / _wysokosc_sylwetki(_klatka(a0, j0, d_s, 0))
    r = max(1, int(round(j0['frameW'] * skala)))
    kier = j0['directions']
    tlo = np.ones((len(dane) * r, len(kier) * r, 3), dtype=np.float32) * 0.75
    for wi, (j, a) in enumerate(dane):
        for d in range(len(kier)):
            buf = oiio.ImageBuf(np.ascontiguousarray(_klatka(a, j, d, 0)))
            mala = oiio.ImageBufAlgo.resize(buf, roi=oiio.ROI(0, r, 0, r, 0, 1, 0, 4)).get_pixels(oiio.FLOAT)
            alfa = mala[..., 3:4]
            obszar = tlo[wi * r:(wi + 1) * r, d * r:(d + 1) * r]
            obszar[:] = mala[..., :3] * alfa + obszar * (1 - alfa)
    os.makedirs(os.path.dirname(sciezka), exist_ok=True)
    oiio.ImageBuf(tlo).write(sciezka, oiio.UINT8)


STRONA = """<!doctype html>
<html lang="pl"><head><meta charset="utf-8"><title>Podgląd sprite'ów</title>
<style>
body {{ font-family: sans-serif; background: #8c8f94; color: #111; margin: 16px; }}
.klip {{ display: inline-block; margin: 8px; text-align: center; vertical-align: top; }}
.kadr {{ background-repeat: no-repeat; image-rendering: auto; background-color: #a9adb2; }}
button {{ margin: 2px; }}
</style></head><body>
<h1>Podgląd sprite'ów</h1>
<div>Kierunek: <span id="kierunki"></span> &nbsp; Skala:
<button onclick="ustawSkale(1)">1×</button><button onclick="ustawSkale(0)">docelowa</button></div>
<div id="klipy"></div>
<script>
const KLIPY = {dane};
let kier = 0, skalaPelna = 1;
const kontener = document.getElementById('klipy');
const el = KLIPY.map(k => {{
  const d = document.createElement('div'); d.className = 'klip';
  const kadr = document.createElement('div'); kadr.className = 'kadr';
  kadr.style.backgroundImage = `url('../sprites/${{k.plik}}')`;
  d.appendChild(kadr); d.appendChild(document.createTextNode(k.json.clip));
  kontener.appendChild(d);
  return {{k, kadr, i: 0, t: 0}};
}});
const kd = document.getElementById('kierunki');
KLIPY[0].json.directions.forEach((k, i) => {{
  const b = document.createElement('button'); b.textContent = k; b.onclick = () => kier = i; kd.appendChild(b);
}});
function ustawSkale(p) {{ skalaPelna = p; }}
let ost = performance.now();
function rysuj(teraz) {{
  const dt = (teraz - ost) / 1000; ost = teraz;
  for (const e of el) {{
    const j = e.k.json;
    e.t += dt; const krok = 1 / j.fps;
    while (e.t >= krok) {{ e.t -= krok; e.i = (e.i + 1) % j.frames; }}
    const s = skalaPelna ? 1 : e.k.skala;
    const w = j.frameW * s;
    const wiersz = kier * j.rowsPerDirection + Math.floor(e.i / j.columns), kol = e.i % j.columns;
    e.kadr.style.width = e.kadr.style.height = w + 'px';
    e.kadr.style.backgroundSize = (j.columns * w) + 'px auto';
    e.kadr.style.backgroundPosition = `-${{kol * w}}px -${{wiersz * w}}px`;
  }}
  requestAnimationFrame(rysuj);
}}
requestAnimationFrame(rysuj);
</script></body></html>
"""


def strona_html(katalog_sprite, sciezka, skala_docelowa=1.0):
    """Statyczna strona odtwarzająca wszystkie arkusze z katalogu (JS, prawdziwe fps, przełącznik kierunków)."""
    klipy = []
    for nazwa in sorted(os.listdir(katalog_sprite)):
        if nazwa.endswith('.json'):
            with open(os.path.join(katalog_sprite, nazwa), encoding='utf-8') as f:
                klipy.append({'plik': nazwa[:-5] + '.webp', 'json': json.load(f), 'skala': skala_docelowa})
    os.makedirs(os.path.dirname(sciezka), exist_ok=True)
    with open(sciezka, 'w', encoding='utf-8') as f:
        f.write(STRONA.format(dane=json.dumps(klipy, ensure_ascii=False)))
