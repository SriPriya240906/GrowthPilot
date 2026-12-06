
import json
from urllib.parse import urlparse

import requests

from app.core.config import settings

BASE_URL = "https://api.olostep.com/v1"
REQUEST_TIMEOUT = 90


class OlostepError(RuntimeError):
    """Raised when an Olostep API request fails."""


def _get_headers() -> dict:
    api_key = settings.olostep_api_key

    if api_key is None or not api_key.get_secret_value().strip():
        raise OlostepError("OLOSTEP_API_KEY is not configured.")

    return {
        "Authorization": f"Bearer {api_key.get_secret_value()}",
        "Content-Type": "application/json",
    }


def _post(endpoint: str, payload: dict) -> dict:
    try:
        response = requests.post(
            f"{BASE_URL}/{endpoint}",
            json=payload,
            headers=_get_headers(),
            timeout=REQUEST_TIMEOUT,
        )
        response.raise_for_status()
        data = response.json()

    except requests.RequestException as exc:
        status_code = (
            exc.response.status_code
            if exc.response is not None
            else None
        )
        raise OlostepError(
            f"Olostep request failed. HTTP status: "
            f"{status_code or 'unavailable'}."
        ) from exc

    except ValueError as exc:
        raise OlostepError(
            "Olostep returned an invalid JSON response."
        ) from exc

    if not isinstance(data, dict):
        raise OlostepError("Olostep returned an unexpected response.")

    return data


def _parse_json_content(value):
    if isinstance(value, str):
        try:
            return json.loads(value)
        except json.JSONDecodeError:
            return value
    return value


def search_web(query: str) -> dict:
    """Search the web using Olostep and return structured results."""

    if not isinstance(query, str) or not query.strip():
        raise ValueError("A non-empty search query is required.")

    data = _post(
        "searches",
        {"query": query.strip()},
    )

    result = data.get("result") or {}
    if not isinstance(result, dict):
        result = {}

    links = result.get("links") or []

    return {
        "search_id": data.get("id"),
        "query": data.get("query") or query,
        "links": [
            {
                "url": item.get("url"),
                "title": item.get("title"),
                "description": item.get("description"),
                "markdown_content": item.get("markdown_content"),
            }
            for item in links
            if isinstance(item, dict)
        ],
        "people": result.get("people") or [],
        "companies": result.get("companies") or [],
        "credits_consumed": data.get("credits_consumed"),
        "size_exceeded": bool(result.get("size_exceeded")),
        "json_content": _parse_json_content(
            result.get("json_content")
        ),
    }


def scrape_url(url: str) -> dict:
    """Scrape a webpage using Olostep and return its extracted content."""

    parsed_url = urlparse(url)

    if parsed_url.scheme not in ("http", "https") or not parsed_url.netloc:
        raise ValueError("A valid HTTP or HTTPS URL is required.")

    data = _post(
        "scrapes",
        {"url_to_scrape": url},
    )

    result = data.get("result") or {}

    return {
        "scrape_id": data.get("id"),
        "retrieve_id": data.get("retrieve_id"),
        "url": data.get("url") or url,
        "markdown_content": result.get("markdown_content"),
        "text_content": result.get("text_content"),
        "json_content": _parse_json_content(
            result.get("json_content")
        ),
        "page_status_code": (
            result.get("page_metadata") or {}
        ).get("status_code"),
        "size_exceeded": bool(result.get("size_exceeded")),
        "credits_consumed": data.get("credits_consumed"),
    }
