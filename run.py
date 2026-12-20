"""Start HIND ENGLISH AI.

    python run.py            -> opens the app in its own window (Edge or Chrome app mode)
    python run.py --server   -> server only, open http://127.0.0.1:5000 yourself

The app window uses the real Edge/Chrome engine, so the microphone (speech recognition)
and audio keep working. Closing the window stops the app.
"""
import os
import secrets
import shutil
import socket
import subprocess
import sys
import threading
import time
import webbrowser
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


def find_browser():
    """Return the path of Microsoft Edge or Google Chrome, or None."""
    candidates = []
    if os.name == "nt":
        for root in filter(None, [os.environ.get("PROGRAMFILES(X86)"), os.environ.get("PROGRAMFILES"),
                                  os.environ.get("LOCALAPPDATA")]):
            candidates += [Path(root) / "Microsoft/Edge/Application/msedge.exe",
                           Path(root) / "Google/Chrome/Application/chrome.exe"]
    elif sys.platform == "darwin":
        candidates += [Path("/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"),
                       Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")]
    for c in candidates:
        if c.exists():
            return str(c)
    for name in ("msedge", "microsoft-edge", "google-chrome", "chrome", "chromium", "chromium-browser"):
        found = shutil.which(name)
        if found:
            return found
    return None


def port_free(host, port):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        return s.connect_ex((host, port)) != 0


def wait_until_up(host, port, timeout=15):
    end = time.time() + timeout
    while time.time() < end:
        if not port_free(host, port):
            return True
        time.sleep(0.15)
    return False


def run_server_only(host, port):
    print(f"\n  HIND ENGLISH AI is running at http://{host}:{port}\n  Open that address in Chrome or Edge. Press CTRL+C to stop.\n")
    app.run(host=host, port=port, debug=app.config["DEBUG"])


def run_app_window(host, port):
    from werkzeug.serving import make_server

    url = f"http://{host}:{port}"
    server = make_server(host, port, app, threaded=True)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    wait_until_up(host, port)

    browser = find_browser()
    if not browser:
        print("  Edge or Chrome was not found, opening your default browser instead.")
        webbrowser.open(url)
        print(f"  HIND ENGLISH AI is running at {url}. Press CTRL+C to stop.")
        try:
            thread.join()
        except KeyboardInterrupt:
            pass
        server.shutdown()
        return

    # A separate profile makes the window its own process (so closing it stops the app)
    # and remembers the microphone permission between sessions.
    profile = BASE / ".app-window"
    profile.mkdir(exist_ok=True)
    cmd = [browser, f"--app={url}", f"--user-data-dir={profile}", "--window-size=1360,880",
           "--no-first-run", "--no-default-browser-check", "--disable-features=Translate"]
    print("\n  HIND ENGLISH AI is open in its own window.")
    print("  Close the window to stop the app (or press CTRL+C here).\n")
    try:
        proc = subprocess.Popen(cmd)
        proc.wait()
    except KeyboardInterrupt:
        pass
    finally:
        server.shutdown()
        print("  HIND ENGLISH AI stopped.")


if __name__ == "__main__":
    host, port = app.config["HOST"], app.config["PORT"]
    if not port_free(host, port):
        sys.exit(f"\n  Port {port} is already in use: HIND ENGLISH AI is probably already open.\n"
                 f"  Close the other window, or set another PORT in the .env file.\n")
    if "--server" in sys.argv or "--browser" in sys.argv:
        run_server_only(host, port)
    else:
        run_app_window(host, port)
