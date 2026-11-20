from __future__ import annotations

import os
from urllib.parse import urlsplit, urlunsplit

import feedparser

from src.marco_bot import load_state, parse_entry, save_state, send_preview

ARTICLE_URL = os.environ["TEST_ARTICLE_URL"].strip()
FEED_URL = (
    os.getenv("BLOGGER_FEED_URL", "").strip()
    or "https://marcorx6.blogspot.com/feeds/posts/default?alt=atom&max-results=100"
)


def clean_url(value: str) -> str:
    parts = urlsplit((value or "").strip())
    return urlunsplit((parts.scheme, parts.netloc, parts.path, "", ""))


def main() -> None:
    # Prefer Blogger's Atom feed: direct article-page requests may be rate-limited
    # by Google's anti-abuse page when executed from shared GitHub runners.
    feed = feedparser.parse(FEED_URL)
    if not feed.entries:
        raise RuntimeError(
            "Blogger Atom feed returned no entries "
            f"(bozo={getattr(feed, 'bozo', False)}). "
            "The article was not sent; retry after Blogger rate limiting clears."
        )

    requested = clean_url(ARTICLE_URL)
    matched = None
    for entry in feed.entries:
        links = getattr(entry, "links", [])
        entry_url = next(
            (link.get("href", "") for link in links if link.get("rel") == "alternate"),
            getattr(entry, "link", ""),
        )
        if clean_url(entry_url) == requested:
            matched = entry
            break

    if matched is None:
        available = [
            clean_url(next(
                (link.get("href", "") for link in getattr(entry, "links", []) if link.get("rel") == "alternate"),
                getattr(entry, "link", ""),
            ))
            for entry in feed.entries[:5]
        ]
        raise RuntimeError(
            "The requested article was not present in the Blogger Atom feed. "
            f"Checked {len(feed.entries)} feed entries. "
            "No preview was sent. Check the BLOGGER_FEED_URL variable or use an article "
            f"currently included in the feed. Sample URLs: {available}"
        )

    post = parse_entry(matched)
    state = load_state()
    # Manual tests intentionally allow an old article to be reviewed again.
    state.setdefault("pending", {})[post["key"]] = post
    send_preview(post, state)
    save_state(state)
    print(f"Sent one-time private review preview: {post['title']}")


if __name__ == "__main__":
    main()
