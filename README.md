# MARCO RX6 Telegram Bot

A separate Telegram review bot for the MARCO RX6 Blogger library. It detects new Blogger posts, extracts game details and cover images, sends a private preview, and publishes to the matching PlayStation channel **only after the owner's explicit approval**.

## Channel routing

| Blogger platform label | Telegram channel |
|---|---|
| PS3 | [@MARCO_RX1](https://t.me/MARCO_RX1) |
| PS4 | [@MARCO_RX3](https://t.me/MARCO_RX3) |
| PS5 | [@MARCO_RX9](https://t.me/MARCO_RX9) |

The bot never cross-posts to the community channel.

## Review flow

1. GitHub Actions checks the public Blogger Atom feed every five minutes.
2. The first run records existing posts as a baseline; it does not send old posts for review.
3. New posts are parsed and sent to the configured owner in a private Telegram chat.
4. The owner can approve, edit fields, replace the cover image, or reject the preview.
5. Publishing is blocked if a required field or a valid PS3/PS4/PS5 destination is missing.
6. Published and rejected Blogger post IDs are recorded to prevent duplicates.

The final channel caption follows the Arabic format requested for MARCO RX6. Language and rights appear in private review information, not in the public post template.

## GitHub setup

Keep this repository private. In **Settings → Secrets and variables → Actions → New repository secret**, add:

- `TELEGRAM_BOT_TOKEN`: token created with Telegram's BotFather.
- `OWNER_TELEGRAM_ID`: your numeric Telegram user ID.

Optional repository variable:

- `BLOGGER_FEED_URL`: custom Atom feed URL. If omitted, the bot uses the public MARCO RX6 Blogger feed.

Never put tokens, passwords, or private credentials in source files, commits, issues, or chat messages.

## Telegram setup

1. Create a bot with [@BotFather](https://t.me/BotFather).
2. Start a private chat with the bot.
3. Add the bot as an administrator to each target channel and grant permission to post messages:
   - @MARCO_RX1
   - @MARCO_RX3
   - @MARCO_RX9
4. Add the two GitHub Actions secrets listed above.
5. Run **Actions → MARCO RX6 Blogger review bot → Run workflow** once.

Only the configured `OWNER_TELEGRAM_ID` can process review buttons or edit pending posts.

## Running and timing

The scheduled GitHub Actions workflow runs approximately every five minutes. GitHub may delay scheduled runs, so this is not real-time or always-on hosting. Telegram review actions are processed on the next successful run. A manual workflow dispatch is also available.

The bot does not publish automatically. A human approval is required for every post.

## Development and tests

```bash
pip install -r requirements.txt
python -m unittest discover -s tests -v
```

Tests cover Blogger HTML field extraction (including values inside `strong` tags), cover image selection, and missing-field detection. No Telegram credentials are needed.

## Current limitations

- The Blogger source must expose a readable public Atom feed.
- Blogger labels must identify PS3, PS4, or PS5 for automatic routing; an unknown platform must be corrected during review.
- The bot needs administrator posting rights in all three target channels.
- GitHub Actions scheduling is best-effort and may be delayed.
