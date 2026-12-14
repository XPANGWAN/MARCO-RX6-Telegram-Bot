import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../cloudflare/worker.js", import.meta.url), "utf8");
assert.doesNotMatch(source, /\\\\n/, "Telegram message strings must use real newline escapes, not literal \\n text");
const { default: worker, TelegramBloggerPoller, TelegramUpdateLedger } = await import(
  "data:text/javascript;base64," + Buffer.from(source, "utf8").toString("base64")
);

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
    if (url.includes("api.telegram.org/")) {
      const method = url.split("/").pop();
      calls.push({ method, payload });
      const previousReplyId = Number(currentState.last_bot_reply_messages?.["100"] || 0);
      const result = ["sendMessage", "sendPhoto"].includes(method)
        ? { message_id: Math.max(900, previousReplyId + 1) }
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
        update_id: options.updateId ?? 10001,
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
    return { state: currentState, calls, updateLedger, aiModel: options.aiModel, aiMessages: options.aiMessages };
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
  assert.ok(Array.isArray(welcome.payload.reply_markup.keyboard));
  assert.equal(welcome.payload.reply_markup.is_persistent, true);
  assert.equal(result.calls.some((call) =>
    call.method === "sendMessage" && call.payload.reply_markup?.remove_keyboard === true
  ), false);
});

test("home keyboard tap sends the full welcome and keeps the persistent reply keyboard", async () => {
  const state = makeState();
  state.known_users = { owner: { id: "100", username: "owner" } };
  state.last_bot_reply_messages = { "100": 899 };
  const result = await invokeMessage(state, "🏠 الرئيسية", { message_id: 123 });
  const deletedIds = result.calls
    .filter((call) => call.method === "deleteMessage" && String(call.payload.chat_id) === "100")
    .map((call) => Number(call.payload.message_id));
  assert.ok(deletedIds.includes(123), "the keyboard tap text should be deleted");
  assert.ok(deletedIds.includes(899), "the old welcome/reply should be deleted");
  const homeReply = result.calls.find((call) =>
    call.method === "sendMessage" && String(call.payload.text).startsWith("مرحباً بك في مساعد إدارة MARCO RX6!")
  );
  assert.ok(homeReply, "the complete welcome message should be sent again");
  assert.match(homeReply.payload.text, /تم تسجيل حسابك بنجاح/);
  assert.match(homeReply.payload.text, /لديك صلاحيات الإدارة المعتمدة/);
  assert.ok(Array.isArray(homeReply.payload.reply_markup.keyboard), "the reply keyboard should be attached");
  assert.equal(homeReply.payload.reply_markup.is_persistent, true);
  assert.equal(result.state.last_bot_reply_messages["100"], 900);
});
test("assistant responds naturally to greetings and thanks without changing admin state", async () => {
  const state = makeState();
  const greeting = await invokeMessage(state, "هلا");
  const reply = greeting.calls.find((call) =>
    call.method === "sendMessage" && String(call.payload.text).includes("أهلاً وسهلاً بك")
  );
  assert.ok(reply, "a greeting should receive a friendly Arabic reply");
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

test("ordinary private questions are answered by the isolated AI assistant", async () => {
  const aiRunCounter = { count: 0 };
  const result = await invokeMessage(makeState(), "اشرح لي ما هو DNS", {}, {
    aiResponse: "DNS هو نظام يحوّل أسماء المواقع إلى عناوين IP.",
    aiRunCounter,
  });
  assert.ok(result.calls.some(call =>
    call.method === "sendMessage" && String(call.payload.text).includes("DNS هو نظام")
  ));
  assert.equal(aiRunCounter.count, 1);
  assert.equal(result.aiModel, "@cf/meta/llama-3.3-70b-instruct-fp8-fast");
  assert.deepEqual(result.state.admins, ["200"]);
  assert.equal(result.state.pending.abc123.status, "pending");
});

test("AI assistant keeps a short private follow-up context for one day", async () => {
  const first = await invokeMessage(makeState(), "حدثني عن برشلونة", {}, {
    aiResponse: "برشلونة مدينة في إسبانيا.",
  });
  const second = await invokeMessage(first.state, "وفي أي دولة تقع؟", {}, {
    aiResponse: "تقع في إسبانيا.",
    updateLedger: first.updateLedger,
    updateId: 10002,
  });
  assert.ok(second.aiMessages.some(item => item.role === "user" && item.content === "حدثني عن برشلونة"));
  assert.ok(second.aiMessages.some(item => item.role === "assistant" && item.content === "برشلونة مدينة في إسبانيا."));
  assert.ok(second.aiMessages.some(item => item.role === "user" && item.content === "وفي أي دولة تقع؟"));
});

test("admin commands retain priority and never invoke the AI assistant", async () => {
  const aiRunCounter = { count: 0 };
  const result = await invokeMessage(makeState(), "افتح قائمة المنشورات المنتظرة", {}, {
    aiResponse: "should not be used",
    aiRunCounter,
  });
  assert.equal(aiRunCounter.count, 0);
  assert.equal(result.state.queue_messages["100"], 5);
});

test("Barcelona fixture questions use live schedule data instead of AI guesses", async () => {
  const result = await invokeMessage(makeState(), "متى مباراة برشلونة القادمة؟", {}, {
    aiResponse: "هذه الإجابة لا يجب استخدامها",
    espnSchedule: {
      events: [{
        date: "2030-01-15T19:00:00Z",
        name: "FC Barcelona vs Real Madrid",
        competitions: [{ status: { type: { name: "STATUS_SCHEDULED" } } }],
      }],
    },
  });
  assert.ok(result.calls.some(call =>
    call.method === "sendMessage" &&
    String(call.payload.text).includes("FC Barcelona vs Real Madrid")
  ));
  assert.equal(result.calls.some(call =>
    call.method === "sendMessage" && String(call.payload.text).includes("هذه الإجابة لا يجب استخدامها")
  ), false);
});

test("weather and currency questions use live public data providers", async () => {
  const weather = await invokeMessage(makeState(), "طقس القنيطرة", {}, {
    geocoding: { results: [{ name: "القنيطرة", country: "المغرب", latitude: 34.26, longitude: -6.58 }] },
    weather: { current: {
      temperature_2m: 21, apparent_temperature: 20, relative_humidity_2m: 55,
      weather_code: 2, wind_speed_10m: 8,
    } },
  });
  assert.ok(weather.calls.some(call =>
    call.method === "sendMessage" && String(call.payload.text).includes("21°")
  ));

  const exchange = await invokeMessage(makeState(), "100 EUR إلى MAD");
  assert.ok(exchange.calls.some(call =>
    call.method === "sendMessage" && String(call.payload.text).includes("1050.00 MAD")
  ));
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
  assert.equal(queue.state.queue_messages["100"], 5);

  const admin = await invokeMessage(makeState(), "من فضلك افتح مركز الإدارة");
  const adminPanel = admin.calls.find((call) =>
    ["sendMessage", "editMessageText"].includes(call.method) && Array.isArray(call.payload.reply_markup?.inline_keyboard)
  );
  assert.ok(adminPanel, "the natural-language request should open the admin panel");
  assert.ok(adminPanel.payload.reply_markup.inline_keyboard.flat().some((button) =>
    String(button.callback_data || "").startsWith("system:")
  ));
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

test("owner can open the pending queue directly from the home keyboard", async () => {
  const result = await invokeMessage(makeState(), "📥 المنشورات المنتظرة");
  assert.ok(result.calls.some((call) =>
    ["sendMessage", "editMessageText"].includes(call.method) && String(call.payload.text).includes("المنشورات المنتظرة")
  ));
  assert.equal(result.state.queue_messages["100"], 5);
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

test("opening the admin queue reuses its current message and removes only stale notification", async () => {
  const result = await invokeMessage(makeState(), "📥 المنشورات المنتظرة");
  assert.ok(result.calls.some((call) =>
    call.method === "editMessageText" &&
    String(call.payload.chat_id) === "100" &&
    Number(call.payload.message_id) === 5 &&
    String(call.payload.text).includes("المنشورات المنتظرة")
  ), "the queue should replace the existing tracked message in place");
  assert.ok(result.calls.some((call) =>
    call.method === "deleteMessage" &&
    String(call.payload.chat_id) === "100" &&
    Number(call.payload.message_id) === 7
  ), "only the stale notification should be removed");
  assert.equal(result.calls.some((call) =>
    call.method === "sendMessage" && String(call.payload.text).includes("المنشورات المنتظرة")
  ), false, "opening the queue should not create another chat message");
  assert.equal(result.state.queue_messages["100"], 5);
  assert.deepEqual(result.state.admin_panel_messages["100"], [5]);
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

test("contextual Arabic edit requests identify the field and keep changes staged", async () => {
  const state = makeState();
  state.edit_mode["100"] = {
    key: "abc123", mode: "field", field: "", menu_message_id: 11,
    draft: {}, draft_base: { title: "Test game", platform: "PS4" },
  };
  const result = await invokeMessage(state, "غير الاسم إلى God of War Ragnarok");
  assert.equal(result.state.pending.abc123.title, "Test game");
  assert.equal(result.state.edit_mode["100"].draft.title, "God of War Ragnarok");
  assert.equal(result.state.edit_mode["100"].field, "");
  assert.equal(result.state.edit_mode["100"].key, "abc123");
  const committed = await invokeCallback(result.state, "editdone:abc123");
  assert.equal(committed.state.pending.abc123.title, "God of War Ragnarok");
});

test("contextual platform edit accepts a clear Darija request and validates the value", async () => {
  const state = makeState();
  state.edit_mode["100"] = {
    key: "abc123", mode: "field", field: "", menu_message_id: 11,
    draft: {}, draft_base: { title: "Test game", platform: "PS4" },
  };
  const result = await invokeMessage(state, "بدل المنصة ب Playstation 5");
  assert.equal(result.state.edit_mode["100"].draft.platform, "PS5");
  assert.equal(result.state.pending.abc123.platform, "PS4");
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
  assert.ok(result.calls.some((call) => call.method === "answerCallbackQuery" && String(call.payload.text).includes("أُلغيت التعديلات")));
  assert.equal(result.calls.some((call) => call.method === "sendMessage" && String(call.payload.text).includes("تم إلغاء التعديلات المعلّقة")), false);
});

test("replacement cover chooses the highest-resolution Telegram photo even if sizes arrive out of order", async () => {
  const state = makeState();
  state.edit_mode["100"] = { key: "abc123", mode: "image" };
  const result = await invokeMessage(state, "", {
    photo: [
      { file_id: "large-first", width: 1920, height: 1080, file_size: 900000 },
      { file_id: "small-last", width: 320, height: 180, file_size: 12000 },
      { file_id: "medium", width: 800, height: 450, file_size: 120000 },
    ],
  });
  assert.equal(result.state.pending.abc123.image_file_id, "large-first");
  assert.ok(result.calls.some((call) => call.method === "sendPhoto" && call.payload.photo === "large-first"));
});

test("replacement cover preview is tracked as a single review message", async () => {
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
      [["100", 901], ["200", 22]],
    );
    assert.ok(calls.some((call) => call.method === "deleteMessage" && Number(call.payload.message_id) === 11));
    assert.ok(calls.some((call) => call.method === "sendPhoto" && call.payload.caption.includes("Test game")));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("private home menu restores the persistent reply keyboard", async () => {
  const sourceStart = source.indexOf("function mainReplyKeyboard(");
  const sourceEnd = source.indexOf("\n}\n", sourceStart) + 2;
  const keyboardSource = source.slice(sourceStart, sourceEnd);
  assert.ok(keyboardSource.includes("resize_keyboard: true"));
  assert.ok(keyboardSource.includes("is_persistent: true"));
  assert.ok(keyboardSource.includes("one_time_keyboard: false"));
  assert.ok(keyboardSource.includes("input_field_placeholder"));
  assert.equal(source.includes("function commandMenuKeyboard("), false);
  assert.equal(source.includes("📋 جميع الأوامر"), false);
  assert.equal(source.includes("قائمة الأوامر"), false);
  assert.ok(source.includes("cmdmenu:addadmin"));
  assert.ok(source.includes("cmdmenu:removeadmin"));

  const result = await invokeMessage(makeState(), "/start");
  const welcome = result.calls.find((call) =>
    call.method === "sendMessage" && String(call.payload.text).includes("مرحباً بك في مساعد إدارة")
  );
  assert.ok(welcome);
  assert.ok(Array.isArray(welcome.payload.reply_markup.keyboard));
  assert.equal(welcome.payload.reply_markup.is_persistent, true);
  assert.equal(result.calls.some((call) =>
    call.method === "sendMessage" && call.payload.reply_markup?.remove_keyboard === true
  ), false);
});

test("unhandled private and group messages do not create GitHub Actions runs", async () => {
  const privateMessage = await invokeMessage(makeState(), "hello, bot");
  assert.equal(privateMessage.calls.some((call) => call.method === "repository_dispatch"), false);
  assert.equal(privateMessage.calls.some((call) => call.method === "PUT"), false);

  const groupMessage = await invokeMessage(makeState(), "hello, bot", {
    chat: { id: -100123, type: "group" },
  });
  assert.equal(groupMessage.calls.some((call) => call.method === "repository_dispatch"), false);
  assert.equal(groupMessage.calls.some((call) => call.method === "PUT"), false);
});

test("state mutation re-reads and retries after a concurrent GitHub SHA conflict", async () => {
  const result = await invokeCallback(makeState(), "system:pause", {}, { simulateShaConflict: 1 });
  assert.equal(result.state.bot_enabled, false);
  assert.ok(result.calls.some((call) => call.method === "answerCallbackQuery"));
});

test("plain-text bot replies edit the previous temporary reply instead of stacking messages", async () => {
  const first = await invokeCallback(makeState(), "system:pause");
  assert.equal(first.state.last_bot_reply_messages["100"], 900);
  const stateWithPreviousReply = structuredClone(first.state);
  stateWithPreviousReply.last_bot_reply_messages["100"] = 899;
  const second = await invokeCallback(stateWithPreviousReply, "system:pause");
  assert.ok(second.calls.some((call) =>
    call.method === "editMessageText" &&
    String(call.payload.chat_id) === "100" &&
    Number(call.payload.message_id) === 899
  ));
  assert.equal(second.calls.some((call) => call.method === "sendMessage"), false);
  assert.equal(second.calls.some((call) => call.method === "deleteMessage"), false);
  assert.equal(second.state.last_bot_reply_messages["100"], 899);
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
  assert.ok(result.calls.some((call) => call.method === "answerCallbackQuery" && String(call.payload.text).includes("تم رفض")));
  assert.equal(result.calls.some((call) => call.method === "sendMessage" && String(call.payload.text).includes("تم رفض المنشور")), false);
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
  assert.ok(result.calls.some((call) => call.method === "answerCallbackQuery" && String(call.payload.text).includes("حُذف من قائمة الإدارة")));
  assert.equal(result.calls.some((call) => call.method === "sendMessage" && String(call.payload.text).includes("تم حذف المنشور من قائمة الإدارة")), false);
});

test("admin history supports status filters and reports matching counts", async () => {
  // History detail navigation is verified in a separate end-to-end test below.
  const state = makeState();
  state.pending.pub1 = { key: "pub1", title: "Published title", status: "published", platform: "PS4" };
  state.pending.pub2 = { key: "pub2", title: "Another published", status: "published", platform: "PS3" };
  state.pending.rej1 = { key: "rej1", title: "Rejected title", status: "rejected", platform: "PS5" };
  state.pending.fail1 = { key: "fail1", title: "Failed title", status: "failed", platform: "PS4" };
  const published = await invokeCallback(state, "panel:history:published");
  const publishedPanel = published.calls.find((call) => call.method === "editMessageText").payload;
  assert.match(publishedPanel.text, /المنشورة \(2\)/);
  assert.ok(publishedPanel.reply_markup.inline_keyboard.flat().some((button) => button.callback_data === "view:pub1:published-page-0"));
  assert.ok(!publishedPanel.reply_markup.inline_keyboard.flat().some((button) => button.callback_data === "view:rej1:rejected-page-0"));
  assert.ok(publishedPanel.reply_markup.inline_keyboard.flat().some((button) => button.callback_data === "panel:history:failed"));
  const rejected = await invokeCallback(state, "panel:history:rejected");
  const rejectedPanel = rejected.calls.find((call) => call.method === "editMessageText").payload;
  assert.match(rejectedPanel.text, /المرفوضة \(1\)/);
  assert.ok(rejectedPanel.reply_markup.inline_keyboard.flat().some((button) => button.callback_data === "view:rej1:rejected-page-0"));
});

test("history details and deletion stay in the same filtered page panel", async () => {
  const state = makeState();
  state.pending.pub1 = { key: "pub1", title: "Published title", status: "published", platform: "PS4", article_url: "https://example.com/post" };
  const detail = await invokeCallback(state, "view:pub1:published-page-0");
  const detailPanel = detail.calls.find((call) => call.method === "editMessageText" && Number(call.payload.message_id) === 11);
  assert.ok(detailPanel, "history row opens details by editing the existing list message");
  assert.match(detailPanel.payload.text, /Published title/);
  const detailButtons = detailPanel.payload.reply_markup.inline_keyboard.flat();
  assert.ok(detailButtons.some((button) => button.callback_data === "panel:history:published-page-0"));
  assert.ok(detailButtons.some((button) => button.callback_data === "deletehistory:pub1:published-page-0"));
  const deleted = await invokeCallback(detail.state, "deletehistory:pub1:published-page-0");
  assert.equal(Object.hasOwn(deleted.state.pending, "pub1"), false);
  const restoredList = deleted.calls.find((call) => call.method === "editMessageText" && Number(call.payload.message_id) === 11);
  assert.ok(restoredList, "deleting history returns to the list in the same message");
  assert.match(restoredList.payload.text, /سجل المنشورات/);
  assert.equal(deleted.calls.some((call) => call.method === "deleteMessage" && Number(call.payload.message_id) === 11), false);
});

test("failed-history retry and delete return to the filtered history panel", async () => {
  const state = makeState();
  state.pending.failed1 = { key: "failed1", title: "Failed item", status: "failed", platform: "PS4", review_messages: [] };
  const detail = await invokeCallback(state, "view:failed1:failed-page-0");
  const buttons = detail.calls.find((call) => call.method === "editMessageText").payload.reply_markup.inline_keyboard.flat();
  assert.ok(buttons.some((button) => button.callback_data === "retry:failed1:failed-page-0"));
  assert.ok(buttons.some((button) => button.callback_data === "delete:failed1:failed-page-0"));
  const retried = await invokeCallback(detail.state, "retry:failed1:failed-page-0");
  assert.equal(retried.state.pending.failed1.status, "pending");
  assert.ok(retried.calls.some((call) => call.method === "editMessageText" && Number(call.payload.message_id) === 11 && /فاشلة \(0\)/.test(call.payload.text)));
  assert.ok(retried.calls.some((call) => call.method === "answerCallbackQuery" && String(call.payload.text).includes("أُعيد المنشور")));
  const deleted = await invokeCallback(state, "delete:failed1:failed-page-0");
  assert.equal(Object.hasOwn(deleted.state.pending, "failed1"), false);
  assert.ok(deleted.calls.some((call) => call.method === "editMessageText" && Number(call.payload.message_id) === 11));
  assert.equal(deleted.calls.some((call) => call.method === "deleteMessage" && Number(call.payload.message_id) === 11), false);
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
  assert.ok(firstButtons.some((button) => button.callback_data === "view:published-22:published-page-0"));
  const older = await invokeCallback(state, "panel:history:published-page-1");
  const olderPanel = older.calls.find((call) => call.method === "editMessageText").payload;
  const olderButtons = olderPanel.reply_markup.inline_keyboard.flat();
  assert.match(olderPanel.text, /الصفحة 2/);
  assert.ok(olderButtons.some((button) => button.callback_data === "view:published-12:published-page-1"));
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
    call.method === "editMessageText" && Number(call.payload.message_id) === 5 &&
    String(call.payload.text).includes("المنشورات المنتظرة")
  ));
  assert.equal(result.state.queue_messages["100"], 5);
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

test("review opens as one preview and shows the extra details only on request", async () => {
  const state = makeState();
  Object.assign(state.pending.abc123, { platform: "PS3", is_arabic_ps3: true, version: "1.00", format: "PKG", size: "12 GB", password: "rx6", article_url: "https://example.com/game", image_url: "https://example.com/cover.jpg", language: "Arabic", rights: "MARCO RX6" });
  const opened = await invokeCallback(state, "view:abc123");
  const preview = opened.calls.find((call) => call.method === "sendPhoto");
  assert.ok(preview);
  assert.equal(opened.calls.filter((call) => call.method === "sendMessage").length, 0,
    "opening a review should not create a second details message");
  assert.match(preview.payload.caption, /كلمة السر/);
  const buttons = preview.payload.reply_markup.inline_keyboard.flat();
  assert.ok(buttons.some((button) => button.callback_data === "detailsmore:abc123"));
  const expanded = await invokeCallback(opened.state, "detailsmore:abc123", { message_id: 777 });
  const expandedMessage = expanded.calls.find((call) => call.method === "sendMessage" && String(call.payload.text).includes("📄 Test game"));
  assert.ok(expandedMessage);
  assert.match(expandedMessage.payload.text, /الحالة: بانتظار المراجعة/);
  assert.match(expandedMessage.payload.text, /تصنيف المحتوى: PS3 معربة/);
  assert.match(expandedMessage.payload.text, /كلمة السر: rx6/);
  assert.match(expandedMessage.payload.text, /رابط المقال: https:\/\/example.com\/game/);
  assert.equal(expandedMessage.payload.reply_markup.inline_keyboard.flat()[0].callback_data, "detailsless:abc123");
  assert.deepEqual(expanded.state.pending.abc123.review_messages, [
    { chat_id: 100, message_id: 11 },
    { chat_id: 200, message_id: 22 },
    { chat_id: 100, message_id: 777 },
    { chat_id: 100, message_id: 900, kind: "details" },
  ]);
  const duplicate = await invokeCallback(expanded.state, "detailsmore:abc123", { message_id: 777 });
  assert.equal(duplicate.calls.filter((call) => call.method === "sendMessage").length, 0,
    "repeated taps must not stack duplicate expanded details");
  const collapsed = await invokeCallback(expanded.state, "detailsless:abc123", { message_id: 900 });
  assert.ok(collapsed.calls.some((call) => call.method === "deleteMessage" && Number(call.payload.message_id) === 900));
  assert.ok(collapsed.state.pending.abc123.review_messages.some((item) => Number(item.message_id) === 777),
    "the main preview remains tracked after hiding its extra details");
  assert.equal(collapsed.state.pending.abc123.review_messages.some((item) => Number(item.message_id) === 900), false);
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

test("reject and delete confirmations edit photo preview captions", async () => {
  const photoMessage = { photo: [{ file_id: "review-photo" }] };

  const reject = await invokeCallback(makeState(), "rejectconfirm:abc123", photoMessage);
  assert.equal(reject.state.pending.abc123.status, "pending");
  const rejectCaption = reject.calls.find((call) => call.method === "editMessageCaption");
  assert.ok(rejectCaption, "reject confirmation must edit the photo caption");
  assert.match(rejectCaption.payload.caption, /هل تريد رفض المنشور/);
  assert.ok(rejectCaption.payload.reply_markup.inline_keyboard.flat()
    .some((button) => button.callback_data === "reject:abc123"));

  const remove = await invokeCallback(makeState(), "deleteconfirm:abc123", photoMessage);
  assert.equal(remove.state.pending.abc123.status, "pending");
  const deleteCaption = remove.calls.find((call) => call.method === "editMessageCaption");
  assert.ok(deleteCaption, "delete confirmation must edit the photo caption");
  assert.match(deleteCaption.payload.caption, /هل تريد حذف/);
  assert.ok(deleteCaption.payload.reply_markup.inline_keyboard.flat()
    .some((button) => button.callback_data === "delete:abc123"));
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
  const result = await invokeCallback(state, "deletehistory:abc123:all-page-0", { message_id: 99 });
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

test("30-second Durable Object poller reads Blogger, queues new posts, and notifies admins", async () => {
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
    notification_messages: { "100": 899, "200": 898 },
  };
  let blobSha = "state-blob-1";
  let stateWriteCount = 0;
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
        stateWriteCount += 1;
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
    await runTelegramBloggerPoll({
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
    assert.equal(stateWriteCount, 2, "one batched write for new posts and one for all successful notification deliveries");
    assert.deepEqual(currentState.notification_messages, { "100": 899, "200": 898 });
    assert.deepEqual(post.notification_sent_to.sort(), ["100", "200"]);
    const notices = calls.filter((call) => call.method === "editMessageText");
    assert.equal(notices.length, 2);
    assert.ok(notices.every((call) => call.payload.reply_markup.inline_keyboard[0][0].callback_data === "panel:queue"));
    assert.equal(calls.some((call) => call.method === "sendMessage"), false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("new Blogger post updates the open admin center without adding a chat message", async () => {
  const originalFetch = globalThis.fetch;
  const feed = [
    '<feed xmlns="http://www.w3.org/2005/Atom"><entry>',
    '<id>tag:blogger.com,1999:blog-1.post-panel-active</id><title>Panel Active Game</title>',
    '<category term="PS4"/><link rel="alternate" href="https://example.com/panel-active"/>',
    '<content type="html">&lt;ul&gt;&lt;li&gt;الحجم: 4GB&lt;/li&gt;&lt;li&gt;رقم النسخة: CUSA12345&lt;/li&gt;&lt;li&gt;الصيغة: PKG&lt;/li&gt;&lt;li&gt;كلمة السر: none&lt;/li&gt;&lt;/ul&gt;</content>',
    '</entry></feed>',
  ].join("\\n");
  let currentState = {
    owner_id: "100", admins: ["200"], bot_enabled: true, initialized: true,
    seen: [], pending: {}, edit_mode: { "200": { key: "active-post", mode: "field" } }, queue_messages: {},
    admin_panel_messages: { "100": [897] },
    notification_messages: { "100": 899, "200": 898 },
  };
  const calls = [];
  let blobSha = "state-blob-1";
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.includes("blogspot.com/feeds/posts/default")) return new Response(feed);
    if (url.includes("api.telegram.org/")) {
      const method = url.split("/").pop();
      const payload = JSON.parse(init.body || "{}");
      calls.push({ method, payload });
      return Response.json({ ok: true, result: { message_id: 901 } });
    }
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
    await runTelegramBloggerPoll({ GITHUB_TOKEN: "github-token", TELEGRAM_BOT_TOKEN: "bot-token" });
    const panelUpdate = calls.find((call) => call.method === "editMessageText" && Number(call.payload.message_id) === 897);
    assert.ok(panelUpdate, "the existing admin-center message should be edited in place");
    assert.equal(calls.some((call) => call.method === "editMessageText" && Number(call.payload.message_id) === 898), false, "an admin actively editing a post must not be interrupted by a new-post alert");
    assert.match(panelUpdate.payload.text, /وصل منشور جديد/);
    assert.ok(panelUpdate.payload.reply_markup.inline_keyboard.flat().some((button) => button.callback_data === "panel:stats"), "the existing admin controls should remain intact");
    assert.equal(calls.some((call) => call.method === "sendMessage"), false, "no new chat message should be inserted");
    assert.equal(currentState.pending && Object.keys(currentState.pending).length, 1);
    assert.deepEqual(Object.values(currentState.pending)[0].notification_sent_to, ["100"], "only the admin whose panel was updated is marked notified");
    assert.notEqual(Object.values(currentState.pending)[0].notification_status, "sent", "an admin in an active edit session must remain pending for notification retry");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("resuming an old edit session refreshes activity and preserves its draft", async () => {
  const state = makeState();
  const oldActivity = Date.now() - 26 * 60 * 60 * 1000;
  const draft = { title: "Saved but unfinished title", size: "8GB" };
  state.edit_mode["100"] = {
    key: "abc123", mode: "schedule", draft,
    started_at: oldActivity,
    last_activity_at: oldActivity,
  };

  const result = await invokeMessage(state, "not-a-valid-date");
  const session = result.state.edit_mode["100"];
  assert.ok(session.last_activity_at > oldActivity,
    "an admin message in a resumed session must refresh its activity timestamp");
  assert.deepEqual(session.draft, draft,
    "refreshing session activity must not discard the existing draft");
  assert.equal(session.key, "abc123");
  assert.ok(result.calls.some((call) => call.method === "sendMessage" &&
    String(call.payload.text).includes("صيغة التاريخ غير صحيحة")));
});

test("stale edit sessions stop blocking notifications without deleting the saved draft", async () => {
  const originalFetch = globalThis.fetch;
  const feed = [
    '<feed xmlns="http://www.w3.org/2005/Atom"><entry>',
    '<id>tag:blogger.com,1999:blog-1.post-stale-edit</id><title>Stale Edit Session Game</title>',
    '<category term="PS4"/><link rel="alternate" href="https://example.com/stale-edit"/>',
    '<content type="html">&lt;ul&gt;&lt;li&gt;الحجم: 4GB&lt;/li&gt;&lt;li&gt;رقم النسخة: CUSA12345&lt;/li&gt;&lt;li&gt;الصيغة: PKG&lt;/li&gt;&lt;li&gt;كلمة السر: none&lt;/li&gt;&lt;/ul&gt;</content>',
    '</entry></feed>',
  ].join("\\n");
  const savedDraft = { title: "Unfinished title", size: "8GB" };
  let currentState = {
    owner_id: "100", admins: ["200"], bot_enabled: true, initialized: true,
    seen: [], pending: {},
    edit_mode: { "200": {
      key: "older-draft", mode: "field", draft: savedDraft,
      started_at: Date.now() - 26 * 60 * 60 * 1000,
      last_activity_at: Date.now() - 25 * 60 * 60 * 1000,
    } },
    queue_messages: {}, admin_panel_messages: {},
    notification_messages: { "100": 899, "200": 898 },
  };
  const calls = [];
  let blobSha = "state-blob-1";
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.includes("blogspot.com/feeds/posts/default")) return new Response(feed);
    if (url.includes("api.telegram.org/")) {
      const method = url.split("/").pop();
      const payload = JSON.parse(init.body || "{}");
      calls.push({ method, payload });
      return Response.json({ ok: true, result: { message_id: 901 } });
    }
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
    await runTelegramBloggerPoll({ GITHUB_TOKEN: "github-token", TELEGRAM_BOT_TOKEN: "bot-token" });
    assert.ok(calls.some((call) => ["sendMessage", "editMessageText"].includes(call.method) && String(call.payload.chat_id) === "200"),
      "a stale edit session must no longer block the admin's new-post notification");
    assert.deepEqual(currentState.edit_mode["200"].draft, savedDraft,
      "the abandoned draft must remain saved and recoverable");
    assert.equal(currentState.edit_mode["200"].key, "older-draft");
    assert.deepEqual(Object.values(currentState.pending)[0].notification_sent_to.sort(), ["100", "200"]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("30-second poller does not duplicate a Blogger post already queued", async () => {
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
    await runTelegramBloggerPoll({ GITHUB_TOKEN: "github-token", TELEGRAM_BOT_TOKEN: "bot-token" });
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
    await runTelegramBloggerPoll({ GITHUB_TOKEN: "github-token", TELEGRAM_BOT_TOKEN: "bot-token" });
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
    await runTelegramBloggerPoll({ GITHUB_TOKEN: "github-token", TELEGRAM_BOT_TOKEN: "bot-token" });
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
    await runTelegramBloggerPoll({ GITHUB_TOKEN: "github-token", TELEGRAM_BOT_TOKEN: "bot-token" });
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
    await runTelegramBloggerPoll({ GITHUB_TOKEN: "github-token", TELEGRAM_BOT_TOKEN: "bot-token" });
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
  const confirmation = cancelled.calls.find((call) => call.method === "answerCallbackQuery" && /تم إلغاء جدولة/.test(String(call.payload.text || "")));
  assert.ok(confirmation);
  assert.equal(cancelled.calls.some((call) => call.method === "sendMessage" && String(call.payload.text).includes("تم إلغاء جدولة")), false);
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
  assert.equal(scheduleRows.length, 4);
  assert.deepEqual(scheduleRows.map((row) => row.length), [2, 2, 1, 1]);
  assert.ok(opened.calls.some((call) => call.method === "answerCallbackQuery" && String(call.payload.text).includes("الموعد الحالي")));
  assert.equal(opened.calls.some((call) => call.method === "sendMessage" && String(call.payload.text).includes("الموعد الحالي")), false);
  const scheduleButtons = scheduleRows.flat();
  assert.ok(scheduleButtons.some((button) => button.callback_data === "schedulein:abc123:180"));
  const before = Date.now();
  const saved = await invokeCallback(opened.state, "schedulein:abc123:180");
  const post = saved.state.pending.abc123;
  assert.equal(post.status, "pending");
  assert.ok(post.scheduled_at, JSON.stringify(saved.calls.map((call) => call.payload?.text || call.payload?.reply_markup)));
  assert.ok(saved.calls.some((call) => call.method === "answerCallbackQuery" && String(call.payload.text).includes("تمت جدولة")));
  assert.equal(saved.calls.some((call) => call.method === "sendMessage" && String(call.payload.text).includes("تم حفظ موعد")), false);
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

test("cancelling custom schedule restores the post controls and preserves its previous date", async () => {
  const state = makeState();
  Object.assign(state.pending.abc123, {
    version: "1.00", format: "PKG", size: "12 GB", password: "none",
    article_url: "https://example.com/game", image_url: "https://example.com/cover.jpg",
    scheduled_at: "2027-01-02T10:00:00.000Z",
  });
  const opened = await invokeCallback(state, "schedule:abc123");
  assert.equal(opened.state.edit_mode["100"].menu_message_id, 11);
  const scheduleMenu = opened.calls.find((call) => call.method === "editMessageReplyMarkup");
  assert.ok(scheduleMenu.payload.reply_markup.inline_keyboard.flat().some((button) => button.callback_data === "schedulecancel:abc123"));
  const cancelled = await invokeCallback(opened.state, "schedulecancel:abc123");
  assert.equal(cancelled.state.edit_mode["100"], undefined);
  assert.equal(cancelled.state.pending.abc123.scheduled_at, "2027-01-02T10:00:00.000Z");
  const restored = cancelled.calls.find((call) =>
    call.method === "editMessageReplyMarkup" && Number(call.payload.message_id) === 11
  );
  assert.ok(restored, "the original preview should regain its normal controls");
  assert.ok(restored.payload.reply_markup.inline_keyboard.flat().some((button) => button.callback_data === "schedule:abc123"));
  assert.ok(cancelled.calls.some((call) =>
    call.method === "answerCallbackQuery" && String(call.payload.text).includes("لم يتغير الموعد السابق")
  ));
  assert.equal(cancelled.calls.some((call) => call.method === "sendMessage" && String(call.payload.text).includes("لم يتغير موعد النشر السابق")), false);
});

test("custom schedule date is saved in Morocco timezone without losing post edits", async () => {
  const state = makeState();
  Object.assign(state.pending.abc123, {
    version: "2.00", format: "PKG", size: "15 GB", password: "none",
    article_url: "https://example.com/game", image_url: "https://example.com/cover.jpg",
    language: "Arabic", rights: "MARCO RX6",
  });
  state.pending.abc123.review_messages = [
    { chat_id: 100, message_id: 31 },
    { chat_id: 200, message_id: 41 },
  ];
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
  assert.ok(result.calls.some((call) => call.method === "deleteMessage" && Number(call.payload.message_id) === 31),
    "custom scheduling removes this admin's old review card");
  assert.deepEqual(post.review_messages, [{ chat_id: 200, message_id: 41 }],
    "review cards belonging to other admins remain tracked");
});


test("home reply-keyboard tap also restores the full welcome instead of going silent", async () => {
  const state = makeState();
  state.known_users = { owner: { id: "100", username: "owner" } };
  state.last_bot_reply_messages = { "100": 899 };
  const result = await invokeMessage(state, "🏠 الرئيسية", { message_id: 123 });
  const homeReply = result.calls.find((call) =>
    call.method === "sendMessage" && String(call.payload.text).startsWith("مرحباً بك في مساعد إدارة MARCO RX6!")
  );
  assert.ok(homeReply, "home navigation must send the full welcome again");
  assert.ok(Array.isArray(homeReply.payload.reply_markup.keyboard));
  assert.equal(homeReply.payload.reply_markup.is_persistent, true);
  assert.equal(result.state.last_bot_reply_messages["100"], 900);
});


test("tracked-message lookup failures do not fall through to untracked Telegram sends", () => {
  const start = source.indexOf("async function sendOrEditTrackedMessage(");
  const end = source.indexOf("\n}\n", start) + 2;
  const helper = source.slice(start, end);
  assert.ok(helper.includes("const snapshot = await readReviewState(env);"));
  assert.ok(!helper.includes("Tracked Telegram message lookup failed"));
  assert.ok(!/try\s*\{\s*const snapshot = await readReviewState\(env\)/.test(helper),
    "a failed state lookup must abort before Telegram sendMessage can create an untracked duplicate");
});


test("rapid identical admin navigation taps are acknowledged without repeating the panel edit", async () => {
  const first = await invokeCallback(makeState(), "panel:stats", {}, { updateId: 41001 });
  assert.ok(first.calls.some((call) => call.method === "editMessageText"));
  const repeated = await invokeCallback(first.state, "panel:stats", {}, {
    updateId: 41002,
    updateLedger: first.updateLedger,
  });
  assert.equal(repeated.calls.some((call) => call.method === "editMessageText"), false,
    "the same navigation tap should not edit the same panel twice inside the debounce window");
  assert.ok(repeated.calls.some((call) =>
    call.method === "answerCallbackQuery" && String(call.payload.text).includes("قيد التحديث")
  ), "the duplicate tap should clear Telegram's callback spinner with a quiet acknowledgement");

  const menuFirst = await invokeCallback(makeState(), "cmdmenu:admin", {}, { updateId: 41003 });
  assert.ok(menuFirst.calls.some((call) => ["sendMessage", "editMessageText"].includes(call.method)),
    "opening the admin panel from the command menu should render the panel");
  const menuRepeated = await invokeCallback(menuFirst.state, "cmdmenu:admin", {}, {
    updateId: 41004,
    updateLedger: menuFirst.updateLedger,
  });
  assert.equal(menuRepeated.calls.some((call) => ["sendMessage", "editMessageText"].includes(call.method)), false,
    "rapid repeated command-menu navigation should not create or edit another panel");
  assert.ok(menuRepeated.calls.some((call) =>
    call.method === "answerCallbackQuery" && String(call.payload.text).includes("قيد التحديث")
  ));
});

test("repeated approval taps never publish the same post twice", async () => {
  const state = makeState();
  Object.assign(state.pending.abc123, {
    version: "1.00", format: "PKG", size: "12 GB", password: "none",
    article_url: "https://example.com/game", image_url: "https://example.com/cover.jpg",
  });

  const first = await invokeCallback(state, "approve:abc123");
  assert.equal(first.state.pending.abc123.status, "published");
  assert.equal(first.calls.filter((call) => call.method === "sendPhoto").length, 1);

  const repeated = await invokeCallback(first.state, "approve:abc123");
  assert.equal(repeated.state.pending.abc123.status, "published");
  assert.equal(repeated.calls.filter((call) => call.method === "sendPhoto").length, 0,
    "a repeated approval callback must not send a second channel post");
  assert.ok(repeated.calls.some((call) =>
    ["sendMessage", "editMessageText"].includes(call.method) &&
    String(call.payload.text || "").includes("تمت معالجة هذا المنشور مسبقاً")
  ), "the repeated approval should report that the post was already processed");
});


test("repeated rejection callbacks do not repeat the rejection state transition", async () => {
  const state = makeState();
  const first = await invokeCallback(state, "reject:abc123");
  assert.equal(first.state.pending.abc123.status, "rejected");

  const repeated = await invokeCallback(first.state, "reject:abc123");
  assert.equal(repeated.state.pending.abc123.status, "rejected");
  assert.equal(repeated.state.audit_log.filter((entry) => entry.action === "post_rejected").length, 1,
    "a repeated callback must not append a second rejection audit entry");
  assert.ok(repeated.calls.some((call) => call.method === "answerCallbackQuery"),
    "Telegram callback spinner must still be acknowledged");
});
