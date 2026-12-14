# MARCO RX6 Telegram Bot

A dedicated Telegram publishing bot for the MARCO RX6 Blogger library. It detects new Blogger posts, extracts game details and cover images, notifies the owner and authorized admins, and opens full previews from a shared review queue. It publishes only after an explicit approval..

- The private-chat home keyboard is persistent (`is_persistent: true`) and stays visible below the message field; users cannot accidentally dismiss it from the admin menu.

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
- `GITHUB_TOKEN`: a fine-grained GitHub token restricted to this repository with **Contents: Read and write** and **Actions: Read and write** permissions. The Worker uses it to update `data/state.json` and send `repository_dispatch` events.

### Registering the webhook

1. Deploy the Worker from this repository using `wrangler.toml`.
2. Open `/setup-page` on the Worker URL.
3. Enter the `SETUP_SECRET` value to register the Telegram webhook.
4. Confirm the Worker root URL returns `{"service":"MARCO RX6 Telegram Webhook","status":"ready"}`.
5. Test safe review actions before approving a post.

Do not enable Telegram long polling while the webhook is active. The Cloudflare Worker handles supported private commands, review buttons, and active post edits directly; unrelated text and group messages are acknowledged and ignored instead of creating unnecessary GitHub Actions runs. GitHub Actions remains responsible for the scheduled publishing safety cycle, while Cloudflare Durable Objects monitor Blogger independently every 30 seconds.

## Conversational AI assistant

- Ordinary private-chat questions are answered by the isolated MARCO RX6 assistant after admin commands and active post-edit messages have been handled.
- The assistant uses the Cloudflare Workers AI binding (`AI`) with the currently supported Llama 3.3 70B fast model. Configure the binding through `wrangler.toml` or Cloudflare Worker settings; no model API key is stored in this repository.
- Live Barcelona fixture lookups use ESPN schedule data. Current weather uses Open-Meteo, and currency conversion uses Frankfurter.
- If a live-data provider is unavailable, the bot reports that it could not verify the answer instead of inventing a current result.
- The AI assistant has no tools or permission to approve, reject, publish, delete, edit posts, or change moderator permissions. Those actions remain in the existing validated admin workflow.
- Admin commands are handled first. Active post-edit conversations are handled before general AI replies. General replies reuse the bot's tracked private response message to avoid chat clutter. The assistant keeps only the last 12 user/assistant messages per private user in Durable Objects for up to 24 hours, then expires that context.
- Workers AI usage may be subject to Cloudflare account usage limits and charges. Check the Cloudflare Workers AI dashboard for current usage and pricing.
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
