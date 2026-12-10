import os
from pathlib import Path

from dotenv import dotenv_values


def get_openai_api_key() -> str | None:
    """Return only a plausible OpenAI API key; never pass file paths as credentials."""
    value = os.getenv("OPENAI_API_KEY", "").strip()
    if value.startswith("sk-"):
        return value

    # Ignore malformed inherited values, such as a Windows file path, and
    # allow a valid project-local .env entry to take precedence.
    env_path = Path(__file__).resolve().parents[1] / ".env"
    file_value = str(dotenv_values(env_path).get("OPENAI_API_KEY") or "").strip()
    return file_value if file_value.startswith("sk-") else None


def get_jina_api_key() -> str | None:
    """Read the optional Jina Reader key without exposing it to logs or responses."""
    value = os.getenv("JINA_API_KEY", "").strip()
    if value and not value.startswith("your_"):
        return value

    env_path = Path(__file__).resolve().parents[1] / ".env"
    file_value = str(dotenv_values(env_path).get("JINA_API_KEY") or "").strip()
    return file_value if file_value and not file_value.startswith("your_") else None
