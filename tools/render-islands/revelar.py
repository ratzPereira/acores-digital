"""Da fotografia ao mapa: a mesma luz, as mesmas lagoas e a mesma orla de mar em todas as resoluções.

Os campos (relevo, sombra, lagoa, distância à costa) calculam-se uma vez por ilha; a fotografia pode ser mais fina.
"""
import numpy as np
from PIL import Image

LAKE = 0.62  # quanto da cor da lagoa é nossa; o resto é a fotografia


def at(field, box, width: int, height: int):
    """Recorta um campo (caixa em píxeis do próprio campo) e amplia-o."""
    img = Image.fromarray(np.ascontiguousarray(field, dtype=np.float32))
    return np.asarray(img.resize((width, height), Image.BICUBIC, box=box), dtype=np.float32)


def develop(photo, f):
    """photo: cor sRGB 0 a 1. f: campos já no tamanho da fotografia. Devolve RGBA com alfa pré-multiplicado."""
    linear = photo**2.2 * f["exposure"]
    grey = linear.mean(axis=2, keepdims=True)
    linear = np.clip(grey + (linear - grey) * 1.16, 0, None)
    linear = linear * f["shade"][..., None] * np.array([0.96, 1.02, 0.95], np.float32)  # sol morno
    linear += np.clip(1 - f["shadow"], 0, 1)[..., None] * np.array([0.002, 0.006, 0.010], np.float32)  # sombra fria
    sea = np.clip(1 - f["land"], 0, 1)[..., None]
    linear += sea * np.array([0.002, 0.020, 0.026], np.float32)
    lit = linear * (1 + linear / 1.6) / (1 + linear)
    rgb = np.clip(lit, 0, 1) ** (1 / 2.2)
    if "lake" in f:
        k = np.clip(f["lake"], 0, 1)[..., None] * LAKE
        rgb = rgb * (1 - k) + np.dstack([f[f"lake{c}"] for c in range(3)]) * k
    # a fotografia traz uma faixa de mar verdadeiro, que se desfaz no nosso
    a = np.clip(f["land"] + (1 - f["land"]) * f["sea"], 0, 1)
    glow = np.clip(f["glow"], 0, 1) * (1 - a)
    out = rgb * a[..., None] + np.array([0.25, 0.60, 0.64], np.float32) * glow[..., None]
    return np.dstack([out, a + glow]).astype(np.float32)


def straight(rgba):
    """RGBA normal, de 8 bits, a partir do pré-multiplicado."""
    a = np.clip(rgba[..., 3:], 0, 1)
    img = np.dstack([np.clip(rgba[..., :3] / np.maximum(a, 1e-4), 0, 1), a])
    return Image.fromarray((img * 255 + 0.5).astype(np.uint8), "RGBA")
