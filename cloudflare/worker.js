const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=utf-8" },
});

async function telegram(env, method, payload) {
  // Never send an empty or invisible-only chat message. This is a final
  // transport-level safeguard so no command path can recreate the old
  // one-character keyboard-anchor message.
  if (method === "sendMessage") {
    const visibleText = String(payload?.text ?? "")
      .replace(/[\s\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, "");
    if (!visibleText) {
      throw new Error("Blocked empty or invisible-only Telegram message.");
    }
  }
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




async function cleanupIncomingPrivateMessage(env, message) {
  if (message?.chat?.type !== "private" || !message.chat?.id || !Number(message.message_id)) return false;
  try {
    await telegram(env, "deleteMessage", {
      chat_id: message.chat.id,
      message_id: Number(message.message_id),
    });
    return true;
  } catch (error) {
    // Cleanup is best-effort: Telegram restrictions must never interrupt normal bot work.
    console.warn("Could not clean processed private-chat message:", error?.message || String(error));
    return false;
  }
}

function privacyPage() {
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="سياسة الخصوصية لبوت MARCO RX6.">
  <meta name="robots" content="index,follow">
  <meta name="theme-color" content="#0b1020">
  <title>سياسة الخصوصية | MARCO RX6</title>
  <style>
    *{box-sizing:border-box}body{margin:0;padding:28px 16px;min-height:100vh;background:#080d18;color:#edf3ff;font-family:system-ui,sans-serif;line-height:1.85}
    main{width:min(100%,760px);margin:0 auto;padding:clamp(22px,5vw,42px);background:#111a2b;border:1px solid #293954;border-radius:22px}
    .brand{color:#8dbaff;font-size:13px;font-weight:800;letter-spacing:2px}h1{font-size:clamp(25px,5vw,36px);margin:8px 0 4px}
    .updated{color:#9eacc4;font-size:13px;margin:0 0 26px}h2{font-size:18px;color:#b9d4ff;margin:26px 0 6px}
    p,li{color:#d1daea;font-size:15px}ul{padding-right:22px}a{color:#91bdff}
    footer{border-top:1px solid #293954;margin-top:30px;padding-top:18px;color:#9eacc4;font-size:13px}
  </style>
</head>
<body><main>
  <div class="brand">MARCO RX6</div><h1>سياسة الخصوصية</h1>
  <p class="updated">آخر تحديث: 20 نوفمبر 2026</p>
  <p>توضح هذه السياسة كيفية تعامل بوت MARCO RX6 على Telegram مع المعلومات اللازمة لاستقبال منشورات Blogger ومراجعتها وإدارتها ونشرها في القنوات المحددة.</p>
  <h2>1. المعلومات التي تتم معالجتها</h2>
  <ul>
    <li>معرّف Telegram واسم المستخدم والاسم الظاهر، عند توفرها، للتعرّف على المستخدم وإدارة الصلاحيات.</li>
    <li>بيانات المنشورات وصورها وروابطها وحالات المراجعة والنشر، إضافة إلى سجلات الإجراءات الإدارية.</li>
  </ul>
  <h2>2. كيف تُستخدم المعلومات</h2>
  <p>تُستخدم المعلومات لتشغيل البوت، وإدارة حسابات المشرفين، واستقبال المنشورات ومراجعتها، وتنفيذ النشر الذي يوافق عليه مشرف مخوّل، وجدولة المنشورات ومتابعة حالتها.</p>
  <h2>3. التخزين والخدمات الخارجية</h2>
  <p>يعتمد البوت على Telegram وCloudflare Worker وGitHub. يتولى Worker حالياً استقبال رسائل Telegram ومعالجة وظائف الإدارة ومراقبة Blogger والنشر المجدول، بينما تُحفظ بيانات المنشورات وحالة المراجعة ومعرّفات صور Telegram في مستودع GitHub. توجد آلية انتقال إلى GitHub Actions قيد التحقق، ولن تُفعّل قبل التأكد من توفر بيئة تشغيل مستقرة. كما تخضع الرسائل التي يرسلها المستخدم إلى معالجة Telegram وفق سياسات Telegram.</p>
  <h2>4. مشاركة المعلومات</h2>
  <p>لا يبيع MARCO RX6 البيانات الشخصية. تُرسل المعلومات إلى الخدمات التقنية المذكورة بالقدر اللازم لتشغيل البوت. وقد يصبح محتوى المنشور ومعلوماته متاحاً للجمهور عند الموافقة على نشره في القناة المحددة.</p>
  <h2>5. الاحتفاظ والحماية</h2>
  <p>نحتفظ بالمعلومات ما دامت لازمة لتشغيل وظائف البوت وسجلات الإدارة ومنع تكرار المعالجة، أو وفق ما تتطلبه الخدمات التقنية المستخدمة. تُتخذ تدابير معقولة لحماية البيانات، لكن لا يمكن ضمان أمان أي خدمة أو نقل عبر الإنترنت بصورة مطلقة.</p>
  <h2>6. خيارات المستخدم وطلبات الخصوصية</h2>
  <p>يمكنك التوقف عن استخدام البوت في أي وقت. لطلب الاستفسار عن معلوماتك أو تصحيحها أو حذفها، يرجى التواصل مع إدارة المشروع عبر <a href="https://github.com/XPANGWAN/MARCO-RX6-Telegram-Bot/issues">صفحة Issues في GitHub</a>. قد يتعذر حذف بعض السجلات التي يلزم الاحتفاظ بها لأغراض الأمان أو سلامة تشغيل الخدمة.</p>
  <h2>7. التغييرات على هذه السياسة</h2>
  <p>قد نحدّث هذه السياسة عند تغيير وظائف البوت أو الخدمات التي يعتمد عليها. ستُنشر النسخة الأحدث على هذه الصفحة مع تحديث تاريخ المراجعة.</p>
  <footer>© MARCO RX6 — سياسة الخصوصية الخاصة ببوت Telegram.</footer>
</main></body></html>`;
  return new Response(html, { headers: {
    "content-type": "text/html; charset=utf-8",
    "cache-control": "public, max-age=300",
    "x-content-type-options": "nosniff",
    "referrer-policy": "strict-origin-when-cross-origin",
  }});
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


const GITHUB_REPO = "XPANGWAN/MARCO-RX6-Telegram-Bot";
const STATE_PATH = "data/state.json";
const CHANNELS = { PS3: "@MARCO_RX1", PS4: "@MARCO_RX3", PS5: "@MARCO_RX9" };
const THEMES_CHANNEL = "@MARCO_RX7";
export function targetChannel(post) {
  if (post?.content_type === "theme") return THEMES_CHANNEL;
  const selected = String(post?.selected_channel || "").trim().toUpperCase();
  const platform = String(post?.platform || "").trim().toUpperCase();
  return CHANNELS[selected] || CHANNELS[platform] || "";
}
function isSupportedPostPlatform(post) {
  const platform = String(post?.platform || "").trim().toUpperCase();
  return post?.content_type === "theme" ? ["PS3", "PS4"].includes(platform) : ["PS3", "PS4", "PS5"].includes(platform);
}

async function githubStateRequest(env, method, body) {
  const url = "https://api.github.com/repos/" + GITHUB_REPO + "/contents/" + STATE_PATH;
  const maxAttempts = method === "GET" ? 4 : 1;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const response = await fetch(url, {
      method,
      headers: {
        "accept": "application/vnd.github+json",
        "authorization": "Bearer " + env.GITHUB_TOKEN,
        "content-type": "application/json",
        "x-github-api-version": "2022-11-28",
        "user-agent": "MARCO-RX6-Telegram-Worker",
        "cache-control": "no-cache",
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const errorBody = response.ok ? "" : await response.clone().text().catch(() => "");
    const limited = response.status === 429 ||
      (response.status === 403 && /rate limit|secondary rate|abuse detection/i.test(errorBody));
    const retryable = limited || response.status >= 500 || response.status === 408;
    if (!retryable || attempt === maxAttempts - 1) return response;
    let delay = Math.min(3000, 350 * (2 ** attempt));
    const retryAfter = Number(response.headers.get("retry-after") || 0);
    const resetAt = Number(response.headers.get("x-ratelimit-reset") || 0);
    if (retryAfter > 0) delay = Math.min(5000, retryAfter * 1000);
    else if (limited && resetAt > Date.now() / 1000) delay = Math.min(5000, (resetAt - Date.now() / 1000) * 1000);
    await new Promise(resolve => setTimeout(resolve, delay));
  }
  throw new Error("GitHub state request exhausted retry attempts.");
}

function decodeBase64Utf8(value) {
  const binary = atob(value.replace(/\s/g, ""));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function validateReviewState(state) {
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("Review state is not a JSON object; refusing to overwrite saved data.");
  }
  const defaults = {
    seen: [], admins: [], audit_log: [], pending: {}, edit_mode: {}, known_users: {}, processed_update_ids: [],
  };
  for (const [field, fallback] of Object.entries(defaults)) {
    if (!(field in state)) state[field] = fallback;
  }
  const expected = {
    seen: "array", admins: "array", audit_log: "array", processed_update_ids: "array",
    pending: "object", edit_mode: "object", known_users: "object",
  };
  for (const [field, type] of Object.entries(expected)) {
    const value = state[field];
    const valid = type === "array"
      ? Array.isArray(value)
      : Boolean(value) && typeof value === "object" && !Array.isArray(value);
    if (!valid) throw new Error("Review state field '" + field + "' is damaged; saved data was not changed.");
  }
  for (const [key, post] of Object.entries(state.pending)) {
    if (!post || typeof post !== "object" || Array.isArray(post)) {
      throw new Error("Review state post '" + key + "' is damaged; saved data was not changed.");
    }
  }
  return state;
}

function encodeBase64Utf8(value) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

async function readReviewState(env) {
  const response = await githubStateRequest(env, "GET");
  if (response.status === 404) {
    return {
      sha: null,
      state: validateReviewState({ offset: 0, seen: [], pending: {}, edit_mode: {}, initialized: false }),
    };
  }
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    const remaining = response.headers.get("x-ratelimit-remaining") || "unknown";
    const reset = response.headers.get("x-ratelimit-reset") || "";
    throw new Error(`GitHub state read failed (HTTP ${response.status}, remaining=${remaining}, reset=${reset}): ${detail.slice(0, 500)}`);
  }
  const file = await response.json();
  let parsed;
  try {
    parsed = JSON.parse(decodeBase64Utf8(file.content || ""));
  } catch (error) {
    throw new Error("Review state JSON is unreadable; saved data was not changed.");
  }
  return { sha: file.sha, state: validateReviewState(parsed) };
}

async function mutateReviewState(env, mutator, commitMessage = "chore: process Telegram review action") {
  let lastFailure = "";
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const current = await readReviewState(env);
    const outcome = mutator(current.state);
    if (!outcome.changed) return outcome.result;
    validateReviewState(current.state);
    const body = {
      message: commitMessage,
      content: encodeBase64Utf8(JSON.stringify(current.state, null, 2) + "\n"),
      branch: "main",
      ...(current.sha ? { sha: current.sha } : {}),
    };
    const response = await githubStateRequest(env, "PUT", body);
    if (response.ok) return outcome.result;
    const responseText = await response.text().catch(() => "");
    const rateLimited = response.status === 429 ||
      (response.status === 403 && /rate limit|secondary rate|abuse detection/i.test(responseText));
    const shaConflict = response.status === 409 ||
      (response.status === 422 && /sha|already exists|does not match|must be updated/i.test(responseText));
    const retryable = shaConflict || rateLimited || response.status >= 500 || response.status === 408;
    lastFailure = `GitHub state update failed (HTTP ${response.status}): ${responseText.slice(0, 240)}`;
    if (!retryable || attempt === 5) throw new Error(lastFailure);

    // Concurrent webhook/poller writes can race on the same GitHub blob SHA.
    // Re-read and re-apply the mutation, with exponential jitter so competing
    // requests do not immediately collide again in lockstep.
    const baseDelay = shaConflict
      ? Math.min(2_500, 250 * (2 ** attempt))
      : Math.min(4_000, 500 * (2 ** attempt));
    const jitter = Math.floor(Math.random() * 251);
    let delay = baseDelay + jitter;
    const retryAfter = Number(response.headers.get("retry-after") || 0);
    if (retryAfter > 0) delay = Math.min(5_000, retryAfter * 1_000 + jitter);
    console.warn("GitHub state write retry", JSON.stringify({
      attempt: attempt + 1,
      status: response.status,
      kind: shaConflict ? "sha_conflict" : rateLimited ? "rate_limit" : "server_error",
      delay_ms: delay,
    }));
    await new Promise(resolve => setTimeout(resolve, delay));
  }
  throw new Error(lastFailure || "Review state could not be saved; please retry.");
}

function bestTelegramPhoto(message) {
  const photos = Array.isArray(message?.photo) ? message.photo : [];
  if (!photos.length) return "";
  // Telegram normally sorts photo sizes, but select by actual dimensions/size
  // rather than relying on array order from every client implementation.
  const ranked = photos
    .filter((photo) => photo && typeof photo.file_id === "string" && photo.file_id.trim())
    .map((photo, index) => ({
      file_id: photo.file_id.trim(),
      area: Math.max(0, Number(photo.width) || 0) * Math.max(0, Number(photo.height) || 0),
      file_size: Math.max(0, Number(photo.file_size) || 0),
      index,
    }))
    .sort((a, b) => (b.area - a.area) || (b.file_size - a.file_size) || (b.index - a.index));
  return ranked[0]?.file_id || "";
}

function isUsablePostImage(value) {
  const raw = String(value || "").trim();
  if (!raw) return false;
  try {
    const url = new URL(raw);
    if (!["https:", "http:"].includes(url.protocol)) return false;
    if (!url.hostname || url.pathname === "/" || url.pathname === "") return false;
    if (/^(?:marcorx6\.blogspot\.com|www\.marcorx6\.blogspot\.com)$/i.test(url.hostname) &&
        (url.pathname === "/" || url.pathname === "")) return false;
    return true;
  } catch {
    return false;
  }
}

export function missingPostFields(post) {
  const isTheme = post?.content_type === "theme";
  const required = isTheme
    ? ["title", "platform", "format", "size", "password", "article_url"]
    : ["title", "version", "format", "platform", "size", "password", "article_url"];
  const missing = required.filter((field) => !String(post?.[field] ?? "").trim());
  const platform = String(post?.platform || "").trim().toUpperCase();
  const supported = isTheme ? ["PS3", "PS4"] : ["PS3", "PS4", "PS5"];
  if (platform && !supported.includes(platform) && !missing.includes("platform")) missing.push("platform");
  if (!post?.image_file_id && !isUsablePostImage(post?.image_url)) missing.push("image_url");
  return missing;
}

export function formatApprovedPost(post) {
  if (post?.content_type === "theme") {
    const platformNames = { PS3: "Playstation 3", PS4: "Playstation 4" };
    const platform = platformNames[String(post.platform || "").trim().toUpperCase()] || String(post.platform || "");
    return (
      `اسـم الـثـيـم // ▼\n${String(post.title || "")}\n\n` +
      `الـنـسـخـة // ⫸ ${platform}\n\n` +
      `الـصـيـغـة // ⫸ ${String(post.format || "")}\n\n` +
      `الـحـجـم // ⫸ ${String(post.size || "")}\n\n` +
      "⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯\n\n" +
      `رابـط التحميل ▼\n\n${String(post.article_url || "")}\n\n` +
      `كلمة السر\n\n${String(post.password || "")}\n\nRX6 / 𝘛𝘌𝘈𝘔`
    );
  }
  const values = Object.fromEntries(
    ["title", "version", "format", "platform", "size", "article_url", "password"]
      .map((field) => [field, String(post?.[field] ?? "")]),
  );
  const platformNames = {
    PS4: "Playstation 4",
    PS2: "Playstation 2",
    PS5: "Playstation 5",
    PS3: "Playstation 3",
  };
  const platform = platformNames[values.platform.trim().toUpperCase()] || values.platform;
  const isArabicPs3 = values.platform.trim().toUpperCase() === "PS3" && post?.is_arabic_ps3 === true;
  const translationLine = isArabicPs3
    ? "\nاللعبـة مترجمـة قوائـم وحـورات لــ اللغـة العربيـة\n"
    : "";
  return (
    `اسـم اللـعـبـة // ▼\n${values.title}\n\n` +
    `رقـم الـنـسـخـة // ⫸ ${values.version}\n\n` +
    `الـصـيـغـة // ⫸ ${values.format}\n\n` +
    `نـظـام التشغيل // ⫸ ${platform}\n\n` +
    `الـحـجـم // ⫸ ${values.size}\n` +
    translationLine + "\n" +
    "⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯\n\n" +
    `رابـط التحميل ▼\n\n${values.article_url}\n\n` +
    `كلمة السر\n\n${values.password}\n\nRX6 / 𝘛𝘌𝘈𝘔`
  );
}

async function publishDueScheduledOnWorker(env) {
  if (!env.GITHUB_TOKEN || !env.TELEGRAM_BOT_TOKEN) {
    throw new Error("Scheduled publishing requires GITHUB_TOKEN and TELEGRAM_BOT_TOKEN.");
  }

  const now = Date.now();
  const reservation = await mutateReviewState(env, (state) => {
    if (state.bot_enabled === false) {
      return { changed: false, result: { paused: true, jobs: [], notices: [] } };
    }

    const jobs = [];
    const notices = [];
    let changed = false;

    for (const [key, post] of Object.entries(state.pending || {})) {
      if (!post || typeof post !== "object") continue;

      // A worker can be interrupted after reserving a post. Never blindly retry
      // it: Telegram may already have accepted the message. Surface it for a
      // channel check instead, preventing accidental duplicate publications.
      if (post.status === "publishing") {
        const startedAt = Date.parse(String(post.publishing_started_at || ""));
        if (Number.isFinite(startedAt) && startedAt <= now - 10 * 60_000) {
          post.status = "failed";
          post.publish_uncertain = true;
          post.last_error = "stale_publishing_lease_requires_channel_check";
          delete post.scheduled_at;
          delete post.publishing_token;
          delete post.publishing_started_at;
          appendAudit(state, "scheduler", "scheduled_publish_stale_uncertain", key);
          notices.push({ kind: "uncertain", title: post.title || key, key });
          changed = true;
        }
        continue;
      }

      if (post.status !== "pending" || !post.scheduled_at) continue;

      const dueAt = Date.parse(String(post.scheduled_at));
      if (!Number.isFinite(dueAt)) {
        post.status = "failed";
        post.last_error = "invalid_schedule";
        delete post.scheduled_at;
        appendAudit(state, "scheduler", "schedule_invalid", key);
        notices.push({ kind: "invalid", title: post.title || key, key });
        changed = true;
        continue;
      }
      if (dueAt > now) continue;

      const missing = missingPostFields(post);
      const channel = targetChannel(post);
      if (missing.length || !channel) {
        post.status = "failed";
        post.last_error = missing.length
          ? "scheduled_post_missing_fields:" + missing.join(",")
          : "scheduled_post_channel_not_configured";
        delete post.scheduled_at;
        appendAudit(state, "scheduler", "scheduled_publish_failed", key, post.last_error);
        notices.push({ kind: "incomplete", title: post.title || key, key });
        changed = true;
        continue;
      }

      const token = crypto.randomUUID();
      post.status = "publishing";
      post.publishing_token = token;
      post.publishing_started_at = new Date(now).toISOString();
      post.publish_attempted_at = new Date(now).toISOString();
      post.updated_at = now;
      jobs.push({ key, token, post: { ...post }, photo: post.image_file_id || post.image_url, channel });
      changed = true;
    }

    return { changed, result: { paused: false, jobs, notices } };
  }, "chore: claim due scheduled Telegram posts");

  if (reservation?.paused) {
    console.log("Scheduled publishing skipped: bot is paused.");
    return { paused: true, published: 0, failed: 0 };
  }

  const notifyAdmins = async (message) => {
    const snapshot = await readReviewState(env);
    for (const recipient of adminRecipients(snapshot.state)) {
      try {
        await telegram(env, "sendMessage", { chat_id: recipient, text: message });
      } catch (error) {
        console.warn("Scheduled publishing admin notice failed:", error?.message || String(error));
      }
    }
  };

  let published = 0;
  let failed = 0;

  for (const notice of reservation?.notices || []) {
    failed += 1;
    const message = notice.kind === "uncertain"
      ? "⚠️ تعذّر تأكيد نتيجة نشر «" + notice.title + "». افحص القناة أولاً قبل إعادة المحاولة لتجنب التكرار."
      : notice.kind === "invalid"
        ? "⚠️ موعد نشر «" + notice.title + "» غير صالح. أُوقف النشر التلقائي لهذا المنشور؛ راجعه من السجل."
        : "⚠️ تعذّر نشر «" + notice.title + "» في موعده. راجع بيانات المنشور والقناة المختارة.";
    await notifyAdmins(message);
  }

  for (const job of reservation?.jobs || []) {
    try {
      const sent = await telegram(env, "sendPhoto", {
        chat_id: job.channel,
        photo: job.photo,
        caption: formatApprovedPost(job.post),
      });

      const saved = await mutateReviewState(env, (state) => {
        const current = state.pending?.[job.key];
        if (!current || current.status !== "publishing" || current.publishing_token !== job.token) {
          return { changed: false, result: false };
        }
        current.status = "published";
        current.published_at = new Date().toISOString();
        current.published_channel = job.channel;
        if (sent?.message_id) current.telegram_message_id = Number(sent.message_id);
        delete current.scheduled_at;
        delete current.publishing_token;
        delete current.publishing_started_at;
        delete current.publish_uncertain;
        delete current.last_error;
        if (current.post_id) {
          state.seen = Array.isArray(state.seen) ? state.seen : [];
          if (!state.seen.includes(current.post_id)) state.seen.push(current.post_id);
        }
        appendAudit(state, "scheduler", "scheduled_post_published", job.key, job.channel);
        return { changed: true, result: true };
      }, "chore: mark scheduled Telegram post published");

      if (saved) {
        published += 1;
        await notifyAdmins("✅ نُشر المنشور المجدول «" + job.post.title + "» بنجاح في " + job.channel + ".");
      } else {
        console.warn("Scheduled post was sent but its publishing reservation changed:", job.key);
      }
    } catch (error) {
      failed += 1;
      const detail = String(error?.message || error).slice(0, 400);
      try {
        await mutateReviewState(env, (state) => {
          const current = state.pending?.[job.key];
          if (!current || current.status !== "publishing" || current.publishing_token !== job.token) {
            return { changed: false, result: false };
          }
          current.status = "failed";
          current.publish_uncertain = true;
          current.publish_attempted_at = new Date().toISOString();
          current.last_error = detail;
          delete current.scheduled_at;
          delete current.publishing_token;
          delete current.publishing_started_at;
          appendAudit(state, "scheduler", "scheduled_publish_result_uncertain", job.key, detail);
          return { changed: true, result: true };
        }, "chore: flag uncertain scheduled Telegram publish");
      } catch (saveError) {
        console.error("Could not save uncertain scheduled publish state:", saveError?.message || String(saveError));
      }
      await notifyAdmins("⚠️ لم أتمكن من تأكيد نتيجة نشر «" + job.post.title + "». افحص القناة أولاً قبل إعادة المحاولة لتجنب تكرار المنشور.");
      console.error("Scheduled Telegram publish failed:", job.key, detail);
    }
  }

  if ((reservation?.jobs || []).length || (reservation?.notices || []).length) {
    console.log("Scheduled publishing cycle:", JSON.stringify({
      claimed: reservation.jobs.length,
      published,
      failed,
    }));
  }
  return { paused: false, claimed: reservation?.jobs?.length || 0, published, failed };
}

async function sendOrEditTrackedMessage(env, chatId, message, replyMarkup, stateField, commitMessage, knownSnapshot = null) {
  const chatKey = String(chatId);
  // Reuse the caller's state snapshot when it has already loaded one. This
  // avoids a second sequential GitHub Contents API read for a single reply.
  // Fail closed when no usable snapshot is available; untracked duplicate
  // messages are worse than asking Telegram to retry the operation.
  const snapshot = knownSnapshot || await readReviewState(env);
  const previousMessageId = Number(snapshot.state?.[stateField]?.[chatKey] || 0);
  // Keep the actual /start message that owns the persistent reply keyboard.
  // Editing/deleting it during normal navigation caused Telegram clients to
  // hide the bottom menu. Temporary replies must use a separate message.
  const homeKeyboardMessageId = Number(snapshot.state?.home_keyboard_messages?.[chatKey] || 0);
  const previousIsHomeKeyboard = previousMessageId > 0 && previousMessageId === homeKeyboardMessageId;

  if (previousMessageId > 0 && !previousIsHomeKeyboard && (!replyMarkup || Array.isArray(replyMarkup.inline_keyboard))) {
    try {
      await telegram(env, "editMessageText", {
        chat_id: chatId,
        message_id: previousMessageId,
        text: String(message || "").slice(0, 4096),
        reply_markup: replyMarkup || { inline_keyboard: [] },
      });
      return { message_id: previousMessageId, reused: true };
    } catch (error) {
      const detail = String(error?.message || error).toLowerCase();
      if (detail.includes("message is not modified")) {
        return { message_id: previousMessageId, reused: true };
      }
      if (!isReplaceableTelegramMessageError(error)) throw error;
    }
  }

  const sent = await telegram(env, "sendMessage", {
    chat_id: chatId,
    text: String(message || "").slice(0, 4096),
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  });
  let trackedPreviousId = previousMessageId;
  let trackedPreviousHomeId = 0;
  let trackingSaved = false;
  const sendsReplyKeyboard = Array.isArray(replyMarkup?.keyboard);
  try {
    const tracked = await mutateReviewState(env, (state) => {
      state[stateField] = state[stateField] && typeof state[stateField] === "object"
        ? state[stateField] : {};
      const previous = Number(state[stateField][chatKey] || 0);
      state[stateField][chatKey] = Number(sent.message_id);
      if (sendsReplyKeyboard) {
        state.home_keyboard_messages = state.home_keyboard_messages &&
          typeof state.home_keyboard_messages === "object" ? state.home_keyboard_messages : {};
        trackedPreviousHomeId = Number(state.home_keyboard_messages[chatKey] || 0);
        state.home_keyboard_messages[chatKey] = Number(sent.message_id);
      }
      return { changed: previous !== Number(sent.message_id) || sendsReplyKeyboard, result: previous };
    }, commitMessage);
    trackedPreviousId = tracked;
    trackingSaved = true;
  } catch (error) {
    console.error("Tracked Telegram message save failed:", error?.message || String(error));
  }
  const obsoleteIds = [...new Set([
    trackedPreviousId,
    trackedPreviousHomeId,
  ].filter((id) => Number.isInteger(id) && id > 0 &&
    id !== Number(sent.message_id) &&
    (id !== homeKeyboardMessageId || (sendsReplyKeyboard && trackingSaved))))];
  if (obsoleteIds.length) {
    await deleteTelegramMessages(env, obsoleteIds.map((message_id) => ({ chat_id: chatId, message_id })));
  }
  return sent;
}

async function ownerMessage(env, chatId, message, replyMarkup) {
  let effectiveMarkup = replyMarkup;
  let keyboardSnapshot = null;
  const userId = String(chatId);
  try {
    keyboardSnapshot = await readReviewState(env);
    // Reattach the persistent home keyboard to every fresh admin reply.
    // Telegram may hide the reply keyboard when its associated bot message is
    // replaced/cleaned, so a one-time version flag is not reliable.
    if (!effectiveMarkup) {
      const admins = Array.isArray(keyboardSnapshot.state.admins)
        ? keyboardSnapshot.state.admins.map(String) : [];
      const isOwner = userId === String(keyboardSnapshot.state.owner_id || "");
      effectiveMarkup = mainReplyKeyboard(isOwner || admins.includes(userId), isOwner);
    }
  } catch (error) {
    console.warn("Could not inspect Telegram home keyboard state:", error?.message || String(error));
  }

  const sent = await sendOrEditTrackedMessage(
    env, chatId, message, effectiveMarkup,
    "last_bot_reply_messages",
    "chore: track latest temporary Telegram reply",
    keyboardSnapshot,
  );

  // The persistent reply keyboard is a Telegram UI property, not application
  // state. Rewriting reply_keyboard_version on every response created an
  // unnecessary GitHub commit for every button/message and amplified write
  // contention across concurrent webhook updates. Do not persist it here.
  return sent;
}

// Track only navigation and control messages; previews and editing prompts use their own tracking.
async function sendAdminPanelMessage(env, chatId, message, replyMarkup, knownState = null, reuseQueueMessage = false) {
  const chatKey = String(chatId);
  let state = knownState;
  if (!state) {
    try {
      state = (await readReviewState(env)).state;
    } catch (error) {
      console.warn("Could not load prior admin panel pointers:", error?.message || String(error));
      state = null;
    }
  }

  const staleNavigationIds = [...new Set([
    Number(state?.queue_messages?.[chatKey] || 0),
    ...(Array.isArray(state?.admin_panel_messages?.[chatKey])
      ? state.admin_panel_messages[chatKey].map(Number) : []),
    Number(state?.notification_messages?.[chatKey] || 0),
    // Temporary bot replies (help, confirmations and prompts) are replaced
    // by the new navigation screen so the private chat stays uncluttered.
    Number(state?.last_bot_reply_messages?.[chatKey] || 0),
  ].filter((id) => Number.isInteger(id) && id > 0 &&
    id !== Number(state?.home_keyboard_messages?.[chatKey] || 0)))];
  // Queue navigation may edit the current live surface in place. Other
  // navigation entry points always send a fresh message, then remove stale
  // navigation surfaces after the replacement has been safely tracked.
  const candidates = reuseQueueMessage ? staleNavigationIds : [];
  const payload = {
    chat_id: chatId,
    text: String(message || "").slice(0, 4096),
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  };

  // Reuse the currently visible navigation message whenever Telegram still
  // allows editing it. This avoids duplicate queue/admin windows on every tap.
  let sent = null;
  let reusedId = 0;
  for (const candidate of candidates) {
    try {
      await telegram(env, "editMessageText", { ...payload, message_id: candidate });
      sent = { message_id: candidate, reused: true };
      reusedId = candidate;
      break;
    } catch (error) {
      const detail = String(error?.message || error).toLowerCase();
      if (detail.includes("message is not modified")) {
        sent = { message_id: candidate, reused: true };
        reusedId = candidate;
        break;
      }
      // Stale/deleted pointers are expected after manual chat cleanup. Try the
      // next tracked surface, then fall back to a fresh message if none work.
      if (!isReplaceableTelegramMessageError(error)) {
        console.warn("Could not reuse Telegram navigation message:", candidate, error?.message || String(error));
      }
    }
  }

  if (!sent) {
    sent = await telegram(env, "sendMessage", payload);
  }

  let tracked = false;
  try {
    await mutateReviewState(env, (current) => {
      current.admin_panel_messages = current.admin_panel_messages || {};
      current.queue_messages = current.queue_messages || {};
      current.notification_messages = current.notification_messages || {};
      current.last_bot_reply_messages = current.last_bot_reply_messages || {};
      current.admin_panel_messages[chatKey] = [Number(sent.message_id)];
      if (reusedId && Number(current.queue_messages[chatKey] || 0) === reusedId) {
        // Keep the queue pointer: the same message is still the live queue.
      } else if (!reusedId || Number(current.queue_messages[chatKey] || 0) !== Number(sent.message_id)) {
        delete current.queue_messages[chatKey];
      }
      delete current.notification_messages[chatKey];
      delete current.last_bot_reply_messages[chatKey];
      return { changed: true, result: true };
    }, "chore: track Telegram admin navigation message");
    tracked = true;
  } catch (error) {
    console.error("Admin panel was delivered but its GitHub pointer could not be saved:", error?.message || String(error));
  }

  if (tracked) {
    await deleteTelegramMessages(env, staleNavigationIds
      .filter((messageId) => messageId !== Number(sent.message_id))
      .map((message_id) => ({ chat_id: chatId, message_id })));
  }
  return sent;
}

async function clearAdminPanelMessages(env, chatId) {
  const ids = await mutateReviewState(env, (state) => {
    state.admin_panel_messages = state.admin_panel_messages || {};
    const saved = Array.isArray(state.admin_panel_messages[String(chatId)])
      ? state.admin_panel_messages[String(chatId)] : [];
    const queueId = Number(state.queue_messages?.[String(chatId)] || 0);
    const notificationId = Number(state.notification_messages?.[String(chatId)] || 0);
    delete state.admin_panel_messages[String(chatId)];
    state.queue_messages = state.queue_messages || {};
    const hadQueue = Object.prototype.hasOwnProperty.call(state.queue_messages, String(chatId));
    delete state.queue_messages[String(chatId)];
    state.notification_messages = state.notification_messages || {};
    const hadNotification = Object.prototype.hasOwnProperty.call(state.notification_messages, String(chatId));
    delete state.notification_messages[String(chatId)];
    const ids = [...new Set([
      ...saved.map(Number).filter((id) => Number.isInteger(id) && id > 0),
      ...(Number.isInteger(queueId) && queueId > 0 ? [queueId] : []),
      ...(Number.isInteger(notificationId) && notificationId > 0 ? [notificationId] : []),
    ])];
    return { changed: saved.length > 0 || hadQueue || hadNotification, result: ids };
  });
  // Telegram permits deleting bot messages in private chats only within its
  // deletion window. Ignore already-expired or already-removed messages.
  await deleteTelegramMessages(env, (ids || []).map((message_id) => ({ chat_id: chatId, message_id })));
}

function appendAudit(state, actor, action, target, details = "") {
  const log = Array.isArray(state.audit_log) ? state.audit_log : [];
  const actorId = String(actor);
  const knownUser = Object.values(state.known_users || {}).find((user) => String(user?.id || "") === actorId);
  log.push({
    actor: actorId,
    actor_name: String(knownUser?.username || knownUser?.first_name || ""),
    action,
    target: String(target || ""),
    details: String(details || "").slice(0, 240),
    timestamp: Date.now(),
  });
  state.audit_log = log.slice(-200);
}

function editFieldsKeyboard(key, post = {}) {
  const isTheme = post?.content_type === "theme";
  const fields = isTheme ? [
    ["📝 اسم الثيم", "title"], ["🎮 النسخة", "platform"],
    ["📦 الصيغة", "format"], ["💾 الحجم", "size"],
    ["🔐 كلمة السر", "password"],
  ] : [
    ["📝 الاسم", "title"], ["🔢 النسخة", "version"],
    ["📦 الصيغة", "format"], ["🎮 المنصة", "platform"],
    ["💾 الحجم", "size"], ["🔐 كلمة السر", "password"],
    ["🌐 اللغة", "language"], ["©️ الحقوق", "rights"],
  ];
  const rows = [];
  for (let index = 0; index < fields.length; index += 2) {
    rows.push(fields.slice(index, index + 2).map(([label, field]) => {
      const current = String(post[field] ?? "").trim();
      const preview = current ? current.slice(0, 18) : "غير محدد";
      return { text: `${label}: ${preview}`, callback_data: `setfield:${key}:${field}` };
    }));
  }
  rows.push(isTheme
    ? [{ text: "🖼 الصورة", callback_data: `image:${key}` }]
    : [
        { text: `📢 القناة: ${post.selected_channel || post.platform || "تلقائي"}`, callback_data: `channel:${key}` },
        { text: "🖼 الصورة", callback_data: `image:${key}` },
      ]);
  rows.push([{ text: "✔️ إنهاء التعديل", callback_data: `editcancel:${key}` }]);
  return { inline_keyboard: rows };
}

function reviewDetailsText(post, expanded = false) {
  const statusLabel = { pending: "بانتظار المراجعة", publishing: "قيد النشر", published: "تم النشر", rejected: "مرفوض", failed: "فشل النشر", ignored: "تم التجاهل" }[post.status] || post.status || "غير معروف";
  const platform = { PS2: "Playstation 2", PS3: "Playstation 3", PS4: "Playstation 4", PS5: "Playstation 5" }[String(post.platform || "").toUpperCase()] || "غير محددة";
  const channel = targetChannel(post) || "غير محددة";
  const isTheme = post?.content_type === "theme";
  const lines = ["📄 " + String(post.title || "بلا عنوان").slice(0, 180), "الحالة: " + statusLabel,
    (isTheme ? "🎨 نوع المنشور: Themes\n🎮 النسخة: " : "🎮 النظام: ") + platform,
    "📢 القناة: " + (isTheme ? channel : (post.selected_channel || post.platform || "غير محددة") + " — " + channel)];
  if (String(post.platform || "").toUpperCase() === "PS3" && post.is_arabic_ps3 === true) lines.push("🌐 تصنيف المحتوى: PS3 معربة");
  const fieldLabels = isTheme
    ? { title: "اسم الثيم", platform: "النسخة (Playstation 3 / Playstation 4)", format: "الصيغة", size: "الحجم", password: "كلمة السر", article_url: "رابط المقال", image_url: "صورة الثيم" }
    : { title: "اسم اللعبة", version: "رقم النسخة", format: "الصيغة", platform: "منصة مدعومة (PS3 / PS4 / PS5)", size: "الحجم", password: "كلمة السر", article_url: "رابط المقال", image_url: "صورة الغلاف" };
  const missing = missingPostFields(post);
  if (missing.length) lines.push("⚠️ يحتاج استكمال: " + missing.map((field) => fieldLabels[field] || field).join("، "));
  if (!expanded) { lines.push("", "اضغط «المزيد من التفاصيل» لعرض بقية بيانات المنشور."); return lines.join("\n"); }
  const username = String(post.published_channel || "").replace(/^@/, "");
  const publishedUrl = username && post.telegram_message_id ? "https://t.me/" + username + "/" + post.telegram_message_id : "";
  const scheduledLabel = post.scheduled_at ? new Intl.DateTimeFormat("ar-MA", { timeZone: "Africa/Casablanca", dateStyle: "medium", timeStyle: "short" }).format(new Date(post.scheduled_at)) + " (توقيت المغرب)" : "";
  const optional = (isTheme ? [["النسخة",platform],["الصيغة",post.format],["الحجم",post.size],["كلمة السر",post.password]] : [["النسخة",post.version],["الصيغة",post.format],["الحجم",post.size],["اللغة",post.language],["الحقوق",post.rights],["كلمة السر",post.password]])
    .concat([["موعد النشر",scheduledLabel || post.schedule_at],["تاريخ النشر",post.published_at ? new Date(post.published_at).toISOString() : ""],["معرّف رسالة القناة",post.telegram_message_id],["رابط منشور Telegram",publishedUrl],["رابط المقال",post.article_url]]);
  for (const [label,value] of optional) if (value !== undefined && value !== null && String(value).trim()) lines.push(label + ": " + String(value).slice(0,1000));
  return lines.join("\n").slice(0,3900);
}

function reviewDetailsKeyboard(key, expanded = false) {
  return { inline_keyboard: [[{ text: expanded ? "إخفاء التفاصيل ▲" : "المزيد من التفاصيل ▼", callback_data: (expanded ? "detailsless:" : "detailsmore:") + key }]] };
}
function reviewKeyboard(key, post) {
  const ready = missingPostFields(post).length === 0 &&
    ["PS3", "PS4", "PS5"].includes(String(post.platform || "").toUpperCase());
  const rows = [];
  if (ready) rows.push([{ text: "✅ موافقة ونشر", callback_data: `approve:${key}` }]);
  // Keep the review card focused: cover and channel changes are available
  // together with the other fields inside the edit panel.
  rows.push([{ text: "✏️ تعديل البيانات والصورة والقناة", callback_data: `edit:${key}` }]);
  if (ready) {
    rows.push([{ text: post.scheduled_at ? "🗓 تغيير موعد النشر" : "🗓 جدولة النشر", callback_data: `schedule:${key}` }]);
    if (post.scheduled_at) rows.push([{ text: "↩️ إلغاء الجدولة", callback_data: `unschedule:${key}` }]);
  }
  rows.push([{ text: "❌ رفض المنشور", callback_data: `rejectconfirm:${key}` }]);
  return { inline_keyboard: rows };
}


function adminPanelKeyboard(state = null, isOwner = false) {
  // Keep the control surface compact and group related actions consistently.
  // The pending queue remains available from the persistent home keyboard.
  return { inline_keyboard: [
    [{ text: "الإحصائيات", callback_data: "panel:stats" }, { text: "سجل المنشورات", callback_data: "panel:history" }],
    [{ text: "نشاط المشرفين", callback_data: "panel:audit" }],
    ...(isOwner ? [
      [{ text: "قائمة المشرفين", callback_data: "cmdmenu:admins" }],
      [{ text: "إضافة مشرف", callback_data: "cmdmenu:addadmin" }, { text: "حذف مشرف", callback_data: "cmdmenu:removeadmin" }],
      [{ text: state?.bot_enabled === false ? "تشغيل البوت" : "إيقاف البوت", callback_data: state?.bot_enabled === false ? "system:resume" : "system:pause" }, { text: "إعادة تشغيل", callback_data: "system:restart" }],
    ] : []),
  ] };
}

function postCounts(state) {
  const posts = Object.values(state.pending || {});
  return Object.fromEntries(["pending", "publishing", "published", "rejected", "failed", "ignored"]
    .map((status) => [status, posts.filter((post) => post.status === status).length]));
}

function panelSummary(state) {
  const c = postCounts(state);
  return "MARCO RX6 | لوحة التحكم\n" +
    "━━━━━━━━━━━━━━━━\n" +
    `قيد المراجعة: ${c.pending}\nقيد النشر: ${c.publishing}\n\n` +
    `منشورة: ${c.published}   •   مرفوضة: ${c.rejected}\nتحتاج مراجعة: ${c.failed}`;
}

function reviewNavigationRow(state, currentKey) {
  const keys = Object.entries(state.pending || {})
    .filter(([, post]) => post.status === "pending")
    .map(([key]) => key);
  const index = keys.indexOf(String(currentKey));
  if (index < 0 || keys.length < 2) return [];
  const row = [];
  if (index > 0) row.push({ text: "⬅️ السابق", callback_data: `reviewprev:${currentKey}` });
  if (index < keys.length - 1) row.push({ text: "التالي ➡️", callback_data: `reviewnext:${currentKey}` });
  return row;
}

function postListKeyboard(posts, action = "view", context = "") {
  const rows = posts.map((post) => {
    const scheduled = post.scheduled_at ? new Intl.DateTimeFormat("en-GB", {
      timeZone: "Africa/Casablanca", day: "2-digit", month: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).format(new Date(post.scheduled_at)) : "";
    const marker = post.content_type === "theme" ? "🎨" : scheduled ? "🗓" : post.status === "pending" ? "🟡" : post.status === "failed" ? "⚠️" : "📄";
    const title = String(post.title || "منشور بلا عنوان").slice(0, scheduled ? 25 : forty());
    return [{
      text: `${marker} ${title}${scheduled ? " · " + scheduled : ""}`,
      callback_data: `${action}:${post.key}${context ? ":" + context : ""}`,
    }];
  });
  rows.push([{ text: "⬅️ مركز الإدارة", callback_data: "panel:home" }]);
  return { inline_keyboard: rows };
}

function queueView(state, filter = "all", page = 0, sort = "newest") {
  const pending = Object.values(state.pending || {}).filter((post) => post.status === "pending");
  const filtered = pending.filter((post) => {
    if (filter === "themes") return post.content_type === "theme";
    if (filter === "scheduled") return Boolean(post.scheduled_at);
    if (["PS3", "PS4", "PS5"].includes(filter)) return String(post.platform || "").toUpperCase() === filter;
    return true;
  });
  const timestamp = (post) => {
    const value = post.created_at || post.published_at || post.updated_at || post.timestamp || 0;
    const parsed = typeof value === "number" ? value : Date.parse(value);
    return Number.isFinite(parsed) ? parsed : 0;
  };
  filtered.sort((a, b) => sort === "oldest" ? timestamp(a) - timestamp(b) : timestamp(b) - timestamp(a));
  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(Math.max(0, Number(page) || 0), pageCount - 1);
  const posts = filtered.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
  const labels = { all: "كل المنشورات", themes: "Themes", PS3: "PlayStation 3", PS4: "PlayStation 4", PS5: "PlayStation 5", scheduled: "المنشورات المجدولة" };
  const counts = {
    all: pending.length,
    themes: pending.filter((post) => post.content_type === "theme").length,
    PS3: pending.filter((post) => String(post.platform || "").toUpperCase() === "PS3").length,
    PS4: pending.filter((post) => String(post.platform || "").toUpperCase() === "PS4").length,
    PS5: pending.filter((post) => String(post.platform || "").toUpperCase() === "PS5").length,
    scheduled: pending.filter((post) => Boolean(post.scheduled_at)).length,
  };
  const filters = [["all", "الكل"], ["themes", "🎨 THEMES"], ["PS3", "PS3"], ["PS4", "PS4"], ["PS5", "PS5"], ["scheduled", "🗓 المجدولة"]];
  const keyboard = postListKeyboard(posts);
  const back = keyboard.inline_keyboard.pop();
  for (let i = 0; i < filters.length; i += 2) {
    keyboard.inline_keyboard.push(filters.slice(i, i + 2).map(([value, label]) => ({
      text: (filter === value ? "• " : "") + label + ` (${counts[value]})`,
      callback_data: `panel:queue:${value}`,
    })));
  }
  keyboard.inline_keyboard.push([{ text: sort === "oldest" ? "↕️ الأقدم أولاً" : "↕️ الأحدث أولاً", callback_data: `panel:queuesort:${sort === "oldest" ? "newest" : "oldest"}` }]);
  if (pageCount > 1) {
    const navigation = [];
    if (currentPage > 0) navigation.push({ text: "➡️ السابق", callback_data: `panel:queuepage:${currentPage - 1}` });
    navigation.push({ text: `صفحة ${currentPage + 1}/${pageCount}`, callback_data: `panel:queuepage:${currentPage}` });
    if (currentPage < pageCount - 1) navigation.push({ text: "التالي ⬅️", callback_data: `panel:queuepage:${currentPage + 1}` });
    keyboard.inline_keyboard.push(navigation);
  }
  keyboard.inline_keyboard.push(back);
  return {
    text: posts.length
      ? `📥 المنشورات المنتظرة — ${labels[filter] || labels.all} (صفحة ${currentPage + 1} من ${pageCount}):`
      : `📥 المنشورات المنتظرة — ${labels[filter] || labels.all}\nلا توجد منشورات في هذا القسم حالياً.`,
    keyboard,
  };
}

function historyListKeyboard(posts, filter = "all", page = 0, hasOlder = false) {
  const context = `${filter}-page-${page}`;
  const keyboard = postListKeyboard(posts, "view", context);
  const filters = [
    ["all", "الكل"], ["published", "المنشورة"],
    ["rejected", "المرفوضة"], ["failed", "الفاشلة"], ["ignored", "المتجاهلة"],
  ];
  const rows = filters.map(([value, label]) => ({
    text: (filter === value ? "• " : "") + label,
    callback_data: `panel:history:${value}`,
  }));
  const back = keyboard.inline_keyboard.pop();
  for (let i = 0; i < rows.length; i += 2) keyboard.inline_keyboard.push(rows.slice(i, i + 2));
  if (page > 0 || hasOlder) {
    const navigation = [];
    if (page > 0) navigation.push({ text: "➡️ الأحدث", callback_data: `panel:history:${filter}-page-${page - 1}` });
    if (hasOlder) navigation.push({ text: "⬅️ الأقدم", callback_data: `panel:history:${filter}-page-${page + 1}` });
    keyboard.inline_keyboard.push(navigation);
  }
  keyboard.inline_keyboard.push(back);
  return keyboard;
}
function historyPanelView(state, filter = "all", page = 0) {
  const validFilters = ["all", "published", "rejected", "failed", "ignored"];
  if (!validFilters.includes(filter)) filter = "all";
  const allHistory = Object.values(state.pending || {}).filter((post) => ["published", "rejected", "failed", "ignored"].includes(post.status));
  const filteredHistory = filter === "all" ? allHistory : allHistory.filter((post) => post.status === filter);
  const pageCount = Math.max(1, Math.ceil(filteredHistory.length / 10));
  const currentPage = Math.min(Math.max(0, Number(page) || 0), pageCount - 1);
  const end = Math.max(0, filteredHistory.length - currentPage * 10);
  const start = Math.max(0, end - 10);
  const posts = filteredHistory.slice(start, end).reverse();
  const hasOlder = start > 0;
  const filterLabels = { all: "كل الحالات", published: "المنشورة", rejected: "المرفوضة", failed: "الفاشلة", ignored: "المتجاهلة" };
  const heading = "🗂 سجل المنشورات — " + filterLabels[filter] + " (" + filteredHistory.length + ")\nالصفحة " + (currentPage + 1);
  return { text: heading + (posts.length ? "\nاختر منشوراً لعرض التفاصيل:" : "\nلا توجد منشورات بهذه الحالة."), keyboard: historyListKeyboard(posts, filter, currentPage, hasOlder), filter, page: currentPage };
}

function forty() { return 38; }

async function showPanel(env, chatId, state) {
  const isOwner = String(state.owner_id || "") === String(chatId);
  const status = state.bot_enabled === false ? "⏸ البوت متوقف مؤقتاً" : "🟢 البوت يعمل";
  await sendAdminPanelMessage(
    env, chatId,
    panelSummary(state) + `\n\nحالة التشغيل: ${status}`,
    adminPanelKeyboard(state, isOwner),
    state,
  );
}

function isReplaceableTelegramMessageError(error) {
  const detail = String(error?.message || error).toLowerCase();
  return detail.includes("message to edit not found") ||
    detail.includes("message can't be edited") ||
    detail.includes("message_id_invalid") ||
    detail.includes("there is no text in the message") ||
    detail.includes("message can't be deleted") ||
    detail.includes("message to delete not found");
}

async function deleteTelegramMessages(env, targets) {
  const unique = new Map();
  for (const item of Array.isArray(targets) ? targets : []) {
    const chatId = item?.chat_id;
    const messageId = Number(item?.message_id);
    if (!chatId || !Number.isInteger(messageId) || messageId <= 0) continue;
    unique.set(`${String(chatId)}:${messageId}`, { chat_id: chatId, message_id: messageId });
  }
  const results = [];
  for (const target of unique.values()) {
    try {
      await telegram(env, "deleteMessage", target);
      results.push({ ...target, deleted: true });
    } catch (error) {
      results.push({ ...target, deleted: false });
      // Telegram may already have removed the message or the deletion window may have expired.
      console.warn("Telegram message cleanup skipped:", target.message_id, error?.message || String(error));
    }
  }
  return results;
}

async function rememberReplacementAdminMessage(env, chatId, previousMessageId, nextMessageId) {
  const chatKey = String(chatId);
  const previousId = Number(previousMessageId || 0);
  const nextId = Number(nextMessageId || 0);
  if (!Number.isInteger(nextId) || nextId <= 0) return false;
  try {
    await mutateReviewState(env, (state) => {
      state.admin_panel_messages = state.admin_panel_messages && typeof state.admin_panel_messages === "object"
        ? state.admin_panel_messages : {};
      state.admin_panel_messages[chatKey] = [nextId];
      state.queue_messages = state.queue_messages && typeof state.queue_messages === "object"
        ? state.queue_messages : {};
      state.notification_messages = state.notification_messages && typeof state.notification_messages === "object"
        ? state.notification_messages : {};
      if (previousId > 0 && Number(state.queue_messages[chatKey] || 0) === previousId) {
        state.queue_messages[chatKey] = nextId;
      }
      if (previousId > 0 && Number(state.notification_messages[chatKey] || 0) === previousId) {
        state.notification_messages[chatKey] = nextId;
      }
      return { changed: true, result: true };
    }, "fix: recover deleted Telegram admin navigation message");
    return true;
  } catch (error) {
    console.error("Could not track replacement Telegram admin message:", error?.message || String(error));
    return false;
  }
}

async function editAdminPanelMessage(env, chatId, messageId, message, replyMarkup) {
  const previousId = Number(messageId || 0);
  const payload = {
    chat_id: chatId,
    text: String(message || "").slice(0, 4096),
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  };
  if (previousId > 0) {
    try {
      return await telegram(env, "editMessageText", { ...payload, message_id: previousId });
    } catch (error) {
      const detail = String(error?.message || error).toLowerCase();
      // An unchanged message is already the desired live navigation surface.
      if (detail.includes("message is not modified")) return { message_id: previousId, reused: true };
      if (!isReplaceableTelegramMessageError(error)) throw error;
    }
  }

  // A deleted, expired, or non-editable panel must never leave the admin without
  // navigation. Create a replacement and immediately repair every state pointer
  // that referred to the old panel/queue/notification message.
  const sent = await telegram(env, "sendMessage", payload);
  await rememberReplacementAdminMessage(env, chatId, previousId, sent.message_id);
  if (previousId > 0) {
    await deleteTelegramMessages(env, [{ chat_id: chatId, message_id: previousId }]);
  }
  return { ...sent, replaced: true };
}

async function editReviewMessage(env, chatId, message, text, replyMarkup) {
  // Review previews are photo messages; Telegram requires editMessageCaption
  // rather than editMessageText for their confirmation prompts.
  if (Array.isArray(message?.photo) && message.photo.length > 0) {
    const caption = String(text || "").slice(0, 1024);
    return telegram(env, "editMessageCaption", {
      chat_id: chatId,
      message_id: Number(message.message_id),
      caption,
      ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
    });
  }
  return editAdminPanelMessage(env, chatId, message?.message_id, text, replyMarkup);
}

async function removeProcessedReviewMessages(env, post, fallbackChatId, fallbackMessageId) {
  const targets = Array.isArray(post?.review_messages) ? post.review_messages : [];
  const unique = new Map();
  for (const item of targets) {
    const chatId = item?.chat_id;
    const messageId = Number(item?.message_id);
    if (chatId && Number.isInteger(messageId) && messageId > 0) {
      unique.set(`${String(chatId)}:${messageId}`, { chat_id: chatId, message_id: messageId });
    }
  }
  // Older pending posts did not store all recipients; always clean the
  // message whose button was pressed as a backward-compatible fallback.
  if (fallbackChatId && Number(fallbackMessageId) > 0) {
    const messageId = Number(fallbackMessageId);
    unique.set(`${String(fallbackChatId)}:${messageId}`, {
      chat_id: fallbackChatId,
      message_id: messageId,
    });
  }
  await deleteTelegramMessages(env, [...unique.values()]);
}

const EDIT_SESSION_IDLE_TTL_MS = 24 * 60 * 60 * 1000;

function isEditSessionActive(mode, now = Date.now()) {
  if (!mode || typeof mode !== "object") return false;
  // Legacy sessions have no activity timestamp. Keep them active rather than
  // expiring a draft whose age cannot be established safely.
  const lastActivity = Number(mode.last_activity_at || mode.started_at || 0);
  if (!Number.isFinite(lastActivity) || lastActivity <= 0) return true;
  return now - lastActivity < EDIT_SESSION_IDLE_TTL_MS;
}

async function sendReviewNotification(env, chatId, message, replyMarkup) {
  // Never interrupt a live edit/schedule flow. An idle session older than the
  // safety window stops blocking notifications, but its draft remains intact.
  const snapshot = await readReviewState(env);
  const state = snapshot.state;
  const chatKey = String(chatId);
  if (isEditSessionActive(state.edit_mode?.[chatKey])) {
    return { deferred: true, reason: "admin_edit_in_progress" };
  }

  // If the queue is already open, refresh that same message after the poll
  // finishes instead of placing an alert between review cards.
  if (Number(state.queue_messages?.[chatKey] || 0) > 0) {
    return { deferred: true, reason: "queue_is_open" };
  }

  // If the admin center is open, update its existing surface in place while
  // preserving its inline controls. No additional Telegram message is created.
  const panelIds = Array.isArray(state.admin_panel_messages?.[chatKey])
    ? state.admin_panel_messages[chatKey] : [];
  const panelMessageId = Number(panelIds.at(-1) || 0);
  if (panelMessageId > 0) {
    const isOwner = String(state.owner_id || "") === chatKey;
    const status = state.bot_enabled === false ? "⏸ البوت متوقف مؤقتاً" : "🟢 البوت يعمل";
    await editAdminPanelMessage(
      env,
      chatId,
      panelMessageId,
      panelSummary(state) + `\n\nحالة التشغيل: ${status}\n\n📥 وصل منشور جديد؛ افتح قائمة الانتظار للمراجعة.`,
      adminPanelKeyboard(state, isOwner),
    );
    return { message_id: panelMessageId, reused: true, updated_panel: true };
  }

  // Outside active workflows keep one rolling notification per admin.
  return sendOrEditTrackedMessage(
    env, chatId, message, replyMarkup,
    "notification_messages",
    "chore: track latest Blogger notification",
  );
}

async function trackPostReviewMessages(env, postKey, messages) {
  const items = (Array.isArray(messages) ? messages : [])
    .filter((message) => message?.message_id && Number(message.message_id) > 0)
    .map((message) => ({
      chat_id: message.chat?.id ?? message.chat_id,
      message_id: Number(message.message_id),
      ...(message.kind ? { kind: String(message.kind) } : {}),
    }))
    .filter((item) => item.chat_id && Number.isInteger(item.message_id));
  if (!items.length) return false;
  return mutateReviewState(env, (state) => {
    const post = state.pending?.[postKey];
    if (!post) {
      return { changed: false, result: false };
    }
    post.review_messages = Array.isArray(post.review_messages) ? post.review_messages : [];
    let changed = false;
    for (const item of items) {
      if (!post.review_messages.some((saved) =>
        String(saved?.chat_id) === String(item.chat_id) &&
        Number(saved?.message_id) === item.message_id
      )) {
        post.review_messages.push(item);
        changed = true;
      }
    }
    post.review_messages = post.review_messages.slice(-80);
    return { changed, result: true };
  }, "chore: track Telegram review preview messages");
}

async function refreshPostReviewPreviews(env, postKey, suppliedState = null) {
  const state = suppliedState || (await readReviewState(env)).state;
  const post = state.pending?.[postKey];
  if (!post || !Array.isArray(post.review_messages) || !post.review_messages.length) return;
  const caption = formatApprovedPost(post);
  const keyboard = {
    inline_keyboard: [
      ...reviewKeyboard(postKey, post).inline_keyboard,
      reviewDetailsKeyboard(postKey).inline_keyboard[0],
    ],
  };
  for (const saved of post.review_messages) {
    const chatId = saved?.chat_id;
    const messageId = Number(saved?.message_id);
    if (!chatId || !Number.isInteger(messageId) || messageId <= 0) continue;
    let updated = false;
    try {
      await telegram(env, "editMessageCaption", {
        chat_id: chatId, message_id: messageId, caption: caption.slice(0, 1024),
        reply_markup: keyboard,
      });
      updated = true;
    } catch (captionError) {
      try {
        await telegram(env, "editMessageText", {
          chat_id: chatId, message_id: messageId, text: caption.slice(0, 4096),
          reply_markup: keyboard,
        });
        updated = true;
      } catch (textError) {
        const detail = String(textError?.message || textError).toLowerCase();
        if (!detail.includes("message is not modified")) {
          console.warn("Post review preview refresh failed:", postKey, chatId, messageId,
            textError?.message || String(textError), captionError?.message || String(captionError));
        }
      }
    }
    if (updated) continue;
  }
}

async function refreshAdminQueueMessages(env, suppliedState = null) {
  const state = suppliedState || (await readReviewState(env)).state;
  const queueMessages = state.queue_messages && typeof state.queue_messages === "object" ? state.queue_messages : {};
  const filters = state.queue_filters && typeof state.queue_filters === "object" ? state.queue_filters : {};
  const pages = state.queue_pages && typeof state.queue_pages === "object" ? state.queue_pages : {};
  const sorts = state.queue_sorts && typeof state.queue_sorts === "object" ? state.queue_sorts : {};
  for (const [chatId, rawMessageId] of Object.entries(queueMessages)) {
    const messageId = Number(rawMessageId);
    if (!Number.isInteger(messageId) || messageId <= 0) continue;
    const filter = ["all", "themes", "PS3", "PS4", "PS5", "scheduled"].includes(filters[String(chatId)]) ? filters[String(chatId)] : "all";
    const page = Math.max(0, Number(pages[String(chatId)] || 0));
    const sort = sorts[String(chatId)] === "oldest" ? "oldest" : "newest";
    const view = queueView(state, filter, page, sort);
    try {
      await editAdminPanelMessage(env, chatId, messageId, view.text, view.keyboard);
    } catch {
      // A deleted or expired queue message must not block post processing.
    }
  }
}

async function processReviewCallback(env, query) {
  const senderId = String(query.from?.id ?? "");
  const chat = query.message?.chat;
  // Review keyboards are only sent to the owner's private chat. Requiring the
  // callback sender to be that private chat owner prevents forwarded/group use.
  if (!senderId || chat?.type !== "private" || String(chat.id) !== senderId) {
    return;
  }
  const chatId = chat.id;
  const access = await readReviewState(env);
  const ownerId = String(access.state.owner_id || "");
  const admins = Array.isArray(access.state.admins) ? access.state.admins.map(String) : [];
  if (!ownerId || (senderId !== ownerId && !admins.includes(senderId))) {
    await ownerMessage(env, chatId, "⛔ ليس لديك صلاحية إدارة المنشورات. تواصل مع مالك البوت.");
    return;
  }
  const [action, key, selectedField] = String(query.data || "").split(":", 3);
  if (["setfield", "setchannel", "image", "editdone", "editcancel", "schedulecustom", "schedulein"].includes(action)) {
    await mutateReviewState(env, (state) => {
      const mode = state.edit_mode?.[senderId];
      if (!mode || mode.key !== key) return { changed: false, result: false };
      mode.last_activity_at = Date.now();
      return { changed: true, result: true };
    }, "chore: refresh Telegram edit session activity");
  }
  if (action === "deleteconfirm") {
    const post = access.state.pending?.[key];
    if (!post || !["pending", "failed"].includes(post.status)) {
      await ownerMessage(env, chatId, "هذا المنشور لم يعد متاحاً للحذف من قائمة الإدارة.");
      return;
    }
    await editReviewMessage(env, chatId, query.message,
      `⚠️ هل تريد حذف «${String(post.title || "بلا عنوان").slice(0,120)}» من قائمة الإدارة؟\nلن يتم حذف مقال Blogger أو أي منشور منشور في القنوات.`,
      { inline_keyboard: [
        [{ text: "نعم، احذف من قائمة الإدارة", callback_data: `delete:${key}` }],
        [{ text: "إلغاء والعودة", callback_data: `view:${key}` }],
      ] });
    return;
  }
  if (action === "rejectconfirm") {
    const post = access.state.pending?.[key];
    if (!post || post.status !== "pending") {
      await ownerMessage(env, chatId, "هذا المنشور لم يعد بانتظار المراجعة.");
      return;
    }
    await editReviewMessage(env, chatId, query.message,
      `⚠️ هل تريد رفض المنشور «${String(post.title || "بلا عنوان").slice(0,120)}»؟\nلن يتم نشره بعد الرفض.`,
      { inline_keyboard: [
        [{ text: "نعم، رفض المنشور", callback_data: `reject:${key}` }],
        [{ text: "إلغاء والعودة للمنشور", callback_data: `view:${key}` }],
      ] });
    return;
  }
  if (action === "system") {
    if (senderId !== ownerId) {
      await ownerMessage(env, chatId, "⛔ التحكم في تشغيل البوت متاح للمالك فقط.");
      return;
    }
    if (key === "pause" || key === "resume" || key === "restart") {
      const enabled = key !== "pause";
      await mutateReviewState(env, (state) => {
        state.bot_enabled = enabled;
        appendAudit(state, senderId, key === "pause" ? "bot_paused" : key === "resume" ? "bot_resumed" : "bot_restarted", "system");
        return { changed: true, result: true };
      });
      if (key === "pause") {
        await ownerMessage(env, chatId, "⏸ تم إيقاف معالجة البوت مؤقتاً. ستظل لوحة التحكم متاحة لك، ولن تُعالج رسائل أو مراجعات جديدة حتى تستأنف التشغيل.");
        return;
      }
      if (key === "restart") {
        try {
          await startTelegramBloggerPoller(env);
          await ownerMessage(env, chatId, "🔄 تمت إعادة تشغيل مراقبة Blogger. سيبقى النشر المجدول منفصلاً ويعمل عبر Cloudflare عند حلول الموعد.");
        } catch (error) {
          console.error("Cloudflare restart cycle failed:", error?.message || String(error));
          await ownerMessage(env, chatId, "تم تفعيل البوت، لكن تعذر إعادة تشغيل مراقبة Blogger. ستُعاد المحاولة في دورة التشغيل التالية.");
        }
        return;
      }
      await ownerMessage(env, chatId, "▶️ تم استئناف البوت. ستعود معالجة الرسائل ومراقبة Blogger في التشغيل المجدول القادم.");
      return;
    }
  }
  if (access.state.bot_enabled === false && action !== "panel") {
    await ownerMessage(env, chatId, "⏸ البوت متوقف مؤقتاً من المالك. لا يمكن تنفيذ هذه العملية حتى استئناف التشغيل.");
    return;
  }
  if (action === "panel") {
    if (key === "queuepage" || key === "queuesort") {
      const filter = ["all", "PS3", "PS4", "PS5", "scheduled"].includes(access.state.queue_filters?.[String(chatId)])
        ? access.state.queue_filters[String(chatId)] : "all";
      const page = key === "queuepage" ? Math.max(0, Number(selectedField) || 0) : 0;
      const sort = key === "queuesort" && selectedField === "oldest" ? "oldest"
        : key === "queuesort" ? "newest"
        : access.state.queue_sorts?.[String(chatId)] === "oldest" ? "oldest" : "newest";
      await mutateReviewState(env, (state) => {
        state.queue_pages = state.queue_pages || {};
        state.queue_sorts = state.queue_sorts || {};
        state.queue_pages[String(chatId)] = page;
        state.queue_sorts[String(chatId)] = sort;
        return { changed: true, result: true };
      });
      const refreshed = await readReviewState(env);
      const view = queueView(refreshed.state, filter, page, sort);
      await editAdminPanelMessage(env, chatId, Number(query.message.message_id), view.text, view.keyboard);
      return;
    }
    if (key === "home") {
      const refreshed = await readReviewState(env);
      return showPanel(env, chatId, refreshed.state);
    }
    if (key === "queue") {
      const requestedFilter = ["all", "PS3", "PS4", "PS5", "scheduled"].includes(selectedField) ? selectedField : "";
      const storedFilter = access.state.queue_filters?.[String(chatId)];
      const filter = requestedFilter || (["all", "PS3", "PS4", "PS5", "scheduled"].includes(storedFilter) ? storedFilter : "all");
      let queueMessageId = Number(query.message.message_id);
      if (Array.isArray(query.message.photo) && query.message.photo.length) {
        // Telegram cannot edit a photo message with editMessageText.
        // Remove this admin's paired detail/preview messages, then open a clean text queue.
        const openedPost = Object.entries(access.state.pending || {}).find(([, post]) =>
          Array.isArray(post.review_messages) && post.review_messages.some((item) =>
            String(item?.chat_id) === String(chatId) && Number(item?.message_id) === Number(query.message.message_id)
          )
        );
        if (openedPost) {
          const [openedKey, opened] = openedPost;
          await deleteTelegramMessages(env, opened.review_messages
            .filter((entry) => String(entry?.chat_id) === String(chatId))
            .map((item) => ({ chat_id: chatId, message_id: Number(item.message_id) })));
          await mutateReviewState(env, (state) => {
            const current = state.pending?.[openedKey];
            if (!current || !Array.isArray(current.review_messages)) return { changed: false, result: false };
            const before = current.review_messages.length;
            current.review_messages = current.review_messages.filter((item) => String(item?.chat_id) !== String(chatId));
            return { changed: current.review_messages.length !== before, result: true };
          });
        } else {
          await deleteTelegramMessages(env, [{ chat_id: chatId, message_id: query.message.message_id }]);
        }
        const view = queueView(access.state, filter, 0, "newest");
        const sent = await sendAdminPanelMessage(env, chatId, view.text, view.keyboard);
        queueMessageId = Number(sent.message_id);
      }
      await mutateReviewState(env, (state) => {
        state.queue_messages = state.queue_messages || {};
        state.queue_filters = state.queue_filters || {};
        state.queue_messages[String(chatId)] = queueMessageId;
        state.queue_filters[String(chatId)] = filter;
        state.queue_pages = state.queue_pages || {};
        state.queue_sorts = state.queue_sorts || {};
        state.queue_pages[String(chatId)] = 0;
        state.queue_sorts[String(chatId)] = "newest";
        state.notification_messages = state.notification_messages || {};
        if (Number(state.notification_messages[String(chatId)] || 0) === queueMessageId) delete state.notification_messages[String(chatId)];
        return { changed: true, result: true };
      });
      const refreshed = await readReviewState(env);
      const view = queueView(refreshed.state, filter, 0, "newest");
      await editAdminPanelMessage(env, chatId, queueMessageId, view.text, view.keyboard);
      await refreshAdminQueueMessages(env, refreshed.state);
      return;
    }
    if (key === "stats") {
      const counts = postCounts(access.state);
      const byPlatform = ["PS3", "PS4", "PS5"].map((platform) => {
        const total = Object.values(access.state.pending || {}).filter((post) => String(post.platform || "").toUpperCase() === platform).length;
        return `• ${platform}: ${total}`;
      }).join("\n");
      const today = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Casablanca" });
      const publishedToday = Object.values(access.state.pending || {}).filter((post) =>
        post.status === "published" && post.published_at &&
        new Date(post.published_at).toLocaleDateString("en-CA", { timeZone: "Africa/Casablanca" }) === today
      ).length;
      const statsText = panelSummary(access.state) +
        `\n\n📅 نُشرت اليوم: ${publishedToday}\n\n🎮 حسب المنصة\n${byPlatform}`;
      await editAdminPanelMessage(env, chatId, query.message.message_id, statsText, adminPanelKeyboard(access.state, senderId === ownerId));
      return;
    }
    if (key === "history") {
      const pageMatch = /^(all|published|rejected|failed|ignored)-page-(\d+)$/.exec(selectedField || "");
      const requestedFilter = pageMatch ? pageMatch[1] : selectedField;
      const filter = ["all", "published", "rejected", "failed", "ignored"].includes(requestedFilter) ? requestedFilter : "all";
      const page = pageMatch ? Math.min(1000, Number(pageMatch[2]) || 0) : 0;
      const view = historyPanelView(access.state, filter, page);
      await editAdminPanelMessage(env, chatId, query.message.message_id, view.text, view.keyboard);
      return;
    }
    if (key === "audit") {
      const actionNames = {
        admin_added: "إضافة مشرف", admin_removed: "إزالة مشرف",
        post_deleted_from_queue: "حذف من قائمة الإدارة", post_removed_from_history: "حذف من السجل",
        failed_post_requeued: "إعادة للمراجعة", schedule_started: "بدء جدولة النشر",
        post_scheduled: "تحديد موعد النشر", post_unscheduled: "إلغاء جدولة النشر", scheduled_post_published: "نشر موعد مجدول",
        post_edited: "تعديل بيانات منشور", post_published: "نشر منشور",
        publish_result_uncertain: "نتيجة نشر غير مؤكدة", post_rejected: "رفض منشور",
        post_channel_changed: "تغيير قناة النشر", post_edit_finished: "إنهاء تعديل",
        post_edit_cancelled: "إلغاء تعديل", post_batch_edited: "تعديل جماعي",
        bot_paused: "إيقاف البوت", bot_resumed: "تشغيل البوت", bot_restarted: "إعادة تشغيل البوت",
      };
      const formatAuditTime = (value) => {
        const timestamp = Number(value || 0);
        if (!Number.isFinite(timestamp) || timestamp <= 0) return "وقت غير متاح";
        return new Intl.DateTimeFormat("ar-MA", {
          timeZone: "Africa/Casablanca", dateStyle: "short", timeStyle: "short",
        }).format(new Date(timestamp));
      };
      const rows = (access.state.audit_log || []).slice(-10).reverse().map((item) => {
        const actor = item.actor_name ? `@${item.actor_name}` : `ID ${item.actor || "—"}`;
        const details = item.details ? `\n   التفاصيل: ${item.details}` : "";
        return `• ${actionNames[item.action] || "نشاط إداري"} — ${item.target || "—"}\n   المشرف: ${actor}\n   الوقت: ${formatAuditTime(item.timestamp)}${details}`;
      });
      await editAdminPanelMessage(env, chatId, query.message.message_id, "🧾 أحدث نشاط للمشرفين (آخر 10)\n\n" + (rows.join("\n\n") || "لا يوجد نشاط مسجّل حتى الآن."), adminPanelKeyboard(access.state, senderId === ownerId));
      return;
    }
  }
  if (action === "detailsmore") {
    const post = access.state.pending?.[key];
    if (!post) { await ownerMessage(env, chatId, "هذا المنشور لم يعد متاحاً في قائمة الإدارة."); return; }
    if ((post.review_messages || []).some((item) => item.kind === "details" && String(item.chat_id) === String(chatId))) return;
    const details = await telegram(env, "sendMessage", {
      chat_id: chatId,
      text: reviewDetailsText(post, true),
      reply_markup: reviewDetailsKeyboard(key, true),
    });
    await trackPostReviewMessages(env, key, [{ ...details, chat: { id: chatId }, kind: "details" }]);
    return;
  }
  if (action === "detailsless") {
    await deleteTelegramMessages(env, [{ chat_id: chatId, message_id: Number(query.message.message_id) }]);
    await mutateReviewState(env, (state) => {
      const post = state.pending?.[key];
      if (!post || !Array.isArray(post.review_messages)) return { changed: false, result: false };
      const before = post.review_messages.length;
      post.review_messages = post.review_messages.filter((item) =>
        String(item?.chat_id) !== String(chatId) || Number(item?.message_id) !== Number(query.message.message_id)
      );
      return { changed: before !== post.review_messages.length, result: true };
    });
    return;
  }
  if (action === "reviewnext" || action === "reviewprev") {
    const pendingKeys = Object.entries(access.state.pending || {})
      .filter(([, post]) => post.status === "pending")
      .map(([postKey]) => postKey);
    const currentIndex = pendingKeys.indexOf(String(key));
    const nextIndex = currentIndex + (action === "reviewnext" ? 1 : -1);
    const nextKey = currentIndex >= 0 ? pendingKeys[nextIndex] : "";
    if (!nextKey) {
      await telegram(env, "answerCallbackQuery", { callback_query_id: query.id, text: "لا يوجد منشور آخر في هذا الاتجاه." });
      return;
    }
    const currentPost = access.state.pending?.[key];
    const ownedMessages = (Array.isArray(currentPost?.review_messages) ? currentPost.review_messages : [])
      .filter((item) => String(item?.chat_id) === String(chatId));
    await deleteTelegramMessages(env, ownedMessages.map((item) => ({
      chat_id: chatId, message_id: Number(item.message_id),
    })));
    await mutateReviewState(env, (state) => {
      const post = state.pending?.[key];
      if (!post || !Array.isArray(post.review_messages)) return { changed: false, result: false };
      const before = post.review_messages.length;
      post.review_messages = post.review_messages.filter((item) => String(item?.chat_id) !== String(chatId));
      return { changed: before !== post.review_messages.length, result: true };
    });
    await processReviewCallback(env, { ...query, data: `view:${nextKey}` });
    return;
  }
  if (!["approve", "reject", "edit", "image", "setfield", "editcancel", "editdone", "channel", "setchannel", "view", "delete", "deletehistory", "retry", "schedule", "schedulein", "schedulecustom", "schedulecancel", "unschedule"].includes(action) || (["approve","reject","edit","image","setfield","editcancel","editdone","channel","setchannel","view","delete","deletehistory","retry","schedule","schedulein","schedulecustom","schedulecancel","unschedule"].includes(action) && !key)) {
    await ownerMessage(env, chatId, "زر غير معروف.");
    return;
  }
  if (action === "view") {
    const post = access.state.pending?.[key];
    if (!post) return ownerMessage(env, chatId, "هذا المنشور غير موجود.");
    const statusLabel = {pending:"بانتظار المراجعة",publishing:"قيد النشر",published:"تم النشر",rejected:"مرفوض",failed:"فشل النشر",ignored:"تم التجاهل"}[post.status] || post.status;
    const channel = targetChannel(post) || "غير محددة";
    const navigationRow = reviewNavigationRow(access.state, key);
    const historyContext = selectedField && /^(all|published|rejected|failed|ignored)-page-\d+$/.test(selectedField) ? selectedField : "";
    const historyBackContext = historyContext || "all-page-0";
    const rows = post.status === "pending" ? [...reviewKeyboard(key, post).inline_keyboard, ...(navigationRow.length ? [navigationRow] : []), [{ text: "🗑 حذف من قائمة الإدارة", callback_data: `deleteconfirm:${key}` }], [{ text: "⬅️ قائمة الانتظار", callback_data: "panel:queue" }]]
      : post.status === "failed" ? [[{ text: post.publish_uncertain ? "⚠️ تحقق من القناة ثم أعد للمراجعة" : "🔄 إعادة للمراجعة", callback_data: "retry:" + key + (historyContext ? ":" + historyContext : "") }, { text: "🗑 حذف من قائمة الإدارة", callback_data: "delete:" + key + (historyContext ? ":" + historyContext : "") }], [{ text: "🗑 حذف من السجل فقط", callback_data: "deletehistory:" + key + ":" + historyBackContext }]]
      : [[{ text: "🗑 حذف من السجل فقط", callback_data: "deletehistory:" + key + ":" + historyBackContext }]];
    if (post.status === "pending") rows.push(reviewDetailsKeyboard(key).inline_keyboard[0]);
    if (post.status !== "pending") {
      rows.push([{ text: "⬅️ العودة إلى السجل", callback_data: `panel:history:${historyBackContext}` }]);
      await editAdminPanelMessage(env, chatId, query.message.message_id, reviewDetailsText(post, true), { inline_keyboard: rows });
      return;
    }
    const photo = post.image_file_id || post.image_url;
    let previewMessage;
    if (photo) {
      const caption = formatApprovedPost(post);
      if (caption.length > 1024) throw new Error("Review caption exceeds Telegram's 1024-character photo caption limit.");
      previewMessage = await telegram(env, "sendPhoto", { chat_id: chatId, photo, caption, reply_markup: { inline_keyboard: rows } });
    } else {
      previewMessage = await telegram(env, "sendMessage", { chat_id: chatId, text: formatApprovedPost(post), reply_markup: { inline_keyboard: rows } });
    }
    const tracked = await trackPostReviewMessages(env, key, [
      { ...previewMessage, chat: { id: chatId } },
    ]);
    if (!tracked) {
      await removeProcessedReviewMessages(env, null, chatId, previewMessage.message_id);
      await ownerMessage(env, chatId, "تمت معالجة هذا المنشور قبل فتح تفاصيله. حدّث قائمة الانتظار.");
    }
    return;
  }
  if (action === "delete") {
    const result = await mutateReviewState(env, (state) => {
      const post = state.pending?.[key];
      if (!post || !["pending", "failed"].includes(post.status)) {
        return { changed: false, result: { kind: "missing", status: post?.status || "" } };
      }
      const snapshot = { ...post, review_messages: Array.isArray(post.review_messages) ? [...post.review_messages] : [] };
      delete state.pending[key];
      for (const [adminId, mode] of Object.entries(state.edit_mode || {})) {
        if (mode?.key === key) delete state.edit_mode[adminId];
      }
      appendAudit(state, senderId, "post_deleted_from_queue", key);
      return { changed: true, result: { kind: "deleted", post: snapshot } };
    });
    if (result.kind === "deleted") {
      const historyContext = selectedField && /^(all|published|rejected|failed|ignored)-page-\d+$/.test(selectedField) ? selectedField : "";
      if (historyContext) {
        const oldReviewMessages = (Array.isArray(result.post?.review_messages) ? result.post.review_messages : [])
          .filter((item) => String(item?.chat_id) !== String(chatId) || Number(item?.message_id) !== Number(query.message?.message_id));
        await removeProcessedReviewMessages(env, { review_messages: oldReviewMessages }, null, 0);
      } else {
        await removeProcessedReviewMessages(env, result.post, chatId, query.message?.message_id);
      }
      const refreshed = await readReviewState(env);
      await refreshAdminQueueMessages(env, refreshed.state);
      if (historyContext) {
        const [filter, pageValue] = historyContext.split("-page-");
        const view = historyPanelView(refreshed.state, filter, Number(pageValue) || 0);
        await editAdminPanelMessage(env, chatId, query.message.message_id, view.text, view.keyboard);
      }
      await telegram(env, "answerCallbackQuery", {
        callback_query_id: query.id,
        text: historyContext ? "حُذف المنشور من قائمة الإدارة." : "حُذف من قائمة الإدارة فقط؛ مقال Blogger لم يُحذف.",
      });
    } else {
      await removeProcessedReviewMessages(env, null, chatId, query.message?.message_id);
      const refreshed = await readReviewState(env);
      await refreshAdminQueueMessages(env, refreshed.state);
      await ownerMessage(env, chatId, result.status
        ? "هذا المنشور لم يعد في قائمة الانتظار؛ حالته الحالية: " + result.status
        : "هذا المنشور محذوف بالفعل من قائمة الإدارة.");
    }
    return;
  }
  if (action === "deletehistory") {
    const result = await mutateReviewState(env, (state) => {
      const post = state.pending?.[key];
      if (!post || !["published", "rejected", "failed", "ignored"].includes(post.status)) {
        return { changed: false, result: { kind: "missing", status: post?.status || "" } };
      }
      const status = post.status;
      const snapshot = { ...post, review_messages: Array.isArray(post.review_messages) ? [...post.review_messages] : [] };
      delete state.pending[key];
      appendAudit(state, senderId, "post_removed_from_history", key);
      return { changed: true, result: { kind: "deleted", status, post: snapshot } };
    });
    if (result.kind === "deleted") {
      const oldReviewMessages = (Array.isArray(result.post?.review_messages) ? result.post.review_messages : [])
        .filter((item) => String(item?.chat_id) !== String(chatId) || Number(item?.message_id) !== Number(query.message?.message_id));
      await removeProcessedReviewMessages(env, { review_messages: oldReviewMessages }, null, 0);
      const historyContext = selectedField && /^(all|published|rejected|failed|ignored)-page-\d+$/.test(selectedField) ? selectedField : "all-page-0";
      const [filter, pageValue] = historyContext.split("-page-");
      const refreshed = await readReviewState(env);
      const view = historyPanelView(refreshed.state, filter, Number(pageValue) || 0);
      await editAdminPanelMessage(env, chatId, query.message.message_id, view.text, view.keyboard);
    } else {
      await ownerMessage(env, chatId, result.status
        ? "لا يمكن حذف هذا المنشور من السجل؛ حالته الحالية: " + result.status
        : "هذا المنشور غير موجود في السجل أو حُذف سابقاً.");
    }
    return;
  }
  if (action === "retry") {
    const result = await mutateReviewState(env, (state) => {
      const post = state.pending?.[key];
      if (!post || post.status !== "failed") return { changed: false, result: false };
      post.status = "pending";
      delete post.last_error;
      delete post.scheduled_at;
      if (post.publish_uncertain) {
        post.manual_retry_after_uncertain = true;
        delete post.publish_uncertain;
      }
      appendAudit(state, senderId, "failed_post_requeued", key);
      return { changed: true, result: true };
    });
    if (result) {
      const refreshed = await readReviewState(env);
      await refreshAdminQueueMessages(env, refreshed.state);
      const historyContext = selectedField && /^(all|published|rejected|failed|ignored)-page-\d+$/.test(selectedField) ? selectedField : "";
      if (historyContext) {
        const [filter, pageValue] = historyContext.split("-page-");
        const view = historyPanelView(refreshed.state, filter, Number(pageValue) || 0);
        await editAdminPanelMessage(env, chatId, query.message.message_id, view.text, view.keyboard);
      }
    }
    await telegram(env, "answerCallbackQuery", { callback_query_id: query.id, text: result ? "أُعيد المنشور إلى قائمة المراجعة." : "لا يوجد منشور فاشل بهذا المعرف." });
    return;
  }
  if (action === "unschedule") {
    const result = await mutateReviewState(env, (state) => {
      const post = state.pending?.[key];
      if (!post || post.status !== "pending" || !post.scheduled_at) {
        return { changed: false, result: false };
      }
      delete post.scheduled_at;
      post.updated_at = Date.now();
      appendAudit(state, senderId, "post_unscheduled", key);
      return { changed: true, result: { title: post.title, post: { ...post } } };
    }, "chore: cancel scheduled Telegram post");
    if (!result) {
      await ownerMessage(env, chatId, "لا يوجد موعد مجدول لإلغائه لهذا المنشور.");
      return;
    }
    await telegram(env, "editMessageReplyMarkup", {
      chat_id: chatId,
      message_id: query.message.message_id,
      reply_markup: { inline_keyboard: reviewKeyboard(key, result.post).inline_keyboard },
    });
    await telegram(env, "answerCallbackQuery", {
      callback_query_id: query.id,
      text: `تم إلغاء جدولة «${result.title}». بقي المنشور محفوظاً في قائمة المراجعة.`,
    });
    await refreshAdminQueueMessages(env);
    return;
  }

  if (action === "schedule") {
    const post = access.state.pending?.[key];
    if (!post || post.status !== "pending" || missingPostFields(post).length) return ownerMessage(env, chatId, "أكمل بيانات المنشور أولاً قبل جدولته.");
    await mutateReviewState(env, (state) => {
      state.edit_mode = state.edit_mode || {};
      state.edit_mode[senderId] = { key, mode: "schedule", menu_message_id: Number(query.message?.message_id || 0), started_at: Date.now(), last_activity_at: Date.now() };
      appendAudit(state, senderId, "schedule_started", key);
      return { changed: true, result: true };
    });
    await telegram(env, "editMessageReplyMarkup", {
      chat_id: chatId, message_id: query.message.message_id,
      reply_markup: { inline_keyboard: [
        [{ text: "بعد ساعة", callback_data: `schedulein:${key}:60` }, { text: "بعد 3 ساعات", callback_data: `schedulein:${key}:180` }],
        [{ text: "بعد 6 ساعات", callback_data: `schedulein:${key}:360` }, { text: "غداً (24 ساعة)", callback_data: `schedulein:${key}:1440` }],
        [{ text: "✍️ تحديد تاريخ ووقت", callback_data: `schedulecustom:${key}` }],
        [{ text: "↩️ رجوع", callback_data: `schedulecancel:${key}` }],
      ] },
    });
    const currentSchedule = post.scheduled_at
      ? new Intl.DateTimeFormat("ar-MA", { timeZone: "Africa/Casablanca", dateStyle: "medium", timeStyle: "short" }).format(new Date(post.scheduled_at))
      : "لا يوجد موعد حالي";
    await telegram(env, "answerCallbackQuery", {
      callback_query_id: query.id,
      text: `الموعد الحالي: ${currentSchedule} — اختر موعداً جديداً.`,
    });
    return;
  }
  if (action === "schedulecustom") {
    const post = access.state.pending?.[key];
    if (!post || post.status !== "pending") return ownerMessage(env, chatId, "هذا المنشور لم يعد متاحاً للجدولة.");
    await mutateReviewState(env, (state) => {
      state.edit_mode = state.edit_mode || {};
      state.edit_mode[senderId] = { key, mode: "schedule", menu_message_id: Number(query.message?.message_id || 0) };
      return { changed: true, result: true };
    });
    await ownerMessage(env, chatId, "أرسل التاريخ والوقت بتوقيت المغرب بهذا الشكل: YYYY-MM-DD HH:MM\nمثال: 2026-12-13 18:30\nأو اكتب «إلغاء» للرجوع.");
    return;
  }
  if (action === "schedulecancel") {
    const result = await mutateReviewState(env, (state) => {
      const mode = state.edit_mode?.[senderId];
      const post = state.pending?.[key];
      if (!mode || mode.key !== key || mode.mode !== "schedule" || !post || post.status !== "pending") {
        return { changed: false, result: null };
      }
      delete state.edit_mode[senderId];
      return { changed: true, result: { post: { ...post } } };
    }, "chore: cancel Telegram schedule selection");
    if (!result) return ownerMessage(env, chatId, "لا توجد جدولة نشطة لهذا المنشور.");
    await telegram(env, "editMessageReplyMarkup", {
      chat_id: chatId,
      message_id: query.message.message_id,
      reply_markup: reviewKeyboard(key, result.post),
    });
    await telegram(env, "answerCallbackQuery", {
      callback_query_id: query.id,
      text: "تم الرجوع إلى المنشور. لم يتغير الموعد السابق.",
    });
    return;
  }
  if (action === "schedulein") {
    const minutes = Number(selectedField);
    const post = access.state.pending?.[key];
    if (!post || post.status !== "pending" || missingPostFields(post).length || ![60,180,360,720,1440].includes(minutes)) {
      return ownerMessage(env, chatId, "تعذر اعتماد الموعد. افتح المنشور وحاول جدولة النشر مجدداً.");
    }
    const scheduledAt = Date.now() + minutes * 60_000;
    const saved = await mutateReviewState(env, (state) => {
      const current = state.pending?.[key];
      if (!current || current.status !== "pending" || missingPostFields(current).length) return { changed: false, result: false };
      current.scheduled_at = new Date(scheduledAt).toISOString();
      current.updated_at = Date.now();
      delete state.edit_mode?.[senderId];
      appendAudit(state, senderId, "post_scheduled", key, `after_${minutes}_minutes`);
      return { changed: true, result: { title: current.title, scheduled_at: current.scheduled_at } };
    }, "chore: save scheduled Telegram post");
    if (!saved) return ownerMessage(env, chatId, "لم يتم حفظ الموعد لأن المنشور تغير. أعد فتحه وحاول مجدداً.");
    // Once the schedule is persisted, clear every review card for this post
    // in the current admin chat (including the compact details card). The post
    // itself remains pending in storage and can be reopened from the queue.
    const beforeCleanup = await readReviewState(env);
    const scheduledPost = beforeCleanup.state.pending?.[key];
    await removeProcessedReviewMessages(env, scheduledPost, chatId, query.message?.message_id);
    await mutateReviewState(env, (state) => {
      const current = state.pending?.[key];
      if (!current || !Array.isArray(current.review_messages)) return { changed: false, result: true };
      const before = current.review_messages.length;
      current.review_messages = current.review_messages.filter((item) => String(item?.chat_id) !== String(chatId));
      return { changed: before !== current.review_messages.length, result: true };
    }, "chore: clear scheduled post review cards");
    const localTime = new Intl.DateTimeFormat("ar-MA", { timeZone: "Africa/Casablanca", dateStyle: "medium", timeStyle: "short" }).format(new Date(saved.scheduled_at));
    await telegram(env, "answerCallbackQuery", {
      callback_query_id: query.id,
      text: `تمت جدولة «${saved.title}» في ${localTime} بتوقيت المغرب.`,
    });
    const refreshed = await readReviewState(env);
    await refreshAdminQueueMessages(env, refreshed.state);
    return;
  }

  if (action === "channel") {
    const post = access.state.pending?.[key];
    if (post?.content_type === "theme") {
      await ownerMessage(env, chatId, "وجهة نشر الثيمات ثابتة في @MARCO_RX7.");
      return;
    }
    if (!post || post.status !== "pending") {
      await ownerMessage(env, chatId, "هذا المنشور غير متاح لتغيير القناة.");
      return;
    }
    await telegram(env, "editMessageReplyMarkup", {
      chat_id: chatId,
      message_id: query.message.message_id,
      reply_markup: { inline_keyboard: [
        [{ text: "🎮 PS3 — @MARCO_RX1", callback_data: `setchannel:${key}:PS3` }],
        [{ text: "🎮 PS4 — @MARCO_RX3", callback_data: `setchannel:${key}:PS4` }],
        [{ text: "🎮 PS5 — @MARCO_RX9", callback_data: `setchannel:${key}:PS5` }],
      ] },
    });
    return;
  }

  if (action === "setchannel") {
    if (access.state.pending?.[key]?.content_type === "theme") {
      await ownerMessage(env, chatId, "وجهة نشر الثيمات ثابتة في @MARCO_RX7.");
      return;
    }
    if (!["PS3", "PS4", "PS5"].includes(selectedField)) {
      await ownerMessage(env, chatId, "القناة المختارة غير صالحة.");
      return;
    }
    const result = await mutateReviewState(env, (state) => {
      const post = state.pending?.[key];
      if (!post || post.status !== "pending") {
        return { changed: false, result: { kind: "missing" } };
      }
      const mode = state.edit_mode?.[senderId];
      if (mode?.key === key && mode.mode === "field") {
        post.selected_channel = selectedField;
        post.updated_at = Date.now();
        mode.field = "";
        mode.draft = {};
        mode.draft_base = Object.fromEntries(
          ["title", "version", "format", "platform", "size", "password", "language", "rights", "selected_channel", "image_file_id"]
            .map((name) => [name, post[name] ?? ""])
        );
        appendAudit(state, senderId, "post_channel_saved", `${key}:${selectedField}`);
        return { changed: true, result: { kind: "saved_edit", post: { ...post }, menu_message_id: mode.menu_message_id } };
      }
      post.selected_channel = selectedField;
      appendAudit(state, senderId, "post_channel_changed", `${key}:${selectedField}`);
      return { changed: true, result: { kind: "saved", title: post.title, post: { ...post } } };
    });
    if (result.kind === "saved") {
      await telegram(env, "editMessageReplyMarkup", {
        chat_id: chatId,
        message_id: query.message.message_id,
        reply_markup: reviewKeyboard(key, result.post),
      });
      await telegram(env, "answerCallbackQuery", { callback_query_id: query.id, text: `تم حفظ وجهة النشر: ${selectedField} — ${CHANNELS[selectedField]}` });
    } else if (result.kind === "saved_edit") {
      await telegram(env, "editMessageReplyMarkup", {
        chat_id: chatId,
        message_id: Number(result.menu_message_id || query.message.message_id),
        reply_markup: editFieldsKeyboard(key, result.post),
      });
      await telegram(env, "answerCallbackQuery", { callback_query_id: query.id, text: `تم حفظ القناة تلقائياً: ${selectedField} — ${CHANNELS[selectedField]}` });
    } else {
      await ownerMessage(env, chatId, "هذا المنشور غير موجود أو تمت معالجته مسبقاً.");
    }
    if (result.kind === "saved" || result.kind === "saved_edit") {
      try {
        const latest = await readReviewState(env);
        await refreshPostReviewPreviews(env, key, latest.state);
        await refreshAdminQueueMessages(env, latest.state);
      } catch (refreshError) {
        console.error("Post preview refresh failed after channel change:", refreshError?.message || String(refreshError));
      }
    }
    return;
  }

  if (action === "editdone") {
    const finished = await mutateReviewState(env, (state) => {
      const mode = state.edit_mode?.[senderId];
      const post = state.pending?.[key];
      if (!post || post.status !== "pending" || !mode || mode.key !== key || mode.mode !== "field" || mode.field) {
        return { changed: false, result: null };
      }
      if (mode.image_pending) return { changed: false, result: null };
      const editable = ["title", "version", "format", "platform", "size", "password", "language", "rights", "selected_channel", "image_file_id"];
      const base = mode.draft_base || Object.fromEntries(editable.map((field) => [field, post[field] ?? ""]));
      const changedExternally = editable.some((field) => String(post[field] ?? "") !== String(base[field] ?? ""));
      if (changedExternally) return { changed: false, result: null };
      const draft = mode.draft || {};
      for (const field of editable) if (Object.hasOwn(draft, field)) post[field] = draft[field];
      const imageChanged = Object.hasOwn(draft, "image_file_id");
      if (imageChanged) post.image_url = "";
      post.updated_at = Date.now();
      delete state.edit_mode[senderId];
      appendAudit(state, senderId, "post_edit_finished", key);
      return { changed: true, result: { post: { ...post }, image_changed: imageChanged } };
    });
    if (!finished) {
      await ownerMessage(env, chatId, "لم يتم الحفظ لأن بيانات المنشور تغيرت أثناء التعديل أو لأنك لم ترسل صورة الغلاف بعد. أعد فتح لوحة التعديل لتجنب الكتابة فوق تحديث أحدث.");
      return;
    }
    await telegram(env, "editMessageReplyMarkup", {
      chat_id: chatId, message_id: query.message.message_id,
      reply_markup: reviewKeyboard(key, finished.post),
    });
    const preview = formatApprovedPost(finished.post);
    // Replace every old review card in this admin chat with one fresh preview.
    // Keep other admins' cards untouched and remove their old tracking entries.
    const oldMessages = (Array.isArray(finished.post.review_messages) ? finished.post.review_messages : [])
      .filter((item) => String(item?.chat_id) === String(chatId));
    await deleteTelegramMessages(env, oldMessages.map((item) => ({
      chat_id: chatId, message_id: Number(item.message_id),
    })));
    await mutateReviewState(env, (state) => {
      const current = state.pending?.[key];
      if (!current || !Array.isArray(current.review_messages)) return { changed: false, result: false };
      const before = current.review_messages.length;
      current.review_messages = current.review_messages.filter((item) => String(item?.chat_id) !== String(chatId));
      return { changed: before !== current.review_messages.length, result: true };
    });
    const reviewRows = [
      ...reviewKeyboard(key, finished.post).inline_keyboard,
      reviewDetailsKeyboard(key).inline_keyboard[0],
    ];
    const photo = finished.post.image_file_id || finished.post.image_url;
    let previewMessage;
    if (photo) {
      if (preview.length > 1024) throw new Error("Review caption exceeds Telegram's 1024-character photo caption limit.");
      previewMessage = await telegram(env, "sendPhoto", {
        chat_id: chatId, photo, caption: preview,
        reply_markup: { inline_keyboard: reviewRows },
      });
    } else if (preview.length <= 4096) {
      previewMessage = await telegram(env, "sendMessage", {
        chat_id: chatId, text: "📋 المعاينة النهائية قبل الموافقة والنشر:\n\n" + preview,
        reply_markup: { inline_keyboard: reviewRows },
      });
    } else {
      await ownerMessage(env, chatId, "تم حفظ البيانات، لكن المعاينة طويلة جداً لعرضها في رسالة واحدة.");
      return;
    }
    await trackPostReviewMessages(env, key, [
      { ...previewMessage, chat: { id: chatId } },
    ]);
    return;
  }

  if (action === "editcancel") {
    const cancelled = await mutateReviewState(env, (state) => {
      const mode = state.edit_mode?.[senderId];
      if (!mode || mode.key !== key || mode.mode !== "field") {
        return { changed: false, result: false };
      }
      delete state.edit_mode[senderId];
      appendAudit(state, senderId, "post_edit_cancelled", key);
      return { changed: true, result: true };
    });
    const currentPost = access.state.pending?.[key];
    if (cancelled && currentPost?.status === "pending") {
      await telegram(env, "editMessageReplyMarkup", {
        chat_id: chatId,
        message_id: query.message.message_id,
        reply_markup: reviewKeyboard(key, currentPost),
      });
      await telegram(env, "answerCallbackQuery", { callback_query_id: query.id, text: "انتهى التعديل. التغييرات المحفوظة تلقائياً باقية." });
    } else {
      await ownerMessage(env, chatId, "لا يوجد تعديل نشط لهذا المنشور.");
    }
    return;
  }

  if (action === "setfield") {
    const editingPost = access.state.pending?.[key];
    const allowedFields = editingPost?.content_type === "theme"
      ? ["title", "platform", "format", "size", "password"]
      : ["title", "version", "format", "platform", "size", "password", "language", "rights"];
    if (!allowedFields.includes(selectedField)) {
      await ownerMessage(env, chatId, "حقل غير صالح.");
      return;
    }
    const result = await mutateReviewState(env, (state) => {
      const mode = state.edit_mode?.[senderId];
      const post = state.pending?.[key];
      if (!post || post.status !== "pending" || !mode || mode.key !== key || mode.mode !== "field") {
        return { changed: false, result: { kind: "missing" } };
      }
      mode.field = selectedField;
      appendAudit(state, senderId, "field_edit_started", selectedField);
      return { changed: true, result: { kind: "ready" } };
    });
    if (result.kind !== "ready") {
      await ownerMessage(env, chatId, "انتهت جلسة التعديل. اضغط تعديل البيانات مجدداً.");
      return;
    }
    await telegram(env, "editMessageReplyMarkup", {
      chat_id: chatId, message_id: query.message.message_id,
      reply_markup: { inline_keyboard: [] },
    });
    const labels = { title: access.state.pending?.[key]?.content_type === "theme" ? "اسم الثيم" : "الاسم", version: "النسخة", format: "الصيغة", platform: access.state.pending?.[key]?.content_type === "theme" ? "النسخة (Playstation 3 أو Playstation 4)" : "المنصة", size: "الحجم", password: "كلمة السر", language: "اللغة", rights: "الحقوق" };
    await ownerMessage(env, chatId, `أرسل القيمة الجديدة لـ ${labels[selectedField]}.`);
    return;
  }

  if (action === "approve") {
    const claim = await mutateReviewState(env, (state) => {
      const post = state.pending?.[key];
      if (!post) return { changed: false, result: { kind: "missing" } };
      if (post.status !== "pending") {
        return { changed: false, result: { kind: "already", status: post.status } };
      }
      const missing = missingPostFields(post);
      if (missing.length || !isSupportedPostPlatform(post)) {
        return { changed: false, result: { kind: "incomplete", missing: missing.length ? missing : ["platform"] } };
      }
      post.status = "publishing";
      post.publishing_at = Date.now();
      appendAudit(state, senderId, "publish_approved", key);
      return { changed: true, result: { kind: "claimed", post: { ...post } } };
    });

    if (claim.kind === "missing") {
      await ownerMessage(env, chatId, "هذا المنشور غير موجود أو تمت معالجته مسبقاً.");
      return;
    }
    if (claim.kind === "already") {
      await ownerMessage(env, chatId, claim.status === "publishing"
        ? "النشر قيد المعالجة بالفعل."
        : "تمت معالجة هذا المنشور مسبقاً؛ لن أكرر النشر.");
      return;
    }
    if (claim.kind === "incomplete") {
      await ownerMessage(env, chatId, "لا يمكن النشر بعد. أكمل البيانات التالية أولاً: " + claim.missing.join(", "));
      return;
    }

    const destination = targetChannel(claim.post);
    if (!destination) {
      await mutateReviewState(env, (state) => {
        const post = state.pending?.[key];
        if (!post || post.status !== "publishing") return { changed: false, result: null };
        post.status = "pending";
        delete post.publishing_at;
        return { changed: true, result: null };
      });
      await ownerMessage(env, chatId, "تعذر تحديد قناة المنصة. لم يتم النشر؛ تحقق من المنصة أو القناة المختارة.");
      return;
    }

    let publishedMessage;
    try {
      publishedMessage = await telegram(env, "sendPhoto", {
        chat_id: destination,
        photo: claim.post.image_file_id || claim.post.image_url,
        caption: formatApprovedPost(claim.post),
      });
    } catch (error) {
      // A timeout/network error can happen after Telegram accepted the post.
      // Keep it out of the automatic retry path until an admin checks the channel.
      await mutateReviewState(env, (state) => {
        const post = state.pending?.[key];
        if (!post || post.status !== "publishing") return { changed: false, result: null };
        post.status = "failed";
        post.publish_uncertain = true;
        post.last_error = String(error?.message || error).slice(0, 500);
        post.publish_attempted_at = post.publishing_at || Date.now();
        delete post.publishing_at;
        appendAudit(state, senderId, "publish_result_uncertain", key);
        return { changed: true, result: null };
      });
      await ownerMessage(env, chatId, `تعذر تأكيد نتيجة الإرسال إلى ${destination}. قد تكون الرسالة وصلت بالفعل؛ افحص القناة أولاً، ولا تعِد المحاولة إلا بعد التأكد من عدم وجود المنشور.`);
      return;
    }

    try {
      await mutateReviewState(env, (state) => {
        const post = state.pending?.[key];
        if (!post || post.status !== "publishing") return { changed: false, result: null };
        post.status = "published";
        delete post.publishing_at;
        post.telegram_message_id = Number(publishedMessage?.message_id || 0) || null;
        post.published_channel = destination;
        post.published_at = Date.now();
        appendAudit(state, senderId, "post_published", key);
        state.seen = Array.isArray(state.seen) ? state.seen : [];
        if (post.post_id && !state.seen.includes(post.post_id)) state.seen.push(post.post_id);
        return { changed: true, result: null };
      });
      await removeProcessedReviewMessages(env, claim.post, chatId, query.message?.message_id);
      const refreshed = await readReviewState(env);
      await refreshAdminQueueMessages(env, refreshed.state);
      await ownerMessage(env, chatId, `✅ تم النشر بنجاح في ${destination}: ${claim.post.title}`);
    } catch {
      await ownerMessage(env, chatId, "تم إرسال المنشور إلى القناة، لكن تعذر تحديث سجل الحالة. لا تضغط موافقة مرة أخرى؛ يلزم فحص السجل أولاً.");
    }
    return;
  }

  if (action === "reject") {
    const result = await mutateReviewState(env, (state) => {
      const post = state.pending?.[key];
      if (!post) return { changed: false, result: { kind: "missing" } };
      if (post.status !== "pending") return { changed: false, result: { kind: "already", status: post.status } };
      const snapshot = { ...post, review_messages: Array.isArray(post.review_messages) ? [...post.review_messages] : [] };
      post.status = "rejected";
      appendAudit(state, senderId, "post_rejected", key);
      state.seen = Array.isArray(state.seen) ? state.seen : [];
      if (post.post_id && !state.seen.includes(post.post_id)) state.seen.push(post.post_id);
      return { changed: true, result: { kind: "rejected", title: post.title, post: snapshot } };
    });
    if (result.kind === "rejected") {
      await removeProcessedReviewMessages(env, result.post, chatId, query.message?.message_id);
    } else {
      await removeProcessedReviewMessages(env, null, chatId, query.message?.message_id);
    }
    const refreshed = await readReviewState(env);
    await refreshAdminQueueMessages(env, refreshed.state);
    await telegram(env, "answerCallbackQuery", { callback_query_id: query.id, text: result.kind === "rejected" ? `تم رفض «${result.title}».` : result.kind === "already" ? "تمت معالجة المنشور مسبقاً." : "المنشور لم يعد متاحاً. تم تحديث القائمة." });
    return;
  }

  const result = await mutateReviewState(env, (state) => {
    const post = state.pending?.[key];
    if (!post || post.status !== "pending") {
      return { changed: false, result: { kind: "missing" } };
    }
    state.edit_mode = state.edit_mode || {};
    const existingMode = state.edit_mode[senderId];
    if (action === "image" && existingMode?.key === key && existingMode.mode === "field") {
      existingMode.image_pending = true;
      existingMode.field = "";
    } else {
      const sessionStartedAt = Date.now();
      state.edit_mode[senderId] = {
        key,
        mode: action === "edit" ? "field" : "image",
        started_at: sessionStartedAt,
        last_activity_at: sessionStartedAt,
        ...(action === "edit" ? {
          menu_message_id: query.message.message_id,
          draft: {},
          draft_base: Object.fromEntries(["title", "version", "format", "platform", "size", "password", "language", "rights", "selected_channel", "image_file_id"].map((field) => [field, post[field] ?? ""])),
        } : {}),
      };
    }
    appendAudit(state, senderId, action === "edit" ? "post_edit_started" : "image_change_started", key);
    return { changed: true, result: { kind: "ready" } };
  });
  if (result.kind !== "ready") {
    await ownerMessage(env, chatId, "هذا المنشور غير موجود أو تمت معالجته مسبقاً.");
  } else if (action === "edit") {
    await telegram(env, "editMessageReplyMarkup", {
      chat_id: chatId,
      message_id: query.message.message_id,
      reply_markup: editFieldsKeyboard(key, access.state.pending?.[key] || {}),
    });
  } else {
    await ownerMessage(env, chatId, "🖼 **تعديل صورة الغلاف**\nأرسل الصورة الجديدة هنا كـ«صورة» من زر المرفقات، وليس كملف؛ سأختار أعلى دقة متاحة وأحدّث المعاينة.\nلن تُحفظ الصورة داخل المنشور قبل اكتمال الاستلام.\nللإلغاء اكتب «إلغاء».");
  }
}

function mainReplyKeyboard(isAdmin, isOwner) {
  // Keep the persistent keyboard deliberately small. Owner-only tools live
  // inside the admin center instead of occupying the everyday home screen.
  const keyboard = isAdmin
    ? [
        [{ text: "🏠 الرئيسية" }, { text: "📥 المنشورات المنتظرة" }],
        [{ text: "⚙️ مركز الإدارة" }],
      ]
    : [
        [{ text: "🏠 الرئيسية" }, { text: "❓ المساعدة" }],
      ];
  return { keyboard, resize_keyboard: true, is_persistent: true, one_time_keyboard: false, input_field_placeholder: "اختر من القائمة…" };
}


async function processCommandMenuCallback(env, query) {
  const data = String(query.data || "");
  if (!data.startsWith("cmdmenu:")) return false;
  const chatId = query.message?.chat?.id;
  const userId = String(query.from?.id || "");
  if (!chatId || query.message?.chat?.type !== "private" || String(chatId) !== userId) return true;
  const current = await readReviewState(env);
  const ownerId = String(current.state.owner_id || "");
  const admins = Array.isArray(current.state.admins) ? current.state.admins.map(String) : [];
  const isOwner = userId === ownerId;
  const isAdmin = isOwner || admins.includes(userId);
  const action = data.slice("cmdmenu:".length);
  if (["admin", "queue", "admins", "addadmin", "removeadmin"].includes(action) && !isAdmin) {
    await ownerMessage(env, chatId, "⛔ هذا الأمر يتطلب صلاحية الإدارة.");
    return true;
  }
  if (["admins", "addadmin", "removeadmin"].includes(action) && !isOwner) {
    await ownerMessage(env, chatId, "⛔ هذا الأمر متاح للمالك فقط.");
    return true;
  }
  if (action === "admins") {
    const knownUsers = Object.values(current.state.known_users || {});
    const ownerProfile = knownUsers.find((item) => String(item?.id || "") === ownerId) || {};
    const ownerName = [ownerProfile.first_name, ownerProfile.last_name].filter(Boolean).join(" ").trim();
    const ownerLabel = ownerProfile.username
      ? "@" + String(ownerProfile.username).replace(/^@/, "")
      : (ownerName || "المالك");
    const rows = [
      "👑 المالك",
      `• ${ownerLabel} — ID: ${ownerId || "غير محدد"}`,
      "",
      `🛡 المشرفون (${admins.length})`,
      ...admins.map((id, index) => {
        const profile = knownUsers.find((item) => String(item?.id || "") === id) || {};
        const username = String(profile.username || "").trim().replace(/^@/, "");
        const name = [profile.first_name, profile.last_name].filter(Boolean).join(" ").trim();
        const label = username ? "@" + username : (name || "مشرف بدون اسم");
        return `${index + 1}. ${label} — ID: ${id}`;
      }),
    ];
    const rosterText = rows.join("\n");
    await editAdminPanelMessage(
      env, chatId, query.message.message_id,
      rosterText.length > 3800 ? rosterText.slice(0, 3700) + "\n… تم اختصار القائمة." : rosterText,
      adminPanelKeyboard(current.state, true),
    );
    return true;
  }
  if (action === "queue") {
    await processReviewCallback(env, { ...query, data: "panel:queue" });
    return true;
  }
  if (action === "admin" || action === "home") {
    if (isAdmin) await showPanel(env, chatId, current.state);
    else await ownerMessage(env, chatId, "مرحباً بك في مساعد MARCO RX6. يمكنك استخدام «مساعدة» لمعرفة طريقة الاستخدام.");
    return true;
  }
  if (action === "help") {
    await ownerMessage(env, chatId,
      "مساعد إدارة MARCO RX6\n\nاكتب طلبك مباشرة دون /، مثل «افتح مركز الإدارة» أو «المنشورات المنتظرة».\n\nأدوات الإدارة متاحة للمالك والمشرفين المعتمدين فقط.");
    return true;
  }
  const prompts = {
    addadmin: "لإضافة مشرف، أرسل: إضافة مشرف @username أو إضافة مشرف ثم المعرّف الرقمي. يجب أن يفتح المستخدم البوت ويرسل «ابدأ» أولاً.",
    removeadmin: "لحذف مشرف، أرسل: حذف مشرف @username أو حذف مشرف ثم المعرّف الرقمي.",
  };
  if (prompts[action]) {
    await ownerMessage(env, chatId, prompts[action]);
    return true;
  }
  return true;
}

async function testOldBloggerArticle(env, requestedBy, articleUrl) {
  const requested = normalizeArticleIdentity(articleUrl);
  if (!requested) throw new Error("أرسل رابط مقال Blogger صالحاً.");
  const parsedUrl = new URL(requested);
  if (!["marcorx6.blogspot.com", "www.marcorx6.blogspot.com"].includes(parsedUrl.hostname.toLowerCase())) {
    throw new Error("اختبار المقالات القديمة يقبل روابط مدونة MARCO RX6 فقط.");
  }
  const feedUrl = String(env.BLOGGER_FEED_URL ||
    "https://marcorx6.blogspot.com/feeds/posts/default?alt=atom&max-results=100").trim();
  const response = await fetch(feedUrl, {
    headers: { accept: "application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8" },
  });
  if (!response.ok) throw new Error("تعذر جلب Blogger Feed (HTTP " + response.status + "). لم يُرسل أي معاينة.");
  const xml = await response.text();
  const entries = atomEntries(xml);
  if (!entries.length && !/<feed\b/i.test(xml)) throw new Error("تعذر قراءة Blogger Feed. لم تُرسل أي معاينة.");
  let matched = null;
  for (const raw of entries) {
    const post = await parseAtomEntry(raw);
    if (post && normalizeArticleIdentity(post.article_url) === requested) {
      matched = post;
      break;
    }
  }
  if (!matched) throw new Error("المقال غير موجود ضمن Blogger Feed الحالي. تحقق من الرابط أو إعداد BLOGGER_FEED_URL. لم تُرسل أي معاينة.");

  try {
    matched = await enrichBloggerArticle(matched);
  } catch (error) {
    matched.article_enrichment_error = String(error?.message || error).slice(0, 300);
    matched.article_page_checked_at = new Date().toISOString();
    console.warn("Manual Blogger article enrichment failed:", matched.article_url, matched.article_enrichment_error);
  }

  const manualKey = matched.key + "-test-" + Date.now().toString(36);
  matched.key = manualKey;
  matched.manual_test = true;
  matched.manual_tested_by = String(requestedBy);
  matched.manual_tested_at = new Date().toISOString();
  matched.status = "pending";
  matched.notification_status = "pending";
  matched.notification_sent_to = [];
  matched.review_messages = [];

  await mutateReviewState(env, (state) => {
    state.pending = state.pending && typeof state.pending === "object" ? state.pending : {};
    state.pending[manualKey] = matched;
    appendAudit(state, requestedBy, "old_blogger_article_tested", manualKey);
    return { changed: true, result: true };
  }, "chore: queue private preview of old Blogger article");

  const fresh = (await readReviewState(env)).state;
  const recipients = adminRecipients(fresh);
  const missing = missingPostFields(matched);
  const status = missing.length ? "⚠️ يحتاج استكمال بيانات" : "✅ جاهز للمراجعة";
  const sent = [];
  for (const recipient of recipients) {
    const result = await sendReviewNotification(
      env,
      recipient,
      "🧪 معاينة خاصة لمقال قديم (لم يُنشر تلقائياً)\n" +
        String(matched.title || "منشور بلا عنوان").slice(0, 180) + "\n" +
        "Operating System: " + ({"PS2":"Playstation 2","PS3":"Playstation 3","PS4":"Playstation 4","PS5":"Playstation 5"}[matched.platform] || "Not specified") +
        "\n" + status,
      { inline_keyboard: [[{ text: "فتح قائمة الانتظار", callback_data: "panel:queue" }]] },
    );
    if (!result?.deferred) sent.push(recipient);
  }
  return { key: manualKey, title: matched.title, notified: sent.length, missing: missing.length };
}


async function rediscoverSpiderManPosts(env, requestedBy) {
  const targets = [
    "/2026/12/marvels-spider-man-remastered.html",
    "/2026/12/marvels-spider-man-2.html",
    "/2026/12/marvels-spider-man-miles-morales.html",
  ];
  const feedUrl = String(env.BLOGGER_FEED_URL ||
    "https://marcorx6.blogspot.com/feeds/posts/default?alt=atom&max-results=100").trim();
  const response = await fetch(feedUrl, {
    headers: { accept: "application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8" },
  });
  if (!response.ok) throw new Error("تعذر جلب Blogger Feed (HTTP " + response.status + "). لم تتغير قائمة الانتظار.");
  const xml = await response.text();
  const entries = atomEntries(xml);
  if (!entries.length && !/<feed\b/i.test(xml)) throw new Error("تعذر قراءة Blogger Feed. لم تتغير قائمة الانتظار.");

  const parsed = [];
  for (const raw of entries) {
    const post = await parseAtomEntry(raw);
    if (!post) continue;
    const identity = normalizeArticleIdentity(post.article_url);
    if (targets.some((target) => identity.endsWith(target))) {
      try {
        parsed.push(await enrichBloggerArticle(post));
      } catch (error) {
        console.warn("Spider-Man article page enrichment failed:", identity, error?.message || String(error));
        parsed.push(post);
      }
    }
  }
  const matchedByUrl = new Map(parsed.map((post) => [normalizeArticleIdentity(post.article_url), post]));
  const missingSlugs = targets.filter((target) =>
    ![...matchedByUrl.keys()].some((identity) => identity.endsWith(target))
  );
  if (!parsed.length) {
    throw new Error("لم تظهر أي من مقالات Spider-Man الثلاثة في Blogger Feed. لم تتغير قائمة الانتظار.");
  }

  const result = await mutateReviewState(env, (state) => {
    state.pending = state.pending && typeof state.pending === "object" ? state.pending : {};
    state.seen = Array.isArray(state.seen) ? state.seen : [];
    state.seen_urls = Array.isArray(state.seen_urls) ? state.seen_urls : [];
    const queued = [];
    const skipped = [];
    for (const post of parsed) {
      const identity = normalizeArticleIdentity(post.article_url);
      const existing = Object.entries(state.pending).filter(([, item]) =>
        item && normalizeArticleIdentity(item.article_url) === identity
      );
      const previous = existing.map(([, item]) => item).find(Boolean) || {};
      for (const field of ["title", "platform", "version", "format", "size", "password", "image_url", "image_file_id", "language", "rights"]) {
        if (field === "image_url") {
          if (!isUsablePostImage(post.image_url)) post.image_url = "";
          if (!isUsablePostImage(previous.image_url)) previous.image_url = "";
        }
        if (!String(post[field] || "").trim() && String(previous[field] || "").trim()) post[field] = previous[field];
      }
      const hasCompleteOrProcessed = existing.some(([, item]) =>
        item.status !== "pending" || missingPostFields(item).length === 0 || item.scheduled_at
      );
      if (hasCompleteOrProcessed) {
        skipped.push(post.title || identity);
        continue;
      }
      for (const [key] of existing) delete state.pending[key];
      state.seen = state.seen.filter((id) => id !== post.post_id);
      state.seen_urls = state.seen_urls.filter((url) => normalizeArticleIdentity(url) !== identity);
      post.status = "pending";
      post.notification_status = "pending";
      post.notification_sent_to = [];
      post.review_messages = [];
      post.rediscovered_at = new Date().toISOString();
      state.pending[post.key] = post;
      state.seen.push(post.post_id);
      state.seen_urls.push(identity);
      queued.push(post.key);
      appendAudit(state, requestedBy, "spiderman_post_rediscovered", post.key);
    }
    return { changed: queued.length > 0, result: { queued, skipped } };
  }, "chore: rediscover Spider-Man Blogger posts");

  const fresh = (await readReviewState(env)).state;
  // Refresh any already-open queue in place; otherwise the admin keeps seeing
  // the old list and assumes rediscovery did not change anything.
  await refreshAdminQueueMessages(env, fresh);
  const recipients = adminRecipients(fresh);
  const delivered = [];
  for (const key of result.queued) {
    const post = fresh.pending?.[key];
    if (!post) continue;
    const missing = missingPostFields(post);
    for (const recipient of recipients) {
      try {
        const delivery = await sendReviewNotification(
          env,
          recipient,
          "🔄 إعادة اكتشاف منشور من Blogger\n" +
            String(post.title || "منشور بلا عنوان").slice(0, 180) + "\n" +
            "Operating System: " + ({"PS2":"Playstation 2","PS3":"Playstation 3","PS4":"Playstation 4","PS5":"Playstation 5"}[String(post.platform || "").toUpperCase()] || "Not specified") +
            "\n" + (missing.length ? "يحتاج استكمال بيانات" : "جاهز للمراجعة"),
          { inline_keyboard: [[{ text: "فتح قائمة الانتظار", callback_data: "panel:queue" }]] },
        );
        if (!delivery?.deferred) delivered.push({ key, recipient });
      } catch (error) {
        console.error("Spider-Man rediscovery notification failed:", key, recipient, error?.message || String(error));
      }
    }
  }
  if (delivered.length) {
    await mutateReviewState(env, (state) => {
      let changed = false;
      for (const item of delivered) {
        const post = state.pending?.[item.key];
        if (!post) continue;
        post.notification_sent_to = [...new Set([...(post.notification_sent_to || []).map(String), item.recipient])];
        post.notification_status = "sent";
        changed = true;
      }
      return { changed, result: true };
    }, "chore: record Spider-Man rediscovery notifications");
  }
  const refreshedState = (await readReviewState(env)).state;
  const summaries = result.queued.map((key) => {
    const post = refreshedState.pending?.[key] || {};
    return {
      title: String(post.title || "بلا عنوان"),
      missing: missingPostFields(post),
      image_ok: Boolean(post.image_file_id || isUsablePostImage(post.image_url)),
    };
  });
  return {
    queued: result.queued.length,
    skipped: result.skipped.length,
    missing: missingSlugs.length,
    summaries,
  };
}

async function processFastCommand(env, message) {
  if (message.chat?.type !== "private") return false;
  let incoming = String(message.text || "").trim();
  const arabicCommands = [
    ["إضافة مشرف", "/addadmin"], ["حذف مشرف", "/removeadmin"],
    ["قائمة المشرفين", "/admins"], ["المشرفون", "/admins"],
    ["إدارة المشرفين", "/admins"], ["لوحة الإدارة", "/admin"], ["مركز الإدارة", "/admin"],
    ["📥 المنشورات المنتظرة", "/queue"], ["المنشورات المنتظرة", "/queue"], ["المنشورات", "/queue"],
    ["مساعدة", "/adminhelp"], ["إلغاء", "/cancel"], ["ابدأ", "/start"], ["الرئيسية", "/start"],
    ["⚙️ لوحة الإدارة", "/admin"], ["⚙️ مركز الإدارة", "/admin"],
    ["👥 المشرفون", "/admins"], ["👥 إدارة المشرفين", "/admins"],
    ["❓ مساعدة", "/adminhelp"], ["❓ المساعدة", "/adminhelp"], ["🏠 ابدأ", "/start"], ["🏠 الرئيسية", "/start"],
  ];
  // Telegram clients can return emoji variation selectors, zero-width
  // joiners, or bidi marks alongside reply-keyboard labels. Normalize the
  // visible label before routing so every persistent button is recognized
  // independently; never make the home button a prerequisite for other tools.
  const normalizeReplyButtonText = (value) => String(value || "")
    .normalize("NFKC")
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFE0E\uFE0F]/g, "")
    .replace(/\p{Extended_Pictographic}/gu, "")
    .replace(/\s+/g, " ")
    .trim();
  const normalizedIncoming = normalizeReplyButtonText(incoming);
  const arabicMatch = arabicCommands.find(([label]) => {
    const normalizedLabel = normalizeReplyButtonText(label);
    return normalizedIncoming === normalizedLabel || normalizedIncoming.startsWith(normalizedLabel + " ");
  });
  if (arabicMatch) {
    const normalizedLabel = normalizeReplyButtonText(arabicMatch[0]);
    incoming = arabicMatch[1] + normalizedIncoming.slice(normalizedLabel.length);
  }

  // Natural-language shortcuts are intentionally private-chat only. Keep the
  // matching conservative so ordinary conversation is never treated as a command.
  if (!incoming.startsWith("/")) {
    const normalized = incoming
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
      .replace(/[أإآ]/g, "ا")
      .replace(/[؟?!.,،:؛]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const naturalIntents = [
      [/^(?:(?:من فضلك|عافاك|الله يخليك) )?(?:افتح|فتح|ادخل|دخلني|اذهب الى|انتقل الى|اريد فتح|بغيت نفتح|بغيت ندخل) (?:مركز الادارة|لوحة الادارة|الادارة|المركز|للمركز)$/u, "/admin"],
      [/^(?:(?:من فضلك|عافاك|الله يخليك) )?(?:افتح|اعرض|عرض|وريني|اريني|شوف|بغيت نشوف|اريد|بغيت|عطيني) (?:قائمة )?(?:المنشورات المنتظرة|المنشورات المعلقة|المنشورات|الانتظار|الطلبات المنتظرة|الجديد)$/u, "/queue"],
      [/^(?:(?:من فضلك|عافاك) )?(?:افتح|اعرض|وريني|اريني|شوف|بغيت نشوف|اريد|بغيت) (?:قائمة )?(?:المشرفين|ادارة المشرفين|المديرين)$/u, "/admins"],
      [/^(?:مساعدة|ساعدني|شرح|كيف استخدم البوت|كيفاش نخدم البوت|طريقة الاستخدام|اريد المساعدة|بغيت المساعدة)$/u, "/adminhelp"],
      [/^(?:ابدأ|ابدا|الرئيسية|القائمة الرئيسية|رجعني للرئيسية|رجع للرئيسية)$/u, "/start"],
      [/^(?:هلا|هلا والله|اهلا|اهلين|مرحبا|مرحباً|السلام عليكم|سلام|صباح الخير|مساء الخير|لاباس|هاي|hello|hi)$/u, "/greet"],
      [/^(?:كيف حالك|كيفك|كيف داير|كيف دايرة|لاباس عليك|اش خبارك|شنو اخبارك)$/u, "/howareyou"],
      [/^(?:شكرا|شكرا بزاف|مشكور|ممنون|يعطيك الصحة|بارك الله فيك)$/u, "/thanks"],
      [/^(?:الغاء|الغاء العملية|تراجع|حبس|وقف العملية)$/u, "/cancel"],
    ];
    const intent = naturalIntents.find(([pattern]) => pattern.test(normalized));
    if (intent) incoming = intent[1];
    else {
      const addAdmin = /^(?:اضف|اضافة|اريد اضافة) مشرف(?:\s+(.+))?$/u.exec(normalized);
      const removeAdmin = /^(?:احذف|حذف|ازالة|اريد حذف) مشرف(?:\s+(.+))?$/u.exec(normalized);
      if (addAdmin) incoming = "/addadmin" + (addAdmin[1] ? " " + addAdmin[1] : "");
      else if (removeAdmin) incoming = "/removeadmin" + (removeAdmin[1] ? " " + removeAdmin[1] : "");
    }
  }
  const userId = String(message.from?.id || "");
  const user = message.from || {};
  if (!userId) return true;
  const command = incoming.split(/\s+/, 1)[0].toLowerCase().split("@", 1)[0];
  if (!command.startsWith("/")) return false;
  const operatingState = await readReviewState(env);
  if (operatingState.state.bot_enabled === false && !["/admin", "/queue", "/start", "/greet", "/howareyou", "/thanks"].includes(command)) {
    await ownerMessage(env, userId, "⏸ البوت متوقف مؤقتاً. افتح «مركز الإدارة» لاستئناف التشغيل.");
    return true;
  }

  const helpText =
    "مساعد إدارة MARCO RX6\n" +
    "الأوامر المتاحة (يمكنك كتابة الاسم العربي مباشرة):\n" +
    "مساعدة — عرض التعليمات\n" +
    "المشرفون — قائمة المشرفين (للمالك)\n" +
    "إضافة مشرف @username أو المعرّف — إضافة مشرف (للمالك)\n" +
    "حذف مشرف @username أو المعرّف — حذف مشرف (للمالك)\n" +
    "إعادة اكتشاف Spider-Man — /rediscover_spiderman (للمشرفين)\n" +
    "إلغاء — إلغاء العملية الحالية\n" +
    "تنبيه: أدوات الإدارة متاحة للمالك والمشرفين المعتمدين فقط.";

  if (command === "/start") {
    // Render the home screen before any state cleanup or bookkeeping. A
    // deleted Telegram message is not an event the Bot API reports, so /start
    // must be a reliable recovery entry point even when saved message IDs are
    // stale or GitHub state writes are temporarily unavailable.
    const state = operatingState.state;
    const admins = Array.isArray(state.admins) ? state.admins.map(String) : [];
    const isOwner = userId === String(state.owner_id || "");
    const isAdmin = isOwner || admins.includes(userId);
    const welcomeText =
      "مرحباً بك في مساعد إدارة MARCO RX6!\n\n" +
      "تم تسجيل حسابك بنجاح. استخدم الأزرار أسفل الشاشة للوصول إلى الأوامر المتاحة لك.\n" +
      (isAdmin ? "لديك صلاحيات الإدارة المعتمدة." : "إذا أراد مالك البوت تعيينك مشرفاً، يمكنه إضافتك باستخدام @username الخاص بك.");
    const sent = await telegram(env, "sendMessage", {
      chat_id: userId,
      text: welcomeText,
      reply_markup: mainReplyKeyboard(isAdmin, isOwner),
    });

    // Save the user's identity and the fresh welcome message pointer only
    // after Telegram has confirmed delivery. Keep admin/queue/edit sessions
    // intact; their own entry points will replace stale messages on demand.
    try {
      await mutateReviewState(env, (current) => {
        current.known_users = current.known_users && typeof current.known_users === "object"
          ? current.known_users : {};
        const username = String(user.username || "").trim().replace(/^@/, "").toLowerCase();
        if (username) {
          for (const [key, profile] of Object.entries(current.known_users)) {
            if (String(profile?.id || "") === userId && key !== username) delete current.known_users[key];
          }
          current.known_users[username] = {
            id: userId,
            username,
            first_name: String(user.first_name || ""),
            last_name: String(user.last_name || ""),
          };
        }
        current.last_bot_reply_messages = current.last_bot_reply_messages &&
          typeof current.last_bot_reply_messages === "object" ? current.last_bot_reply_messages : {};
        current.home_keyboard_messages = current.home_keyboard_messages &&
          typeof current.home_keyboard_messages === "object" ? current.home_keyboard_messages : {};
        const previousTemporaryId = Number(current.last_bot_reply_messages[userId] || 0);
        const previousHomeId = Number(current.home_keyboard_messages[userId] || 0);
        current.last_bot_reply_messages[userId] = Number(sent.message_id);
        current.home_keyboard_messages[userId] = Number(sent.message_id);
        return { changed: true, result: { previousTemporaryId, previousHomeId } };
      }, "fix: persist freshly delivered Telegram welcome screen");
    } catch (error) {
      console.error("Welcome delivered but its message pointer could not be saved:", error?.message || String(error));
    }
    const previousIds = [...new Set([
      Number(state.last_bot_reply_messages?.[userId] || 0),
      Number(state.home_keyboard_messages?.[userId] || 0),
    ].filter((id) => Number.isInteger(id) && id > 0 && id !== Number(sent.message_id)))];
    if (previousIds.length) {
      await deleteTelegramMessages(env, previousIds.map((message_id) => ({ chat_id: userId, message_id })));
    }
    return true;
  }

  if (["/greet", "/howareyou", "/thanks"].includes(command)) {
    // Let an active post-edit session consume ordinary text instead of
    // interpreting a possible field value as small talk.
    if (operatingState.state.edit_mode?.[userId]) return false;
    const replies = {
      "/greet": "أهلاً وسهلاً بك 👋\nأنا مساعد MARCO RX6. أستطيع مساعدتك في إدارة المنشورات ومراجعتها وتعديل بياناتها وصورها.\n\nاكتب «مركز الإدارة» أو «المنشورات المنتظرة»، أو تحدث معي بشكل عادي.",
      "/howareyou": "بخير، شكراً لسؤالك! 😊 جاهز لمساعدتك في MARCO RX6. هل تريد فتح مركز الإدارة أو متابعة المنشورات؟",
      "/thanks": "العفو! أنا هنا لمساعدتك في إدارة MARCO RX6. إذا احتجت أي شيء، اكتب طلبك مباشرة."
    };
    await ownerMessage(env, userId, replies[command]);
    return true;
  }

  if (["/adminhelp", "/help"].includes(command)) {
    await ownerMessage(env, userId, helpText);
    return true;
  }
  if (command === "/rediscover_spiderman") {
    const isOwner = userId === String(operatingState.state.owner_id || "");
    const admins = Array.isArray(operatingState.state.admins) ? operatingState.state.admins.map(String) : [];
    if (!isOwner && !admins.includes(userId)) {
      await ownerMessage(env, userId, "⛔ إعادة اكتشاف المنشورات متاحة للمالك والمشرفين فقط.");
      return true;
    }
    try {
      const result = await rediscoverSpiderManPosts(env, userId);
      await ownerMessage(env, userId,
        "🔄 انتهى فحص منشورات Spider-Man وتحديث القائمة.\n" +
        "تم تحديث بيانات: " + result.queued +
        "\nتم تجاهل: " + result.skipped +
        "\nلم يعثر عليها Blogger Feed: " + result.missing +
        (result.summaries || []).map((item) =>
          "\n\n🎮 " + item.title +
          "\nالحقول الناقصة: " + (item.missing.length ? item.missing.join("، ") : "لا توجد") +
          "\nصورة الغلاف: " + (item.image_ok ? "صالحة" : "غير متوفرة")
        ).join("") +
        "\n\nتم تحديث قائمة الانتظار المفتوحة إن وُجدت. لم يتم نشر أي منشور تلقائياً.");
    } catch (error) {
      await ownerMessage(env, userId, "تعذرت إعادة اكتشاف المنشورات: " + String(error?.message || error).slice(0, 350));
    }
    return true;
  }
  if (command === "/testarticle") {
    if (userId !== String(operatingState.state.owner_id || "")) {
      await ownerMessage(env, userId, "⛔ اختبار المقالات القديمة متاح للمالك فقط.");
      return true;
    }
    const articleUrl = incoming.slice(command.length).trim();
    if (!articleUrl) {
      await ownerMessage(env, userId, "أرسل رابط المقال بهذا الشكل:\n/testarticle https://marcorx6.blogspot.com/...");
      return true;
    }
    try {
      const result = await testOldBloggerArticle(env, userId, articleUrl);
      await ownerMessage(env, userId,
        "🧪 تمت إضافة معاينة المقال القديم إلى قائمة الانتظار الخاصة.\n" +
        "العنوان: " + String(result.title || "بدون عنوان").slice(0, 180) +
        "\nالمشرفون الذين وصلهم التنبيه: " + result.notified +
        "\nالحقول الناقصة: " + result.missing +
        "\nلم يتم نشر المقال في أي قناة تلقائياً.");
    } catch (error) {
      await ownerMessage(env, userId, "تعذر اختبار المقال: " + String(error?.message || error).slice(0, 350));
    }
    return true;
  }
  if (command === "/queue") {
    const admins = Array.isArray(operatingState.state.admins) ? operatingState.state.admins.map(String) : [];
    if (userId !== String(operatingState.state.owner_id || "") && !admins.includes(userId)) {
      await ownerMessage(env, userId, "⛔ قائمة المنشورات متاحة للمشرفين المعتمدين فقط.");
      return true;
    }
    const queue = queueView(operatingState.state, "all", 0, "newest");
    const sent = await sendAdminPanelMessage(env, userId, queue.text, queue.keyboard, operatingState.state, false);
    try {
      await mutateReviewState(env, (state) => {
        const chatKey = String(userId);
        state.queue_messages = state.queue_messages || {};
        state.queue_filters = state.queue_filters || {};
        state.queue_pages = state.queue_pages || {};
        state.queue_sorts = state.queue_sorts || {};
        const nextId = Number(sent.message_id);
        const changed = Number(state.queue_messages[chatKey] || 0) !== nextId ||
          state.queue_filters[chatKey] !== "all" ||
          Number(state.queue_pages[chatKey] || 0) !== 0 ||
          state.queue_sorts[chatKey] !== "newest";
        if (!changed) return { changed: false, result: true };
        state.queue_messages[chatKey] = nextId;
        state.queue_filters[chatKey] = "all";
        state.queue_pages[chatKey] = 0;
        state.queue_sorts[chatKey] = "newest";
        return { changed: true, result: true };
      });
    } catch (error) {
      console.error("Pending queue was delivered but its GitHub pointer could not be saved:", error?.message || String(error));
    }
    return true;
  }


  if (command === "/admin") {
    const state = operatingState.state;
    const admins = Array.isArray(state.admins) ? state.admins.map(String) : [];
    if (userId === String(state.owner_id || "") || admins.includes(userId)) {
      await showPanel(env, userId, state);
      return true;
    }
    await ownerMessage(env, userId, "⛔ هذا الأمر يتطلب صلاحية الإدارة.");
    return true;
  }

  const outcome = await mutateReviewState(env, (state) => {
    state.admins = Array.isArray(state.admins) ? state.admins.map(String) : [];
    state.edit_mode = state.edit_mode || {};
    state.audit_log = Array.isArray(state.audit_log) ? state.audit_log : [];
    state.known_users = state.known_users || {};
    const wasKnownUser = Object.values(state.known_users)
      .some((profile) => String(profile?.id || "") === userId);
    const username = String(user.username || "").trim().replace(/^@/, "").toLowerCase();
    if (username) {
      for (const [key, value] of Object.entries(state.known_users)) {
        if (String(value?.id || "") === userId && key !== username) delete state.known_users[key];
      }
      state.known_users[username] = {
        id: userId, username,
        first_name: String(user.first_name || ""),
        last_name: String(user.last_name || ""),
      };
    }

    const ownerId = String(state.owner_id || "");
    const admins = [...new Set([...(ownerId ? [ownerId] : []), ...state.admins])];
    if (!admins.includes(userId)) {
      return { changed: false, result: { messages: ["⛔ هذا الأمر يتطلب صلاحية المالك أو مشرف معتمد."] } };
    }
    if (command === "/admins") {
      if (userId !== ownerId) return { changed: false, result: { messages: ["⛔ هذا الأمر متاح للمالك فقط."] } };
      const knownUsers = Object.values(state.known_users || {});
      const rows = admins.map((id, index) => {
        const profile = knownUsers.find((item) => String(item?.id || "") === id) || {};
        const username = String(profile.username || "").trim().replace(/^@/, "");
        const displayName = [profile.first_name, profile.last_name].filter(Boolean).join(" ").trim();
        const label = username ? `@${username}` : (displayName || `المعرّف: ${id}`);
        return `${index === 0 ? "👑 OWNER" : "🛡 ADMIN"} · ${label}`;
      });
      return { changed: false, result: { messages: ["إدارة المشرفين\n" + rows.join("\n")] } };
    }
    if (command === "/cancel") {
      const existed = Boolean(state.edit_mode[userId]);
      delete state.edit_mode[userId];
      return { changed: existed, result: { messages: [existed ? "تم إلغاء التعديل." : "لا يوجد تعديل نشط لإلغائه."] } };
    }
    if (command === "/addadmin" || command === "/removeadmin") {
      if (userId !== ownerId) return { changed: false, result: { messages: ["⛔ إدارة المشرفين متاحة للمالك فقط."] } };
      const targetInput = incoming.slice(command.length).trim();
      let target = /^\d{5,15}$/.test(targetInput) ? targetInput : "";
      const normalized = targetInput.replace(/^@/, "").toLowerCase();
      if (!target && /^[a-z0-9_]{5,32}$/.test(normalized)) {
        const known = state.known_users[normalized];
        if (known && /^\d+$/.test(String(known.id || ""))) target = String(known.id);
      }
      if (!target) return { changed: false, result: { messages: [
        targetInput.startsWith("@")
          ? "لم أجد اسم المستخدم. يجب أن يفتح الشخص البوت ويرسل «ابدأ» أولاً، ثم أعد المحاولة. ويمكنك استخدام المعرّف الرقمي مباشرة."
          : "أرسل اسم مستخدم مسجلاً بعد أن يرسل صاحبه «ابدأ»، أو أرسل المعرّف الرقمي الصحيح. مثال: إضافة مشرف @username"
      ] } };
      if (target === ownerId) return { changed: false, result: { messages: ["المالك يمتلك جميع الصلاحيات بالفعل."] } };
      if (command === "/addadmin") {
        if (state.admins.includes(target)) return { changed: false, result: { messages: ["هذا المستخدم مشرف بالفعل."] } };
        state.admins.push(target);
        appendAudit(state, userId, "admin_added", target);
        const profile = Object.values(state.known_users).find((item) => String(item.id) === target);
        const label = profile?.username ? "@" + profile.username : target;
        return { changed: true, result: { messages: [
          `✅ تمت إضافة المشرف ${label} (المعرّف: ${target}).`,
          { chatId: target, text: "مرحباً بك في مساعد إدارة MARCO RX6. تم منحك صلاحية مشرف. أرسل «مساعدة» لعرض التعليمات." }
        ] } };
      }
      if (!state.admins.includes(target)) return { changed: false, result: { messages: ["هذا المستخدم ليس ضمن قائمة المشرفين."] } };
      state.admins = state.admins.filter((id) => id !== target);
      delete state.edit_mode[target];
      appendAudit(state, userId, "admin_removed", target);
      return { changed: true, result: { messages: [`تم سحب صلاحية المشرف ${target}.`] } };
    }
    return { changed: false, result: { messages: [] } };
  });

  for (const item of outcome.messages || []) {
    if (typeof item === "string") {
      await ownerMessage(env, userId, item);
    } else if (String(item.chatId) === userId) {
      await ownerMessage(env, item.chatId, item.text, item.reply_markup);
    } else {
      await telegram(env, "sendMessage", { chat_id: item.chatId, text: item.text, ...(item.reply_markup ? { reply_markup: item.reply_markup } : {}) });
    }
  }
  // /start intentionally restores only the welcome message and persistent
  // reply keyboard. The admin center remains an explicit destination opened
  // through its own keyboard button, never as a side effect of Home/Start.
  return true;
}


async function processReviewEditMessage(env, message) {
  if (message.chat?.type !== "private") return false;
  const senderId = String(message.from?.id || "");
  if (!senderId) return false;
  const snapshot = await readReviewState(env);
  const ownerId = String(snapshot.state.owner_id || "");
  const admins = Array.isArray(snapshot.state.admins) ? snapshot.state.admins.map(String) : [];
  if (senderId !== ownerId && !admins.includes(senderId)) return false;
  const mode = snapshot.state.edit_mode?.[senderId];
  if (!mode) return false;

  const incoming = String(message.text || "").trim();
  if (incoming === "/cancel" || incoming === "إلغاء") {
    const cancelled = await mutateReviewState(env, (state) => {
      const active = state.edit_mode?.[senderId];
      if (!active) return { changed: false, result: null };
      delete state.edit_mode[senderId];
      const post = state.pending?.[active.key];
      return { changed: true, result: { mode: { ...active }, post: post ? { ...post } : null } };
    }, "chore: cancel Telegram post edit");
    if (cancelled?.mode?.mode === "schedule" && cancelled.post?.status === "pending" && cancelled.mode.menu_message_id) {
      try {
        await telegram(env, "editMessageReplyMarkup", {
          chat_id: senderId,
          message_id: Number(cancelled.mode.menu_message_id),
          reply_markup: reviewKeyboard(cancelled.mode.key, cancelled.post),
        });
      } catch {}
    }
    await ownerMessage(env, senderId, cancelled ? "تم إنهاء العملية. أي تغييرات أُرسلت سابقاً حُفظت تلقائياً." : "لا توجد عملية نشطة لإنهائها.");
    return true;
  }

  const key = String(mode.key || "");
  const post = snapshot.state.pending?.[key];
  if (!key || !post || post.status !== "pending") {
    await mutateReviewState(env, (state) => {
      if (state.edit_mode?.[senderId]) delete state.edit_mode[senderId];
      return { changed: true, result: true };
    }, "chore: clear stale Telegram edit session");
    await ownerMessage(env, senderId, "انتهت جلسة التعديل أو لم يعد المنشور في قائمة الانتظار. افتح المنشور وابدأ التعديل مجدداً.");
    return true;
  }

  // Refresh activity for resumed edit sessions, but throttle GitHub state
  // writes so ordinary typing does not create a commit for every message.
  const activityNow = Date.now();
  const previousActivity = Number(mode.last_activity_at || mode.started_at || 0);
  if (!previousActivity || activityNow - previousActivity >= 5 * 60 * 1000) {
    await mutateReviewState(env, (state) => {
      const active = state.edit_mode?.[senderId];
      if (!active || active.key !== key || active.mode !== mode.mode) {
        return { changed: false, result: false };
      }
      active.last_activity_at = activityNow;
      if (!active.started_at) active.started_at = activityNow;
      return { changed: true, result: true };
    }, "chore: refresh Telegram edit session activity");
  }

  if (mode.mode === "schedule") {
    const match = /^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})$/.exec(incoming);
    if (!match) {
      await ownerMessage(env, senderId, "صيغة التاريخ غير صحيحة. أرسل YYYY-MM-DD HH:MM بتوقيت المغرب، أو اكتب «إلغاء».");
      return true;
    }
    const [, year, month, day, hour, minute] = match;
    const localParts = [Number(year), Number(month), Number(day), Number(hour), Number(minute)];
    if (localParts[1] < 1 || localParts[1] > 12 || localParts[2] < 1 || localParts[2] > 31 || localParts[3] > 23 || localParts[4] > 59) {
      await ownerMessage(env, senderId, "التاريخ أو الوقت غير صالح. أعد الإرسال بتوقيت المغرب.");
      return true;
    }
    const utcGuess = new Date(Date.UTC(localParts[0], localParts[1]-1, localParts[2], localParts[3], localParts[4]));
    const localAtGuess = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Casablanca", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(utcGuess);
    const localValue = (type) => Number(localAtGuess.find((part) => part.type === type)?.value || 0);
    const offsetAsUtc = Date.UTC(localValue("year"), localValue("month")-1, localValue("day"), localValue("hour"), localValue("minute"));
    const offsetMinutes = (offsetAsUtc - utcGuess.getTime()) / 60_000;
    const scheduled = new Date(utcGuess.getTime() - offsetMinutes * 60_000);
    const verify = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Africa/Casablanca", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).format(scheduled);
    const expected = `${day}/${month}/${year}, ${hour}:${minute}`;
    if (verify !== expected || scheduled.getTime() <= Date.now()) {
      await ownerMessage(env, senderId, "الموعد غير صالح أو ليس في المستقبل بتوقيت المغرب. أرسل موعداً آخر.");
      return true;
    }
    const saved = await mutateReviewState(env, (state) => {
      const current = state.pending?.[key];
      if (!current || current.status !== "pending" || missingPostFields(current).length) return { changed: false, result: false };
      current.scheduled_at = scheduled.toISOString();
      current.updated_at = Date.now();
      delete state.edit_mode?.[senderId];
      appendAudit(state, senderId, "post_scheduled", key, "custom_datetime");
      return { changed: true, result: { title: current.title, scheduled_at: current.scheduled_at } };
    }, "chore: save scheduled Telegram post");
    if (!saved) {
      await ownerMessage(env, senderId, "لم يتم حفظ الموعد لأن المنشور تغير أو بياناته ناقصة. افتحه وحاول مجدداً.");
      return true;
    }
    // Match quick scheduling: remove only this admin's stale review cards,
    // keep the post pending, and refresh the shared queue after saving.
    const beforeCleanup = await readReviewState(env);
    const scheduledPost = beforeCleanup.state.pending?.[key];
    await removeProcessedReviewMessages(env, scheduledPost, senderId);
    await mutateReviewState(env, (state) => {
      const current = state.pending?.[key];
      if (!current || !Array.isArray(current.review_messages)) return { changed: false, result: true };
      const before = current.review_messages.length;
      current.review_messages = current.review_messages.filter((item) => String(item?.chat_id) !== String(senderId));
      return { changed: before !== current.review_messages.length, result: true };
    }, "chore: clear custom-scheduled post review cards");
    const localTime = new Intl.DateTimeFormat("ar-MA", { timeZone: "Africa/Casablanca", dateStyle: "medium", timeStyle: "short" }).format(new Date(saved.scheduled_at));
    await ownerMessage(env, senderId, `🗓 تم حفظ موعد «${saved.title}» بنجاح: ${localTime} بتوقيت المغرب. جميع تعديلات المنشور محفوظة.`);
    const refreshed = await readReviewState(env);
    await refreshAdminQueueMessages(env, refreshed.state);
    return true;
  }

  let field = String(mode.field || "");
  let value = incoming;
  let imageFileId = "";
  let batchFields = null;
  if (mode.mode === "image" || mode.image_pending) {
    imageFileId = bestTelegramPhoto(message);
    if (!imageFileId) {
      await ownerMessage(env, senderId, "لم أجد صورة صالحة. أرسل صورة الغلاف من زر 📎 ثم اختر «صورة» حتى تصل بأفضل جودة. لا ترسلها كملف أو رابط. لإلغاء العملية اكتب «إلغاء».");
      return true;
    }
  } else {
    const isTheme = post.content_type === "theme";
    const aliases = {
      "الاسم": "title", "اسم اللعبة": "title", "اسم الثيم": "title", "العنوان": "title",
      "النسخة": isTheme ? "platform" : "version", "رقم النسخة": "version",
      "الصيغة": "format", "المنصة": "platform", "نظام التشغيل": "platform",
      "الحجم": "size", "كلمة السر": "password", "اللغة": "language", "الحقوق": "rights",
    };
    const allowed = isTheme ? ["title", "platform", "format", "size", "password"]
      : ["title", "version", "format", "platform", "size", "password", "language", "rights"];
    const normalizedEditText = incoming
      .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
      .replace(/[أإآ]/g, "ا")
      .replace(/[؟?!،]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const naturalEdit = /^(?:غير|بدل|عدل|اجعل|خلي|استبدل)\s+(الاسم|اسم اللعبة|اسم الثيم|العنوان|النسخة|رقم النسخة|الصيغة|المنصة|نظام التشغيل|الحجم|كلمة السر|اللغة|الحقوق)\s+(?:الى|ب|هو|هي|:|：)\s*(.+)$/u.exec(normalizedEditText);
    if (naturalEdit) {
      const target = aliases[naturalEdit[1]];
      const nextValue = naturalEdit[2].trim();
      if (target && allowed.includes(target) && nextValue) {
        field = target;
        value = nextValue;
      }
    }
    const normalizePlatform = (raw) => {
      const normalized = raw.toUpperCase().replace(/\s+/g, " ").trim();
      const platformAliases = {
        "PLAYSTATION 2": "PS2", "PLAYSTATION 3": "PS3",
        "PLAYSTATION 4": "PS4", "PLAYSTATION 5": "PS5",
      };
      return platformAliases[normalized] || normalized;
    };
    if (!field && incoming.includes("\n")) {
      const parsed = {};
      const lines = incoming.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
      if (lines.length < 2 || lines.length > allowed.length) {
        await ownerMessage(env, senderId, "للتعديل الجماعي أرسل من سطرين إلى 8 أسطر، كل سطر بهذا الشكل: الاسم=اسم اللعبة");
        return true;
      }
      for (const line of lines) {
        const separator = line.indexOf("=");
        if (separator < 1) {
          await ownerMessage(env, senderId, "لم أفهم أحد الأسطر. استخدم الصيغة: الحقل=القيمة. لم تُحفظ أي تغييرات.");
          return true;
        }
        const label = line.slice(0, separator).trim().toLowerCase();
        const target = aliases[label];
        let nextValue = line.slice(separator + 1).trim();
        if (!target || !allowed.includes(target) || Object.hasOwn(parsed, target) || !nextValue) {
          await ownerMessage(env, senderId, "يوجد حقل غير معروف أو مكرر أو بلا قيمة. لم تُحفظ أي تغييرات. استخدم الاسم، النسخة، الصيغة، المنصة، الحجم، كلمة السر، اللغة أو الحقوق.");
          return true;
        }
        if (target === "platform") {
          nextValue = normalizePlatform(nextValue);
          if (!(isTheme ? ["PS3", "PS4"] : ["PS2", "PS3", "PS4", "PS5"]).includes(nextValue)) {
            await ownerMessage(env, senderId, "المنصة غير معروفة. لم تُحفظ أي تغييرات.");
            return true;
          }
        }
        if (nextValue.length > 500) {
          await ownerMessage(env, senderId, "إحدى القيم طويلة جداً (الحد 500 حرف). لم تُحفظ أي تغييرات.");
          return true;
        }
        parsed[target] = nextValue;
      }
      batchFields = parsed;
    } else if (!field && incoming.includes("=")) {
      const [label, ...parts] = incoming.split("=");
      field = aliases[label.trim().toLowerCase()] || "";
      value = parts.join("=").trim();
    }
    if (batchFields) {
      // Batch values are validated completely before the single atomic state update.
    } else {
      if (!allowed.includes(field)) {
        await ownerMessage(env, senderId, "لم أحدد الحقل المطلوب. اضغط «تعديل البيانات» ثم اختر الحقل من الأزرار.");
        return true;
      }
      if (!value) {
        await ownerMessage(env, senderId, "القيمة فارغة. أرسل القيمة الجديدة أو اكتب «إلغاء».");
        return true;
      }
      if (value.length > 500) {
        await ownerMessage(env, senderId, "القيمة طويلة جداً (الحد 500 حرف).");
        return true;
      }
      if (field === "platform") {
        value = normalizePlatform(value);
        if (!(isTheme ? ["PS3", "PS4"] : ["PS2", "PS3", "PS4", "PS5"]).includes(value)) {
          await ownerMessage(env, senderId, "المنصة غير معروفة. أرسل Playstation 2 أو Playstation 3 أو Playstation 4 أو Playstation 5.");
          return true;
        }
      }
    }
  }

  const saved = await mutateReviewState(env, (state) => {
    const currentMode = state.edit_mode?.[senderId];
    const currentPost = state.pending?.[key];
    if (!currentPost || currentPost.status !== "pending" || !currentMode || currentMode.key !== key) {
      return { changed: false, result: false };
    }
    const oldMessages = imageFileId
      ? (Array.isArray(currentPost.review_messages) ? currentPost.review_messages : [])
          .filter((item) => String(item?.chat_id) === String(senderId) &&
            !(mode.mode === "field" && Number(item?.message_id) === Number(currentMode?.menu_message_id)))
      : [];
    if (imageFileId) {
      currentPost.review_messages = (Array.isArray(currentPost.review_messages) ? currentPost.review_messages : [])
        .filter((item) => String(item?.chat_id) !== String(senderId) ||
          (mode.mode === "field" && Number(item?.message_id) === Number(currentMode?.menu_message_id)));
      currentPost.image_file_id = imageFileId;
      currentPost.image_url = "";
      if (mode.mode === "image") delete state.edit_mode[senderId];
      else currentMode.image_pending = false;
    } else if (batchFields) {
      Object.assign(currentPost, batchFields);
    } else {
      currentPost[field] = value;
    }
    currentPost.updated_at = Date.now();
    if (currentMode) {
      currentMode.field = "";
      currentMode.draft = {};
      currentMode.draft_base = Object.fromEntries(
        ["title", "version", "format", "platform", "size", "password", "language", "rights", "selected_channel", "image_file_id"]
          .map((name) => [name, currentPost[name] ?? ""])
      );
    }
    appendAudit(state, senderId, batchFields ? "post_batch_edit_saved" : imageFileId ? "post_image_saved" : "post_field_saved", key);
    const previewPost = { ...currentPost };
    return { changed: true, result: {
      post: previewPost, mode: { ...currentMode }, old_messages: oldMessages,
      batch_count: batchFields ? Object.keys(batchFields).length : 1
    } };
  }, "chore: save Telegram post edit");

  if (!saved) {
    await ownerMessage(env, senderId, "تعذر حفظ التعديل لأن المنشور تغير أو انتهت جلسة التعديل. افتحه وحاول مجدداً.");
    return true;
  }
  const updated = saved.post;
  if (imageFileId) {
    // The image ID and review-message cleanup were committed atomically above.
    // Preview refresh is best-effort and cannot turn a successful save into a
    // misleading storage failure.
    await deleteTelegramMessages(env, (saved.old_messages || []).map((item) => ({
      chat_id: senderId, message_id: Number(item.message_id),
    })));
    try {
      const caption = formatApprovedPost(updated);
      if (caption.length > 1024) throw new Error("Review caption exceeds Telegram's 1024-character photo caption limit.");
      const imageRows = [...reviewKeyboard(key, updated).inline_keyboard, reviewDetailsKeyboard(key).inline_keyboard[0]];
      const imagePreview = await telegram(env, "sendPhoto", {
        chat_id: senderId, photo: imageFileId, caption,
        reply_markup: { inline_keyboard: imageRows },
      });
      await trackPostReviewMessages(env, key, [
        { ...imagePreview, chat: { id: senderId } },
      ]);
      if (saved.mode.mode === "field" && saved.mode.menu_message_id) {
        await telegram(env, "editMessageReplyMarkup", {
          chat_id: senderId, message_id: Number(saved.mode.menu_message_id),
          reply_markup: editFieldsKeyboard(key, updated),
        });
      }
      if (saved.mode.mode === "image") {
        await ownerMessage(env, senderId, "✅ تم حفظ صورة الغلاف الجديدة تلقائياً وتحديث المعاينة.");
      }
    } catch (previewError) {
      console.error("Image saved but Telegram preview refresh failed:", previewError?.message || String(previewError));
      try {
        await ownerMessage(env, senderId, "تم حفظ صورة الغلاف بنجاح، لكن تعذر تحديث المعاينة. افتح المنشور من قائمة الانتظار لرؤية الصورة الجديدة.");
      } catch {}
    }
  } else {
    const menuMessageId = Number(saved.mode.menu_message_id || 0);
    if (menuMessageId) {
      try {
        await telegram(env, "editMessageReplyMarkup", {
          chat_id: senderId, message_id: menuMessageId,
          reply_markup: editFieldsKeyboard(key, updated),
        });
      } catch (menuRefreshError) {
        // The draft was already committed to GitHub state above. A stale or
        // expired Telegram menu must never be reported as a storage failure.
        console.error("Post edit saved but field menu refresh failed:", menuRefreshError?.message || String(menuRefreshError));
        try {
          await ownerMessage(env, senderId, "تم حفظ التعديل بنجاح، لكن تعذر تحديث أزرار القائمة. افتح المنشور مجدداً لمتابعة التعديلات.");
        } catch {}
      }
    }
    const savedLabel = batchFields ? `تم حفظ ${saved.batch_count} حقول تلقائياً.` : `تم حفظ «${({title:"الاسم",version:"النسخة",format:"الصيغة",platform:"المنصة",size:"الحجم",password:"كلمة السر",language:"اللغة",rights:"الحقوق"})[field] || "البيانات"}» تلقائياً.`;
    await ownerMessage(env, senderId, `✅ ${savedLabel}`);
  }
  try {
    const latest = await readReviewState(env);
    await refreshPostReviewPreviews(env, key, latest.state);
    await refreshAdminQueueMessages(env, latest.state);
  } catch (refreshError) {
    console.error("Review previews/queue refresh failed after edit:", refreshError?.message || String(refreshError));
  }
  return true;
}

async function dispatchGitHubRuntime(env, eventType, clientPayload = {}) {
  if (!env.GITHUB_TOKEN) throw new Error("GitHub dispatch requires GITHUB_TOKEN.");
  const response = await fetch("https://api.github.com/repos/" + GITHUB_REPO + "/dispatches", {
    method: "POST",
    headers: {
      "accept": "application/vnd.github+json",
      "authorization": "Bearer " + env.GITHUB_TOKEN,
      "content-type": "application/json",
      "x-github-api-version": "2022-11-28",
      "user-agent": "MARCO-RX6-Telegram-Relay",
    },
    body: JSON.stringify({ event_type: eventType, client_payload: clientPayload }),
  });
  if (response.status !== 204) {
    const detail = await response.text().catch(() => "");
    throw new Error("GitHub Actions dispatch failed (" + response.status + "): " + detail.slice(0, 300));
  }
  return true;
}

async function relayTelegramUpdate(request, env) {
  if (!env.TELEGRAM_WEBHOOK_SECRET ||
      request.headers.get("x-telegram-bot-api-secret-token") !== env.TELEGRAM_WEBHOOK_SECRET) {
    return json({ ok: false, error: "Unauthorized webhook request" }, 401);
  }
  if (!env.GITHUB_TOKEN || !env.TELEGRAM_BOT_TOKEN) {
    return json({ ok: false, error: "Worker relay secrets are incomplete" }, 500);
  }
  let update;
  try { update = await request.json(); }
  catch { return json({ ok: false, error: "Invalid JSON" }, 400); }
  if (!update || (!update.message && !update.callback_query)) return json({ ok: true, ignored: true });
  let callbackAnswered = false;
  if (update.callback_query?.id) {
    try {
      await telegram(env, "answerCallbackQuery", {
        callback_query_id: update.callback_query.id,
        text: "تم استلام طلبك، جارٍ المعالجة…",
      });
      callbackAnswered = true;
    } catch (error) {
      console.warn("Immediate callback acknowledgement failed:", error?.message || String(error));
    }
  }
  try {
    await dispatchGitHubRuntime(env, "telegram_update", { update, callback_answered: callbackAnswered });
  } catch (error) {
    console.error("GitHub Telegram dispatch failed:", error?.message || String(error));
    return json({ ok: false, error: "GitHub Actions dispatch failed; Telegram may retry" }, 503);
  }
  return json({ ok: true, relayed: true });
}

async function receiveUpdate(request, env, ctx) {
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

  // Telegram retries webhook deliveries. Claim each update before any side
  // effect; completed deliveries are acknowledged without replaying actions.
  // A live claim returns 503 so Telegram can retry after the first attempt.
  const updateId = Number(update.update_id);
  let claimToken = "";
  let ledgerStub = null;
  if (Number.isSafeInteger(updateId) && updateId >= 0 && env.UPDATE_LEDGER) {
    ledgerStub = env.UPDATE_LEDGER.get(env.UPDATE_LEDGER.idFromName("telegram-updates"));
    const response = await ledgerStub.fetch("https://update-ledger/claim", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ update_id: updateId }),
    });
    if (!response.ok) return json({ ok: false, error: "Update deduplication temporarily unavailable" }, 503);
    const claim = await response.json();
    if (claim.status === "completed") return json({ ok: true, duplicate: true });
    if (claim.status === "busy") return json({ ok: false, retry: true }, 503);
    claimToken = String(claim.token || "");
    if (!claimToken) return json({ ok: false, error: "Update claim was not issued" }, 503);
  }

  const processInBackground = async () => {
    try {
      const callback = update.callback_query;
      if (ledgerStub && callback?.id) {
        const data = String(callback.data || "");
        const action = data.split(":", 1)[0];
        const isNavigation = action === "panel" || action === "cmdmenu" || [
          "view", "detailsmore", "detailsless", "reviewnext", "reviewprev",
        ].includes(action);
        if (isNavigation) {
          const actionKey = [
            String(callback.from?.id || ""),
            String(callback.message?.chat?.id || ""),
            String(callback.message?.message_id || ""),
            data,
          ].join("|");
          const actionResponse = await ledgerStub.fetch("https://update-ledger/claim-action", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ update_id: updateId, action_key: actionKey }),
          });
          if (!actionResponse.ok) throw new Error("Callback action guard unavailable");
          const actionClaim = await actionResponse.json();
          if (actionClaim.status === "duplicate") {
            try {
              await telegram(env, "answerCallbackQuery", {
                callback_query_id: callback.id,
                text: "القائمة قيد التحديث، انتظر لحظة.",
              });
            } catch {}
            if (ledgerStub && claimToken) {
              const completed = await ledgerStub.fetch("https://update-ledger/complete", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ update_id: updateId, token: claimToken }),
              });
              if (!completed.ok) console.error("Duplicate navigation update could not be marked completed.");
            }
            return;
          }
        }
      }

      let callbackAnswered = false;
      if (callback?.id) {
        try {
          await telegram(env, "answerCallbackQuery", {
            callback_query_id: callback.id,
            text: "تم استلام طلبك، جارٍ المعالجة…",
          });
          callbackAnswered = true;
        } catch (error) {
          console.warn("Immediate callback acknowledgement failed:", error?.message || String(error));
        }
      }

      const response = await processTelegramUpdate(update, env, callbackAnswered);
      if (ledgerStub && claimToken) {
        if (response.status >= 500) {
          await ledgerStub.fetch("https://update-ledger/release", {
            method: "POST",
            body: JSON.stringify({ update_id: updateId, token: claimToken }),
          });
        } else {
          const completed = await ledgerStub.fetch("https://update-ledger/complete", {
            method: "POST",
            body: JSON.stringify({ update_id: updateId, token: claimToken }),
          });
          if (!completed.ok) console.error("Telegram update processed but completion marker failed; lease will recover it.");
        }
      }
    } catch (error) {
      if (ledgerStub && claimToken) {
        try {
          await ledgerStub.fetch("https://update-ledger/release", {
            method: "POST",
            body: JSON.stringify({ update_id: updateId, token: claimToken }),
          });
        } catch {}
      }
      console.error("Telegram update processing failed:", error?.message || String(error));
    }
  };

  // Acknowledge Telegram immediately after the durable update claim. The
  // update lease prevents duplicate side effects while waitUntil keeps the
  // bot work alive after the webhook response.
  if (ctx?.waitUntil) {
    ctx.waitUntil(processInBackground());
    return json({ ok: true, accepted: true });
  }
  await processInBackground();
  return json({ ok: true, accepted: true });
}

export async function runTelegramUpdate(update, env, callbackAlreadyAnswered = false) {
  if (!update || typeof update !== "object") throw new Error("Invalid Telegram update payload.");
  const updateId = Number(update.update_id);
  if (Number.isSafeInteger(updateId) && updateId >= 0) {
    const existing = (await readReviewState(env)).state.processed_update_ids || [];
    if (existing.includes(updateId)) return json({ ok: true, duplicate: true });
  }
  const response = await processTelegramUpdate(update, env, callbackAlreadyAnswered);
  if (response.status >= 500) throw new Error("Telegram update processing returned HTTP " + response.status);
  if (Number.isSafeInteger(updateId) && updateId >= 0) {
    await mutateReviewState(env, (state) => {
      const ids = Array.isArray(state.processed_update_ids) ? state.processed_update_ids : [];
      if (ids.includes(updateId)) return { changed: false, result: false };
      state.processed_update_ids = [...ids, updateId].slice(-2000);
      return { changed: true, result: true };
    }, "chore: record processed Telegram update");
  }
  return response;
}

export async function processTelegramUpdate(update, env, callbackAlreadyAnswered = false) {
  if (update.message && await processFastCommand(env, update.message)) {
    await cleanupIncomingPrivateMessage(env, update.message);
    return json({ ok: true, processed: "command" });
  }


  if (update.message || update.callback_query) {
    try {
      const state = await readReviewState(env);
      const callbackData = String(update.callback_query?.data || "");
      const controlCallback = callbackData.startsWith("system:") || callbackData.startsWith("panel:");
      if (state.state.bot_enabled === false && !controlCallback) {
        if (update.message?.chat?.type === "private") {
          const sender = String(update.message.from?.id || "");
          if (sender && sender !== String(state.state.owner_id || "")) {
            await ownerMessage(env, sender, "⏸ البوت متوقف مؤقتاً. يرجى المحاولة لاحقاً.");
          }
        }
        if (update.callback_query?.id) {
          await telegram(env, "answerCallbackQuery", { callback_query_id: update.callback_query.id, text: "البوت متوقف مؤقتاً." });
        }
        if (update.message) await cleanupIncomingPrivateMessage(env, update.message);
        return json({ ok: true, paused: true });
      }
    } catch {
      // Fail open only for normal operation if state lookup is temporarily unavailable.
    }
  }

  // Apply post edits directly in the Worker. Do not route these replies through
  // GitHub Actions: the edit session is already stored in GitHub state and
  // Actions runner availability must not determine whether the bot responds.
  if (update.message) {
    try {
      if (await processReviewEditMessage(env, update.message)) {
        await cleanupIncomingPrivateMessage(env, update.message);
        return json({ ok: true, processed: "post_edit" });
      }
    } catch (error) {
      const senderId = String(update.message.from?.id || "");
      let persistedImage = false;
      let stagedImage = false;
      const photos = Array.isArray(update.message.photo) ? update.message.photo : [];
      const incomingFileId = bestTelegramPhoto(update.message);
      if (senderId && incomingFileId) {
        try {
          const latest = await readReviewState(env);
          persistedImage = Object.values(latest.state.pending || {}).some(post =>
            post && String(post.image_file_id || "") === incomingFileId
          );
          stagedImage = Object.values(latest.state.edit_mode || {}).some(mode =>
            mode && String(mode.draft?.image_file_id || "") === incomingFileId
          );
        } catch (verifyError) {
          console.error("Could not verify image persistence after edit error:", verifyError?.message || String(verifyError));
        }
      }
      if (senderId) {
        try {
          if (persistedImage) {
            await ownerMessage(env, senderId, "تم حفظ صورة الغلاف بنجاح. إذا ظهرت رسالة خطأ سابقة فتجاهلها؛ الصورة محفوظة بالفعل.");
          } else if (stagedImage) {
            await ownerMessage(env, senderId, "تم استلام الصورة وحفظها ضمن التعديلات. اضغط «حفظ التعديلات» لإكمال حفظ المنشور.");
          } else {
            await ownerMessage(env, senderId, "تعذر تأكيد حفظ التعديل. لم أجد الصورة في بيانات المنشور؛ أعد المحاولة بعد فتح المنشور من جديد.");
          }
        } catch {}
      }
      console.error("Review edit message failed:", JSON.stringify({ message: error?.message || String(error), stack: error?.stack || "", persistedImage, stagedImage, timestamp: new Date().toISOString() }));
      await cleanupIncomingPrivateMessage(env, update.message);
      return json({ ok: true, processed: "post_edit_error_acknowledged" });
    }
  }
  // Keep group chatter and unsupported message types out of GitHub Actions.
  if (update.message) {
    // Keep the private admin chat tidy even when a message is not a command
    // or an active edit value. Group messages are never deleted by this helper.
    await cleanupIncomingPrivateMessage(env, update.message);
    return json({ ok: true, ignored: true, reason: "unhandled_message" });
  }

  if (update.callback_query?.id) {
    try {
      if (!callbackAlreadyAnswered) await telegram(env, "answerCallbackQuery", {
        callback_query_id: update.callback_query.id,
        text: "تم استلام طلبك، جارٍ المعالجة…",
      });
    } catch {
      // Continue processing even if Telegram's transient callback acknowledgement fails.
    }
    try {
      if (await processCommandMenuCallback(env, update.callback_query)) return json({ ok: true, processed: "command_menu_callback" });
      await processReviewCallback(env, update.callback_query);
    } catch (error) {
      // Do not return 5xx for Telegram callback updates: Telegram retries failed
      // webhook deliveries, which can create repeated admin error messages.
      // Report the failure in the callback alert only; never imply publishing succeeded.
      try {
        await telegram(env, "answerCallbackQuery", {
          callback_query_id: update.callback_query.id,
          text: "تعذر إكمال العملية. لم يتم تأكيد النشر.",
          show_alert: true,
        });
      } catch {
        // The callback may already be acknowledged or expired.
      }
      console.error("Review callback failed:", error?.message || String(error));
      return json({ ok: true, processed: "callback_error_acknowledged" });
    }
    return json({ ok: true, processed: "callback" });
  }


  // Telegram sends only message/callback updates configured by setWebhook.
  // Never forward unhandled updates to GitHub Actions; the Worker is the runtime.
  return json({ ok: true, ignored: true, reason: "unsupported_update_type" });
}


function decodeFeedText(value) {
  return String(value || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function atomTag(entry, name) {
  const match = entry.match(new RegExp("<" + name + "\\b[^>]*>([\\s\\S]*?)<\\/" + name + ">", "i"));
  return match ? decodeFeedText(match[1]).trim() : "";
}

function atomAttributes(tag) {
  const attrs = {};
  for (const match of String(tag || "").matchAll(/([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*("([^"]*)"|'([^']*)')/g)) {
    attrs[match[1]] = decodeFeedText(match[3] ?? match[4] ?? "");
  }
  return attrs;
}

function cleanFeedUrl(value) {
  try {
    const url = new URL(String(value || "").trim());
    url.search = "";
    url.hash = "";
    return url.toString();
  } catch {
    return String(value || "").trim();
  }
}

function normalizeArticleIdentity(value) {
  const cleaned = cleanFeedUrl(value);
  try {
    const url = new URL(cleaned);
    url.hostname = url.hostname.toLowerCase().replace(/^www\./, "");
    if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/+$/, "");
    return url.origin + url.pathname;
  } catch {
    return cleaned.replace(/\/+$/, "").toLowerCase();
  }
}

function plainHtml(value) {
  return decodeFeedText(value)
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/[\u200e\u200f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function extractAtomFields(markup) {
  const labels = {
    theme_name: ["اسم الثيم", "اسم التيم", "theme name"],
    size: ["الحجم", "حجم اللعبة", "size"],
    version: ["رقم النسخة", "النسخة", "الإصدار", "الاصدار", "version", "cusa"],
    format: ["الصيغة", "التنسيق", "format"],
    language: ["اللغة", "اللغات", "language"],
    password: ["كلمة السر", "كلمة المرور", "password", "pass"],
    rights: ["الحقوق", "الناشر", "credits", "rights"],
  };
  const source = decodeFeedText(markup).replace(/<br\s*\/?\s*>/gi, "\n");
  const blocks = [
    ...source.matchAll(/<(?:li|p|tr|td|div|span)\b[^>]*>([\s\S]*?)<\/(?:li|p|tr|td|div|span)>/gi),
  ];
  const plain = plainHtml(source);
  const candidates = [...blocks.map((item) => plainHtml(item[1])), ...plain.split(/[\n|•]+/)];
  const fields = {};
  for (const raw of candidates) {
    const value = String(raw || "").replace(/[：]/g, ":").replace(/\s+/g, " ").trim();
    if (!value) continue;
    for (const [key, names] of Object.entries(labels)) {
      if (fields[key]) continue;
      const labelPattern = names.join("|");
      const match = value.match(new RegExp("^\\s*(?:" + labelPattern + ")\\s*[:：=-]\\s*(.*?)\\s*$", "i"));
      if (match && match[1] && !/^(?:[-—:：]|n\/?a|غير محدد|unknown)$/i.test(match[1].trim())) {
        fields[key] = match[1].trim();
      }
    }
  }
  return fields;
}
function articleMetaValue(html, key) {
  for (const match of String(html || "").matchAll(/<meta\b[^>]*>/gi)) {
    const attrs = atomAttributes(match[0]);
    if (String(attrs.property || attrs.name || "").toLowerCase() === String(key).toLowerCase()) {
      const value = plainHtml(attrs.content || "");
      if (value) return value;
    }
  }
  return "";
}

export async function enrichBloggerArticle(post) {
  const articleUrl = new URL(String(post?.article_url || ""));
  const allowedHosts = new Set(["marcorx6.blogspot.com", "www.marcorx6.blogspot.com"]);
  if (!["http:", "https:"].includes(articleUrl.protocol) || !allowedHosts.has(articleUrl.hostname.toLowerCase())) {
    throw new Error("رابط المقال ليس من مدونة MARCO RX6.");
  }
  const response = await fetch(articleUrl.toString(), {
    headers: { accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8" },
  });
  if (!response.ok) throw new Error("تعذر فتح مقال Blogger (HTTP " + response.status + ").");
  if (response.url) {
    const finalUrl = new URL(response.url);
    if (!allowedHosts.has(finalUrl.hostname.toLowerCase())) throw new Error("تم تحويل رابط المقال إلى نطاق غير مسموح.");
  }
  const html = await response.text();
  const title = articleMetaValue(html, "og:title") ||
    articleMetaValue(html, "twitter:title") ||
    plainHtml((html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || "") ||
    plainHtml((html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "");
  const imageCandidates = [
    articleMetaValue(html, "og:image"),
    articleMetaValue(html, "twitter:image"),
    extractAtomImage(html),
    ...[...html.matchAll(/<media:thumbnail\b[^>]*>/gi)].map((match) => atomAttributes(match[0]).url || ""),
  ];
  const image = imageCandidates.find(isUsablePostImage) ||
    (isUsablePostImage(post.image_url) ? post.image_url : "");
  const fields = extractAtomFields(html);
  const enriched = { ...post };
  if (!String(enriched.title || "").trim() && title) enriched.title = title;
  if (!isUsablePostImage(enriched.image_url) && image) enriched.image_url = image;
  for (const [key, value] of Object.entries(fields)) {
    if (!String(enriched[key] || "").trim() && String(value || "").trim()) enriched[key] = value;
  }
  enriched.article_page_checked_at = new Date().toISOString();
  delete enriched.article_enrichment_error;
  return enriched;
}
function extractAtomImage(markup) {
  const html = decodeFeedText(markup);
  for (const match of html.matchAll(/<img\b[^>]*>/gi)) {
    const attrs = atomAttributes(match[0]);
    const before = html.slice(0, match.index);
    const anchors = [...before.matchAll(/<a\b[^>]*>/gi)];
    const lastAnchor = anchors.at(-1);
    const anchorEnd = before.toLowerCase().lastIndexOf("</a>");
    const linkedImage = lastAnchor && lastAnchor.index > anchorEnd
      ? atomAttributes(lastAnchor[0]).href || "" : "";
    const candidates = [linkedImage, attrs.src, attrs["data-src"], attrs["data-original"]];
    for (const candidate of candidates) {
      if (isUsablePostImage(candidate)) return candidate.replace(/\/s\d+(-c)?\//, "/s1600/");
    }
  }
  return "";
}

export async function parseAtomEntry(entry) {
  const id = atomTag(entry, "id");
  let title = plainHtml(atomTag(entry, "title"));
  const content = atomTag(entry, "content") || atomTag(entry, "summary");
  const alternate = [...entry.matchAll(/<link\b[^>]*\/?\s*>/gi)]
    .map((match) => atomAttributes(match[0]))
    .find((attrs) => attrs.rel === "alternate" && attrs.href);
  const articleUrl = cleanFeedUrl(alternate ? alternate.href : "");
  const categoryTerms = [...entry.matchAll(/<category\b[^>]*\/?\s*>/gi)]
    .map((match) => String(atomAttributes(match[0]).term || "").trim());
  const normalizeDigits = (value) => String(value || "").replace(/[٠-٩۰-۹]/g, (digit) => {
    const code = digit.codePointAt(0);
    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
  });
  const normalizedCategories = categoryTerms.map((tag) => normalizeDigits(tag).toLowerCase());
  const compactCategories = normalizedCategories.map((tag) => tag.replace(/[^a-z0-9]/g, ""));
  const categoryText = normalizedCategories.join(" ");
  const contentType = normalizedCategories.some((tag) =>
    /(?:^|[^a-z])themes?(?:$|[^a-z])/i.test(tag) || /ثيم(?:ات)?|تيم(?:ات)?/i.test(tag)
  ) ? "theme" : "game";
  const fields = extractAtomFields(content);
  if (contentType === "theme" && !title && fields.theme_name) title = fields.theme_name;
  const platformCandidates = contentType === "theme" ? ["PS3", "PS4"] : ["PS2", "PS3", "PS4", "PS5"];
  let platform = "";
  for (const candidate of platformCandidates) {
    const digit = candidate.slice(-1);
    const aliases = [candidate.toLowerCase(), "playstation" + digit];
    const arabicName = new RegExp("(?:بلاي\s*ستيشن|بلايستيشن|بلاى\s*ستيشن)\s*" + digit);
    if (compactCategories.some((tag) => aliases.some((alias) => tag.includes(alias))) || arabicName.test(categoryText)) {
      platform = candidate;
      break;
    }
  }
  const platformSignals = normalizeDigits([title, categoryText, plainHtml(content), fields.version || ""].join(" ")).toLowerCase();
  if (!platform) {
    for (const candidate of platformCandidates) {
      const digit = candidate.slice(-1);
      const aliases = new RegExp("\b(?:ps" + digit + "|playstation\s*" + digit + ")\b|بلاي\s*ستيشن\s*" + digit + "|بلايستيشن\s*" + digit, "i");
      if (aliases.test(platformSignals)) {
        platform = candidate;
        break;
      }
    }
  }
  const isArabicPs3 = contentType === "game" && platform === "PS3" &&
    /معرب|مترجم|تعريب|عربي|arabic|translated|translation/.test(platformSignals);
  const postId = id || articleUrl || title;
  if (!postId) return null;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(postId));
  const key = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("").slice(0, 16);
  return {
    key, post_id: postId, title, content_type: contentType, platform, is_arabic_ps3: isArabicPs3,
    article_url: articleUrl, image_url: extractAtomImage(content), ...fields,
    status: "pending", notification_status: "pending", notification_sent_to: [],
  };
}

function atomEntries(xml) {
  return [...String(xml || "").matchAll(/<entry(?:\s[^>]*)?>([\s\S]*?)<\/entry>/gi)].map((match) => match[1]);
}

function adminRecipients(state) {
  return [...new Set([
    String(state.owner_id || "").trim(),
    ...(Array.isArray(state.admins) ? state.admins.map((id) => String(id).trim()) : []),
  ].filter(Boolean))];
}

export async function pollBloggerOnWorker(env) {
  if (!env.GITHUB_TOKEN || !env.TELEGRAM_BOT_TOKEN) {
    throw new Error("Blogger polling requires GITHUB_TOKEN and TELEGRAM_BOT_TOKEN.");
  }
  const state = (await readReviewState(env)).state || {};
  if (state.bot_enabled === false) {
    console.log("Blogger poll skipped: bot is paused.");
    return { paused: true, discovered: 0, notified: 0 };
  }
  const feedUrl = String(env.BLOGGER_FEED_URL ||
    "https://marcorx6.blogspot.com/feeds/posts/default?alt=atom&max-results=25").trim();
  const response = await fetch(feedUrl, {
    headers: { accept: "application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8" },
  });
  if (!response.ok) throw new Error("Blogger feed request failed (HTTP " + response.status + ").");
  const xml = await response.text();
  const rawEntries = atomEntries(xml);
  if (!rawEntries.length && !/<feed\b/i.test(xml)) throw new Error("Blogger returned an unreadable Atom feed.");

  if (!state.initialized) {
    const baselinePosts = [];
    for (const raw of rawEntries) {
      const parsedPost = await parseAtomEntry(raw);
      if (parsedPost) baselinePosts.push(parsedPost);
    }
    const baseline = baselinePosts.map((post) => post.post_id).filter(Boolean);
    const baselineUrls = baselinePosts.map((post) => normalizeArticleIdentity(post.article_url)).filter(Boolean);
    await mutateReviewState(env, (current) => {
      current.seen = [...new Set([...(current.seen || []), ...baseline])].slice(-1000);
      current.seen_urls = [...new Set([...(current.seen_urls || []), ...baselineUrls])].slice(-1000);
      current.initialized = true;
      return { changed: true, result: true };
    }, "chore: initialize Cloudflare Blogger feed baseline");
    if (state.owner_id) {
      await telegram(env, "sendMessage", {
        chat_id: state.owner_id,
        text: "تمت مزامنة Blogger عبر Cloudflare. تم تسجيل " + baseline.length +
          " منشوراً سابقاً دون إرسالها للمراجعة. سأرسل المنشورات الجديدة فقط.",
      });
    }
    return { baseline: baseline.length, discovered: 0, notified: 0 };
  }

  const parsed = [];
  const pendingByArticle = new Map(Object.values(state.pending || {})
    .filter((item) => item && item.article_url)
    .map((item) => [normalizeArticleIdentity(item.article_url), item]));
  const seenIds = new Set(Array.isArray(state.seen) ? state.seen : []);
  const seenUrls = new Set((Array.isArray(state.seen_urls) ? state.seen_urls : [])
    .map(normalizeArticleIdentity));
  for (const raw of rawEntries) {
    let post = await parseAtomEntry(raw);
    if (!post) continue;
    const identity = normalizeArticleIdentity(post.article_url);
    const existing = pendingByArticle.get(identity);
    const isNew = !seenIds.has(post.post_id) && !seenUrls.has(identity) && !existing;
    const checkedAt = Date.parse(String(existing?.article_page_checked_at || ""));
    const needsRetry = existing?.status === "pending" && missingPostFields(existing).length > 0 &&
      (!Number.isFinite(checkedAt) || Date.now() - checkedAt >= 10 * 60_000);
    if (!isNew && !needsRetry) continue;
    if (existing) {
      post = { ...post };
      for (const field of ["title", "platform", "version", "format", "size", "password", "image_url", "image_file_id", "language", "rights"]) {
        if (String(existing[field] || "").trim() && !String(post[field] || "").trim()) post[field] = existing[field];
      }
    }
    try {
      post = await enrichBloggerArticle(post);
    } catch (error) {
      post.article_enrichment_error = String(error?.message || error).slice(0, 300);
      post.article_page_checked_at = new Date().toISOString();
      console.warn("Blogger article enrichment failed:", identity || post.post_id, post.article_enrichment_error);
    }
    parsed.push(post);
  }

  // Persist new articles and refresh incomplete pending articles from Blogger
  // without overwriting values already entered or corrected by an admin.
  const insertionResult = await mutateReviewState(env, (current) => {
    current.seen = Array.isArray(current.seen) ? current.seen : [];
    current.seen_urls = Array.isArray(current.seen_urls) ? current.seen_urls : [];
    current.pending = current.pending && typeof current.pending === "object" ? current.pending : {};
    const inserted = [];
    let refreshedCount = 0;
    let stateChanged = false;
    for (const post of parsed.slice().reverse()) {
      const articleIdentity = normalizeArticleIdentity(post.article_url);
      const existingPosts = Object.values(current.pending).filter(Boolean);
      const existingPost = existingPosts.find((item) =>
        articleIdentity && normalizeArticleIdentity(item.article_url) === articleIdentity
      );
      const alreadySeen = current.seen.includes(post.post_id);
      const alreadyPending = existingPosts.some((item) => item.post_id === post.post_id);
      const alreadySameArticle = Boolean(articleIdentity) && current.seen_urls.includes(articleIdentity);
      if (existingPost && existingPost.status === "pending" && missingPostFields(existingPost).length > 0) {
        let refreshed = false;
        for (const field of ["title", "platform", "version", "format", "size", "password", "image_url", "language", "rights"]) {
          const candidate = field === "image_url" && !isUsablePostImage(post[field]) ? "" : String(post[field] || "").trim();
          if (!String(existingPost[field] || "").trim() && candidate) {
            existingPost[field] = candidate;
            refreshed = true;
          }
        }
        if (!existingPost.image_file_id && !isUsablePostImage(existingPost.image_url) && isUsablePostImage(post.image_url)) {
          existingPost.image_url = post.image_url;
          refreshed = true;
        }
        if (post.article_page_checked_at && existingPost.article_page_checked_at !== post.article_page_checked_at) {
          existingPost.article_page_checked_at = post.article_page_checked_at;
          refreshed = true;
        }
        if (post.article_enrichment_error) {
          if (existingPost.article_enrichment_error !== post.article_enrichment_error) refreshed = true;
          existingPost.article_enrichment_error = post.article_enrichment_error;
        } else if (existingPost.article_enrichment_error) {
          delete existingPost.article_enrichment_error;
          refreshed = true;
        }
        if (refreshed) {
          existingPost.updated_at = new Date().toISOString();
          refreshedCount += 1;
          stateChanged = true;
        }
        if (!alreadySeen) { current.seen.push(post.post_id); stateChanged = true; }
        if (articleIdentity && !current.seen_urls.includes(articleIdentity)) {
          current.seen_urls.push(articleIdentity);
          stateChanged = true;
        }
        continue;
      }
      if (alreadySeen || alreadyPending || alreadySameArticle) {
        if (!alreadySeen) { current.seen.push(post.post_id); stateChanged = true; }
        if (articleIdentity && !current.seen_urls.includes(articleIdentity)) {
          current.seen_urls.push(articleIdentity);
          stateChanged = true;
        }
        continue;
      }
      current.pending[post.key] = post;
      current.seen.push(post.post_id);
      if (articleIdentity) current.seen_urls.push(articleIdentity);
      inserted.push(post.key);
      stateChanged = true;
    }
    const previousSeenLength = current.seen.length;
    const previousUrlsLength = current.seen_urls.length;
    current.seen = [...new Set(current.seen)].slice(-1000);
    current.seen_urls = [...new Set(current.seen_urls)].slice(-1000);
    if (current.seen.length !== previousSeenLength || current.seen_urls.length !== previousUrlsLength) stateChanged = true;
    return { changed: stateChanged, result: { inserted, refreshed: refreshedCount } };
  }, "chore: batch queue new Blogger posts for review");
  const insertedKeys = insertionResult.inserted || [];
  const refreshedExisting = insertionResult.refreshed || 0;
  const discovered = insertedKeys.length;

  let notified = 0;
  const freshState = (await readReviewState(env)).state;
  const recipients = adminRecipients(freshState);
  const delivered = [];
  const deliveryErrors = [];
  for (const [postKey, post] of Object.entries(freshState.pending || {})) {
    if (!post || post.status !== "pending" || post.notification_status === "sent") continue;
    const sentTo = new Set((Array.isArray(post.notification_sent_to) ? post.notification_sent_to : []).map(String));
    for (const recipient of recipients) {
      if (sentTo.has(recipient)) continue;
      const missing = missingPostFields(post);
      const status = missing.length ? "يحتاج استكمال بيانات" : "جاهز للمراجعة";
      try {
        const delivery = await sendReviewNotification(
          env,
          recipient,
          "منشور جديد في قائمة الانتظار\n" + String(post.title || "منشور بلا عنوان").slice(0, 180) + "\n" + (post.content_type === "theme" ? "🎨 القسم: THEMES\nالنسخة: " : "Operating System: ") + (({ PS4: "Playstation 4", PS2: "Playstation 2", PS5: "Playstation 5", PS3: "Playstation 3" }[String(post.platform || "").toUpperCase()] || "Not specified")) + "\n" + status,
          { inline_keyboard: [[{ text: "فتح قائمة الانتظار", callback_data: "panel:queue" }]] },
        );
        // An active edit is a true deferral, not a successful delivery. Leave
        // this recipient pending so the next poll notifies them after editing ends.
        if (delivery?.deferred && delivery.reason === "admin_edit_in_progress") continue;
        delivered.push({ postKey, recipient });
        sentTo.add(recipient);
        notified += 1;
      } catch (error) {
        deliveryErrors.push({ postKey, recipient, error: String(error?.message || error).slice(0, 240) });
        console.error("Blogger review notification failed:", postKey, recipient, error?.message || String(error));
      }
    }
  }

  // Commit successful deliveries together. Failed recipients remain pending
  // and are retried on the next poll without resending to successful recipients.
  if (delivered.length) {
    await mutateReviewState(env, (current) => {
      let changed = false;
      for (const { postKey, recipient } of delivered) {
        const saved = current.pending && current.pending[postKey];
        if (!saved || saved.status !== "pending") continue;
        saved.notification_sent_to = Array.isArray(saved.notification_sent_to) ? saved.notification_sent_to : [];
        if (!saved.notification_sent_to.map(String).includes(recipient)) {
          saved.notification_sent_to.push(recipient);
          changed = true;
        }
        const currentRecipients = adminRecipients(current);
        if (currentRecipients.every((id) => saved.notification_sent_to.map(String).includes(id)) &&
            saved.notification_status !== "sent") {
          saved.notification_status = "sent";
          changed = true;
        }
      }
      return { changed, result: true };
    }, "chore: batch record Blogger notification deliveries");
  }
  if (discovered > 0 || refreshedExisting > 0) await refreshAdminQueueMessages(env);
  if (deliveryErrors.length) {
    console.warn("Cloudflare Blogger notification retries pending:", JSON.stringify(deliveryErrors));
  }
  console.log("Cloudflare Blogger poll complete: feed=" + parsed.length +
    " discovered=" + discovered + " notifications=" + notified);
  return { discovered, notified, feedEntries: parsed.length };
}

async function startTelegramBloggerPoller(env) {
  const id = env.POLLERS.idFromName("marco-rx6-telegram-global");
  const stub = env.POLLERS.get(id);
  const response = await stub.fetch("https://poller/start", { method: "POST" });
  if (!response.ok) throw new Error("Unable to start Telegram Blogger poller: " + response.status);
}

export class TelegramUpdateLedger {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; }

  async fetch(request) {
    const url = new URL(request.url);
    if (request.method !== "POST" || !["/claim", "/claim-action", "/complete", "/release", "/cleanup"].includes(url.pathname)) {
      return new Response("Not found", { status: 404 });
    }
    if (url.pathname === "/cleanup") {
      return this.ctx.blockConcurrencyWhile(async () => {
        const now = Date.now();
        let removed = 0;
        for (const prefix of ["update:", "action:"]) {
          const entries = await this.ctx.storage.list({ prefix });
          for (const [entryKey, entry] of entries) {
            if (!entry || Number(entry.expires_at || 0) <= now) {
              await this.ctx.storage.delete(entryKey);
              removed += 1;
            }
          }
        }
        return Response.json({ ok: true, removed });
      });
    }
    let body;
    try { body = await request.json(); } catch { return Response.json({ error: "Invalid JSON" }, { status: 400 }); }
    const updateId = Number(body?.update_id);
    if (!Number.isSafeInteger(updateId) || updateId < 0) {
      return Response.json({ error: "Invalid update_id" }, { status: 400 });
    }
    const key = "update:" + updateId;
    return this.ctx.blockConcurrencyWhile(async () => {
      const now = Date.now();
      if (url.pathname === "/claim-action") {
        const actionKey = String(body?.action_key || "").slice(0, 512);
        if (!actionKey) return Response.json({ error: "Invalid action_key" }, { status: 400 });
        const actionStorageKey = "action:" + actionKey;
        const existingAction = await this.ctx.storage.get(actionStorageKey);
        if (existingAction && Number(existingAction.expires_at || 0) > now) {
          return Response.json({ status: "duplicate" });
        }
        await this.ctx.storage.put(actionStorageKey, { expires_at: now + 2_000 });
        return Response.json({ status: "claimed" });
      }
      if (url.pathname === "/claim") {
        const existing = await this.ctx.storage.get(key);
        if (existing?.status === "completed" && Number(existing.expires_at || 0) > now) {
          return Response.json({ status: "completed" });
        }
        if (existing?.status === "processing" && Number(existing.lease_until || 0) > now) {
          return Response.json({ status: "busy" });
        }
        const token = crypto.randomUUID();
        await this.ctx.storage.put(key, {
          status: "processing",
          token,
          lease_until: now + 5 * 60_000,
          expires_at: now + 48 * 60 * 60_000,
        });
        return Response.json({ status: "claimed", token });
      }
      const existing = await this.ctx.storage.get(key);
      if (!existing || existing.status !== "processing" || existing.token !== String(body?.token || "")) {
        return Response.json({ ok: false, stale: true }, { status: 409 });
      }
      if (url.pathname === "/release") {
        await this.ctx.storage.delete(key);
        return Response.json({ ok: true, released: true });
      }
      await this.ctx.storage.put(key, {
        status: "completed",
        completed_at: now,
        expires_at: now + 48 * 60 * 60_000,
      });
      return Response.json({ ok: true, completed: true });
    });
  }
}

export class TelegramBloggerPoller {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; }

  async fetch(request) {
    const url = new URL(request.url);
    if (request.method !== "POST" || url.pathname !== "/start") {
      return new Response("Not found", { status: 404 });
    }
    const started = await this.ctx.storage.get("started");
    const lastTick = await this.ctx.storage.get("lastTick");
    const alarm = await this.ctx.storage.getAlarm();
    if (!started || !alarm) {
      await this.ctx.storage.put("started", true);
      await this.ctx.storage.setAlarm(Date.now() + 1_000);
    }
    return Response.json({ ok: true, schedulerIntervalSeconds: 15, bloggerIntervalSeconds: 30, alarmScheduled: true });
  }

  async alarm() {
    const now = Date.now();
    await this.ctx.storage.put("lastTick", now);
    const tasks = [
      publishDueScheduledOnWorker(this.env).catch(error => {
        console.error("Cloudflare 15-second scheduled publishing failed:", error?.message || String(error));
      }),
    ];
    const lastBloggerPoll = typeof this.ctx.storage.get === "function"
      ? Number(await this.ctx.storage.get("lastBloggerPoll") || 0)
      : 0;
    if (!lastBloggerPoll || now - lastBloggerPoll >= 30_000) {
      await this.ctx.storage.put("lastBloggerPoll", now);
      tasks.push(pollBloggerOnWorker(this.env).catch(error => {
        console.error("Cloudflare Blogger 30-second poll failed:", error?.message || String(error));
      }));
    }
    const lastLedgerCleanup = typeof this.ctx.storage.get === "function"
      ? Number(await this.ctx.storage.get("lastLedgerCleanup") || 0)
      : 0;
    if (this.env.UPDATE_LEDGER && (!lastLedgerCleanup || now - lastLedgerCleanup >= 6 * 60 * 60_000)) {
      await this.ctx.storage.put("lastLedgerCleanup", now);
      const ledger = this.env.UPDATE_LEDGER.get(this.env.UPDATE_LEDGER.idFromName("telegram-updates"));
      tasks.push(ledger.fetch("https://update-ledger/cleanup", { method: "POST" }).then(response => {
        if (!response.ok) throw new Error("Telegram update ledger cleanup failed: " + response.status);
      }).catch(error => {
        console.error("Telegram update ledger cleanup failed:", error?.message || String(error));
      }));
    }
    try {
      await Promise.all(tasks);
    } finally {
      await this.ctx.storage.setAlarm(Date.now() + 15_000);
    }
  }
}

async function ensureActiveTelegramWebhook(env) {
  if (!env.TELEGRAM_WEBHOOK_SECRET || !env.TELEGRAM_BOT_TOKEN) return;
  const info = await telegram(env, "getWebhookInfo", {});
  const current = String(info?.url || "");
  if (!current) return;
  let target;
  try {
    target = new URL(current);
    target.pathname = "/telegram";
    target.search = "";
    target.hash = "";
  } catch {
    throw new Error("Telegram returned an invalid existing webhook URL.");
  }
  if (current === target.toString()) return;
  await telegram(env, "setWebhook", {
    url: target.toString(),
    secret_token: env.TELEGRAM_WEBHOOK_SECRET,
    allowed_updates: ["message", "callback_query"],
    drop_pending_updates: false,
  });
  console.log("Telegram webhook confirmed on the active bot endpoint.");
}

export default {
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(Promise.all([
      // Keep the one-minute cron as a recovery/fallback path. The Durable
      // Object alarm also checks every 15 seconds, and the publish lease
      // prevents both paths from sending the same scheduled post twice.
      publishDueScheduledOnWorker(env).catch(error => {
        console.error("Cloudflare scheduled Telegram publishing failed:", error?.message || String(error));
      }),
      startTelegramBloggerPoller(env).catch(error => {
        console.error("Cloudflare scheduler alarm could not be started:", error?.message || String(error));
      }),
      ensureActiveTelegramWebhook(env).catch(error => {
        console.error("Telegram webhook check failed:", error?.message || String(error));
      }),
    ]));
  },
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/privacy") {
      return privacyPage();
    }
    if (request.method === "GET" && url.pathname === "/setup-page") {
      return setupPage();
    }
    if (request.method === "GET" && url.pathname === "/") {
      return json({ service: "MARCO RX6 Telegram Webhook", status: "ready", build: "marco-rx6-telegram-runtime-2026-12-20", intervalSeconds: 60, schedulerIntervalSeconds: 15, bloggerIntervalSeconds: 30 });
    }
    if (request.method === "POST" && url.pathname === "/setup") {
      return registerWebhook(request, env);
    }
    if (request.method === "POST" && url.pathname === "/telegram-relay") {
      return relayTelegramUpdate(request, env);
    }
    if (request.method === "POST" && url.pathname === "/telegram") {
      return receiveUpdate(request, env, ctx);
    }
    return json({ ok: false, error: "Not found" }, 404);
  },
};
export { telegram };
