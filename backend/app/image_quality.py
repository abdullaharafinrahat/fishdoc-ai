from __future__ import annotations

import io
from typing import Tuple

import numpy as np
from PIL import Image


def check_image_quality(image_bytes: bytes) -> Tuple[bool, list[str], dict[str, float]]:
    """
    Validate uploaded fish image before screening:
    - Check decodability
    - Check minimum resolution
    - Estimate blur via Laplacian-like gradient variance
    - Check brightness (too dark / overexposed)
    """
    issues: list[str] = []
    metrics: dict[str, float] = {}

    try:
        with Image.open(io.BytesIO(image_bytes)) as img:
            rgb = img.convert("RGB")
            width, height = rgb.size
            metrics["width"] = float(width)
            metrics["height"] = float(height)

            if width < 200 or height < 200:
                issues.append("resolution_too_low")

            gray = np.asarray(rgb.convert("L"), dtype=np.float32)
            brightness = float(gray.mean())
            metrics["brightness_mean"] = round(brightness, 2)

            if brightness < 35.0:
                issues.append("image_too_dark")
            elif brightness > 235.0:
                issues.append("image_overexposed")

            # Simple discrete 2D Laplacian variance as a blur proxy
            if gray.shape[0] > 4 and gray.shape[1] > 4:
                lap = (
                    -4 * gray[1:-1, 1:-1]
                    + gray[:-2, 1:-1]
                    + gray[2:, 1:-1]
                    + gray[1:-1, :-2]
                    + gray[1:-1, 2:]
                )
                sharpness = float(lap.var())
            else:
                sharpness = 0.0
            metrics["sharpness_var"] = round(sharpness, 2)

            if sharpness < 35.0:
                issues.append("image_blurry")

    except Exception:
        return False, ["invalid_or_corrupt_image"], metrics

    return len(issues) == 0, issues, metrics
