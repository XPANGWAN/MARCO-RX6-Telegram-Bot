import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../cloudflare/worker.js", import.meta.url), "utf8");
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
    queue_messages: { "100": 5, "200": 6 },
  };
}

async function invokeCallback(state, data, message = {}) {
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
      const result = method === "sendMessage" ? { message_id: 900 } : true;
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

test("Cloudflare cron dispatches a Blogger poll event to GitHub Actions", async () => {
  const originalFetch = globalThis.fetch;
  let request;
  globalThis.fetch = async (input, init = {}) => {
    request = { url: String(input), init, body: JSON.parse(init.body || "{}") };
    return Response.json({ message: "Dispatch accepted" }, { status: 200 });
  };
  try {
    await worker.scheduled(
      { scheduledTime: 1795219200000 },
      { GITHUB_TOKEN: "github-token" },
    );
    assert.equal(
      request.url,
      "https://api.github.com/repos/XPANGWAN/MARCO-RX6-Telegram-Bot/dispatches",
    );
    assert.equal(request.init.method, "POST");
    assert.equal(request.init.headers.authorization, "Bearer github-token");
    assert.equal(request.body.event_type, "blogger_poll");
    assert.equal(request.body.client_payload.source, "cloudflare_cron");
    assert.equal(request.body.client_payload.scheduled_time, 1795219200000);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
