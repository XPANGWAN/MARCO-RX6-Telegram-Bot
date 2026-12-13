import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../cloudflare/worker.js", import.meta.url), "utf8");
assert.doesNotMatch(source, /\\\\n/, "Telegram message strings must use real newline escapes, not literal \\n text");
const { default: worker } = await import(
  "data:text/javascript;base64," + Buffer.from(source, "utf8").toString("base64")
);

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

async function invokeMessage(state, text, extraMessageFields = {}, options = {}) {
  const calls = [];
  let currentState = structuredClone(state);
  let blobSha = "state-blob-1";
  let writeNumber = 1;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    const payload = init.body ? JSON.parse(init.body) : {};
    if (url.includes("marcorx6.blogspot.com/feeds/posts/default")) {
      return new Response(options.bloggerFeed || "<feed></feed>", {
        headers: { "content-type": "application/atom+xml" },
      });
    }
    if (url.includes("api.telegram.org/")) {
      const method = url.split("/").pop();
      calls.push({ method, payload });
      const previousReplyId = Number(currentState.last_bot_reply_messages?.["100"] || 0);
      const result = ["sendMessage", "sendPhoto"].includes(method)
        ? { message_id: Math.max(900, previousReplyId + 1) }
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
        message: {
          chat: { id: 100, type: "private" },
          from: { id: 100, username: "owner" },
          text,
          ...extraMessageFields,
        },
      }),
    });
    const response = await worker.fetch(request, {
      TELEGRAM_BOT_TOKEN: "bot-token",
      TELEGRAM_WEBHOOK_SECRET: "webhook-secret",
      GITHUB_TOKEN: "github-token",
    });
    assert.equal(response.status, 200);
    return { state: currentState, calls };
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function invokeCallback(state, data, message = {}, options = {}) {
  const calls = [];
  let currentState = structuredClone(state);
  let blobSha = "state-blob-1";
  let writeNumber = 1;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    const payload = init.body ? JSON.parse(init.body) : {};
    if (url.includes("api.telegram.org/")) {
      const method = url.split("/").pop();
      calls.push({ method, payload });
      if (method === "sendPhoto" && options.sendPhotoNetworkError) {
        throw new Error("simulated network timeout after request");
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
    });
    assert.equal(response.status, 200);
    return { state: currentState, calls };
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test("compact admin keyboard keeps the home screen focused", () => {
  const start = source.indexOf("function mainReplyKeyboard(");
  const end = source.indexOf("\n}\n", start) + 2;
  const keyboard = source.slice(start, end);
  assert.ok(keyboard.includes("📥 المنشورات المنتظرة"));
  assert.ok(keyboard.includes("🔎 البحث"));
  assert.ok(keyboard.includes("⚙️ مركز الإدارة"));
  assert.ok(keyboard.includes('[{ text: "🔎 البحث" }, { text: "⚙️ مركز الإدارة" }]'));
  assert.equal(keyboard.includes("📋 جميع الأوامر"), false);
  assert.equal(keyboard.includes("👥 إدارة المشرفين"), false);
});

test("admin center avoids a duplicate moderator-management entry", () => {
  const start = source.indexOf("function adminPanelKeyboard(");
  const end = source.indexOf(String.fromCharCode(10) + "}" + String.fromCharCode(10), start) + 2;
  const keyboard = source.slice(start, end);
  assert.equal(keyboard.includes("cmdmenu:admins"), false);
  assert.ok(keyboard.includes("cmdmenu:addadmin"));
  assert.ok(keyboard.includes("cmdmenu:removeadmin"));
  assert.ok(keyboard.includes("system:pause"));
  assert.ok(keyboard.includes("system:restart"));
});
test("secondary command menu keeps owner controls inside the admin center", () => {
  const start = source.indexOf("function commandMenuKeyboard(");
  const end = source.indexOf("\n}\n", start) + 2;
  const keyboard = source.slice(start, end);
  assert.ok(keyboard.includes("⚙️ مركز الإدارة"));
  assert.ok(keyboard.includes("cmdmenu:help"));
  assert.equal(keyboard.includes("system:pause"), false);
  assert.equal(keyboard.includes("cmdmenu:admins"), false);
  assert.equal(keyboard.includes("cmdmenu:addadmin"), false);
  assert.equal(keyboard.includes("cmdmenu:removeadmin"), false);
});

test("reopening the command menu replaces the previous temporary reply", async () => {
  const state = makeState();
  state.last_bot_reply_messages = { "100": 899 };
  const result = await invokeMessage(state, "📋 جميع الأوامر");
  assert.equal(result.state.last_bot_reply_messages["100"], 900);
  assert.ok(result.calls.some((call) =>
    call.method === "deleteMessage" &&
    String(call.payload.chat_id) === "100" &&
    Number(call.payload.message_id) === 899
  ));
  const menu = result.calls.find((call) =>
    call.method === "sendMessage" && String(call.payload.text).includes("قائمة الأوامر")
  );
  assert.ok(menu);
  assert.ok(menu.payload.reply_markup.inline_keyboard.length > 0);
});

test("restarting the bot conversation replaces the previous welcome reply", async () => {
  const state = makeState();
  state.last_bot_reply_messages = { "100": 899 };
  const result = await invokeMessage(state, "/start");
  assert.equal(result.state.last_bot_reply_messages["100"], 900);
  assert.ok(result.calls.some((call) =>
    call.method === "deleteMessage" &&
    String(call.payload.chat_id) === "100" &&
    Number(call.payload.message_id) === 899
  ));
  const welcome = result.calls.find((call) =>
    call.method === "sendMessage" && String(call.payload.text).includes("مرحباً بك في مساعد إدارة")
  );
  assert.ok(welcome);
  assert.equal(welcome.payload.reply_markup.resize_keyboard, true);
});

test("owner can open the pending queue directly from the home keyboard", async () => {
  const result = await invokeMessage(makeState(), "📥 المنشورات المنتظرة");
  assert.ok(result.calls.some((call) =>
    call.method === "sendMessage" && String(call.payload.text).includes("المنشورات المنتظرة")
  ));
  assert.equal(result.state.queue_messages["100"], 900);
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

test("opening a new admin navigation panel deletes the previous queue message", async () => {
  const result = await invokeMessage(makeState(), "📥 المنشورات المنتظرة");
  assert.ok(result.calls.some((call) =>
    call.method === "deleteMessage" &&
    String(call.payload.chat_id) === "100" &&
    [5, 7].includes(Number(call.payload.message_id))
  ));
  assert.equal(result.state.queue_messages["100"], 900);
});

test("edit field picker shows current values in a compact two-column layout and offers safe cancel", async () => {
  const state = makeState();
  const opened = await invokeCallback(state, "edit:abc123");
  const markup = opened.calls.find((call) => call.method === "editMessageReplyMarkup")?.payload.reply_markup;
  assert.ok(markup);
  assert.equal(markup.inline_keyboard.length, 6);
  assert.equal(markup.inline_keyboard[0].length, 2);
  assert.equal(markup.inline_keyboard.at(-1).length, 2);
  assert.ok(markup.inline_keyboard.flat().some((button) => button.callback_data === "editcancel:abc123"));
  assert.ok(markup.inline_keyboard.flat().some((button) => button.callback_data === "editdone:abc123"));
  assert.ok(markup.inline_keyboard.flat().some((button) => button.callback_data === "image:abc123"));
  assert.ok(markup.inline_keyboard.flat().some((button) => button.callback_data === "channel:abc123"));
  assert.ok(markup.inline_keyboard.flat().some((button) => button.text.includes("Test game")));
});

test("field edits stay in one session and refresh the field picker until final preview", async () => {
  const state = makeState();
  state.edit_mode["100"] = { key: "abc123", mode: "field", field: "title", menu_message_id: 11, draft: {}, draft_base: { title: "Test game", platform: "PS4" } };
  const result = await invokeMessage(state, "Updated game");
  assert.equal(result.state.pending.abc123.title, "Test game");
  assert.equal(result.state.edit_mode["100"].draft.title, "Updated game");
  const committed = await invokeCallback(result.state, "editdone:abc123");
  assert.equal(committed.state.pending.abc123.title, "Updated game");
  assert.equal(result.state.edit_mode["100"].key, "abc123");
  assert.equal(result.state.edit_mode["100"].field, "");
  assert.equal(result.state.edit_mode["100"].menu_message_id, 11);
  const picker = result.calls.find((call) => call.method === "editMessageReplyMarkup");
  assert.ok(picker);
  assert.equal(picker.payload.message_id, 11);
  assert.ok(picker.payload.reply_markup.inline_keyboard.flat().some((button) => button.text.includes("Updated game")));
  assert.ok(picker.payload.reply_markup.inline_keyboard.flat().some((button) => button.text.includes("حفظ")));
});

test("batch field edits are validated and saved atomically in one message", async () => {
  const state = makeState();
  state.edit_mode["100"] = { key: "abc123", mode: "field", field: "", menu_message_id: 11, draft: {}, draft_base: { title: "Test game", platform: "PS4" } };
  const result = await invokeMessage(state, "الاسم=Updated title\nالنسخة=1.02\nالصيغة=PKG\nالمنصة=Playstation    4\nالحجم=20 GB");
  assert.equal(result.state.pending.abc123.title, "Test game");
  assert.equal(result.state.edit_mode["100"].draft.title, "Updated title");
  assert.equal(result.state.edit_mode["100"].draft.version, "1.02");
  assert.equal(result.state.edit_mode["100"].draft.format, "PKG");
  assert.equal(result.state.edit_mode["100"].draft.platform, "PS4");
  assert.equal(result.state.edit_mode["100"].draft.size, "20 GB");
  assert.equal(result.state.edit_mode["100"].field, "");
  assert.equal(result.state.audit_log.at(-1).action, "post_batch_edit_staged");
  const committed = await invokeCallback(result.state, "editdone:abc123");
  assert.equal(committed.state.pending.abc123.title, "Updated title");
  assert.equal(committed.state.pending.abc123.version, "1.02");
  const updatedPicker = result.calls.find((call) => call.method === "editMessageReplyMarkup");
  assert.ok(updatedPicker.payload.reply_markup.inline_keyboard.flat().some((button) => button.text.includes("Updated title")));
});

test("channel changes inside the editor remain drafts until the single save action", async () => {
  const state = makeState();
  state.edit_mode["100"] = {
    key: "abc123", mode: "field", field: "", menu_message_id: 11,
    draft: {}, draft_base: { title: "Test game", platform: "PS4", selected_channel: "", image_file_id: "" },
  };
  const staged = await invokeCallback(state, "setchannel:abc123:PS5");
  assert.equal(staged.state.pending.abc123.selected_channel, undefined);
  assert.equal(staged.state.edit_mode["100"].draft.selected_channel, "PS5");
  const saved = await invokeCallback(staged.state, "editdone:abc123");
  assert.equal(saved.state.pending.abc123.selected_channel, "PS5");
});

test("cover image changes in the editor are staged and applied only on save", async () => {
  const state = makeState();
  state.edit_mode["100"] = {
    key: "abc123", mode: "field", field: "", menu_message_id: 11,
    draft: {}, draft_base: { title: "Test game", platform: "PS4", selected_channel: "", image_file_id: "" },
    image_pending: true,
  };
  const staged = await invokeMessage(state, "", { photo: [{ file_id: "new-cover-file-id" }] });
  assert.equal(staged.state.pending.abc123.image_file_id, undefined);
  assert.equal(staged.state.edit_mode["100"].draft.image_file_id, "new-cover-file-id");
  assert.equal(staged.state.edit_mode["100"].image_pending, false);
  const saved = await invokeCallback(staged.state, "editdone:abc123");
  assert.equal(saved.state.pending.abc123.image_file_id, "new-cover-file-id");
  assert.ok(saved.calls.some((call) => call.method === "sendPhoto" && call.payload.photo === "new-cover-file-id"));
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
  assert.ok(result.calls.some((call) => call.method === "sendMessage" && String(call.payload.text).includes("المعاينة النهائية")));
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

test("canceling field edit restores review buttons without changing the post", async () => {
  const state = makeState();
  state.edit_mode["100"] = { key: "abc123", mode: "field", field: "title", draft: { title: "Unsaved title" }, draft_base: { title: "Test game", platform: "PS4" } };
  const result = await invokeCallback(state, "editcancel:abc123");
  assert.equal(result.state.edit_mode["100"], undefined);
  assert.equal(result.state.pending.abc123.title, "Test game");
  assert.equal(result.state.audit_log.at(-1).action, "post_edit_cancelled");
  const restored = result.calls.find((call) => call.method === "editMessageReplyMarkup");
  assert.ok(restored);
  assert.ok(restored.payload.reply_markup.inline_keyboard.flat().some((button) => button.callback_data === "edit:abc123"));
});

test("replacement cover and final text preview are tracked for later cleanup", async () => {
  const state = makeState();
  state.edit_mode["100"] = { key: "abc123", mode: "image" };
  const originalFetch = globalThis.fetch;
  const calls = [];
  let currentState = structuredClone(state);
  let blobSha = "state-blob-1";
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    const payload = init.body ? JSON.parse(init.body) : {};
    if (url.includes("api.telegram.org/")) {
      const method = url.split("/").pop();
      calls.push({ method, payload });
      return Response.json({ ok: true, result: ["sendMessage", "sendPhoto"].includes(method) ? { message_id: method === "sendPhoto" ? 901 : 902 } : true });
    }
    if (url.includes("api.github.com/repos/XPANGWAN/MARCO-RX6-Telegram-Bot/contents/data/state.json")) {
      if (init.method === "PUT") {
        currentState = JSON.parse(Buffer.from(payload.content, "base64").toString("utf8"));
        blobSha = "state-blob-updated";
        return Response.json({ content: { sha: blobSha } });
      }
      return Response.json({ sha: blobSha, content: Buffer.from(JSON.stringify(currentState)).toString("base64") });
    }
    throw new Error("Unexpected fetch URL: " + url);
  };
  try {
    const request = new Request("https://worker.example/telegram", {
      method: "POST",
      headers: { "x-telegram-bot-api-secret-token": "webhook-secret" },
      body: JSON.stringify({
        message: {
          chat: { id: 100, type: "private" },
          from: { id: 100 },
          photo: [{ file_id: "small" }, { file_id: "cover-file-id" }],
        },
      }),
    });
    const response = await worker.fetch(request, {
      TELEGRAM_BOT_TOKEN: "bot-token",
      TELEGRAM_WEBHOOK_SECRET: "webhook-secret",
      GITHUB_TOKEN: "github-token",
    });
    assert.equal(response.status, 200);
    assert.equal(currentState.pending.abc123.image_file_id, "cover-file-id");
    assert.deepEqual(
      currentState.pending.abc123.review_messages.map((item) => [String(item.chat_id), Number(item.message_id)]).sort(),
      [["100", 901], ["100", 902], ["200", 22]],
    );
    assert.ok(calls.some((call) => call.method === "deleteMessage" && Number(call.payload.message_id) === 11));
    assert.ok(calls.some((call) => call.method === "sendPhoto" && call.payload.caption.includes("Test game")));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("hiding and restoring the reply keyboard uses the same replaceable temporary reply", async () => {
  const state = makeState();
  state.last_bot_reply_messages = { "100": 899 };
  const hidden = await invokeMessage(state, "إخفاء اللوحة");
  assert.ok(hidden.calls.some((call) =>
    call.method === "sendMessage" &&
    call.payload.reply_markup?.remove_keyboard === true
  ));
  assert.ok(hidden.calls.some((call) =>
    call.method === "deleteMessage" && Number(call.payload.message_id) === 899
  ));
  assert.equal(hidden.state.last_bot_reply_messages["100"], 900);

  const restored = await invokeMessage(hidden.state, "إظهار اللوحة");
  const keyboardMessage = restored.calls.find((call) =>
    call.method === "sendMessage" && call.payload.reply_markup?.keyboard
  );
  assert.ok(keyboardMessage, "restoring the keyboard should keep the persistent admin keyboard");
  assert.ok(restored.calls.some((call) =>
    call.method === "deleteMessage" && Number(call.payload.message_id) === 900
  ));
  assert.equal(restored.state.last_bot_reply_messages["100"], 901);
});

test("new plain-text bot reply deletes the previous temporary reply only", async () => {
  const first = await invokeCallback(makeState(), "delete:abc123");
  assert.equal(first.state.last_bot_reply_messages["100"], 900);
  const stateWithPreviousReply = structuredClone(first.state);
  stateWithPreviousReply.last_bot_reply_messages["100"] = 899;
  const second = await invokeCallback(stateWithPreviousReply, "system:pause");
  assert.ok(second.calls.some((call) =>
    call.method === "deleteMessage" &&
    String(call.payload.chat_id) === "100" &&
    Number(call.payload.message_id) === 899
  ));
  assert.equal(second.state.last_bot_reply_messages["100"], 900);
  // Cleanup is scoped to the prior bot reply; it does not delete review
  // messages or messages in the public publishing channels.
  assert.equal(second.calls.some((call) =>
    call.method === "deleteMessage" && [11, 22, 777].includes(Number(call.payload.message_id))
  ), false);
});

test("reject removes every saved review message and refreshes every admin queue", async () => {
  const result = await invokeCallback(makeState(), "reject:abc123");
  assert.equal(result.state.pending.abc123.status, "rejected");
  assert.deepEqual(result.state.seen, ["blogger-post-abc123"]);
  const deleted = result.calls.filter((call) => call.method === "deleteMessage");
  assert.deepEqual(
    deleted.map((call) => [String(call.payload.chat_id), call.payload.message_id]).sort(),
    [["100", 11], ["200", 22]],
  );
  const refreshed = result.calls.filter((call) => call.method === "editMessageText");
  assert.deepEqual(
    refreshed.map((call) => String(call.payload.chat_id)).sort(),
    ["100", "200"],
  );
});

test("delete removes the post from state and refreshes all admin queues", async () => {
  const result = await invokeCallback(makeState(), "delete:abc123");
  assert.equal(Object.hasOwn(result.state.pending, "abc123"), false);
  assert.equal(result.state.audit_log.at(-1).action, "post_deleted_from_queue");
  const refreshed = result.calls.filter((call) => call.method === "editMessageText");
  assert.deepEqual(
    refreshed.map((call) => String(call.payload.chat_id)).sort(),
    ["100", "200"],
  );
});

test("admin history supports status filters and reports matching counts", async () => {
  const state = makeState();
  state.pending.pub1 = { key: "pub1", title: "Published title", status: "published", platform: "PS4" };
  state.pending.pub2 = { key: "pub2", title: "Another published", status: "published", platform: "PS3" };
  state.pending.rej1 = { key: "rej1", title: "Rejected title", status: "rejected", platform: "PS5" };
  state.pending.fail1 = { key: "fail1", title: "Failed title", status: "failed", platform: "PS4" };
  const published = await invokeCallback(state, "panel:history:published");
  const publishedPanel = published.calls.find((call) => call.method === "editMessageText").payload;
  assert.match(publishedPanel.text, /المنشورة \(2\)/);
  assert.ok(publishedPanel.reply_markup.inline_keyboard.flat().some((button) => button.callback_data === "view:pub1"));
  assert.ok(!publishedPanel.reply_markup.inline_keyboard.flat().some((button) => button.callback_data === "view:rej1"));
  assert.ok(publishedPanel.reply_markup.inline_keyboard.flat().some((button) => button.callback_data === "panel:history:failed"));
  const rejected = await invokeCallback(state, "panel:history:rejected");
  const rejectedPanel = rejected.calls.find((call) => call.method === "editMessageText").payload;
  assert.match(rejectedPanel.text, /المرفوضة \(1\)/);
  assert.ok(rejectedPanel.reply_markup.inline_keyboard.flat().some((button) => button.callback_data === "view:rej1"));
});

test("admin history paginates older and newer published posts", async () => {
  const state = makeState();
  for (let index = 0; index < 23; index += 1) {
    const key = `published-${index}`;
    state.pending[key] = { key, title: `Published ${index}`, status: "published", platform: "PS4" };
  }
  const first = await invokeCallback(state, "panel:history:published");
  const firstPanel = first.calls.find((call) => call.method === "editMessageText").payload;
  const firstButtons = firstPanel.reply_markup.inline_keyboard.flat();
  assert.ok(firstButtons.some((button) => button.callback_data === "panel:history:published-page-1"));
  assert.ok(firstButtons.some((button) => button.callback_data === "view:published-22"));
  const older = await invokeCallback(state, "panel:history:published-page-1");
  const olderPanel = older.calls.find((call) => call.method === "editMessageText").payload;
  const olderButtons = olderPanel.reply_markup.inline_keyboard.flat();
  assert.match(olderPanel.text, /الصفحة 2/);
  assert.ok(olderButtons.some((button) => button.callback_data === "view:published-12"));
  assert.ok(olderButtons.some((button) => button.callback_data === "panel:history:published-page-0"));
});

test("stale reject button is cleaned up without crashing and refreshes the queue", async () => {
  const state = makeState();
  delete state.pending.abc123;
  const result = await invokeCallback(state, "reject:abc123");
  assert.ok(result.calls.some((call) =>
    call.method === "deleteMessage" && Number(call.payload.message_id) === 11
  ));
  assert.ok(result.calls.some((call) =>
    call.method === "editMessageText" && String(call.payload.chat_id) === "100"
  ));
});

test("returning to the queue from a photo preview opens a text queue message", async () => {
  const result = await invokeCallback(makeState(), "panel:queue", {
    photo: [{ file_id: "preview-photo" }],
  });
  assert.ok(result.calls.some((call) =>
    call.method === "deleteMessage" && Number(call.payload.message_id) === 11
  ));
  assert.ok(result.calls.some((call) =>
    call.method === "sendMessage" && String(call.payload.text).includes("المنشورات المنتظرة")
  ));
  assert.ok(result.calls.some((call) =>
    call.method === "editMessageText" && Number(call.payload.message_id) === 900
  ));
  assert.equal(result.state.queue_messages["100"], 900);
});

test("uncertain Telegram publish is held for manual channel verification and never auto-retried", async () => {
  const state = makeState();
  Object.assign(state.pending.abc123, {
    version: "1.00", format: "PKG", size: "12 GB", password: "none",
    article_url: "https://example.com/game", image_url: "https://example.com/cover.jpg",
  });
  const failed = await invokeCallback(state, "approve:abc123", {}, { sendPhotoNetworkError: true });
  const post = failed.state.pending.abc123;
  assert.equal(post.status, "failed");
  assert.equal(post.publish_uncertain, true);
  assert.ok(post.publish_attempted_at);
  assert.equal(failed.state.audit_log.at(-1).action, "publish_result_uncertain");
  assert.match(failed.calls.find((call) => call.method === "sendMessage" && String(call.payload.text).includes("قد تكون الرسالة وصلت بالفعل")).payload.text, /افحص القناة أولاً/);
  const details = await invokeCallback(failed.state, "view:abc123");
  const buttons = details.calls.flatMap((call) => call.payload.reply_markup?.inline_keyboard || []).flat();
  assert.ok(buttons.some((button) => button.callback_data === "retry:abc123" && button.text.includes("تحقق من القناة")));
  const second = await invokeCallback(failed.state, "approve:abc123");
  assert.equal(second.calls.filter((call) => call.method === "sendPhoto").length, 0);
  assert.equal(second.state.pending.abc123.status, "failed");
  const manuallyRetried = await invokeCallback(failed.state, "retry:abc123");
  assert.equal(manuallyRetried.state.pending.abc123.status, "pending");
  assert.equal(manuallyRetried.state.pending.abc123.publish_uncertain, undefined);
  assert.equal(manuallyRetried.state.pending.abc123.manual_retry_after_uncertain, true);
});

test("pending review card keeps image and channel changes inside the edit panel", async () => {
  const state = makeState();
  Object.assign(state.pending.abc123, {
    version: "1.00", format: "PKG", size: "12 GB", password: "none",
    article_url: "https://example.com/game", image_url: "https://example.com/cover.jpg",
  });
  const result = await invokeCallback(state, "view:abc123");
  const preview = result.calls.find((call) => call.method === "sendPhoto");
  assert.ok(preview);
  const buttons = preview.payload.reply_markup.inline_keyboard.flat();
  assert.ok(buttons.some((button) => button.callback_data === "edit:abc123"));
  assert.equal(buttons.some((button) => button.callback_data === "image:abc123"), false);
  assert.equal(buttons.some((button) => button.callback_data === "channel:abc123"), false);
  assert.ok(buttons.some((button) => button.callback_data === "schedule:abc123"));
  assert.ok(buttons.some((button) => button.callback_data === "approve:abc123"));
});

test("review details expand and collapse in place without changing the publish preview", async () => {
  const state = makeState();
  Object.assign(state.pending.abc123, { platform: "PS3", is_arabic_ps3: true, version: "1.00", format: "PKG", size: "12 GB", password: "rx6", article_url: "https://example.com/game", image_url: "https://example.com/cover.jpg", language: "Arabic", rights: "MARCO RX6" });
  const opened = await invokeCallback(state, "view:abc123");
  const details = opened.calls.find((call) => call.method === "sendMessage" && String(call.payload.text).includes("📄 Test game"));
  const preview = opened.calls.find((call) => call.method === "sendPhoto");
  assert.ok(details); assert.ok(preview);
  assert.match(details.payload.text, /الحالة: بانتظار المراجعة/);
  assert.match(details.payload.text, /تصنيف المحتوى: PS3 معربة/);
  assert.doesNotMatch(details.payload.text, /كلمة السر|https:\/\/example.com\/game/);
  assert.equal(details.payload.reply_markup.inline_keyboard.flat()[0].callback_data, "detailsmore:abc123");
  assert.match(preview.payload.caption, /كلمة السر/);
  const expanded = await invokeCallback(opened.state, "detailsmore:abc123", { message_id: 900 });
  const expandedEdit = expanded.calls.find((call) => call.method === "editMessageText");
  assert.ok(expandedEdit);
  assert.match(expandedEdit.payload.text, /كلمة السر: rx6/);
  assert.match(expandedEdit.payload.text, /رابط المقال: https:\/\/example.com\/game/);
  assert.equal(expandedEdit.payload.reply_markup.inline_keyboard.flat()[0].callback_data, "detailsless:abc123");
  assert.equal(expanded.calls.filter((call) => call.method === "sendMessage").length, 0);
  const collapsed = await invokeCallback(expanded.state, "detailsless:abc123", { message_id: 900 });
  const collapsedEdit = collapsed.calls.find((call) => call.method === "editMessageText");
  assert.ok(collapsedEdit);
  assert.doesNotMatch(collapsedEdit.payload.text, /كلمة السر|https:\/\/example.com\/game/);
  assert.equal(collapsed.calls.filter((call) => call.method === "sendMessage").length, 0);
});

test("review navigation opens the next pending post and cleans only this admin's previous preview", async () => {
  const state = makeState();
  state.pending.abc123.review_messages = [
    { chat_id: 100, message_id: 11 },
    { chat_id: 100, message_id: 12 },
    { chat_id: 200, message_id: 22 },
  ];
  state.pending.next456 = {
    key: "next456", post_id: "blogger-post-next456", title: "Next game",
    platform: "PS4", status: "pending", image_url: "https://example.com/next.jpg",
    review_messages: [],
  };
  const result = await invokeCallback(state, "reviewnext:abc123");
  const deleted = result.calls.filter((call) => call.method === "deleteMessage")
    .map((call) => call.payload.message_id);
  assert.ok(deleted.includes(11));
  assert.ok(deleted.includes(12));
  assert.equal(deleted.includes(22), false);
  assert.deepEqual(result.state.pending.abc123.review_messages, [
    { chat_id: 200, message_id: 22 },
  ]);
  assert.ok(result.calls.some((call) => call.method === "sendPhoto" && /Next game/.test(call.payload.caption)));
  assert.ok(result.state.pending.next456.review_messages.some((item) => item.chat_id === 100));
});

test("delete action requires explicit confirmation and preserves the post until confirmed", async () => {
  const result = await invokeCallback(makeState(), "deleteconfirm:abc123");
  assert.equal(result.state.pending.abc123.status, "pending");
  assert.ok(result.state.pending.abc123);
  const edit = result.calls.find((call) => call.method === "editMessageText");
  assert.ok(edit);
  assert.match(edit.payload.text, /لن يتم حذف مقال Blogger/);
  assert.ok(edit.payload.reply_markup.inline_keyboard.flat().some((button) => button.callback_data === "delete:abc123"));
});

test("reject action asks for confirmation before changing post status", async () => {
  const result = await invokeCallback(makeState(), "rejectconfirm:abc123");
  assert.equal(result.state.pending.abc123.status, "pending");
  const edit = result.calls.find((call) => call.method === "editMessageText");
  assert.ok(edit);
  assert.match(edit.payload.text, /هل تريد رفض المنشور/);
  assert.ok(edit.payload.reply_markup.inline_keyboard.flat().some((button) => button.callback_data === "reject:abc123"));
});

test("search prompt clears stale navigation panels before asking for a query", async () => {
  const state = makeState();
  state.admin_panel_messages = { "100": [31] };
  state.queue_messages = { "100": 32 };
  const result = await invokeMessage(state, "/search");
  assert.ok(result.calls.some((call) =>
    call.method === "deleteMessage" &&
    String(call.payload.chat_id) === "100" &&
    Number(call.payload.message_id) === 31
  ));
  assert.ok(result.calls.some((call) =>
    call.method === "deleteMessage" &&
    String(call.payload.chat_id) === "100" &&
    Number(call.payload.message_id) === 32
  ));
  assert.equal(result.state.admin_panel_messages["100"], undefined);
  assert.equal(result.state.queue_messages["100"], undefined);
  assert.ok(result.calls.some((call) =>
    call.method === "sendMessage" && String(call.payload.text).includes("اكتب اسم اللعبة")
  ));
});

test("returning to admin home replaces the current navigation panel once", async () => {
  const state = makeState();
  state.admin_panel_messages = { "100": [31] };
  const result = await invokeCallback(state, "panel:home");
  const deleted = result.calls.filter((call) =>
    call.method === "deleteMessage" &&
    String(call.payload.chat_id) === "100" &&
    Number(call.payload.message_id) === 31
  );
  assert.equal(deleted.length, 1);
  assert.ok(result.calls.some((call) =>
    call.method === "sendMessage" && String(call.payload.text).includes("مركز إدارة MARCO RX6")
  ));
  assert.ok(result.state.admin_panel_messages["100"].includes(900));
});

test("search keyboard prompts for a Blogger game name", async () => {
  const result = await invokeMessage(makeState(), "🔎 البحث");
  const prompt = result.calls.find((call) =>
    call.method === "sendMessage" &&
    String(call.payload.text).includes("اكتب اسم اللعبة")
  );
  assert.ok(prompt);
  assert.equal(prompt.payload.reply_markup.force_reply, true);
});

test("private search command returns matching Blogger posts instead of pending queue entries", async () => {
  const feed = `<?xml version="1.0"?><feed>
    <entry><id>blog-post-gta</id><title>Grand Theft Auto V</title>
      <link rel="alternate" href="https://marcorx6.blogspot.com/2026/12/gta-v.html"/>
      <category term="Playstation 4"/>
    </entry></feed>`;
  const result = await invokeMessage(makeState(), "/search GTA", {}, { bloggerFeed: feed });
  const reply = result.calls.find((call) =>
    call.method === "sendMessage" && String(call.payload.text).includes("Grand Theft Auto V")
  );
  assert.ok(reply);
  assert.match(reply.payload.text, /https:\/\/marcorx6\.blogspot\.com\/2026\/12\/gta-v\.html/);
  assert.equal(result.state.pending.abc123.status, "pending");
});

test("group game question searches Blogger and replies with the real article link", async () => {
  const feed = `<?xml version="1.0"?><feed>
    <entry><id>blog-post-uncharted</id><title>Uncharted 4: A Thief's End</title>
      <link rel="alternate" href="https://marcorx6.blogspot.com/2026/12/uncharted-4.html"/>
      <category term="Playstation 4"/>
    </entry></feed>`;
  const result = await invokeMessage(
    makeState(),
    "هل توجد لعبة انشارتد؟",
    { chat: { id: -100123, type: "supergroup" }, message_id: 77 },
    { bloggerFeed: feed },
  );
  const reply = result.calls.find((call) =>
    call.method === "sendMessage" && String(call.payload.text).includes("Uncharted 4")
  );
  assert.ok(reply);
  assert.equal(reply.payload.chat_id, -100123);
  assert.equal(reply.payload.reply_to_message_id, 77);
  assert.match(reply.payload.text, /https:\/\/marcorx6\.blogspot\.com\/2026\/12\/uncharted-4\.html/);
});

test("standalone known game title in group searches Blogger", async () => {
  const feed = `<?xml version="1.0"?><feed>
    <entry><id>blog-post-uncharted-standalone</id><title>Uncharted 4: A Thief's End</title>
      <link rel="alternate" href="https://marcorx6.blogspot.com/2026/12/uncharted-4.html"/>
      <category term="Playstation 4"/>
    </entry></feed>`;
  const result = await invokeMessage(
    makeState(),
    "Uncharted",
    { chat: { id: -100123, type: "supergroup" }, message_id: 78 },
    { bloggerFeed: feed },
  );
  const reply = result.calls.find((call) =>
    call.method === "sendMessage" && String(call.payload.text).includes("Uncharted 4")
  );
  assert.ok(reply);
  assert.equal(reply.payload.reply_to_message_id, 78);
  assert.match(reply.payload.text, /https:\/\/marcorx6\.blogspot\.com\/2026\/12\/uncharted-4\.html/);
});

test("group /search command searches Blogger and replies in the same group", async () => {
  const feed = `<?xml version="1.0"?><feed>
    <entry><id>blog-post-gta-command</id><title>Grand Theft Auto V</title>
      <link rel="alternate" href="https://marcorx6.blogspot.com/2026/12/gta-v.html"/>
      <category term="Playstation 4"/>
    </entry></feed>`;
  const result = await invokeMessage(
    makeState(),
    "/search GTA",
    { chat: { id: -100123, type: "supergroup" }, message_id: 80 },
    { bloggerFeed: feed },
  );
  const reply = result.calls.find((call) =>
    call.method === "sendMessage" && String(call.payload.text).includes("Grand Theft Auto V")
  );
  assert.ok(reply);
  assert.equal(reply.payload.chat_id, -100123);
  assert.equal(reply.payload.reply_to_message_id, 80);
  assert.ok(reply.payload.text.includes("https://marcorx6.blogspot.com/2026/12/gta-v.html"));
});

test("group search detects a known game title inside a normal sentence", async () => {
  const feed = `<?xml version="1.0"?><feed>
    <entry><id>blog-post-gta-sentence</id><title>Grand Theft Auto V</title>
      <link rel="alternate" href="https://marcorx6.blogspot.com/2026/12/gta-v.html"/>
      <category term="Playstation 4"/>
    </entry></feed>`;
  const result = await invokeMessage(
    makeState(),
    "من فضلك ابحث عن GTA",
    { chat: { id: -100123, type: "supergroup" }, message_id: 79 },
    { bloggerFeed: feed },
  );
  const reply = result.calls.find((call) =>
    call.method === "sendMessage" && String(call.payload.text).includes("Grand Theft Auto V")
  );
  assert.ok(reply);
  assert.equal(reply.payload.chat_id, -100123);
  assert.ok(reply.payload.text.includes("https://marcorx6.blogspot.com/2026/12/gta-v.html"));
});

test("replying to the search button prompt searches Blogger", async () => {
  const feed = `<?xml version="1.0"?><feed>
    <entry><id>blog-post-uncharted-reply</id><title>Uncharted: The Nathan Drake Collection</title>
      <link rel="alternate" href="https://marcorx6.blogspot.com/2026/12/uncharted-collection.html"/>
    </entry></feed>`;
  const result = await invokeMessage(
    makeState(),
    "Uncharted",
    { reply_to_message: { text: "🔎 اكتب اسم اللعبة التي تبحث عنها، وسأبحث في مدونة MARCO RX6." } },
    { bloggerFeed: feed },
  );
  assert.ok(result.calls.some((call) =>
    call.method === "sendMessage" &&
    String(call.payload.text).includes("Uncharted: The Nathan Drake Collection")
  ));
  assert.equal(result.state.pending.abc123.status, "pending");
});

test("audit entries include timestamp and known admin identity metadata", async () => {
  const state = makeState();
  state.known_users = { owner: { id: "100", username: "owner", first_name: "Owner" } };
  const result = await invokeCallback(state, "reject:abc123");
  const entry = result.state.audit_log.at(-1);
  assert.equal(entry.action, "post_rejected");
  assert.equal(entry.actor, "100");
  assert.equal(entry.actor_name, "owner");
  assert.ok(Number.isFinite(entry.timestamp));
  assert.ok(entry.timestamp > 0);
});

test("successful approval stores the published channel message reference", async () => {
  const state = makeState();
  Object.assign(state.pending.abc123, {
    version: "1.00", format: "PKG", size: "12 GB", password: "none",
    article_url: "https://example.com/game", image_url: "https://example.com/cover.jpg",
  });
  const result = await invokeCallback(state, "approve:abc123");
  const post = result.state.pending.abc123;
  assert.equal(post.status, "published");
  assert.equal(post.telegram_message_id, 777);
  assert.equal(post.published_channel, "@MARCO_RX3");
  assert.ok(Number.isFinite(post.published_at));
  assert.equal(result.state.audit_log.at(-1).action, "post_published");
  assert.ok(result.calls.some((call) => call.method === "sendPhoto" && call.payload.chat_id === "@MARCO_RX3"));
  assert.equal(result.calls.some((call) => call.method === "deleteMessage" && Number(call.payload.message_id) === 777), false);
});

test("history deletion removes the bot review messages without deleting the published channel post", async () => {
  const state = makeState();
  state.pending.abc123.status = "published";
  state.pending.abc123.telegram_message_id = 777;
  const result = await invokeCallback(state, "deletehistory:abc123");
  assert.equal(Object.hasOwn(result.state.pending, "abc123"), false);
  assert.equal(result.state.audit_log.at(-1).action, "post_removed_from_history");
  const deleted = result.calls.filter((call) => call.method === "deleteMessage");
  assert.deepEqual(
    deleted.map((call) => [String(call.payload.chat_id), call.payload.message_id]).sort(),
    [["100", 11], ["200", 22]],
  );
  assert.equal(result.calls.some((call) =>
    call.method === "sendMessage" && String(call.payload.text).includes("تم حذف المنشور من السجل")
  ), false);
  // Deletion is limited to private bot review messages; no channel deletion API is called.
  assert.equal(result.calls.some((call) => call.method === "deleteMessage" && Number(call.payload.message_id) === 777), false);
});

test("review-state failures acknowledge Telegram callbacks without webhook retries or chat spam", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.includes("api.telegram.org/")) {
      const method = url.split("/").pop();
      calls.push(method);
      return Response.json({ ok: true, result: true });
    }
    if (url.includes("api.github.com/repos/XPANGWAN/MARCO-RX6-Telegram-Bot/contents/data/state.json")) {
      return new Response("temporarily unavailable", { status: 503 });
    }
    throw new Error("Unexpected fetch URL: " + url);
  };
  try {
    const request = new Request("https://worker.example/telegram", {
      method: "POST",
      headers: { "x-telegram-bot-api-secret-token": "webhook-secret" },
      body: JSON.stringify({
        callback_query: {
          id: "callback-failure",
          from: { id: 100 },
          data: "approve:abc123",
          message: { chat: { id: 100, type: "private" }, message_id: 11 },
        },
      }),
    });
    const response = await worker.fetch(request, {
      TELEGRAM_BOT_TOKEN: "bot-token",
      TELEGRAM_WEBHOOK_SECRET: "webhook-secret",
      GITHUB_TOKEN: "github-token",
    });
    assert.equal(response.status, 200);
    assert.equal(calls.filter((method) => method === "sendMessage").length, 0);
    assert.equal(calls.filter((method) => method === "answerCallbackQuery").length, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Cloudflare cron reads Blogger directly, queues new posts, and notifies admins", async () => {
  const originalFetch = globalThis.fetch;
  const feed = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom">',
    '<entry>',
    '<id>tag:blogger.com,1999:blog-1.post-123</id>',
    '<title>New PS4 Game</title>',
    '<category term="PS4" />',
    '<link rel="alternate" href="https://marcorx6.blogspot.com/2026/11/new-game.html" />',
    '<content type="html">&lt;ul&gt;&lt;li&gt;الحجم: 4GB&lt;/li&gt;&lt;li&gt;رقم النسخة: CUSA12345&lt;/li&gt;&lt;li&gt;الصيغة: PKG&lt;/li&gt;&lt;li&gt;كلمة السر: none&lt;/li&gt;&lt;/ul&gt;&lt;a href=&quot;https://example.com/cover.jpg&quot;&gt;&lt;img src=&quot;https://example.com/thumb.jpg&quot; /&gt;&lt;/a&gt;</content>',
    '</entry>',
    '</feed>',
  ].join("\n");
  let currentState = {
    owner_id: "100", admins: ["200"], bot_enabled: true, initialized: true,
    seen: [], pending: {}, edit_mode: {}, queue_messages: {},
  };
  let blobSha = "state-blob-1";
  const calls = [];
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.includes("blogspot.com/feeds/posts/default")) return new Response(feed, { status: 200 });
    if (url.includes("api.telegram.org/")) {
      const method = url.split("/").pop();
      const payload = JSON.parse(init.body || "{}");
      calls.push({ method, payload });
      return Response.json({ ok: true, result: { message_id: 901 } });
    }
    if (url.includes("api.github.com/repos/XPANGWAN/MARCO-RX6-Telegram-Bot/contents/data/state.json")) {
      if (init.method === "PUT") {
        const payload = JSON.parse(init.body);
        currentState = JSON.parse(Buffer.from(payload.content, "base64").toString("utf8"));
        blobSha = "state-blob-" + (Number(blobSha.split("-").at(-1)) + 1);
        return Response.json({ content: { sha: blobSha } });
      }
      return Response.json({ sha: blobSha, content: Buffer.from(JSON.stringify(currentState), "utf8").toString("base64") });
    }
    throw new Error("Unexpected fetch URL: " + url);
  };
  try {
    await worker.scheduled({ scheduledTime: 1795219200000 }, {
      GITHUB_TOKEN: "github-token", TELEGRAM_BOT_TOKEN: "bot-token",
    });
    assert.equal(Object.keys(currentState.pending).length, 1);
    const post = Object.values(currentState.pending)[0];
    assert.equal(post.title, "New PS4 Game");
    assert.equal(post.platform, "PS4");
    assert.equal(post.size, "4GB");
    assert.equal(post.version, "CUSA12345");
    assert.equal(post.image_url, "https://example.com/cover.jpg");
    assert.equal(post.status, "pending");
    assert.equal(post.notification_status, "sent");
    assert.deepEqual(currentState.notification_messages, { "100": 901, "200": 901 });
    assert.deepEqual(post.notification_sent_to.sort(), ["100", "200"]);
    const notices = calls.filter((call) => call.method === "sendMessage");
    assert.equal(notices.length, 2);
    assert.ok(notices.every((call) => call.payload.reply_markup.inline_keyboard[0][0].callback_data === "panel:queue"));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Cloudflare cron does not duplicate a Blogger post already queued", async () => {
  const originalFetch = globalThis.fetch;
  const feed = [
    '<feed xmlns="http://www.w3.org/2005/Atom"><entry>',
    '<id>tag:blogger.com,1999:blog-1.post-123</id><title>Already queued</title>',
    '<category term="PS4"/><link rel="alternate" href="https://example.com/post"/>',
    '<content type="html">&lt;ul&gt;&lt;li&gt;الحجم: 4GB&lt;/li&gt;&lt;/ul&gt;</content>',
    '</entry></feed>',
  ].join("\n");
  let currentState = {
    owner_id: "100", admins: [], bot_enabled: true, initialized: true,
    seen: ["tag:blogger.com,1999:blog-1.post-123"],
    pending: { existing: { key: "existing", post_id: "tag:blogger.com,1999:blog-1.post-123", title: "Already queued", status: "pending", notification_status: "sent" } },
  };
  const calls = [];
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.includes("blogspot.com/feeds/posts/default")) return new Response(feed);
    if (url.includes("api.telegram.org/")) { calls.push(url); return Response.json({ ok: true, result: true }); }
    if (url.includes("api.github.com/repos/XPANGWAN/MARCO-RX6-Telegram-Bot/contents/data/state.json")) {
      if (init.method === "PUT") {
        currentState = JSON.parse(Buffer.from(JSON.parse(init.body).content, "base64").toString("utf8"));
        return Response.json({ content: { sha: "updated" } });
      }
      return Response.json({ sha: "state", content: Buffer.from(JSON.stringify(currentState)).toString("base64") });
    }
    throw new Error("Unexpected fetch URL: " + url);
  };
  try {
    await worker.scheduled({}, { GITHUB_TOKEN: "github-token", TELEGRAM_BOT_TOKEN: "bot-token" });
    assert.equal(Object.keys(currentState.pending).length, 1);
    assert.equal(calls.length, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Blogger marks Arabic PS3 from the title even with the ordinary Playstation 3 label", async () => {
  const originalFetch = globalThis.fetch;
  const feed = '<feed xmlns="http://www.w3.org/2005/Atom"><entry><id>tag:blogger.com,1999:blog-1.post-ps3-title-ar</id><title>لعبة بلايستيشن 3 معربة</title><category term="Playstation 3"/><link rel="alternate" href="https://example.com/ps3-title-ar"/><content type="html">&lt;ul&gt;&lt;li&gt;الحجم: 8GB&lt;/li&gt;&lt;li&gt;رقم النسخة: BLUS12345&lt;/li&gt;&lt;li&gt;الصيغة: ISO&lt;/li&gt;&lt;li&gt;كلمة السر: none&lt;/li&gt;&lt;/ul&gt;&lt;img src=&quot;https://example.com/ps3.jpg&quot;/&gt;</content></entry></feed>';
  let currentState = { owner_id: "100", admins: [], bot_enabled: true, initialized: true, seen: [], pending: {}, edit_mode: {}, queue_messages: {} };
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.includes("blogspot.com/feeds/posts/default")) return new Response(feed);
    if (url.includes("api.telegram.org/")) return Response.json({ ok: true, result: { message_id: 902 } });
    if (url.includes("api.github.com/repos/XPANGWAN/MARCO-RX6-Telegram-Bot/contents/data/state.json")) {
      if (init.method === "PUT") { currentState = JSON.parse(Buffer.from(JSON.parse(init.body).content, "base64").toString("utf8")); return Response.json({ content: { sha: "updated" } }); }
      return Response.json({ sha: "state", content: Buffer.from(JSON.stringify(currentState)).toString("base64") });
    }
    throw new Error("Unexpected fetch URL: " + url);
  };
  try {
    await worker.scheduled({}, { GITHUB_TOKEN: "github-token", TELEGRAM_BOT_TOKEN: "bot-token" });
    const post = Object.values(currentState.pending)[0];
    assert.equal(post.platform, "PS3");
    assert.equal(post.is_arabic_ps3, true);
    assert.ok(currentState.seen_urls.includes("https://example.com/ps3-title-ar"));
  } finally { globalThis.fetch = originalFetch; }
});

test("Blogger duplicate detection uses the canonical article URL even when the post ID changes", async () => {
  const originalFetch = globalThis.fetch;
  const feed = '<feed xmlns="http://www.w3.org/2005/Atom"><entry><id>tag:blogger.com,1999:blog-1.post-new-id</id><title>Same article, changed ID</title><category term="PS4"/><link rel="alternate" href="https://example.com/game/?utm_source=blogger#top"/><content type="html">&lt;ul&gt;&lt;li&gt;الحجم: 4GB&lt;/li&gt;&lt;/ul&gt;</content></entry></feed>';
  let currentState = { owner_id: "100", admins: [], bot_enabled: true, initialized: true, seen: [], seen_urls: ["https://example.com/game"], pending: { old: { key: "old", post_id: "old-blogger-id", article_url: "https://www.example.com/game/", title: "Original", status: "pending", notification_status: "sent" } }, edit_mode: {}, queue_messages: {} };
  const telegramCalls = [];
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.includes("blogspot.com/feeds/posts/default")) return new Response(feed);
    if (url.includes("api.telegram.org/")) { telegramCalls.push(url); return Response.json({ ok: true, result: { message_id: 903 } }); }
    if (url.includes("api.github.com/repos/XPANGWAN/MARCO-RX6-Telegram-Bot/contents/data/state.json")) {
      if (init.method === "PUT") { currentState = JSON.parse(Buffer.from(JSON.parse(init.body).content, "base64").toString("utf8")); return Response.json({ content: { sha: "updated" } }); }
      return Response.json({ sha: "state", content: Buffer.from(JSON.stringify(currentState)).toString("base64") });
    }
    throw new Error("Unexpected fetch URL: " + url);
  };
  try {
    await worker.scheduled({}, { GITHUB_TOKEN: "github-token", TELEGRAM_BOT_TOKEN: "bot-token" });
    assert.equal(Object.keys(currentState.pending).length, 1);
    assert.ok(currentState.seen.includes("tag:blogger.com,1999:blog-1.post-new-id"));
    assert.equal(telegramCalls.length, 0);
  } finally { globalThis.fetch = originalFetch; }
});

test("unsupported Blogger platforms cannot be marked complete for approval", async () => {
  const originalFetch = globalThis.fetch;
  const feed = '<feed xmlns="http://www.w3.org/2005/Atom"><entry><id>tag:blogger.com,1999:blog-1.post-ps2</id><title>PS2 title</title><category term="Playstation 2"/><link rel="alternate" href="https://example.com/ps2"/><content type="html">&lt;ul&gt;&lt;li&gt;الحجم: 4GB&lt;/li&gt;&lt;li&gt;رقم النسخة: SLUS12345&lt;/li&gt;&lt;li&gt;الصيغة: ISO&lt;/li&gt;&lt;li&gt;كلمة السر: none&lt;/li&gt;&lt;/ul&gt;&lt;img src=&quot;https://example.com/ps2.jpg&quot;/&gt;</content></entry></feed>';
  let currentState = { owner_id: "100", admins: [], bot_enabled: true, initialized: true, seen: [], pending: {}, edit_mode: {}, queue_messages: {} };
  const telegramMessages = [];
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.includes("blogspot.com/feeds/posts/default")) return new Response(feed);
    if (url.includes("api.telegram.org/")) { telegramMessages.push(JSON.parse(init.body)); return Response.json({ ok: true, result: { message_id: 904 } }); }
    if (url.includes("api.github.com/repos/XPANGWAN/MARCO-RX6-Telegram-Bot/contents/data/state.json")) {
      if (init.method === "PUT") { currentState = JSON.parse(Buffer.from(JSON.parse(init.body).content, "base64").toString("utf8")); return Response.json({ content: { sha: "updated" } }); }
      return Response.json({ sha: "state", content: Buffer.from(JSON.stringify(currentState)).toString("base64") });
    }
    throw new Error("Unexpected fetch URL: " + url);
  };
  try {
    await worker.scheduled({}, { GITHUB_TOKEN: "github-token", TELEGRAM_BOT_TOKEN: "bot-token" });
    const post = Object.values(currentState.pending)[0];
    assert.equal(post.platform, "PS2");
    const notice = telegramMessages.find((message) => String(message.text || "").includes("PS2 title"));
    assert.ok(notice);
    assert.match(notice.text, /يحتاج استكمال بيانات/);
  } finally { globalThis.fetch = originalFetch; }
});

test("Cloudflare cron recognizes Arabic PS3 Arabic Blogger labels", async () => {
  const originalFetch = globalThis.fetch;
  const feed = [
    '<feed xmlns="http://www.w3.org/2005/Atom"><entry>',
    '<id>tag:blogger.com,1999:blog-1.post-ps3-arabic</id><title>لعبة بلايستيشن 3 معربة</title>',
    '<category term="بلايستيشن 3 معربة"/><link rel="alternate" href="https://example.com/ps3-arabic"/>',
    '<content type="html">&lt;ul&gt;&lt;li&gt;الحجم: 8GB&lt;/li&gt;&lt;li&gt;رقم النسخة: BLUS12345&lt;/li&gt;&lt;li&gt;الصيغة: ISO&lt;/li&gt;&lt;li&gt;كلمة السر: none&lt;/li&gt;&lt;/ul&gt;&lt;img src=&quot;https://example.com/ps3.jpg&quot;/&gt;</content>',
    '</entry></feed>',
  ].join("\n");
  let currentState = { owner_id: "100", admins: [], bot_enabled: true, initialized: true, seen: [], pending: {}, edit_mode: {}, queue_messages: {} };
  let blobSha = "state-blob-1";
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.includes("blogspot.com/feeds/posts/default")) return new Response(feed);
    if (url.includes("api.telegram.org/")) return Response.json({ ok: true, result: { message_id: 901 } });
    if (url.includes("api.github.com/repos/XPANGWAN/MARCO-RX6-Telegram-Bot/contents/data/state.json")) {
      if (init.method === "PUT") {
        currentState = JSON.parse(Buffer.from(JSON.parse(init.body).content, "base64").toString("utf8"));
        blobSha = "state-blob-2";
        return Response.json({ content: { sha: blobSha } });
      }
      return Response.json({ sha: blobSha, content: Buffer.from(JSON.stringify(currentState)).toString("base64") });
    }
    throw new Error("Unexpected fetch URL: " + url);
  };
  try {
    await worker.scheduled({}, { GITHUB_TOKEN: "github-token", TELEGRAM_BOT_TOKEN: "bot-token" });
    const post = Object.values(currentState.pending)[0];
    assert.equal(post.platform, "PS3");
    assert.equal(post.title, "لعبة بلايستيشن 3 معربة");
    assert.equal(post.size, "8GB");
    assert.equal(post.is_arabic_ps3, true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("scheduled posts expose reschedule and safe cancel actions", async () => {
  const state = makeState();
  Object.assign(state.pending.abc123, {
    version: "1.00", format: "PKG", size: "12 GB", password: "none",
    article_url: "https://example.com/game", image_url: "https://example.com/cover.jpg",
    scheduled_at: "2026-12-13T10:00:00.000Z",
  });
  const opened = await invokeCallback(state, "view:abc123");
  const preview = opened.calls.find((call) =>
    ["sendPhoto", "sendMessage"].includes(call.method) &&
    call.payload.reply_markup?.inline_keyboard?.flat().some((button) => button.callback_data === "unschedule:abc123")
  );
  assert.ok(preview);
  const buttons = preview.payload.reply_markup.inline_keyboard.flat();
  assert.ok(buttons.some((button) => button.callback_data === "schedule:abc123" && button.text.includes("تغيير موعد")));
  assert.ok(buttons.some((button) => button.callback_data === "unschedule:abc123"));

  const cancelled = await invokeCallback(state, "unschedule:abc123");
  assert.equal(cancelled.state.pending.abc123.status, "pending");
  assert.equal(cancelled.state.pending.abc123.scheduled_at, undefined);
  assert.equal(cancelled.state.pending.abc123.title, "Test game");
  assert.equal(cancelled.state.audit_log.at(-1).action, "post_unscheduled");
  assert.ok(cancelled.calls.some((call) =>
    call.method === "sendMessage" && String(call.payload.text).includes("تم إلغاء جدولة")
  ));
});

test("quick schedule choices persist the selected delay and clear review cards in the admin chat", async () => {
  const state = makeState();
  state.pending.abc123.review_messages = [
    { chat_id: 100, message_id: 11 },
    { chat_id: 100, message_id: 12 },
    { chat_id: 200, message_id: 21 },
  ];
  Object.assign(state.pending.abc123, {
    version: "1.00", format: "PKG", size: "12 GB", password: "none",
    article_url: "https://example.com/game", image_url: "https://example.com/cover.jpg",
  });
  const opened = await invokeCallback(state, "schedule:abc123");
  assert.equal(opened.state.edit_mode["100"].mode, "schedule");
  const scheduleRows = opened.calls.find((call) => call.method === "editMessageReplyMarkup")
    .payload.reply_markup.inline_keyboard;
  assert.equal(scheduleRows.length, 3);
  assert.deepEqual(scheduleRows.map((row) => row.length), [2, 2, 1]);
  const scheduleButtons = scheduleRows.flat();
  assert.ok(scheduleButtons.some((button) => button.callback_data === "schedulein:abc123:180"));
  const before = Date.now();
  const saved = await invokeCallback(opened.state, "schedulein:abc123:180");
  const post = saved.state.pending.abc123;
  assert.equal(post.status, "pending");
  assert.ok(post.scheduled_at, JSON.stringify(saved.calls.map((call) => call.payload?.text || call.payload?.reply_markup)));
  assert.ok(Date.parse(post.scheduled_at) >= before + 179 * 60_000);
  assert.ok(Date.parse(post.scheduled_at) <= Date.now() + 181 * 60_000);
  assert.equal(saved.state.edit_mode["100"], undefined);
  assert.equal(saved.state.audit_log.at(-1).action, "post_scheduled");
  const deletedInAdminChat = saved.calls
    .filter((call) => call.method === "deleteMessage" && String(call.payload.chat_id) === "100")
    .map((call) => Number(call.payload.message_id));
  assert.ok(deletedInAdminChat.includes(11), "the message containing the time choices should be deleted");
  assert.ok(deletedInAdminChat.includes(12), "the compact review/details card should also be deleted");
  assert.deepEqual(post.review_messages, [{ chat_id: 200, message_id: 21 }],
    "review messages in other admin chats must remain tracked");
});

test("custom schedule date is saved in Morocco timezone without losing post edits", async () => {
  const state = makeState();
  Object.assign(state.pending.abc123, {
    version: "2.00", format: "PKG", size: "15 GB", password: "none",
    article_url: "https://example.com/game", image_url: "https://example.com/cover.jpg",
    language: "Arabic", rights: "MARCO RX6",
  });
  state.edit_mode["100"] = { key: "abc123", mode: "schedule" };
  const result = await invokeMessage(state, "2027-01-01 12:30");
  const post = result.state.pending.abc123;
  assert.equal(post.version, "2.00");
  assert.equal(post.language, "Arabic");
  assert.equal(post.rights, "MARCO RX6");
  assert.ok(Number.isFinite(Date.parse(post.scheduled_at)));
  assert.equal(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Africa/Casablanca", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).format(new Date(post.scheduled_at)),
    "01/01/2027, 12:30",
  );
  assert.equal(result.state.edit_mode["100"], undefined);
  assert.equal(result.state.audit_log.at(-1).action, "post_scheduled");
});

test("group search supports addressed bot commands and caption-only requests", async () => {
  const feed = `<?xml version="1.0"?><feed>
    <entry><id>blog-post-gta-addressed</id><title>Grand Theft Auto V</title>
      <link rel="alternate" href="https://marcorx6.blogspot.com/2026/12/gta-v-addressed.html"/>
      <category term="Playstation 4"/>
    </entry></feed>`;
  const result = await invokeMessage(
    makeState(),
    "/search@MarcoRX6Bot GTA",
    { chat: { id: -100123, type: "supergroup" }, message_id: 81 },
    { bloggerFeed: feed },
  );
  const reply = result.calls.find((call) =>
    call.method === "sendMessage" && String(call.payload.text).includes("Grand Theft Auto V")
  );
  assert.ok(reply);
  assert.equal(reply.payload.chat_id, -100123);
  assert.equal(reply.payload.reply_to_message_id, 81);
  assert.ok(result.calls.some((call) => call.method === "sendChatAction"));
});
