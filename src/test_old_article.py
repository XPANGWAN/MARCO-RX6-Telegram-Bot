from __future__ import annotations

import os
from types import SimpleNamespace
from urllib.parse import urlsplit, urlunsplit

import requests
from bs4 import BeautifulSoup

from src.marco_bot import load_state, parse_entry, save_state, send_preview

ARTICLE_URL = os.environ["TEST_ARTICLE_URL"].strip()


def first_text(soup: BeautifulSoup, selectors: tuple[str, ...]) -> str:
    for selector in selectors:
        node = soup.select_one(selector)
        if node:
            value = node.get("content", "") if node.name == "meta" else node.get_text(" ", strip=True)
            if value:
                return value.strip()
    return ""


def main() -> None:
    response = requests.get(
        ARTICLE_URL,
        timeout=30,
        headers={
            "User-Agent": "Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36",
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "ar,en-US;q=0.9,en;q=0.8",
        },
    )
    response.raise_for_status()
    soup = BeautifulSoup(response.text, "html.parser")

    title = first_text(soup, (
        "h1.entry-title", "h2.post-title", "h3.post-title",
        ".post-title.entry-title", "meta[property='og:title']",
        "meta[name='twitter:title']", "h1", "h2",
    ))
    if not title and soup.title:
        title = soup.title.get_text(" ", strip=True)

    body = None
    for selector in (
        ".post-body", ".post-body-container", "[itemprop='articleBody']",
        ".entry-content", ".post-content", "article",
    ):
        body = soup.select_one(selector)
        if body and body.get_text(" ", strip=True):
            break
        body = None

    if not title or not body:
        page_title = soup.title.get_text(" ", strip=True) if soup.title else "(no HTML title)"
        visible_text = " ".join(soup.stripped_strings)[:500]
        raise RuntimeError(
            "Could not extract Blogger article. "
            f"HTTP={response.status_code}; final_url={response.url}; "
            f"page_title={page_title!r}; html_bytes={len(response.content)}; "
            f"title_found={bool(title)}; body_found={bool(body)}; "
            f"page_text={visible_text!r}"
        )

    canonical_node = soup.select_one("link[rel='canonical']")
    canonical = canonical_node.get("href") if canonical_node else response.url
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
    state.setdefault("pending", {})[post["key"]] = post
    send_preview(post)
    save_state(state)
    print(f"Sent one-time private review preview: {post['title']}")


if __name__ == "__main__":
    main()
