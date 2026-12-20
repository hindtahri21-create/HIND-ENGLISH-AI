"""AI provider architecture.

Providers are interchangeable. The platform ALWAYS works with the free offline teacher;
an online provider only adds free-form conversation and richer feedback.

Supported out of the box (all use the OpenAI-compatible chat API):
  - Groq            AI_BASE_URL=https://api.groq.com/openai/v1
  - OpenRouter      AI_BASE_URL=https://openrouter.ai/api/v1
  - Google Gemini   AI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
  - Ollama (local)  AI_BASE_URL=http://localhost:11434/v1  (no key, 100% free, runs on your PC)
  - OpenAI          AI_BASE_URL=https://api.openai.com/v1  (paid)
"""
import json
import logging
import re

import requests

log = logging.getLogger(__name__)


class AIUnavailable(Exception):
    pass


class BaseProvider:
    name = "base"

    def available(self):
        return False

    def chat(self, messages, max_tokens=600, temperature=0.6):
        raise AIUnavailable("No AI provider configured")

    def chat_json(self, messages, max_tokens=600):
        text = self.chat(messages, max_tokens=max_tokens, temperature=0.2)
        match = re.search(r"\{.*\}", text, re.S)
        if not match:
            raise AIUnavailable("Provider did not return JSON")
        try:
            return json.loads(match.group(0))
        except json.JSONDecodeError as exc:
            raise AIUnavailable(f"Invalid JSON from provider: {exc}") from exc


class OfflineProvider(BaseProvider):
    name = "offline"


class OpenAICompatibleProvider(BaseProvider):
    name = "openai_compatible"

    def __init__(self, base_url, api_key, model, timeout=30, max_tokens=700):
        self.base_url = (base_url or "").rstrip("/")
        self.api_key = api_key
        self.model = model
        self.timeout = timeout
        self.default_max_tokens = max_tokens

    def available(self):
        return bool(self.base_url and self.model)

    def chat(self, messages, max_tokens=None, temperature=0.6):
        if not self.available():
            raise AIUnavailable("AI_BASE_URL and AI_MODEL must be set in .env")
        headers = {"Content-Type": "application/json"}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"
        payload = {"model": self.model, "messages": messages, "temperature": temperature,
                   "max_tokens": max_tokens or self.default_max_tokens}
        try:
            resp = requests.post(f"{self.base_url}/chat/completions", headers=headers,
                                 json=payload, timeout=self.timeout)
        except requests.RequestException as exc:
            log.warning("AI request failed: %s", exc)
            raise AIUnavailable(f"Could not reach the AI provider ({exc.__class__.__name__}).") from exc
        if resp.status_code != 200:
            log.warning("AI provider error %s: %s", resp.status_code, resp.text[:300])
            raise AIUnavailable(f"AI provider returned HTTP {resp.status_code}.")
        try:
            return resp.json()["choices"][0]["message"]["content"].strip()
        except (KeyError, IndexError, ValueError) as exc:
            raise AIUnavailable("Unexpected response format from the AI provider.") from exc


_provider_cache = {}


def get_provider(config):
    key = (config.get("AI_PROVIDER"), config.get("AI_BASE_URL"), config.get("AI_MODEL"))
    if key in _provider_cache:
        return _provider_cache[key]
    if config.get("AI_PROVIDER") == "openai_compatible":
        provider = OpenAICompatibleProvider(config.get("AI_BASE_URL"), config.get("AI_API_KEY"),
                                            config.get("AI_MODEL"), config.get("AI_TIMEOUT", 30),
                                            config.get("AI_MAX_TOKENS", 700))
    else:
        provider = OfflineProvider()
    _provider_cache[key] = provider
    return provider
