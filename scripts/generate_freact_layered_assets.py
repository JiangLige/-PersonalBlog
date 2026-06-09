from __future__ import annotations

import argparse
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter


ROOT = Path(__file__).resolve().parents[1]
FREAKTS_DIR = ROOT / "apps" / "frontend" / "public" / "freacts"
PREVIEW_DIR = ROOT / "tmp" / "freact-layer-previews"


def normalized_polygon(points: list[tuple[float, float]], width: int, height: int) -> list[tuple[int, int]]:
    return [(round(x * width), round(y * height)) for x, y in points]


def normalized_box(box: tuple[float, float, float, float], width: int, height: int) -> tuple[int, int, int, int]:
    left, top, right, bottom = box
    return (round(left * width), round(top * height), round(right * width), round(bottom * height))


def feather_mask(mask: Image.Image, radius: int) -> Image.Image:
    if radius <= 0:
        return mask

    blurred = mask.filter(ImageFilter.GaussianBlur(radius=radius))
    return ImageChops.lighter(mask, blurred)


def dilate_mask(mask: Image.Image, size: int, iterations: int = 1) -> Image.Image:
    if size <= 1:
        return mask

    source = np.array(mask)
    kernel = np.ones((size, size), dtype=np.uint8)
    dilated = cv2.dilate(source, kernel, iterations=iterations)
    return Image.fromarray(dilated, mode="L")


def build_masks(size: tuple[int, int]) -> tuple[Image.Image, Image.Image, Image.Image]:
    width, height = size

    foreground_base = Image.new("L", size, 0)
    draw_fg = ImageDraw.Draw(foreground_base)

    draw_fg.polygon(
        normalized_polygon(
            [
                (0.64, 0.24),
                (0.72, 0.16),
                (0.82, 0.12),
                (0.94, 0.15),
                (1.0, 1.0),
                (0.78, 1.0),
                (0.72, 0.9),
                (0.66, 0.76),
                (0.64, 0.58),
            ],
            width,
            height,
        ),
        fill=255,
    )
    draw_fg.polygon(
        normalized_polygon(
            [
                (0.52, 0.73),
                (0.62, 0.7),
                (0.76, 0.75),
                (0.92, 0.84),
                (1.0, 0.9),
                (1.0, 1.0),
                (0.66, 1.0),
                (0.58, 0.9),
            ],
            width,
            height,
        ),
        fill=255,
    )
    draw_fg.ellipse(normalized_box((0.66, 0.22, 0.91, 0.82), width, height), fill=255)
    draw_fg.ellipse(normalized_box((0.85, 0.18, 1.02, 0.92), width, height), fill=255)
    draw_fg.ellipse(normalized_box((0.58, 0.76, 0.88, 1.02), width, height), fill=255)
    # Extra dense coverage around the mouth keeps the fangs from leaking into
    # any layer behind the foreground face.
    draw_fg.polygon(
        normalized_polygon(
            [
                (0.62, 0.46),
                (0.68, 0.44),
                (0.76, 0.46),
                (0.82, 0.52),
                (0.84, 0.64),
                (0.78, 0.68),
                (0.68, 0.66),
                (0.61, 0.58),
            ],
            width,
            height,
        ),
        fill=255,
    )

    midground_base = Image.new("L", size, 0)
    draw_mid = ImageDraw.Draw(midground_base)

    draw_mid.polygon(
        normalized_polygon(
            [
                (0.08, 0.18),
                (0.24, 0.22),
                (0.42, 0.28),
                (0.56, 0.38),
                (0.66, 0.46),
                (0.73, 0.56),
                (0.71, 0.64),
                (0.6, 0.67),
                (0.44, 0.58),
                (0.22, 0.44),
                (0.08, 0.3),
            ],
            width,
            height,
        ),
        fill=255,
    )
    draw_mid.polygon(
        normalized_polygon(
            [
                (0.0, 0.56),
                (0.2, 0.58),
                (0.38, 0.63),
                (0.54, 0.72),
                (0.56, 0.88),
                (0.48, 0.98),
                (0.08, 1.0),
                (0.0, 1.0),
            ],
            width,
            height,
        ),
        fill=255,
    )
    draw_mid.ellipse(normalized_box((0.31, 0.21, 0.46, 0.39), width, height), fill=255)

    foreground_cutout = dilate_mask(foreground_base, 37, iterations=1)
    foreground_cutout = feather_mask(foreground_cutout, 6)

    midground_base = ImageChops.subtract(midground_base, foreground_cutout)

    foreground_visible = feather_mask(erode_mask(foreground_base, 5), 8)
    midground_visible = feather_mask(erode_mask(midground_base, 4), 6)

    return midground_visible, foreground_visible, foreground_cutout


def erode_mask(mask: Image.Image, size: int) -> Image.Image:
    if size <= 1:
        return mask

    source = np.array(mask)
    kernel = np.ones((size, size), dtype=np.uint8)
    eroded = cv2.erode(source, kernel, iterations=1)
    return Image.fromarray(eroded, mode="L")


def inpaint_background(frame: Image.Image, mask: Image.Image) -> Image.Image:
    rgb = np.array(frame.convert("RGB"))
    bgr = cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)

    inpaint_mask = np.array(mask.point(lambda value: 255 if value > 24 else 0), dtype=np.uint8)
    inpaint_mask = cv2.dilate(inpaint_mask, np.ones((9, 9), dtype=np.uint8), iterations=2)

    filled = cv2.inpaint(bgr, inpaint_mask, 9, cv2.INPAINT_TELEA)
    rgba = cv2.cvtColor(filled, cv2.COLOR_BGR2RGBA)
    return Image.fromarray(rgba, mode="RGBA")


def alpha_from_mask(frame: Image.Image, mask: Image.Image) -> Image.Image:
    rgba = frame.convert("RGBA")
    rgba.putalpha(mask)
    return rgba


def composite_preview(background: Image.Image, midground: Image.Image, foreground: Image.Image) -> Image.Image:
    preview = Image.new("RGBA", background.size, (0, 0, 0, 0))
    preview.alpha_composite(background)
    preview.alpha_composite(midground, dest=(18, -10))
    preview.alpha_composite(foreground, dest=(52, -26))
    return preview


def save_webp(image: Image.Image, path: Path, lossless: bool) -> None:
    if lossless:
        image.save(path, format="WEBP", lossless=True, quality=100, method=6)
    else:
        image.save(path, format="WEBP", quality=94, method=6)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--start", type=int, default=1)
    parser.add_argument("--end", type=int, default=51)
    parser.add_argument("--preview-only", action="store_true")
    args = parser.parse_args()

    first_frame = Image.open(FREAKTS_DIR / "freact_0001.jpg")
    mid_mask, fg_mask, fg_cutout_mask = build_masks(first_frame.size)
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    frames = range(args.start, args.end + 1)
    for frame_number in frames:
        stem = f"freact_{frame_number:04d}"
        frame_path = FREAKTS_DIR / f"{stem}.jpg"
        if not frame_path.exists():
            continue

        frame = Image.open(frame_path).convert("RGBA")
        background = inpaint_background(frame, fg_cutout_mask)
        midground = alpha_from_mask(frame, mid_mask)
        foreground = alpha_from_mask(frame, fg_mask)

        save_webp(background, FREAKTS_DIR / f"{stem}_bg.webp", lossless=False)
        save_webp(midground, FREAKTS_DIR / f"{stem}_mid.webp", lossless=True)
        save_webp(foreground, FREAKTS_DIR / f"{stem}_fg.webp", lossless=True)

        if frame_number == args.start:
            preview = composite_preview(background, midground, foreground)
            preview.save(PREVIEW_DIR / f"{stem}_layer_preview.png", format="PNG")

        if args.preview_only:
            break


if __name__ == "__main__":
    main()
