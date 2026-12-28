from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent


def _load_dotenv(env_path: Path) -> None:
    if not env_path.exists():
        return
    for line in env_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip())


_load_dotenv(BASE_DIR / ".env")


@dataclass(frozen=True)
class Settings:
    app_name: str = "FishDoc AI"
    api_prefix: str = "/api"
    gemini_api_key: str | None = os.getenv("GEMINI_API_KEY") or None
    gemini_model_id: str = os.getenv("GEMINI_MODEL_ID", "gemini-3.5-flash-lite")
    gemini_thinking_level: str = os.getenv("GEMINI_THINKING_LEVEL", "minimal")
    gemini_embedding_model: str = os.getenv("GEMINI_EMBEDDING_MODEL", "text-embedding-004")
    database_url: str = os.getenv("DATABASE_URL", f"sqlite:///{BASE_DIR / 'data' / 'fishdoc.db'}")
    uploads_dir: Path = Path(os.getenv("UPLOADS_DIR", str(BASE_DIR / "uploads")))
    max_upload_bytes: int = int(os.getenv("MAX_UPLOAD_BYTES", str(8 * 1024 * 1024)))
    rate_limit_per_minute: int = int(os.getenv("RATE_LIMIT_PER_MINUTE", "60"))
    cors_origins: str = os.getenv("CORS_ORIGINS", "*")
    supabase_url: str | None = os.getenv("SUPABASE_URL") or None
    supabase_anon_key: str | None = os.getenv("SUPABASE_ANON_KEY") or None


settings = Settings()
settings.uploads_dir.mkdir(parents=True, exist_ok=True)
(BASE_DIR / "data").mkdir(parents=True, exist_ok=True)
