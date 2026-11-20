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


function setupPage() {
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex,nofollow">
  <title>إعداد MARCO RX6 Telegram</title>
  <style>
    *{box-sizing:border-box}body{margin:0;min-height:100vh;background:#0b1020;color:#eef2ff;font-family:system-ui,sans-serif;display:grid;place-items:center;padding:20px}
    main{width:min(100%,440px);background:#151d32;border:1px solid #34415e;border-radius:20px;padding:24px;box-shadow:0 18px 50px #0006}
    h1{font-size:22px;margin:0 0 10px}p{color:#bdc8df;line-height:1.7;font-size:14px}
    input,button{width:100%;padding:14px;border-radius:12px;font:inherit;margin-top:12px}
    input{background:#0b1020;color:white;border:1px solid #52617f;direction:ltr;text-align:left}
    button{border:0;background:#2878f0;color:white;font-weight:700}
    button:disabled{opacity:.6}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#0b1020;padding:12px;border-radius:10px;min-height:44px;direction:ltr;text-align:left;color:#dbeafe}
  </style>
</head>
<body><main>
  <h1>إعداد اتصال Telegram</h1>
  <p>أدخل قيمة <b>SETUP_SECRET</b> التي أضفتها في Cloudflare. ستُرسل مباشرة إلى Worker لتسجيل Webhook، ولن تُحفظ في هذه الصفحة.</p>
  <form id="setup-form">
    <input id="secret" type="password" autocomplete="off" placeholder="SETUP_SECRET" required>
    <button id="submit" type="submit">تسجيل Webhook</button>
  </form>
  <p id="status" role="status">لن يتم نشر أي مقال تلقائياً.</p>
  <pre id="result">بانتظار إدخال السر…</pre>
</main>
<script>
  const form = document.getElementById("setup-form");
  const secretInput = document.getElementById("secret");
  const button = document.getElementById("submit");
  const status = document.getElementById("status");
  const result = document.getElementById("result");
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const secret = secretInput.value;
    if (!secret) return;
    button.disabled = true;
    status.textContent = "جارٍ الاتصال بـ Telegram…";
    result.textContent = "";
    try {
      const response = await fetch("/setup", {
        method: "POST",
        headers: { "x-setup-secret": secret }
      });
      const data = await response.json();
      result.textContent = JSON.stringify(data, null, 2);
      status.textContent = response.ok && data.ok
        ? "تم تسجيل Webhook بنجاح. يمكنك الآن اختبار أزرار البوت."
        : "لم يكتمل الإعداد. راجع سبب الخطأ أدناه.";
    } catch (error) {
      status.textContent = "تعذر الاتصال. تحقق من الإنترنت ثم حاول مجدداً.";
      result.textContent = String(error);
    } finally {
      secretInput.value = "";
      button.disabled = false;
    }
  });
</script>
</body></html>`;
  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
    },
  });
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
    if (request.method === "GET" && url.pathname === "/setup-page") {\n      return setupPage();\n    }\n    if (request.method === "GET" && url.pathname === "/") {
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
