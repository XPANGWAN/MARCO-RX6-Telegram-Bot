# MARCO RX6 Telegram Bot

A dedicated Telegram publishing bot for the MARCO RX6 Blogger library. It detects new Blogger game and theme posts, extracts their details and images, notifies the owner and authorized admins, and opens full previews from a shared review queue. It publishes only after an explicit approval.

- The private-chat home keyboard is persistent (`is_persistent: true`) and stays visible below the message field; users cannot accidentally dismiss it from the admin menu.

## Production publishing

- Approved PS3 posts are published to `@MARCO_RX1`.
- Approved PS4 posts are published to `@MARCO_RX3`.
- Approved PS5 game posts are published to `@MARCO_RX9`.
- Approved Blogger theme posts (PS3 / PS4) are published to `@MARCO_RX7` using the dedicated THEMES caption template.
- Theme posts are identified by Blogger labels with the primary label `ثيمات` (legacy `Themes` / `Theme` labels remain supported); the console is read from the PS3 / PS4 Blogger label or the post content.
- Theme captions contain the theme name, console (`Playstation 3` / `Playstation 4`), format, size, Blogger article/download link, password, and `RX6 / 𝘛𝘌𝘈𝘔` signature.
- The bot never publishes automatically. Every post requires explicit owner/admin approval.
- New-post notifications are sent privately; admins open the shared review queue to view full previews and moderation controls.
- For game posts, the per-post “change channel” control selects one of the three platform destinations; theme posts are fixed to `@MARCO_RX7`.

## Review flow

1. The active Cloudflare Blogger poller checks the public Atom feed every 30 seconds and saves discovered posts and review state in GitHub.
2. The first run records the existing feed entries as a baseline and does not send them for review.
3. New posts are parsed and one short queue notification is sent privately to the owner and registered admins.
4. The everyday Telegram keyboard stays compact: **Home**, **Pending posts**, and **Admin center**. The owner opens moderator management from the Admin center; it no longer occupies the home keyboard.
5. Admins open a post from the shared queue to view its preview, then approve, reject, or open the edit options. Extra actions such as changing the cover, destination channel, or schedule remain available from the post view.
6. The pending queue can also be opened directly with the **📥 المنشورات المنتظرة** home button. The Admin center contains queue, statistics, history, moderator activity, and owner-only controls.
7. Approval is blocked if required information, a supported platform, or an image is missing. Game posts require PS3/PS4/PS5 and their game fields; theme posts require PS3/PS4, format, size, password, and their Blogger article link.
8. Approved game posts are published to the channel matching the selected platform (PS3/PS4/PS5); theme posts always go to `@MARCO_RX7`.
9. The shared review queue includes a dedicated **THEMES** filter; theme edits use the theme-specific field labels and do not expose the game-channel selector.
10. Published and rejected Blogger post IDs are recorded to prevent normal duplicate processing.

The public caption follows the Arabic template requested for MARCO RX6. Language and rights are shown in the private review message, not in the public caption.

## GitHub Actions configuration

In **Settings → Secrets and variables → Actions**, configure:

### Repository secrets

- `TELEGRAM_BOT_TOKEN`: token created with Telegram's BotFather.
- `OWNER_TELEGRAM_ID`: numeric Telegram ID of the bot owner. The persisted `owner_id` in `data/state.json` is retained as the source of truth if this secret is stale; the secret is used as a fallback if the state has no owner ID.

### Repository variables

- `BLOGGER_FEED_URL` (optional): custom Blogger Atom feed URL. If omitted, the public MARCO RX6 feed is used.

Keep the repository state file intact. It contains the owner ID, authorized admins, known Telegram usernames, pending reviews, and duplicate-prevention history. Never put bot tokens or private credentials in source files or commits.

### State protection and recovery

- Every successful GitHub Actions state update is committed to the private repository, so the file's Git history is the versioned backup trail.
- To recover an earlier state, open `data/state.json` on GitHub, choose **History**, open the last known-good version, and restore that file on `main`. Do not replace it with an empty or newly generated state file.
- The bot now validates the state structure before processing and refuses to overwrite malformed JSON or damaged core collections.
- State writes use a temporary file followed by an atomic replacement, preventing a partially written local JSON file if a run is interrupted.
- Scheduled publishing records the Telegram message ID and destination on success. If Telegram's response is uncertain (for example, a network timeout), the post is marked for manual channel verification and is not automatically retried.


## Publishing controls and admin management

- Anyone can send `/start` to register their Telegram username with the bot.
- The owner can add a person using `/addadmin @username` after that person has started the bot, or by numeric Telegram ID: `/addadmin 123456789`.
- The owner can remove an admin with `/removeadmin @username` or `/removeadmin 123456789`.
- Use the **Admin center** to manage moderators, view activity, and control the bot. The owner can also use `/admins`, `/addadmin`, and `/removeadmin`; `/adminhelp` shows help.
- Use the **Pending posts** home button to open the review queue directly, or `/queue` as a shortcut.
- Username lookup only works after the person has opened the bot and sent `/start`. Numeric IDs do not require username lookup.
- Admin management commands are owner-only. Review actions are available to the owner and registered admins.

## Cloudflare Telegram webhook



### Worker secrets

In Cloudflare Worker **Settings → Variables and Secrets**, configure:

- `TELEGRAM_BOT_TOKEN`: the same bot token used by GitHub Actions.
- `TELEGRAM_WEBHOOK_SECRET`: a random Telegram webhook secret token (letters, numbers, underscores, and hyphens).
- `SETUP_SECRET`: a separate strong secret used only to protect webhook registration.
- `GITHUB_TOKEN`: a fine-grained GitHub token restricted to this repository with **Contents: Read and write** permission. The Worker uses it to read and update `data/state.json`; no GitHub Actions permission is required for bot runtime.

### Registering the webhook

1. Deploy the Worker from this repository using `wrangler.toml`.
2. Open `/setup-page` on the Worker URL.
3. Enter the `SETUP_SECRET` value to register the Telegram webhook.
4. Confirm the Worker root URL returns `{"service":"MARCO RX6 Telegram Webhook","status":"ready"}`.
5. Test safe review actions before approving a post.

Do not enable Telegram long polling while the webhook is active. The live Telegram webhook and Blogger poller remain on the existing Cloudflare runtime while the GitHub Actions execution environment is unavailable. Cloudflare's one-minute cron continues to publish posts when their scheduled time arrives. A separate GitHub Actions runtime has been prepared to take over bot updates and Blogger polling, but it is intentionally not activated until GitHub allocates a runner and the workflow can complete successfully; this avoids losing button responses. The operational state and saved Telegram image `file_id` values remain in `data/state.json` on GitHub; no post or image data is moved to Cloudflare storage.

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
- The active Cloudflare Blogger poller checks every 30 seconds; temporary feed or Telegram API failures are retried on the next poll.
- The GitHub Actions runtime migration remains paused until hosted runners are available; the current Cloudflare webhook continues to process messages and callbacks.
