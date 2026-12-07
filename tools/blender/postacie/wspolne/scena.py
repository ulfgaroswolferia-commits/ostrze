"""Scena Blendera: czyszczenie, ustawienia renderu, render do pliku."""
import bpy
import numpy as np


def wyczysc():
    """Usuwa wszystkie obiekty i osierocone dane, żeby nazwy nie dostawały sufiksów .001."""
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for kolekcja in (bpy.data.meshes, bpy.data.armatures, bpy.data.materials, bpy.data.cameras,
                     bpy.data.lights, bpy.data.actions, bpy.data.images, bpy.data.node_groups):
        for blok in list(kolekcja):
            kolekcja.remove(blok)


def hex_na_rgb(h):
    """'#RRGGBB' (sRGB) -> krotka liniowa RGB."""
    h = h.lstrip('#')

    def lin(c):
        c = int(c, 16) / 255.0
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(lin(h[i:i + 2]) for i in (0, 2, 4))


def ustaw_scene(u):
    s = bpy.context.scene
    s.render.fps = u.fps
    s.unit_settings.system = 'METRIC'
    s.unit_settings.scale_length = 1.0
    s.render.engine = 'BLENDER_EEVEE'
    s.render.film_transparent = True
    s.render.resolution_x = s.render.resolution_y = u.klatka
    s.render.resolution_percentage = 100
    s.view_settings.view_transform = 'Standard'
    s.view_settings.look = 'None'
    s.view_settings.exposure = 0.0
    s.view_settings.gamma = 1.0
    warstwa = s.view_layers[0]
    warstwa.use_pass_combined = True
    warstwa.use_pass_normal = True
    if s.world is None:
        s.world = bpy.data.worlds.new("swiat")


def renderuj(sciezka_exr):
    """Render bieżącej klatki do wielowarstwowego EXR.

    Zwraca (rgba liniowe HxWx4, normalne świata HxWx3), wiersz 0 = góra obrazu.
    W trybie tła 'Render Result' nie ma pikseli, dlatego render idzie przez plik (odczyt: OpenImageIO).
    """
    import OpenImageIO as oiio
    s = bpy.context.scene
    f = s.render.image_settings
    f.media_type = 'MULTI_LAYER_IMAGE'      # Blender 5.x: najpierw typ, potem format
    f.file_format = 'OPEN_EXR_MULTILAYER'
    f.color_depth = '32'
    s.render.filepath = sciezka_exr
    bpy.ops.render.render(write_still=True)
    kanaly = {}                               # nazwa kanału -> obraz HxW (passy bywają w osobnych częściach EXR)
    for nr in range(oiio.ImageBuf(sciezka_exr).nsubimages):
        buf = oiio.ImageBuf(sciezka_exr, nr, 0)
        piks = buf.get_pixels(oiio.FLOAT)
        for i, n in enumerate(buf.spec().channelnames):
            kanaly[n] = piks[..., i]

    def wez(pass_, skladowe):
        return np.stack([next(v for n, v in kanaly.items() if n.endswith(f'{pass_}.{c}')) for c in skladowe],
                        axis=-1)

    return wez('Combined', 'RGBA'), wez('Normal', 'XYZ')
