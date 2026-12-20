"""Start HIND ENGLISH AI:  python run.py  then open http://127.0.0.1:5000"""
import secrets
from pathlib import Path

BASE = Path(__file__).resolve().parent


def ensure_env_file():
    """On the first run, create .env from .env.example with a random SECRET_KEY."""
    env, example = BASE / ".env", BASE / ".env.example"
    if env.exists() or not example.exists():
        return
    text = example.read_text(encoding="utf-8").replace(
        "SECRET_KEY=change-me-to-a-long-random-string", f"SECRET_KEY={secrets.token_hex(32)}")
    env.write_text(text, encoding="utf-8")
    print("  Created .env with a random SECRET_KEY (edit it to configure an AI provider).")


ensure_env_file()

from app import create_app  # noqa: E402  (import after .env exists)

app = create_app()

if __name__ == "__main__":
    host, port = app.config["HOST"], app.config["PORT"]
    print(f"\n  HIND ENGLISH AI is running at http://{host}:{port}\n  Open that address in Chrome or Edge. Press CTRL+C to stop.\n")
    app.run(host=host, port=port, debug=app.config["DEBUG"])
