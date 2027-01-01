import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../cloudflare/worker.js", import.meta.url), "utf8");
assert.doesNotMatch(source, /\\\\n/, "Telegram message strings must use real newline escapes, not literal \\n text");
const { default: worker, TelegramBloggerPoller, TelegramUpdateLedger, extractAtomFields, enrichBloggerArticle, telegram, parseAtomEntry, formatApprovedPost, missingPostFields, targetChannel } = await import(
  "data:text/javascript;base64," + Buffer.from(source, "utf8").toString("base64")
);

test("Telegram transport blocks empty and invisible-only messages before sending", async () => {
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;
  globalThis.fetch = async () => {
    fetchCalls++;
    return new Response(JSON.stringify({ ok: true, result: { message_id: 1 } }), {
      headers: { "content-type": "application/json" },
    });
  };
  try {
    for (const text of ["", "   ", "\u2063", "\u2063\u2063", "\u200B\uFEFF"]) {
      await assert.rejects(
        telegram({ TELEGRAM_BOT_TOKEN: "test" }, "sendMessage", { chat_id: 100, text }),
        /Blocked empty or invisible-only Telegram message/,
      );
    }
    assert.equal(fetchCalls, 0, "invisible-only messages must never reach Telegram");
    await telegram({ TELEGRAM_BOT_TOKEN: "test" }, "sendMessage", { chat_id: 100, text: "Visible message" });
    assert.equal(fetchCalls, 1, "normal visible messages must continue to work");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Blogger article field extraction handles nested formatting and Arabic labels", () => {
  const fields = extractAtomFields(`
    <ul>
      <li><strong>الحجم:</strong> 63GB</li>
      <li><strong>النسخة:</strong> CUSA12345</li>
      <li><strong>الصيغة:</strong> PKG</li>
      <li><strong>كلمة السر:</strong> RX6</li>
    </ul>
  `);
  assert.equal(fields.size, "63GB");
  assert.equal(fields.version, "CUSA12345");
  assert.equal(fields.format, "PKG");
  assert.equal(fields.password, "RX6");
});

test("Blogger theme posts use the dedicated template and channel", async () => {
  const entry = "<entry>" +
    "<id>tag:blogger.com,1999:blog-1.post-99</id>" +
    "<title>Midnight Theme</title>" +
    '<link rel="alternate" href="https://marcorx6.blogspot.com/2027/01/midnight-theme.html" />' +
    '<category term="Themes" /><category term="Playstation 4" />' +
    '<content type="html"><![CDATA[<img src="https://blogger.googleusercontent.com/img/s1600/theme.jpg" />' +
    "<ul><li>الصيغة: P3T</li><li>الحجم: 2MB</li><li>كلمة السر: RX6</li></ul>" +
    "]]></content></entry>";
  const post = await parseAtomEntry(entry);
  assert.equal(post.content_type, "theme");
  assert.equal(post.platform, "PS4");
  assert.equal(targetChannel(post), "@MARCO_RX7");
  assert.deepEqual(missingPostFields(post), []);
  assert.equal(targetChannel({ platform: "PS3" }), "@MARCO_RX1");
  assert.equal(formatApprovedPost(post),
    "اسـم الـثـيـم // ▼\nMidnight Theme\n\n" +
    "الـنـسـخـة // ⫸ Playstation 4\n\n" +
    "الـصـيـغـة // ⫸ P3T\n\n" +
    "الـحـجـم // ⫸ 2MB\n\n" +
    "⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯\n\n" +
    "رابـط التحميل ▼\n\nhttps://marcorx6.blogspot.com/2027/01/midnight-theme.html\n\n" +
    "كلمة السر\n\nRX6\n\nRX6 / 𝘛𝘌𝘈𝘔");
});

test("Blogger enrichment fills missing fields and cover from the article page", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(`
    <html>
      <head>
        <meta property="og:title" content="Test Blogger Game" />
        <meta property="og:image" content="https://blogger.googleusercontent.com/img/s1600/test-cover.jpg" />
      </head>
      <body><div class="post-body">
        <ul>
          <li><b>الحجم:</b> 63GB</li>
          <li><b>النسخة:</b> CUSA12345</li>
          <li><b>الصيغة:</b> PKG</li>
          <li><b>كلمة السر:</b> RX6</li>
        </ul>
      </div></body>
    </html>
  `, { status: 200 });
  try {
    const post = await enrichBloggerArticle({
      article_url: "https://marcorx6.blogspot.com/2026/12/test-game.html",
      title: "",
      platform: "PS4",
      image_url: "",
    });
    assert.equal(post.title, "Test Blogger Game");
    assert.equal(post.size, "63GB");
    assert.equal(post.version, "CUSA12345");
    assert.equal(post.format, "PKG");
    assert.equal(post.password, "RX6");
    assert.equal(post.image_url, "https://blogger.googleusercontent.com/img/s1600/test-cover.jpg");
    assert.ok(post.article_page_checked_at);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Blogger enrichment refuses article URLs outside the MARCO blog", async () => {
  await assert.rejects(
    enrichBloggerArticle({ article_url: "https://example.com/fake.html" }),
    /مدونة MARCO RX6/,
  );
});

async function runTelegramBloggerPoll(env) {
  const poller = new TelegramBloggerPoller({ storage: {
    put: async () => {},
    setAlarm: async () => {},
  } }, env);
  await poller.alarm();
}

function makeState() {
  return {
    owner_id: "100",
    admins: ["200"],
    bot_enabled: true,
    pending: {
      abc123: {
        key: "abc123",
        post_id: "blogger-post-abc123",
        title: "Test game",
        platform: "PS4",
        status: "pending",
        review_messages: [
          { chat_id: 100, message_id: 11 },
          { chat_id: 200, message_id: 22 },
        ],
      },
    },
    seen: [],
    edit_mode: {},
    audit_log: [],
    queue_messages: { "100": 5, "200": 6 }, notification_messages: { "100": 7 },
  };
}

function makeUpdateLedgerBinding() {
  const values = new Map();
  const storage = {
    get: async (key) => values.get(key),
    put: async (key, value) => values.set(key, structuredClone(value)),
    delete: async (key) => values.delete(key),
    list: async ({ prefix }) => new Map([...values.entries()].filter(([key]) => key.startsWith(prefix))),
  };
  const ledger = new TelegramUpdateLedger({
    storage,
    blockConcurrencyWhile: async (callback) => callback(),
  }, {});
  return {
    idFromName: () => "telegram-updates",
    get: () => ({ fetch: (request, init) => ledger.fetch(request instanceof Request ? request : new Request(request, init)) }),
  };
}

async function invokeMessage(state, text, extraMessageFields = {}, options = {}) {
  const calls = [];
  let currentState = structuredClone(state);
  const updateLedger = options.updateLedger || makeUpdateLedgerBinding();
  let blobSha = "state-blob-1";
  let writeNumber = 1;
  let stateReadCount = 0;
  let nextTelegramMessageId = 900;
  let simulatedConflicts = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    const payload = init.body ? JSON.parse(init.body) : {};
    if (url.includes("marcorx6.blogspot.com/feeds/posts/default")) {
      return new Response(options.bloggerFeed || "<feed></feed>", {
        headers: { "content-type": "application/atom+xml" },
      });
    }
    if (url.includes("site.api.espn.com")) {
      return Response.json(options.espnSchedule || { events: [] });
    }
    if (url.includes("geocoding-api.open-meteo.com")) {
      return Response.json(options.geocoding || { results: [] });
    }
    if (url.includes("api.open-meteo.com/v1/forecast")) {
      return Response.json(options.weather || { current: {} });
    }
    if (url.includes("api.frankfurter.dev")) {
      return Response.json(options.exchange || { date: "2026-12-14", rates: { MAD: 10.5 } });
    }
    if (url.includes("api.github.com/repos/XPANGWAN/MARCO-RX6-Telegram-Bot/dispatches")) {
      calls.push({ method: "repository_dispatch", payload });
      return new Response(null, { status: 204 });
    }
    if (url.includes("api.telegram.org/")) {
      const method = url.split("/").pop();
      calls.push({ method, payload });
      if (method === "editMessageText" &&
        (options.deletedMessageIds || []).map(Number).includes(Number(payload.message_id))) {
        return Response.json({ ok: false, description: "Bad Request: message to edit not found" });
      }
      const previousReplyId = Number(currentState.last_bot_reply_messages?.["100"] || 0);
      const result = ["sendMessage", "sendPhoto"].includes(method)
        ? { message_id: Math.max(nextTelegramMessageId++, previousReplyId + 1) }
        : true;
      return Response.json({ ok: true, result });
    }
    if (url.includes("api.github.com/repos/XPANGWAN/MARCO-RX6-Telegram-Bot/dispatches")) {
      calls.push({ method: "repository_dispatch", payload });
      return new Response(null, { status: 204 });
    }
    if (url.includes("api.github.com/repos/XPANGWAN/MARCO-RX6-Telegram-Bot/contents/data/state.json")) {
      if (init.method === "PUT") {
        if (options.simulateShaConflict && simulatedConflicts < options.simulateShaConflict) {
          simulatedConflicts += 1;
          return Response.json({ message: "SHA does not match the current file" }, { status: 409 });
        }
        if (options.simulateGitHubWriteFailure) {
          return Response.json({ message: "simulated GitHub contents write failure" }, { status: 403 });
        }
        currentState = JSON.parse(Buffer.from(payload.content, "base64").toString("utf8"));
        blobSha = "state-blob-" + (++writeNumber);
        return Response.json({ content: { sha: blobSha } });
      }
      stateReadCount += 1;
      return Response.json({
        sha: blobSha,
        content: Buffer.from(JSON.stringify(currentState), "utf8").toString("base64"),
      });
    }
    throw new Error("Unexpected fetch URL: " + url);
  };
  try {
    const request = new Request("https://worker.example/telegram", {
      method: "POST",
      headers: { "x-telegram-bot-api-secret-token": "webhook-secret" },
      body: JSON.stringify({
        update_id: options.updateId ?? 10001,
        message: {
          chat: { id: 100, type: "private" },
          from: { id: 100, username: "owner" },
          message_id: 123,
          text,
          ...extraMessageFields,
        },
      }),
    });
    const response = await worker.fetch(request, {
      TELEGRAM_BOT_TOKEN: "bot-token",
      TELEGRAM_WEBHOOK_SECRET: "webhook-secret",
      GITHUB_TOKEN: "github-token",
      UPDATE_LEDGER: updateLedger,
      ...(options.aiResponse ? {
        AI: { run: async (model, input) => {
          options.aiModel = model;
          options.aiMessages = input.messages;
          if (options.aiRunCounter) options.aiRunCounter.count += 1;
          return { response: options.aiResponse };
        } },
      } : {}),
    });
    assert.equal(response.status, 200);
    return { state: currentState, calls, updateLedger, aiModel: options.aiModel, aiMessages: options.aiMessages, stateReadCount };
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function invokeCallback(state, data, message = {}, options = {}) {
  const calls = [];
  let currentState = structuredClone(state);
  const updateLedger = options.updateLedger || makeUpdateLedgerBinding();
  let blobSha = "state-blob-1";
  let writeNumber = 1;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    const payload = init.body ? JSON.parse(init.body) : {};
    if (url.includes("api.telegram.org/")) {
      const method = url.split("/").pop();
      calls.push({ method, payload });
      if (method === "editMessageText" &&
        (options.deletedMessageIds || []).map(Number).includes(Number(payload.message_id))) {
        return Response.json({ ok: false, description: "Bad Request: message to edit not found" });
      }
      if (method === "sendPhoto" && options.sendPhotoNetworkError) {
        throw new Error("simulated network timeout after request");
      }
      if (method === "editMessageText" &&
        (options.deletedMessageIds || []).map(Number).includes(Number(payload.message_id))) {
        return Response.json({ ok: false, description: "Bad Request: message to edit not found" });
      }
      const result = ["sendMessage", "sendPhoto"].includes(method)
        ? { message_id: method === "sendPhoto" ? 777 : 900 }
        : true;
      return Response.json({ ok: true, result });
    }
    if (url.includes("api.github.com/repos/XPANGWAN/MARCO-RX6-Telegram-Bot/contents/data/state.json")) {
      if (init.method === "PUT") {
        currentState = JSON.parse(Buffer.from(payload.content, "base64").toString("utf8"));
        blobSha = "state-blob-" + (++writeNumber);
        return Response.json({ content: { sha: blobSha } });
      }
      return Response.json({
        sha: blobSha,
        content: Buffer.from(JSON.stringify(currentState), "utf8").toString("base64"),
      });
    }
    throw new Error("Unexpected fetch URL: " + url);
  };
  try {
    const request = new Request("https://worker.example/telegram", {
      method: "POST",
      headers: { "x-telegram-bot-api-secret-token": "webhook-secret" },
      body: JSON.stringify({
        update_id: options.updateId ?? 10002,
        callback_query: {
          id: "callback-1",
          from: { id: 100 },
          data,
          message: {
            chat: { id: 100, type: "private" },
            message_id: 11,
            ...message,
          },
        },
      }),
    });
    const response = await worker.fetch(request, {
      TELEGRAM_BOT_TOKEN: "bot-token",
      TELEGRAM_WEBHOOK_SECRET: "webhook-secret",
      GITHUB_TOKEN: "github-token",
      UPDATE_LEDGER: updateLedger,
      POLLERS: options.pollers || {
        idFromName: () => "poller",
        get: () => ({ fetch: async () => {
          calls.push({ method: "poller_start" });
          return Response.json({ ok: true });
        } }),
      },
    });
    assert.equal(response.status, 200);
    return { state: currentState, calls, updateLedger };
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test("Telegram update ledger claims once, blocks concurrent delivery, and remembers completion", async () => {
  const values = new Map();
  const storage = {
    get: async (key) => values.get(key),
    put: async (key, value) => values.set(key, structuredClone(value)),
    delete: async (key) => values.delete(key),
    list: async ({ prefix }) => new Map([...values.entries()].filter(([key]) => key.startsWith(prefix))),
  };
  const ledger = new TelegramUpdateLedger({
    storage,
    blockConcurrencyWhile: async (callback) => callback(),
  }, {});
  const request = (path, body) => ledger.fetch(new Request("https://ledger" + path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }));

  const firstAction = await (await request("/claim-action", { update_id: 7654300, action_key: "100|100|11|panel:stats" })).json();
  assert.equal(firstAction.status, "claimed");
  assert.equal((await (await request("/claim-action", { update_id: 7654300, action_key: "100|100|11|panel:stats" })).json()).status, "duplicate");
  assert.equal((await (await request("/claim-action", { update_id: 7654301, action_key: "100|100|11|panel:history" })).json()).status, "claimed");

  const first = await (await request("/claim", { update_id: 7654321 })).json();
  assert.equal(first.status, "claimed");
  assert.ok(first.token);
  assert.equal((await (await request("/claim", { update_id: 7654321 })).json()).status, "busy");

  const completed = await request("/complete", { update_id: 7654321, token: first.token });
  assert.equal(completed.status, 200);
  assert.equal((await (await request("/claim", { update_id: 7654321 })).json()).status, "completed");

  const other = await (await request("/claim", { update_id: 7654322 })).json();
  assert.equal(other.status, "claimed");
  assert.equal((await request("/release", { update_id: 7654322, token: other.token })).status, 200);
  assert.equal((await (await request("/claim", { update_id: 7654322 })).json()).status, "claimed");
});

test("re-delivered Telegram callback update is acknowledged without repeating button actions", async () => {
  const ledger = makeUpdateLedgerBinding();
  const state = makeState();
  const first = await invokeCallback(state, "panel:queue", {}, { updateLedger: ledger, updateId: 7654333 });
  assert.ok(first.calls.some((call) => call.method === "editMessageText"));
  const duplicate = await invokeCallback(state, "panel:queue", {}, { updateLedger: ledger, updateId: 7654333 });
  assert.deepEqual(duplicate.calls, [], "a completed Telegram update must not replay its Telegram side effects");
  assert.equal(duplicate.state.queue_messages["100"], 5);
});

test("deleted admin navigation message is recreated and all active pointers are repaired", async () => {
  const state = makeState();
  state.admin_panel_messages = { "100": [5] };
  state.queue_messages = { "100": 5 };
  const result = await invokeCallback(
    state,
    "panel:queue",
    { message_id: 5 },
    { deletedMessageIds: [5] },
  );
  assert.ok(result.calls.some((call) =>
    call.method === "editMessageText" && Number(call.payload.message_id) === 5
  ), "the worker should first try to reuse the saved navigation message");
  const replacement = result.calls.find((call) =>
    call.method === "sendMessage" && Array.isArray(call.payload.reply_markup?.inline_keyboard)
  );
  assert.ok(replacement, "a replacement navigation window must be created when the old one was deleted");
  assert.equal(result.state.admin_panel_messages["100"][0], 900);
  assert.equal(result.state.queue_messages["100"], 900);
  assert.ok(result.calls.some((call) =>
    call.method === "deleteMessage" && Number(call.payload.message_id) === 5
  ), "cleanup of the stale message reference should be attempted safely");
});

test("Worker refuses to overwrite damaged saved state", async () => {
  const state = makeState();
  state.pending = [];
  const result = await invokeCallback(state, "panel:queue");
  assert.equal(Array.isArray(result.state.pending), true);
  assert.equal(result.calls.some((call) => call.method === "PUT"), false);
  assert.ok(result.calls.some((call) =>
    call.method === "answerCallbackQuery" &&
    call.payload.show_alert === true &&
    String(call.payload.text).includes("تعذر إكمال العملية")
  ));
});

test("compact admin keyboard keeps the home screen focused", () => {
  const start = source.indexOf("function mainReplyKeyboard(");
  const end = source.indexOf("\n}\n", start) + 2;
  const keyboard = source.slice(start, end);
  assert.ok(keyboard.includes("📥 المنشورات المنتظرة"));
  assert.ok(keyboard.includes("⚙️ مركز الإدارة"));
  assert.ok(keyboard.includes("resize_keyboard: true"));
  assert.ok(keyboard.includes("is_persistent: true"));
  assert.ok(keyboard.includes("one_time_keyboard: false"));
  assert.ok(keyboard.includes("input_field_placeholder"));
  assert.equal(keyboard.includes("بحث"), false);
  assert.equal(keyboard.includes("📋 جميع الأوامر"), false);
  assert.equal(keyboard.includes("👥 إدارة المشرفين"), false);
});

test("admin center exposes the owner-only moderator roster button", () => {
  const start = source.indexOf("function adminPanelKeyboard(");
  const end = source.indexOf(String.fromCharCode(10) + "}" + String.fromCharCode(10), start) + 2;
  const keyboard = source.slice(start, end);
  assert.ok(keyboard.includes("cmdmenu:admins"));
  assert.ok(keyboard.includes("cmdmenu:addadmin"));
  assert.ok(keyboard.includes("cmdmenu:removeadmin"));
  assert.ok(keyboard.includes("system:pause"));
  assert.ok(keyboard.includes("system:restart"));
});

test("owner can view the moderator roster with names and Telegram IDs", async () => {
  const state = makeState();
  state.known_users = {
    owner: { id: "100", username: "marco_owner", first_name: "Marco" },
    moderator: { id: "200", username: "mod_user", first_name: "Moderator" },
  };
  const result = await invokeCallback(state, "cmdmenu:admins");
  const panel = result.calls.find((call) => call.method === "editMessageText");
  assert.ok(panel, "the existing admin panel should be updated in place");
  assert.match(panel.payload.text, /@marco_owner/);
  assert.match(panel.payload.text, /ID: 100/);
  assert.match(panel.payload.text, /@mod_user/);
  assert.match(panel.payload.text, /ID: 200/);
  assert.ok(panel.payload.reply_markup.inline_keyboard.flat().some((button) =>
    button.callback_data === "cmdmenu:admins"
  ));
});

test("admin center leaves the pending queue on the persistent home keyboard", () => {
  const start = source.indexOf("function adminPanelKeyboard(");
  const end = source.indexOf("\n}\n", start) + 2;
  const panel = source.slice(start, end);
  assert.equal(panel.includes("panel:queue"), false);
  const homeStart = source.indexOf("function mainReplyKeyboard(");
  const homeEnd = source.indexOf("\n}\n", homeStart) + 2;
  const home = source.slice(homeStart, homeEnd);
  assert.ok(home.includes("📥 المنشورات المنتظرة"));
  assert.ok(home.includes("is_persistent: true"));
  assert.ok(home.includes("resize_keyboard: true"));
});
test("restarting the bot conversation restores only the welcome message and keyboard", async () => {
  const state = makeState();
  state.last_bot_reply_messages = { "100": 899 };
  const result = await invokeMessage(state, "/start");
  assert.equal(result.state.last_bot_reply_messages["100"], 900);
  assert.equal(result.state.home_keyboard_messages["100"], 900,
    "the welcome message must be tracked separately as the keyboard owner");
  assert.ok(result.calls.some((call) =>
    call.method === "deleteMessage" &&
    String(call.payload.chat_id) === "100" &&
    Number(call.payload.message_id) === 899
  ));
  const welcome = result.calls.find((call) =>
    call.method === "sendMessage" && String(call.payload.text).includes("مرحباً بك في مساعد إدارة")
  );
  assert.ok(welcome);
  assert.ok(Array.isArray(welcome.payload.reply_markup.keyboard));
  assert.equal(welcome.payload.reply_markup.is_persistent, true);
  assert.equal(result.calls.some((call) =>
    call.method === "sendMessage" && Array.isArray(call.payload.reply_markup?.inline_keyboard)
  ), false, "Start must not open the admin center");
  assert.equal(result.calls.some((call) =>
    call.method === "sendMessage" && call.payload.reply_markup?.remove_keyboard === true
  ), false);
});

test("home keyboard tap restores only the welcome screen and preserves other navigation state", async () => {
  const state = makeState();
  state.known_users = { owner: { id: "100", username: "owner" } };
  state.admin_panel_messages = { "100": [5] };
  state.queue_messages = { "100": 5 };
  state.notification_messages = { "100": 7 };
  const result = await invokeMessage(state, "🏠 الرئيسية", { message_id: 123 }, {
    deletedMessageIds: [5, 7],
  });
  const deletedIds = result.calls
    .filter((call) => call.method === "deleteMessage" && String(call.payload.chat_id) === "100")
    .map((call) => Number(call.payload.message_id));
  assert.ok(deletedIds.includes(123), "the keyboard tap text should be deleted");
  assert.equal(result.calls.some((call) =>
    call.method === "deleteMessage" && [5, 7].includes(Number(call.payload.message_id))
  ), false, "home must not delete or clear other navigation windows");
  const welcome = result.calls.find((call) =>
    call.method === "sendMessage" && String(call.payload.text).includes("مرحباً بك في مساعد إدارة")
  );
  assert.ok(welcome, "home should show the welcome message");
  assert.ok(Array.isArray(welcome.payload.reply_markup.keyboard));
  assert.equal(result.calls.some((call) =>
    call.method === "sendMessage" && Array.isArray(call.payload.reply_markup?.inline_keyboard)
  ), false, "home must not recreate or open the admin center");
  assert.deepEqual(result.state.admin_panel_messages["100"], [5]);
  assert.equal(result.state.queue_messages["100"], 5);
  assert.equal(result.state.notification_messages["100"], 7);
});
test("assistant responds naturally to greetings and thanks without changing admin state", async () => {
  const state = makeState();
  const greeting = await invokeMessage(state, "هلا");
  const reply = greeting.calls.find((call) =>
    call.method === "sendMessage" && String(call.payload.text).includes("أهلاً وسهلاً بك")
  );
  assert.ok(reply, "a greeting should receive a friendly Arabic reply");
  assert.equal(greeting.stateReadCount, 3,
    "the reply should use one state snapshot, then perform only the required read for saving its new message pointer");
  assert.equal(greeting.state.reply_keyboard_version, undefined,
    "reply-keyboard visibility must not create a GitHub state mutation on every response");
  assert.equal(greeting.state.pending.abc123.title, "Test game");
  assert.deepEqual(greeting.state.admins, ["200"]);

  const how = await invokeMessage(state, "كيف داير");
  assert.ok(how.calls.some((call) =>
    call.method === "sendMessage" && String(call.payload.text).includes("بخير")
  ));
  const thanks = await invokeMessage(state, "يعطيك الصحة");
  assert.ok(thanks.calls.some((call) =>
    call.method === "sendMessage" && String(call.payload.text).includes("العفو")
  ));
});


test("processed private commands remove the user's triggering message", async () => {
  const result = await invokeMessage(makeState(), "هلا", { message_id: 456 });
  assert.ok(result.calls.some((call) => call.method === "deleteMessage" &&
    String(call.payload.chat_id) === "100" && Number(call.payload.message_id) === 456));
  assert.ok(result.calls.some((call) => call.method === "sendMessage" || call.method === "editMessageText"),
    "the bot should still respond normally after cleanup");
});

test("Moroccan Darija shortcuts understand queue, admin, moderator and help requests", async () => {
  const queue = await invokeMessage(makeState(), "عافاك وريني المنشورات المعلقة");
  assert.ok(queue.calls.some((call) =>
    ["sendMessage", "editMessageText"].includes(call.method) && String(call.payload.text).includes("المنشورات المنتظرة")
  ));
  const admin = await invokeMessage(makeState(), "بغيت ندخل للمركز");
  assert.ok(admin.calls.some((call) =>
    ["sendMessage", "editMessageText"].includes(call.method) && Array.isArray(call.payload.reply_markup?.inline_keyboard)
  ));
  const help = await invokeMessage(makeState(), "كيفاش نخدم البوت");
  assert.ok(help.calls.some((call) =>
    ["sendMessage", "editMessageText"].includes(call.method) && /مساعدة|الأوامر|البوت/.test(String(call.payload.text))
  ));
});

test("natural Arabic requests open the queue and admin center in private chat", async () => {
  const queue = await invokeMessage(makeState(), "افتح قائمة المنشورات المنتظرة");
  assert.ok(queue.calls.some((call) =>
    ["sendMessage", "editMessageText"].includes(call.method) && String(call.payload.text).includes("المنشورات المنتظرة")
  ));
  assert.equal(queue.state.queue_messages["100"], 900);

  const admin = await invokeMessage(makeState(), "من فضلك افتح مركز الإدارة");
  const adminPanel = admin.calls.find((call) =>
    ["sendMessage", "editMessageText"].includes(call.method) && Array.isArray(call.payload.reply_markup?.inline_keyboard)
  );
  assert.ok(adminPanel, "the natural-language request should open the admin panel");
  assert.ok(adminPanel.payload.reply_markup.inline_keyboard.flat().some((button) =>
    String(button.callback_data || "").startsWith("system:")
  ));
});

test("opening admin center reuses its initial state snapshot", async () => {
  const state = makeState();
  const result = await invokeMessage(state, "⚙️ مركز الإدارة");
  assert.equal(result.stateReadCount, 2,
    "opening the admin panel should need only one state read plus the required read before its state write");
  assert.ok(result.calls.some((call) => call.method === "sendMessage" || call.method === "editMessageText"));
});

test("tapping the persistent admin-center button recreates a deleted panel", async () => {
  const state = makeState();
  state.admin_panel_messages = { "100": [5] };
  state.queue_messages = { "100": 5 };
  state.notification_messages = { "100": 7 };

  const result = await invokeMessage(state, "⚙️ مركز الإدارة", {}, {
    deletedMessageIds: [5, 7],
  });

  assert.equal(result.calls.some((call) =>
    call.method === "editMessageText" && [5, 7].includes(Number(call.payload.message_id))
  ), false, "direct menu actions must not depend on editing saved Telegram message IDs");
  const replacement = result.calls.find((call) =>
    call.method === "sendMessage" && Array.isArray(call.payload.reply_markup?.inline_keyboard)
  );
  assert.ok(replacement, "the home keyboard tap must create a fresh admin panel when saved messages were deleted");
  assert.equal(result.state.admin_panel_messages["100"][0], 900,
    "the replacement panel ID must be saved as the current navigation message");
  assert.equal(result.state.queue_messages["100"], undefined);
  assert.equal(result.state.notification_messages["100"], undefined);
});

test("natural-language shortcuts are not processed in group chats", async () => {
  const result = await invokeMessage(makeState(), "افتح قائمة المنشورات المنتظرة", {
    chat: { id: -100123, type: "group" },
  });
  assert.equal(result.calls.some((call) =>
    call.method === "sendMessage" && String(call.payload.text).includes("المنشورات المنتظرة")
  ), false);
  assert.equal(result.state.queue_messages["100"], 5);
});

test("owner opens a fresh pending-queue panel from the home keyboard", async () => {
  const state = makeState();
  state.admin_panel_messages = { "100": [5] };
  const result = await invokeMessage(state, "📥 المنشورات المنتظرة");
  const queuePanel = result.calls.find((call) =>
    call.method === "sendMessage" && String(call.payload.text).includes("المنشورات المنتظرة")
  );
  assert.ok(queuePanel, "the home keyboard must send a new queue panel instead of editing the old panel");
  assert.equal(result.calls.some((call) => call.method === "editMessageText" &&
    String(call.payload.text).includes("المنشورات المنتظرة")), false);
  assert.equal(result.state.queue_messages["100"], 900);
  assert.deepEqual(result.state.admin_panel_messages["100"], [900]);
});

test("persistent keyboard buttons route even when Telegram adds emoji and bidi formatting marks", async () => {
  const queue = await invokeMessage(makeState(), "📥️\u200f المنشورات المنتظرة");
  assert.ok(queue.calls.some((call) =>
    ["sendMessage", "editMessageText"].includes(call.method) &&
    String(call.payload.text).includes("المنشورات المنتظرة")
  ), "the queue button must work without pressing home first");

  const admin = await invokeMessage(makeState(), "⚙️\u200f مركز الإدارة");
  assert.ok(admin.calls.some((call) =>
    ["sendMessage", "editMessageText"].includes(call.method) &&
    Array.isArray(call.payload.reply_markup?.inline_keyboard)
  ), "the admin-center button must work without pressing home first");
});

test("admin and queue navigation still respond when GitHub state writes are temporarily unavailable", async () => {
  const queue = await invokeMessage(makeState(), "📥 المنشورات المنتظرة", {}, {
    deletedMessageIds: [5, 6, 7],
    simulateGitHubWriteFailure: true,
  });
  assert.ok(queue.calls.some((call) =>
    ["sendMessage", "editMessageText"].includes(call.method) &&
    String(call.payload.text).includes("المنشورات المنتظرة")
  ), "queue content must be delivered even when its tracking write fails");

  const admin = await invokeMessage(makeState(), "⚙️ مركز الإدارة", {}, {
    deletedMessageIds: [5, 6, 7],
    simulateGitHubWriteFailure: true,
  });
  assert.ok(admin.calls.some((call) =>
    ["sendMessage", "editMessageText"].includes(call.method) &&
    Array.isArray(call.payload.reply_markup?.inline_keyboard)
  ), "admin center must be delivered even when its tracking write fails");
});

test("pending queue is recreated from the home keyboard after its saved message was deleted", async () => {
  const state = makeState();
  state.admin_panel_messages = { "100": [5] };
  state.queue_messages = { "100": 6 };
  state.notification_messages = { "100": 7 };
  const result = await invokeMessage(state, "📥 المنشورات المنتظرة", {}, {
    deletedMessageIds: [5, 6, 7],
  });
  const replacement = result.calls.find((call) =>
    call.method === "sendMessage" && String(call.payload.text).includes("المنشورات المنتظرة")
  );
  assert.ok(replacement, "queue must send a new window when all saved navigation messages are gone");
  assert.equal(result.state.queue_messages["100"], 900);
  assert.equal(result.state.admin_panel_messages["100"][0], 900);
  assert.equal(result.state.notification_messages["100"], undefined);
});

test("opening admin navigation cleans the old reply without sending an empty keyboard message", async () => {
  const state = makeState();
  state.last_bot_reply_messages = { "100": 88 };
  const result = await invokeMessage(state, "⚙️ مركز الإدارة");
  assert.ok(result.calls.some((call) =>
    call.method === "deleteMessage" &&
    String(call.payload.chat_id) === "100" &&
    Number(call.payload.message_id) === 88
  ), "the old temporary reply should be removed after the admin panel is delivered and tracked");
  assert.equal(result.calls.filter((call) =>
    call.method === "sendMessage" && String(call.payload.text || "").trim() === ""
  ).length, 0, "navigation must never send an empty keyboard-anchor message");
  assert.equal(result.state.last_bot_reply_messages["100"], undefined,
    "the previous temporary reply pointer should be cleared after navigation replaces it");
  assert.equal(result.state.admin_panel_messages["100"][0], 900,
    "the new admin panel remains tracked as the active navigation message");
});

test("admin navigation preserves the home message that owns the persistent bottom keyboard", async () => {
  const state = makeState();
  state.last_bot_reply_messages = { "100": 88 };
  state.home_keyboard_messages = { "100": 88 };
  const result = await invokeMessage(state, "⚙️ مركز الإدارة");
  assert.equal(result.state.home_keyboard_messages["100"], 88);
  assert.equal(result.state.last_bot_reply_messages["100"], undefined);
  assert.equal(result.calls.some((call) =>
    call.method === "deleteMessage" &&
    String(call.payload.chat_id) === "100" &&
    Number(call.payload.message_id) === 88
  ), false, "navigation must never delete the home keyboard owner message");
  assert.ok(result.calls.some((call) =>
    call.method === "sendMessage" &&
    Array.isArray(call.payload.reply_markup?.inline_keyboard)
  ), "the admin panel must still open normally");
});

test("ordinary replies use a separate message and preserve the home keyboard owner", async () => {
  const state = makeState();
  state.last_bot_reply_messages = { "100": 88 };
  state.home_keyboard_messages = { "100": 88 };
  const result = await invokeMessage(state, "مساعدة");
  assert.equal(result.state.home_keyboard_messages["100"], 900,
    "the newest visible reply-keyboard message becomes the keyboard owner");
  assert.equal(result.state.last_bot_reply_messages["100"], 900);
  assert.ok(result.calls.some((call) =>
    call.method === "deleteMessage" &&
    Number(call.payload.message_id) === 88
  ), "the old keyboard owner may be removed only after its replacement is delivered and tracked");
});

test("ordinary help window is recreated after the previous bot reply was deleted", async () => {
  const state = makeState();
  state.last_bot_reply_messages = { "100": 88 };
  const result = await invokeMessage(state, "مساعدة", {}, { deletedMessageIds: [88] });
  const replacement = result.calls.find((call) =>
    call.method === "sendMessage" && String(call.payload.text).includes("الأوامر المتاحة")
  );
  assert.ok(replacement, "a deleted temporary bot window must be replaced on the next command");
  assert.equal(result.state.last_bot_reply_messages["100"], 900);
});

test("opening the queue converts its notification into the live queue without deleting it", async () => {
  const state = makeState();
  state.notification_messages = { "100": 11 };
  const result = await invokeCallback(state, "panel:queue");
  assert.equal(result.state.queue_messages["100"], 11);
  assert.equal(result.state.notification_messages["100"], undefined);
  assert.equal(result.calls.some((call) =>
    call.method === "deleteMessage" &&
    String(call.payload.chat_id) === "100" &&
    Number(call.payload.message_id) === 11
  ), false);
  assert.ok(result.calls.some((call) =>
    call.method === "editMessageText" &&
    Number(call.payload.message_id) === 11
  ));
});

test("pending queue filters by platform and has a separate scheduled section", async () => {
  const state = makeState();
  state.pending.ps3 = { key: "ps3", title: "PS3 title", platform: "PS3", status: "pending" };
  state.pending.ps5 = { key: "ps5", title: "PS5 title", platform: "PS5", status: "pending" };
  state.pending.scheduled = { key: "scheduled", title: "Scheduled title", platform: "PS4", status: "pending", scheduled_at: "2026-12-13T10:00:00.000Z" };

  const ps3 = await invokeCallback(state, "panel:queue:PS3");
  const ps3Panel = ps3.calls.find((call) => call.method === "editMessageText").payload;
  assert.match(ps3Panel.text, /PlayStation 3/);
  assert.ok(ps3Panel.reply_markup.inline_keyboard.flat().some((button) => button.callback_data === "view:ps3"));
  assert.ok(!ps3Panel.reply_markup.inline_keyboard.flat().some((button) => button.callback_data === "view:ps5"));
  assert.equal(ps3.state.queue_filters["100"], "PS3");

  const scheduled = await invokeCallback(state, "panel:queue:scheduled");
  const scheduledPanel = scheduled.calls.find((call) => call.method === "editMessageText").payload;
  assert.match(scheduledPanel.text, /المنشورات المجدولة/);
  assert.ok(scheduledPanel.reply_markup.inline_keyboard.flat().some((button) => button.callback_data === "view:scheduled"));
  assert.ok(scheduledPanel.reply_markup.inline_keyboard.flat().some((button) => button.text.includes("🗓") && button.text.includes("13/12")));
  assert.ok(!scheduledPanel.reply_markup.inline_keyboard.flat().some((button) => button.callback_data === "view:ps3"));
  assert.equal(scheduled.state.queue_filters["100"], "scheduled");
});

test("pending queue paginates and switches between newest-first and oldest-first in place", async () => {
  const state = makeState();
  for (let index = 1; index <= 21; index++) {
    const key = "queue" + index;
    state.pending[key] = {
      key, title: "Queue item " + index, platform: "PS4", status: "pending",
      created_at: new Date(Date.UTC(2026, 0, index)).toISOString(),
    };
  }
  const first = await invokeCallback(state, "panel:queue:all");
  const firstPanel = first.calls.find((call) => call.method === "editMessageText").payload;
  assert.match(firstPanel.text, /صفحة 1 من 3/);
  assert.ok(firstPanel.reply_markup.inline_keyboard.flat().some((button) => button.callback_data === "panel:queuepage:1"));
  const second = await invokeCallback(first.state, "panel:queuepage:1");
  const secondPanel = second.calls.find((call) => call.method === "editMessageText").payload;
  assert.match(secondPanel.text, /صفحة 2 من 3/);
  assert.ok(secondPanel.reply_markup.inline_keyboard.flat().some((button) => button.callback_data === "panel:queuesort:oldest"));
  const oldest = await invokeCallback(second.state, "panel:queuesort:oldest");
  const oldestPanel = oldest.calls.find((call) => call.method === "editMessageText").payload;
  assert.match(oldestPanel.text, /صفحة 1 من 3/);
  assert.ok(oldestPanel.reply_markup.inline_keyboard.flat().some((button) => button.text.includes("الأقدم أولاً")));
  assert.ok(oldestPanel.reply_markup.inline_keyboard.flat().some((button) => button.text.includes("Queue item 1")));
});

test("opening the pending queue sends a new panel and cleans stale navigation messages", async () => {
  const result = await invokeMessage(makeState(), "📥 المنشورات المنتظرة");
  assert.ok(result.calls.some((call) =>
    call.method === "sendMessage" &&
    String(call.payload.chat_id) === "100" &&
    String(call.payload.text).includes("المنشورات المنتظرة")
  ), "the queue button should send a new panel");
  assert.equal(result.calls.some((call) =>
    call.method === "editMessageText" && String(call.payload.text).includes("المنشورات المنتظرة")
  ), false, "the old panel must not be reused");
  for (const staleId of [5, 7]) {
    assert.ok(result.calls.some((call) =>
      call.method === "deleteMessage" &&
      String(call.payload.chat_id) === "100" &&
      Number(call.payload.message_id) === staleId
    ), "stale navigation message " + staleId + " should be cleaned");
  }
  assert.equal(result.state.queue_messages["100"], 900);
  assert.deepEqual(result.state.admin_panel_messages["100"], [900]);
});

test("edit field picker shows current values and offers automatic-save completion", async () => {
  const opened = await invokeCallback(makeState(), "edit:abc123");
  const markup = opened.calls.find((call) => call.method === "editMessageReplyMarkup")?.payload.reply_markup;
  assert.ok(markup);
  assert.equal(markup.inline_keyboard.length, 6);
  assert.equal(markup.inline_keyboard[0].length, 2);
  assert.equal(markup.inline_keyboard.at(-1).length, 1);
  assert.ok(markup.inline_keyboard.flat().some((button) => button.callback_data === "editcancel:abc123"));
  assert.ok(markup.inline_keyboard.flat().some((button) => button.text.includes("إنهاء التعديل")));
  assert.equal(markup.inline_keyboard.flat().some((button) => button.callback_data === "editdone:abc123"), false);
  assert.ok(markup.inline_keyboard.flat().some((button) => button.callback_data === "image:abc123"));
  assert.ok(markup.inline_keyboard.flat().some((button) => button.callback_data === "channel:abc123"));
  assert.ok(markup.inline_keyboard.flat().some((button) => button.text.includes("Test game")));
});

test("field edits save immediately and keep the editor open for more changes", async () => {
  const state = makeState();
  state.edit_mode["100"] = { key: "abc123", mode: "field", field: "title", menu_message_id: 11, draft: {}, draft_base: { title: "Test game", platform: "PS4" } };
  const result = await invokeMessage(state, "Updated game");
  assert.equal(result.state.pending.abc123.title, "Updated game");
  assert.deepEqual(result.state.edit_mode["100"].draft, {});
  assert.equal(result.state.edit_mode["100"].key, "abc123");
  assert.equal(result.state.edit_mode["100"].field, "");
  assert.equal(result.state.edit_mode["100"].menu_message_id, 11);
  const picker = result.calls.find((call) => call.method === "editMessageReplyMarkup");
  assert.ok(picker);
  assert.equal(picker.payload.message_id, 11);
  assert.ok(picker.payload.reply_markup.inline_keyboard.flat().some((button) => button.text.includes("Updated game")));
  assert.ok(picker.payload.reply_markup.inline_keyboard.flat().some((button) => button.text.includes("إنهاء التعديل")));
  assert.ok(result.calls.some((call) => call.method === "sendMessage" && String(call.payload.text).includes("تم حفظ «الاسم» تلقائياً")));
});

test("contextual Arabic edit requests identify the field and save immediately", async () => {
  const state = makeState();
  state.edit_mode["100"] = { key: "abc123", mode: "field", field: "", menu_message_id: 11, draft: {}, draft_base: { title: "Test game", platform: "PS4" } };
  const result = await invokeMessage(state, "غير الاسم إلى God of War Ragnarok");
  assert.equal(result.state.pending.abc123.title, "God of War Ragnarok");
  assert.deepEqual(result.state.edit_mode["100"].draft, {});
  assert.equal(result.state.edit_mode["100"].field, "");
  assert.equal(result.state.edit_mode["100"].key, "abc123");
  assert.ok(result.calls.some((call) => call.method === "sendMessage" && String(call.payload.text).includes("تم حفظ «الاسم» تلقائياً")));
});

test("contextual platform edit accepts a clear Darija request and saves immediately", async () => {
  const state = makeState();
  state.edit_mode["100"] = { key: "abc123", mode: "field", field: "", menu_message_id: 11, draft: {}, draft_base: { title: "Test game", platform: "PS4" } };
  const result = await invokeMessage(state, "بدل المنصة ب Playstation 5");
  assert.equal(result.state.pending.abc123.platform, "PS5");
  assert.equal(result.state.edit_mode["100"].draft.platform, undefined);
  assert.equal(result.state.edit_mode["100"].field, "");
});

test("batch field edits are validated and saved atomically in one message", async () => {
  const state = makeState();
  state.edit_mode["100"] = { key: "abc123", mode: "field", field: "", menu_message_id: 11, draft: {}, draft_base: { title: "Test game", platform: "PS4" } };
  const result = await invokeMessage(state, "الاسم=Updated title\nالنسخة=1.02\nالصيغة=PKG\nالمنصة=Playstation    4\nالحجم=20 GB");
  assert.equal(result.state.pending.abc123.title, "Updated title");
  assert.equal(result.state.pending.abc123.version, "1.02");
  assert.equal(result.state.pending.abc123.format, "PKG");
  assert.equal(result.state.pending.abc123.platform, "PS4");
  assert.equal(result.state.pending.abc123.size, "20 GB");
  assert.deepEqual(result.state.edit_mode["100"].draft, {});
  assert.equal(result.state.audit_log.at(-1).action, "post_batch_edit_saved");
  const updatedPicker = result.calls.find((call) => call.method === "editMessageReplyMarkup");
  assert.ok(updatedPicker.payload.reply_markup.inline_keyboard.flat().some((button) => button.text.includes("Updated title")));
  assert.ok(result.calls.some((call) => call.method === "sendMessage" && String(call.payload.text).includes("تم حفظ 5 حقول تلقائياً")));
});

test("channel changes inside the editor save immediately", async () => {
  const state = makeState();
  state.edit_mode["100"] = {
    key: "abc123", mode: "field", field: "", menu_message_id: 11,
    draft: {}, draft_base: { title: "Test game", platform: "PS4", selected_channel: "", image_file_id: "" },
  };
  const result = await invokeCallback(state, "setchannel:abc123:PS5");
  assert.equal(result.state.pending.abc123.selected_channel, "PS5");
  assert.deepEqual(result.state.edit_mode["100"].draft, {});
  assert.equal(result.state.edit_mode["100"].field, "");
  const menu = result.calls.find((call) => call.method === "editMessageReplyMarkup" && Number(call.payload.message_id) === 11);
  assert.ok(menu);
  assert.ok(menu.payload.reply_markup.inline_keyboard.flat().some((button) => button.text.includes("PS5")));
  assert.ok(result.calls.some((call) => call.method === "answerCallbackQuery" && String(call.payload.text).includes("تم حفظ القناة تلقائياً")));
});

test("cover image changes in the editor save immediately and refresh the preview", async () => {
  const state = makeState();
  state.edit_mode["100"] = {
    key: "abc123", mode: "field", field: "", menu_message_id: 11,
    draft: {}, draft_base: { title: "Test game", platform: "PS4", selected_channel: "", image_file_id: "" },
    image_pending: true,
  };
  const result = await invokeMessage(state, "", { photo: [{ file_id: "new-cover-file-id" }] });
  assert.equal(result.state.pending.abc123.image_file_id, "new-cover-file-id");
  assert.equal(result.state.edit_mode["100"].draft.image_file_id, undefined);
  assert.equal(result.state.edit_mode["100"].image_pending, false);
  assert.ok(result.calls.some((call) => call.method === "sendPhoto" && call.payload.photo === "new-cover-file-id"));
  assert.ok(result.calls.some((call) => call.method === "editMessageReplyMarkup" && Number(call.payload.message_id) === 11));
  assert.ok(result.calls.some((call) => call.method === "deleteMessage" && Number(call.payload.message_id) === 123),
    "the uploaded source photo should be removed after it has been saved and previewed");
});

test("edit save detects a concurrent change and does not overwrite it", async () => {
  const state = makeState();
  state.pending.abc123.title = "Changed elsewhere";
  state.edit_mode["100"] = {
    key: "abc123", mode: "field", field: "", menu_message_id: 11,
    draft: { title: "My draft" }, draft_base: { title: "Test game", platform: "PS4" },
  };
  const result = await invokeCallback(state, "editdone:abc123");
  assert.equal(result.state.pending.abc123.title, "Changed elsewhere");
  assert.ok(result.state.edit_mode["100"]);
  assert.ok(result.calls.some((call) => call.method === "sendMessage" && String(call.payload.text).includes("تغيرت أثناء التعديل")));
});

test("invalid batch edits do not partially change the pending post", async () => {
  const state = makeState();
  state.edit_mode["100"] = { key: "abc123", mode: "field", field: "", menu_message_id: 11 };
  const result = await invokeMessage(state, "الاسم=Changed title\nحقل مجهول=value");
  assert.equal(result.state.pending.abc123.title, "Test game");
  assert.equal(result.state.pending.abc123.version, undefined);
  assert.equal(result.state.audit_log.length, 0);
  assert.ok(result.calls.some((call) => call.method === "sendMessage" && String(call.payload.text).includes("لم تُحفظ")));
});

test("finishing a multi-field edit closes the session and presents final review", async () => {
  const state = makeState();
  state.edit_mode["100"] = { key: "abc123", mode: "field", field: "", menu_message_id: 11, draft: {}, draft_base: { title: "Test game", platform: "PS4" } };
  const result = await invokeCallback(state, "editdone:abc123");
  assert.equal(result.state.edit_mode["100"], undefined);
  assert.equal(result.state.audit_log.at(-1).action, "post_edit_finished");
  assert.ok(result.calls.some((call) => call.method === "editMessageReplyMarkup" &&
    call.payload.reply_markup.inline_keyboard.flat().some((button) => button.callback_data === "edit:abc123")));
  const preview = result.calls.find((call) =>
    ["sendMessage", "sendPhoto"].includes(call.method) &&
    (String(call.payload.text || call.payload.caption || "").includes("Test game"))
  );
  assert.ok(preview, "the saved edit should produce one updated review preview");
  assert.ok(result.calls.some((call) => call.method === "deleteMessage" && Number(call.payload.message_id) === 11),
    "the previous review card should be removed instead of left beside the new preview");
  assert.ok(preview.payload.reply_markup.inline_keyboard.flat().some((button) => button.callback_data === "detailsmore:abc123"),
    "the compact preview should expose details on demand");
  assert.equal(result.state.pending.abc123.review_messages.filter((item) => String(item.chat_id) === "100").length, 1);
  assert.ok(result.state.pending.abc123.review_messages.some((item) =>
    String(item.chat_id) === "100" && Number(item.message_id) === 900
  ));
});

test("repeated save taps cannot apply or preview the same edit twice", async () => {
  const state = makeState();
  state.edit_mode["100"] = {
    key: "abc123", mode: "field", field: "", menu_message_id: 11,
    draft: { title: "Saved once" }, draft_base: { title: "Test game", platform: "PS4" },
  };
  const first = await invokeCallback(state, "editdone:abc123");
  const auditCount = first.state.audit_log.length;
  const second = await invokeCallback(first.state, "editdone:abc123");
  assert.equal(second.state.pending.abc123.title, "Saved once");
  assert.equal(second.state.audit_log.length, auditCount);
  assert.equal(second.calls.some((call) => call.method === "sendMessage" && String(call.payload.text).includes("المعاينة النهائية")), false);
});

test("ending field edit keeps already auto-saved changes and restores review buttons", async () => {
  const state = makeState();
  state.pending.abc123.title = "Auto-saved title";
  state.edit_mode["100"] = {
    key: "abc123", mode: "field", field: "", menu_message_id: 11,
    draft: {}, draft_base: { title: "Auto-saved title", platform: "PS4" },
  };
  const result = await invokeCallback(state, "editcancel:abc123");
  assert.equal(result.state.edit_mode["100"], undefined);
  assert.equal(result.state.pending.abc123.title, "Auto-saved title");
  assert.equal(result.state.audit_log.at(-1).action, "post_edit_cancelled");
  const restored = result.calls.find((call) => call.method === "editMessageReplyMarkup");
  assert.ok(restored);
  assert.ok(restored.payload.reply_markup.inline_keyboard.flat().some((button) => button.callback_data === "edit:abc123"));
  assert.ok(result.calls.some((call) => call.method === "answerCallbackQuery" && String(call.payload.text).includes("التغييرات المحفوظة تلقائياً باقية")));
});

test("Cloudflare cron publishes a due scheduled post once and records the Telegram message", async () => {
  const state = makeState();
  state.pending.abc123 = {
    key: "abc123",
    post_id: "blogger-post-scheduled-abc123",
    title: "Scheduled game",
    version: "CUSA12345",
    format: "PKG",
    platform: "PS4",
    size: "5.2GB",
    password: "RX6",
    article_url: "https://example.com/game",
    image_file_id: "telegram-photo-file-id",
    status: "pending",
    scheduled_at: "2020-01-01T00:00:00.000Z",
  };

  let currentState = structuredClone(state);
  let blobSha = "scheduler-state-1";
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.includes("/contents/data/state.json")) {
      if (init.method === "PUT") {
        const payload = JSON.parse(init.body);
        currentState = JSON.parse(Buffer.from(payload.content, "base64").toString("utf8"));
        blobSha += "-next";
        return Response.json({ content: { sha: blobSha } });
      }
      return Response.json({
        sha: blobSha,
        content: Buffer.from(JSON.stringify(currentState), "utf8").toString("base64"),
      });
    }
    if (url.includes("api.telegram.org/")) {
      const method = url.split("/").pop();
      const payload = JSON.parse(init.body || "{}");
      calls.push({ method, payload });
      return Response.json({
        ok: true,
        result: method === "sendPhoto" ? { message_id: 9876 } : { message_id: 9877 },
      });
    }
    throw new Error("Unexpected scheduler fetch URL: " + url);
  };

  const env = {
    GITHUB_TOKEN: "test-github-token",
    TELEGRAM_BOT_TOKEN: "test-telegram-token",
    POLLERS: {
      idFromName: () => "poller",
      get: () => ({ fetch: async () => Response.json({ ok: true }) }),
    },
  };

  try {
    const waitUntilPromises = [];
    await worker.scheduled({}, env, { waitUntil: (promise) => waitUntilPromises.push(promise) });
    await Promise.all(waitUntilPromises);

    assert.equal(currentState.pending.abc123.status, "published");
    assert.equal(currentState.pending.abc123.telegram_message_id, 9876);
    assert.equal(currentState.pending.abc123.published_channel, "@MARCO_RX3");
    assert.equal(currentState.pending.abc123.scheduled_at, undefined);
    assert.equal(calls.filter((call) => call.method === "sendPhoto").length, 1);
    assert.equal(calls.find((call) => call.method === "sendPhoto").payload.chat_id, "@MARCO_RX3");
    assert.equal(calls.find((call) => call.method === "sendPhoto").payload.photo, "telegram-photo-file-id",
      "the scheduled publisher must use the exact cover image saved in GitHub state");
    assert.equal(currentState.pending.abc123.image_file_id, "telegram-photo-file-id",
      "publishing must preserve the saved Telegram photo file_id in persistent state");

    const secondWaitUntilPromises = [];
    await worker.scheduled({}, env, { waitUntil: (promise) => secondWaitUntilPromises.push(promise) });
    await Promise.all(secondWaitUntilPromises);
    assert.equal(calls.filter((call) => call.method === "sendPhoto").length, 1,
      "a later cron tick must not publish the already-published post again");
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("bot restart resumes Blogger monitoring without manually publishing scheduled posts", async () => {
  const result = await invokeCallback(makeState(), "system:restart");
  assert.ok(result.calls.some((call) => call.method === "poller_start"),
    "restart must resume Blogger monitoring");
  assert.equal(result.calls.some((call) => call.method === "repository_dispatch"), false,
    "the live bot remains on its active webhook runtime until GitHub runners are available");
  assert.ok(result.calls.some((call) => call.method === "sendMessage" &&
    String(call.payload.text).includes("النشر المجدول")));
});

test("unhandled Telegram messages never fall back to GitHub Actions", async () => {
  const result = await invokeMessage(makeState(), "رسالة عادية لا تطابق أمراً");
  assert.equal(result.calls.some((call) => call.method === "repository_dispatch"), false);
});


test("owner can privately test an old Blogger article through Cloudflare", async () => {
  const feed = `<?xml version="1.0" encoding="UTF-8"?>
    <feed xmlns="http://www.w3.org/2005/Atom">
      <entry>
        <id>tag:blogger.com,1999:blog-1.post-777</id>
        <title>Old PS4 Test Game</title>
        <link rel="alternate" type="text/html" href="https://marcorx6.blogspot.com/2024/01/old-test-game.html"/>
        <category term="PS4"/>
        <content type="html">&lt;ul&gt;&lt;li&gt;رقم النسخة: CUSA00001&lt;/li&gt;&lt;li&gt;الصيغة: PKG&lt;/li&gt;&lt;li&gt;الحجم: 10 GB&lt;/li&gt;&lt;li&gt;كلمة السر: MARCO&lt;/li&gt;&lt;/ul&gt;&lt;img src=&quot;https://example.com/s320/cover.jpg&quot;/&gt;</content>
      </entry>
    </feed>`;
  const result = await invokeMessage(
    makeState(),
    "/testarticle https://marcorx6.blogspot.com/2024/01/old-test-game.html?m=1",
    {},
    { bloggerFeed: feed },
  );
  const tested = Object.values(result.state.pending).find((post) => post.manual_test === true);
  assert.ok(tested, "the old article must be saved in the review queue");
  assert.equal(tested.title, "Old PS4 Test Game");
  assert.equal(tested.platform, "PS4");
  assert.equal(tested.status, "pending");
  assert.equal(tested.article_url, "https://marcorx6.blogspot.com/2024/01/old-test-game.html");
  assert.equal(result.calls.some((call) => call.method === "sendPhoto" &&
    String(call.payload.chat_id).startsWith("@")), false,
    "testing must not publish the article to a production channel");
  assert.ok(result.calls.some((call) => call.method === "sendMessage" &&
    String(call.payload.text).includes("لم يتم نشر المقال")));
});

test("old Blogger article test rejects non-MARCO URLs without creating a queue item", async () => {
  const result = await invokeMessage(makeState(), "/testarticle https://example.com/post");
  assert.equal(Object.values(result.state.pending).some((post) => post.manual_test), false);
  assert.ok(result.calls.some((call) => call.method === "sendMessage" &&
    String(call.payload.text).includes("مدونة MARCO RX6 فقط")));
});
