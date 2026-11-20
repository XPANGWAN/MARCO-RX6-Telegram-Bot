from __future__ import annotations

import os
from types import SimpleNamespace
from urllib.parse import urljoin, urlsplit, urlunsplit

import requests
from bs4 import BeautifulSoup

from src.marco_bot import load_state, parse_entry, save_state, send_preview

ARTICLE_URL = os.environ["TEST_ARTICLE_URL"].strip()

def main() -> None:
    response = requests.get(ARTICLE_URL, timeout=30, headers={"User-Agent": "Mozilla/5.0"})
    response.raise_for_status()
    soup = BeautifulSoup(response.text, "html.parser")

    title = ""
    title_node = soup.select_one("h1.entry-title") or soup.select_one("meta[property='og:title']")
    if title_node:
        title = title_node.get("content", "") if title_node.name == "meta" else title_node.get_text(" ", strip=True)
    if not title:
        title = soup.title.get_text(" ", strip=True) if soup.title else ""

    body = soup.select_one(".post-body") or soup.select_one(".post-body-container") or soup.select_one("article")
    if not title or not body:
        raise RuntimeError("Could not locate the Blogger article title or post body.")

    canonical_node = soup.select_one("link[rel='canonical']")
    canonical = canonical_node.get("href") if canonical_node else ARTICLE_URL
    parts = urlsplit(canonical)
    canonical = urlunsplit((parts.scheme, parts.netloc, parts.path, "", ""))

    tags = []
    for node in soup.select(".post-labels a, a[rel='tag'], meta[property='article:tag']"):
        value = node.get("content") or node.get_text(" ", strip=True)
        if value:
            tags.append({"term": value})

    entry = SimpleNamespace(
        content=[{"value": str(body)}],
        summary="",
        links=[{"rel": "alternate", "href": canonical}],
        tags=tags,
        title=title,
        id=canonical,
    )
    post = parse_entry(entry)
    state = load_state()
    if post["post_id"] in state.get("seen", []):
        # A manual test is intentionally allowed for an old post; keep its pending review separate.
        pass
    state.setdefault("pending", {})[post["key"]] = post
    send_preview(post)
    save_state(state)
    print(f"Sent one-time private review preview: {post['title']}")

if __name__ == "__main__":
    main()
