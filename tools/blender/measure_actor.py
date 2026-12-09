"""Mierzy dokładne parametry kalibracji (frameScale, anchorY, anchorYByDir) z wypalonego arkusza Idle."""
import json
import os
import sys

import bpy
import numpy as np


def measure(model_id, actors_dir):
    model_dir = os.path.join(actors_dir, model_id)
    jsons = sorted(f for f in os.listdir(model_dir) if f.endswith('.json'))
    idle_json = next((f for f in jsons if '__Idle' in f), jsons[0])
    with open(os.path.join(model_dir, idle_json), 'r', encoding='utf-8') as f:
        meta = json.load(f)

    webp_path = os.path.join(model_dir, idle_json.replace('.json', '.webp'))
    img = bpy.data.images.load(webp_path)
    w, h = img.size
    rgba = np.array(img.pixels[:], dtype=np.float32).reshape((h, w, 4))[::-1]
    bpy.data.images.remove(img)

    fw = meta['frameW']
    fh = meta['frameH']
    rpd = meta['rowsPerDirection']
    dirs = meta['directions']
    target_h = meta['targetHeightPx']

    bottoms = []
    heights = []
    for d_idx, _ in enumerate(dirs):
        # First frame (col 0, row d_idx * rpd)
        y0 = d_idx * rpd * fh
        cell_a = rgba[y0:y0 + fh, 0:fw, 3]
        ys = np.where(cell_a > 0.08)[0]
        if len(ys) == 0:
            bottoms.append(meta['anchorY'])
            heights.append(fh * 0.64)
        else:
            top_y = int(ys.min())
            bot_y = int(ys.max()) + 1
            bottoms.append(round(bot_y / float(fh), 3))
            heights.append(bot_y - top_y)

    # Front/profile average height (dir 2 is front, dir 0 is side)
    ref_h = float(heights[2]) if len(heights) > 2 else float(np.median(heights))
    frame_scale = round(target_h / max(1.0, ref_h), 6)
    anchor_y = round(float(np.median(bottoms)), 3)
    print(json.dumps({
        'model': model_id,
        'clip': meta['clip'],
        'targetHeightPx': target_h,
        'measuredHeightsByDir': heights,
        'frameScale': frame_scale,
        'anchorY': anchor_y,
        'anchorYByDir': bottoms,
    }))


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    actors_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'src', 'game', 'assets', 'actors3d'))
    for model_id in argv:
        measure(model_id, actors_dir)


if __name__ == '__main__':
    main()
