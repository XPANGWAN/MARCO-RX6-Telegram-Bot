# MARCO RX6 Telegram Bot

A Telegram review bot for the MARCO RX6 Blogger library. It detects new Blogger posts, extracts game details and cover images, sends private previews to the owner and authorized admins, and publishes only after an explicit approval.

## Current safety mode

- **All approved posts are sent only to `@MARCO_RX6_TEST`.**
- Production channels are intentionally disabled in this build.
- The bot never publishes automatically. Every post requires an explicit approval.
- The test channel is not used for private previews; previews and review controls go to the owner's and admins' private chats.
- Do not change the test-channel routing until a separate production rollout is explicitly approved.

## Review flow

1. GitHub Actions checks the public Blogger Atom feed every five minutes.
2. The first run records the existing feed entries as a baseline and does not send them for review.
3. New posts are parsed and sent privately to the owner and registered admins.
4. Admins can edit fields, replace the cover, or reject the post. Only authorized owner/admin accounts can use review controls.
5. Approval is blocked if required information, a supported platform (PS3/PS4/PS5), or a cover is missing.
6. Approved posts are published to `@MARCO_RX6_TEST` only.
7. Published and rejected Blogger post IDs are recorded to prevent normal duplicate processing.

The public caption follows the Arabic template requested for MARCO RX6. Language and rights are shown in the private review message, not in the public caption.

## GitHub Actions configuration

In **Settings → Secrets and variables → Actions**, configure:

### Repository secrets

- `TELEGRAM_BOT_TOKEN`: token created with Telegram's BotFather.
- `OWNER_TELEGRAM_ID`: numeric Telegram ID of the bot owner. The persisted `owner_id` in `data/state.json` is retained as the source of truth if this secret is stale; the secret is used as a fallback if the state has no owner ID.
- `TEST_CHANNEL_ID`: set to `@MARCO_RX6_TEST` for the Python publisher.

### Repository variables

- `BLOGGER_FEED_URL` (optional): custom Blogger Atom feed URL. If omitted, the public MARCO RX6 feed is used.

Keep the repository state file intact. It contains the owner ID, authorized admins, known Telegram usernames, pending reviews, and duplicate-prevention history. Never put bot tokens or private credentials in source files or commits.

## Independent website game search

The Telegram bot also supports searching a website directly, independently from Blogger review and publishing.

- Send `ابحث في https://example.com عن God of War` or `ابحث عن God of War في https://example.com`.
- You can also tap **🔎 بحث في المواقع** and follow the prompt.
- Search is performed against common on-site search routes; no Google account or Google API key is required.
- Results can include the page title, source website, page URL, cover/preview image, and download links detected on the result page.
- Search is available even while Blogger publishing is paused.
- Site support depends on its search implementation and access rules. Sites that require JavaScript, sign-in, CAPTCHA, or block automated requests may not return results.
- A detected download link is displayed as found; the bot does not guarantee file safety or that every link remains live. Check the source before opening or downloading.

## Admin management

- Anyone can send `/start` to register their Telegram username with the bot.
- The owner can add a person using `/addadmin @username` after that person has started the bot, or by numeric Telegram ID: `/addadmin 123456789`.
- The owner can remove an admin with `/removeadmin @username` or `/removeadmin 123456789`.
- Use `/admins` to list authorized admins and `/adminhelp` for help.
- Username lookup only works after the person has opened the bot and sent `/start`. Numeric IDs do not require username lookup.
- Admin management commands are owner-only. Review actions are available to the owner and registered admins.

## Cloudflare Telegram webhook

The webhook receiver lives in `cloudflare/worker.js`. It acknowledges Telegram callbacks and processes review-button actions directly, avoiding a GitHub Actions wait for those button presses. Ordinary messages (including edit values and replacement cover photos) are forwarded to GitHub Actions through `repository_dispatch`. Blogger polling remains scheduled through GitHub Actions.

### Worker secrets

In Cloudflare Worker **Settings → Variables and Secrets**, configure:

- `TELEGRAM_BOT_TOKEN`: the same bot token used by GitHub Actions.
- `TELEGRAM_WEBHOOK_SECRET`: a random Telegram webhook secret token (letters, numbers, underscores, and hyphens).
- `SETUP_SECRET`: a separate strong secret used only to protect webhook registration.
- `GITHUB_TOKEN`: a fine-grained GitHub token restricted to this repository with **Contents: Read and write** and **Actions: Read and write** permissions. The Worker uses it to update `data/state.json` and send `repository_dispatch` events.

### Registering the webhook

1. Deploy the Worker from this repository using `wrangler.toml`.
2. Open `/setup-page` on the Worker URL.
3. Enter the `SETUP_SECRET` value to register the Telegram webhook.
4. Confirm the Worker root URL returns `{"service":"MARCO RX6 Telegram Webhook","status":"ready"}`.
5. Test safe review actions before approving a post.

Do not enable Telegram long polling while the webhook is active. GitHub Actions may take several seconds to process ordinary messages, and scheduled Blogger checks may be delayed by GitHub.

## Development and tests

```bash
pip install -r requirements.txt
python -m compileall -q src tests
node --input-type=module --check < cloudflare/worker.js
python -m unittest discover -s tests -v
```

The tests run automatically on pushes to `main` and pull requests targeting `main`.

## Important limitations

- The Blogger Atom feed must be publicly readable.
- Blogger labels must identify PS3, PS4, or PS5 for automatic routing. Unsupported or missing platform data blocks publication.
- The bot must be an administrator in `@MARCO_RX6_TEST` with permission to publish messages.
- GitHub Actions scheduling is best-effort, not real-time hosting.
- A failed or delayed GitHub run can delay private message processing; callback buttons are handled directly by the Worker.
