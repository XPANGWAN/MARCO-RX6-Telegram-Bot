# MARCO RX6 Telegram Bot

A dedicated Telegram publishing bot for the MARCO RX6 Blogger library. It detects new Blogger posts, extracts game details and cover images, notifies the owner and authorized admins, and opens full previews from a shared review queue. It publishes only after an explicit approval. It does not provide game or website search.

## Production publishing

- Approved PS3 posts are published to `@MARCO_RX1`.
- Approved PS4 posts are published to `@MARCO_RX3`.
- Approved PS5 posts are published to `@MARCO_RX9`.
- The bot never publishes automatically. Every post requires explicit owner/admin approval.
- New-post notifications are sent privately; admins open the shared review queue to view full previews and moderation controls.
- The per-post “change channel” control selects one of these three platform destinations.

## Review flow

1. Cloudflare Worker checks the public Blogger Atom feed every minute, independently of GitHub Actions.
2. The first run records the existing feed entries as a baseline and does not send them for review.
3. New posts are parsed and one short queue notification is sent privately to the owner and registered admins.
4. The everyday Telegram keyboard stays compact: **Home**, **Pending posts**, and **Admin center**. The owner opens moderator management from the Admin center; it no longer occupies the home keyboard.
5. Admins open a post from the shared queue to view its preview, then approve, reject, or open the edit options. Extra actions such as changing the cover, destination channel, or schedule remain available from the post view.
6. The pending queue can also be opened directly with the **📥 المنشورات المنتظرة** home button. The Admin center contains queue, statistics, history, moderator activity, and owner-only controls.
7. Approval is blocked if required information, a supported platform (PS3/PS4/PS5), or a cover is missing.
8. Approved posts are published to the channel matching the selected platform (PS3/PS4/PS5).
9. Published and rejected Blogger post IDs are recorded to prevent normal duplicate processing.

The public caption follows the Arabic template requested for MARCO RX6. Language and rights are shown in the private review message, not in the public caption.

## GitHub Actions configuration

In **Settings → Secrets and variables → Actions**, configure:

### Repository secrets

- `TELEGRAM_BOT_TOKEN`: token created with Telegram's BotFather.
- `OWNER_TELEGRAM_ID`: numeric Telegram ID of the bot owner. The persisted `owner_id` in `data/state.json` is retained as the source of truth if this secret is stale; the secret is used as a fallback if the state has no owner ID.

### Repository variables

- `BLOGGER_FEED_URL` (optional): custom Blogger Atom feed URL. If omitted, the public MARCO RX6 feed is used.

Keep the repository state file intact. It contains the owner ID, authorized admins, known Telegram usernames, pending reviews, and duplicate-prevention history. Never put bot tokens or private credentials in source files or commits.

## Publishing controls and admin management

- Anyone can send `/start` to register their Telegram username with the bot.
- The owner can add a person using `/addadmin @username` after that person has started the bot, or by numeric Telegram ID: `/addadmin 123456789`.
- The owner can remove an admin with `/removeadmin @username` or `/removeadmin 123456789`.
- Use the **Admin center** to manage moderators, view activity, and control the bot. The owner can also use `/admins`, `/addadmin`, and `/removeadmin`; `/adminhelp` shows help.
- Use the **Pending posts** home button to open the review queue directly, or `/queue` as a shortcut.
- Game search uses the public Blogger Atom feed. In a private chat, use **🔎 البحث**, then reply with a game name, or send `/search game name`. In a group, members can ask naturally (for example, `هل توجد لعبة Uncharted؟` or `هل عندكم GTA؟`); the bot searches Blogger and replies with matching post titles and direct article links. Arabic and English aliases for Uncharted and GTA are supported. Search results never come from the private moderation queue and do not change post statuses.
- Username lookup only works after the person has opened the bot and sent `/start`. Numeric IDs do not require username lookup.
- Admin management commands are owner-only. Review actions are available to the owner and registered admins.

## Cloudflare Telegram webhook

The webhook receiver lives in `cloudflare/worker.js`. It acknowledges Telegram callbacks and processes review-button actions directly, avoiding a GitHub Actions wait for those button presses. Ordinary messages (including edit values and replacement cover photos) are forwarded to GitHub Actions through `repository_dispatch`. Group game-search questions and private search requests are handled directly by the Worker against the public Blogger Atom feed. Blogger polling runs directly in the Worker every minute, so new post discovery does not depend on an Actions runner.

For natural-language group search, add the bot to the group and disable its group privacy mode in BotFather (`/setprivacy` → select the bot → `Disable`). Otherwise Telegram may only deliver commands, mentions, and replies to the bot, not ordinary group questions.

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

- The Blogger Atom feed must be publicly readable. The Worker uses `BLOGGER_FEED_URL` when configured as a Cloudflare Worker variable; otherwise it uses the MARCO RX6 default Atom feed.
- Blogger labels must identify PS3, PS4, or PS5 for automatic routing. Unsupported or missing platform data blocks publication.
- The bot must be an administrator in all three destination channels with permission to publish messages.
- Cloudflare Cron checks Blogger once per minute; temporary feed or Telegram API failures are retried on the next scheduled poll.
- A failed or delayed GitHub run can delay private message processing; callback buttons are handled directly by the Worker.
