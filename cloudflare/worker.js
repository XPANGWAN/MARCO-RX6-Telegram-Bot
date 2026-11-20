const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=utf-8" },
});

async function telegram(env, method, payload) {
  const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok || !data.ok) {
    throw new Error(`Telegram ${method} failed: ${data.description || response.status}`);
  }
  return data.result;
}

async function registerWebhook(request, env) {
  if (!env.SETUP_SECRET || request.headers.get("x-setup-secret") !== env.SETUP_SECRET) {
    return json({ ok: false, error: "Unauthorized" }, 401);
  }
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_WEBHOOK_SECRET) {
    return json({ ok: false, error: "Missing Telegram Worker secrets" }, 500);
  }
  const webhookUrl = new URL("/telegram", request.url).toString();
  try {
    const result = await telegram(env, "setWebhook", {
      url: webhookUrl,
      secret_token: env.TELEGRAM_WEBHOOK_SECRET,
      allowed_updates: ["message", "callback_query"],
      drop_pending_updates: false,
    });
    return json({ ok: true, webhook_url: webhookUrl, telegram_result: result });
  } catch (error) {
    return json({ ok: false, error: error.message }, 502);
  }
}

async function receiveUpdate(request, env) {
  if (!env.TELEGRAM_WEBHOOK_SECRET ||
      request.headers.get("x-telegram-bot-api-secret-token") !== env.TELEGRAM_WEBHOOK_SECRET) {
    return json({ ok: false, error: "Unauthorized webhook request" }, 401);
  }
  if (!env.GITHUB_TOKEN || !env.TELEGRAM_BOT_TOKEN) {
    return json({ ok: false, error: "Worker secrets are incomplete" }, 500);
  }

  let update;
  try {
    update = await request.json();
  } catch {
    return json({ ok: false, error: "Invalid JSON" }, 400);
  }
  if (!update || (!update.message && !update.callback_query)) {
    return json({ ok: true, ignored: true });
  }

  let callbackAnswered = false;
  if (update.callback_query?.id) {
    try {
      await telegram(env, "answerCallbackQuery", {
        callback_query_id: update.callback_query.id,
        text: "تم استلام طلبك، جارٍ المعالجة…",
      });
      callbackAnswered = true;
    } catch {
      // The update is still forwarded; Python can attempt to answer it if needed.
    }
  }

  const dispatchResponse = await fetch(
    "https://api.github.com/repos/XPANGWAN/MARCO-RX6-Telegram-Bot/dispatches",
    {
      method: "POST",
      headers: {
        "accept": "application/vnd.github+json",
        "authorization": `Bearer ${env.GITHUB_TOKEN}`,
        "content-type": "application/json",
        "x-github-api-version": "2022-11-28",
        "user-agent": "MARCO-RX6-Telegram-Webhook",
      },
      body: JSON.stringify({
        event_type: "telegram_update",
        client_payload: { update, callback_answered: callbackAnswered },
      }),
    },
  );

  if (!dispatchResponse.ok) {
    // Do not expose GitHub response bodies, which may contain internal diagnostics.
    return json({ ok: false, error: `GitHub dispatch failed (HTTP ${dispatchResponse.status})` }, 502);
  }
  return json({ ok: true });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/") {
      return json({ service: "MARCO RX6 Telegram Webhook", status: "ready" });
    }
    if (request.method === "POST" && url.pathname === "/setup") {
      return registerWebhook(request, env);
    }
    if (request.method === "POST" && url.pathname === "/telegram") {
      return receiveUpdate(request, env);
    }
    return json({ ok: false, error: "Not found" }, 404);
  },
};
