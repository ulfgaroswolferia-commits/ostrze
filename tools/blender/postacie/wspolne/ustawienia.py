"""Parametry potoku wspólne dla wszystkich modeli."""
from dataclasses import dataclass


@dataclass(frozen=True)
class Ustawienia:
    fps: int = 24
    klatka: int = 256                 # bok klatki sprite'a w px
    wypelnienie: float = 0.80         # ułamek większego wymiaru klatki zajęty przez postać
    elewacja: float = 30.0            # kamera nad horyzontem (2:1)
    kierunek0: float = 90.0           # obrót postaci dla k=0 (patrzy w prawo ekranu)
    znak_kierunku: int = -1           # kolejne k zgodnie z ruchem wskazówek zegara
    kierunki: tuple = (0, 1, 2, 3, 4, 5, 6, 7)
    max_kolumn: int = 16              # limit tekstur WebGL 8192 px przy klatce 256
    slonce_elewacja: float = 55.0
    slonce_azymut: float = 35.0       # w lewo od kierunku patrzenia kamery (światło z przodu-lewej widza)
    slonce_kolor: str = '#F4F0E8'
    slonce_moc: float = 3.0
    swiat_kolor: str = '#8C8F94'
    swiat_moc: float = 0.45
    webp_quality: int = 100           # jakość WebP albedo (Meshy AA: 84)
    normal_quality: int = 100         # jakość WebP normal mapy (Meshy AA: 82)
