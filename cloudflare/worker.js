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
  <p>توضح هذه السياسة كيفية تعامل بوت MARCO RX6 على Telegram مع المعلومات اللازمة لتقديم خدمات البحث عن الألعاب وإدارة المحتوى ومراجعته ونشره.</p>
  <h2>1. المعلومات التي تتم معالجتها</h2>
  <ul>
    <li>معرّف Telegram واسم المستخدم والاسم الظاهر، عند توفرها، للتعرّف على المستخدم وإدارة الصلاحيات.</li>
    <li>الرسائل وطلبات البحث وروابط المواقع التي يرسلها المستخدم إلى البوت.</li>
    <li>بيانات المنشورات وصورها وروابطها وحالات المراجعة والنشر، إضافة إلى سجلات الإجراءات الإدارية.</li>
    <li>نتائج البحث المؤقتة اللازمة لعرض النتائج والتنقل بينها.</li>
  </ul>
  <h2>2. كيف تُستخدم المعلومات</h2>
  <p>تُستخدم المعلومات لتشغيل البوت، وتنفيذ عمليات البحث، وإدارة حسابات المشرفين، ومراجعة المنشورات، وتنفيذ النشر الذي يوافق عليه مشرف مخوّل. تخضع المنشورات لمسار المراجعة المعتمد قبل النشر.</p>
  <h2>3. التخزين والخدمات الخارجية</h2>
  <p>يعتمد تشغيل البوت على Telegram وCloudflare وGitHub Actions وواجهات GitHub API. قد تُعالج أو تُخزّن بعض المعلومات، مثل معرّفات المستخدمين وبيانات المنشورات وحالة المراجعة، في مستودع المشروع أو سجلات التشغيل اللازمة لتقديم الخدمة. كما تخضع الرسائل التي يرسلها المستخدم إلى معالجة Telegram وفق سياسات Telegram.</p>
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
// Production destinations: each approved post goes to its platform channel.
const CHANNELS = { PS3: "@MARCO_RX1", PS4: "@MARCO_RX3", PS5: "@MARCO_RX9" };
function targetChannel(post) {
  const platform = String(post?.selected_channel || post?.platform || "").trim().toUpperCase();
  return CHANNELS[platform] || "";
}

async function githubStateRequest(env, method, body) {
  const response = await fetch(
    `https://api.github.com/repos/${GITHUB_REPO}/contents/${STATE_PATH}`,
    {
      method,
      headers: {
        "accept": "application/vnd.github+json",
        "authorization": `Bearer ${env.GITHUB_TOKEN}`,
        "content-type": "application/json",
        "x-github-api-version": "2022-11-28",
        "user-agent": "MARCO-RX6-Telegram-Worker",
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    },
  );
  return response;
}

function decodeBase64Utf8(value) {
  const binary = atob(value.replace(/\s/g, ""));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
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
      state: { offset: 0, seen: [], pending: {}, edit_mode: {}, initialized: false },
    };
  }
  if (!response.ok) throw new Error(`GitHub state read failed (HTTP ${response.status})`);
  const file = await response.json();
  return { sha: file.sha, state: JSON.parse(decodeBase64Utf8(file.content || "")) };
}

async function mutateReviewState(env, mutator) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const current = await readReviewState(env);
    const outcome = mutator(current.state);
    if (!outcome.changed) return outcome.result;
    const body = {
      message: "chore: process Telegram review action",
      content: encodeBase64Utf8(JSON.stringify(current.state, null, 2) + "\n"),
      branch: "main",
      ...(current.sha ? { sha: current.sha } : {}),
    };
    const response = await githubStateRequest(env, "PUT", body);
    if (response.ok) return outcome.result;
    if (response.status !== 409 && response.status !== 422) {
      throw new Error(`GitHub state update failed (HTTP ${response.status})`);
    }
  }
  throw new Error("Review state changed repeatedly; please retry the button.");
}

function missingPostFields(post) {
  const required = ["version", "format", "platform", "size", "password", "article_url"];
  const missing = required.filter((field) => !String(post?.[field] ?? "").trim());
  if (!post?.image_url && !post?.image_file_id) missing.push("image_url");
  return missing;
}

function formatApprovedPost(post) {
  const values = Object.fromEntries(
    ["title", "version", "format", "platform", "size", "article_url", "password"]
      .map((field) => [field, String(post?.[field] ?? "")]),
  );
  const platformNames = {
    PS2: "بلايستيشن 2",
    PS3: "بلايستيشن 3",
    PS4: "بلايستيشن 4",
    PS5: "بلايستيشن 5",
  };
  const platform = platformNames[values.platform.trim().toUpperCase()] || values.platform;
  return (
    `اسـم اللـعـبـة // ▼\n${values.title}\n\n` +
    `رقـم الـنـسـخـة // ⫸ ${values.version}\n\n` +
    `الـصـيـغـة // ⫸ ${values.format}\n\n` +
    `نـظـام التشغيل // ⫸ ${platform}\n\n` +
    `الـحـجـم // ⫸ ${values.size}\n\n` +
    "⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯\n\n" +
    `رابـط التحميل ▼\n\n${values.article_url}\n\n` +
    `كلمة السر\n\n${values.password}\n\nRX6 / 𝘛𝘌𝘈𝘔`
  );
}

async function ownerMessage(env, chatId, message) {
  // Preserve the user's reply keyboard; plain text responses must not hide it.
  await telegram(env, "sendMessage", {
    chat_id: chatId,
    text: message,
  });
}

// Track only navigation/control messages. Post previews, editing prompts,
// publishing confirmations, and search results are deliberately excluded.
async function sendAdminPanelMessage(env, chatId, message, replyMarkup) {
  const sent = await telegram(env, "sendMessage", {
    chat_id: chatId,
    text: message,
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  });
  await mutateReviewState(env, (state) => {
    state.admin_panel_messages = state.admin_panel_messages || {};
    const ids = Array.isArray(state.admin_panel_messages[String(chatId)])
      ? state.admin_panel_messages[String(chatId)] : [];
    ids.push(Number(sent.message_id));
    state.admin_panel_messages[String(chatId)] = ids.slice(-25);
    return { changed: true, result: true };
  });
  return sent;
}

async function clearAdminPanelMessages(env, chatId) {
  const ids = await mutateReviewState(env, (state) => {
    state.admin_panel_messages = state.admin_panel_messages || {};
    const saved = Array.isArray(state.admin_panel_messages[String(chatId)])
      ? state.admin_panel_messages[String(chatId)] : [];
    delete state.admin_panel_messages[String(chatId)];
    return { changed: saved.length > 0, result: saved };
  });
  // Telegram permits deleting bot messages in private chats only within its
  // deletion window. Ignore already-expired or already-removed messages.
  for (const messageId of ids || []) {
    try {
      await telegram(env, "deleteMessage", { chat_id: chatId, message_id: messageId });
    } catch {
      // Never let cleanup interfere with admin actions or post workflows.
    }
  }
}

function appendAudit(state, actor, action, target) {
  const log = Array.isArray(state.audit_log) ? state.audit_log : [];
  log.push({ actor: String(actor), action, target: String(target || "") });
  state.audit_log = log.slice(-100);
}

function editFieldsKeyboard(key) {
  const fields = [
    ["الاسم", "title"], ["النسخة", "version"],
    ["الصيغة", "format"], ["المنصة", "platform"],
    ["الحجم", "size"], ["كلمة السر", "password"],
    ["اللغة", "language"], ["الحقوق", "rights"],
  ];
  return { inline_keyboard: fields.map(([label, field]) => [{
    text: label, callback_data: `setfield:${key}:${field}`,
  }]) };
}

function reviewKeyboard(key, post) {
  const ready = missingPostFields(post).length === 0 &&
    ["PS3", "PS4", "PS5"].includes(String(post.platform || "").toUpperCase());
  const rows = [];
  if (ready) rows.push([{ text: "✅ موافقة ونشر", callback_data: `approve:${key}` }]);
  rows.push([
    { text: "✏️ تعديل البيانات", callback_data: `edit:${key}` },
    { text: "🖼 تغيير الصورة", callback_data: `image:${key}` },
  ]);
  rows.push([{ text: "🔀 تغيير القناة", callback_data: `channel:${key}` }]);
  if (ready) rows.push([{ text: "🗓 جدولة النشر", callback_data: `schedule:${key}` }]);
  rows.push([{ text: "❌ رفض المنشور", callback_data: `reject:${key}` }]);
  return { inline_keyboard: rows };
}


function adminPanelKeyboard(state = null, isOwner = false) {
  return { inline_keyboard: [
    [{ text: "📥 المنشورات المنتظرة", callback_data: "panel:queue" }],
    [{ text: "📊 الإحصائيات", callback_data: "panel:stats" }, { text: "🗂 السجل", callback_data: "panel:history" }],
    [{ text: "🧾 نشاط المشرفين", callback_data: "panel:audit" }],
    ...(isOwner ? [[{ text: state?.bot_enabled === false ? "▶️ تشغيل البوت" : "⏸ إيقاف البوت", callback_data: state?.bot_enabled === false ? "system:resume" : "system:pause" }, { text: "🔄 إعادة تشغيل", callback_data: "system:restart" }]] : []),
  ] };
}

function postCounts(state) {
  const posts = Object.values(state.pending || {});
  return Object.fromEntries(["pending", "publishing", "published", "rejected", "failed", "ignored"]
    .map((status) => [status, posts.filter((post) => post.status === status).length]));
}

function panelSummary(state) {
  const c = postCounts(state);
  return "🎛 مركز إدارة MARCO RX6\n\n" +
    `📥 بانتظار المراجعة: ${c.pending}\n⏳ قيد النشر: ${c.publishing}\n✅ منشورة: ${c.published}\n❌ مرفوضة: ${c.rejected}\n⚠️ فاشلة: ${c.failed}`;
}

function postListKeyboard(posts, action = "view") {
  const rows = posts.map((post) => [{
    text: `${post.status === "pending" ? "🟡" : post.status === "failed" ? "⚠️" : "📄"} ${String(post.title || "منشور بلا عنوان").slice(0,  forty())}`,
    callback_data: `${action}:${post.key}`,
  }]);
  rows.push([{ text: "⬅️ مركز الإدارة", callback_data: "panel:home" }]);
  return { inline_keyboard: rows };
}

function forty() { return 38; }

async function showPanel(env, chatId, state) {
  const isOwner = String(state.owner_id || "") === String(chatId);
  const status = state.bot_enabled === false ? "⏸ البوت متوقف مؤقتاً" : "🟢 البوت يعمل";
  await sendAdminPanelMessage(env, chatId, panelSummary(state) + `\n\nحالة التشغيل: ${status}`, adminPanelKeyboard(state, isOwner));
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
        const response = await fetch("https://api.github.com/repos/" + GITHUB_REPO + "/dispatches", {
          method: "POST",
          headers: { "accept": "application/vnd.github+json", "authorization": `Bearer ${env.GITHUB_TOKEN}`, "content-type": "application/json", "x-github-api-version": "2022-11-28", "user-agent": "MARCO-RX6-Telegram-Worker" },
          body: JSON.stringify({ event_type: "restart_bot", client_payload: { requested_by: String(chatId) } }),
        });
        if (!response.ok) {
          await ownerMessage(env, chatId, "تم تفعيل البوت، لكن تعذر تشغيل دورة المعالجة الجديدة. يمكنك إعادة المحاولة بعد التحقق من صلاحيات Actions في GitHub.");
          return;
        }
        await ownerMessage(env, chatId, "🔄 تم تفعيل البوت وإطلاق دورة معالجة جديدة عبر GitHub Actions. ملاحظة: Cloudflare Worker يعمل دون عملية دائمة؛ لذلك لا يحتاج إلى Restart تقليدي.");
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
    if (key === "home") {
      await clearAdminPanelMessages(env, chatId);
      const refreshed = await readReviewState(env);
      return showPanel(env, chatId, refreshed.state);
    }
    if (key === "queue") {
      const posts = Object.values(access.state.pending || {}).filter((post) => post.status === "pending").slice(0, 12);
      await telegram(env, "sendMessage", { chat_id: chatId, text: posts.length ? "📥 المنشورات المنتظرة — اختر منشوراً:" : "لا توجد منشورات منتظرة حالياً.", ...(posts.length ? { reply_markup: postListKeyboard(posts) } : { reply_markup: adminPanelKeyboard() }) });
      return;
    }
    if (key === "stats") {
      await sendAdminPanelMessage(env, chatId, panelSummary(access.state), adminPanelKeyboard());
      return;
    }
    if (key === "history") {
      const posts = Object.values(access.state.pending || {}).filter((post) => ["published", "rejected", "failed"].includes(post.status)).slice(-10).reverse();
      await telegram(env, "sendMessage", { chat_id: chatId, text: posts.length ? "🗂 آخر المنشورات المعالجة:" : "لا توجد منشورات في السجل حتى الآن.", ...(posts.length ? { reply_markup: postListKeyboard(posts) } : { reply_markup: adminPanelKeyboard() }) });
      return;
    }
    if (key === "audit") {
      const actionNames = {
        admin_added: "إضافة مشرف", admin_removed: "إزالة مشرف",
        post_deleted_from_queue: "حذف من قائمة الإدارة", failed_post_requeued: "إعادة للمراجعة",
        schedule_started: "بدء جدولة النشر", post_scheduled: "تحديد موعد النشر",
        scheduled_post_published: "نشر موعد مجدول", post_edited: "تعديل بيانات منشور",
      };
      const rows = (access.state.audit_log || []).slice(-10).reverse().map((item) => `• ${actionNames[item.action] || "نشاط إداري"} — ${item.target || "—"} (المعرّف: ${item.actor})`);
      await sendAdminPanelMessage(env, chatId, "🧾 أحدث نشاط للمشرفين\n\n" + (rows.join("\n") || "لا يوجد نشاط مسجّل حتى الآن."), adminPanelKeyboard());
      return;
    }
  }
  if (!["approve", "reject", "edit", "image", "setfield", "channel", "setchannel", "view", "delete", "retry", "schedule"].includes(action) || (["approve","reject","edit","image","setfield","channel","setchannel","view","delete","retry","schedule"].includes(action) && !key)) {
    await ownerMessage(env, chatId, "زر غير معروف.");
    return;
  }
  if (action === "view") {
    const post = access.state.pending?.[key];
    if (!post) return ownerMessage(env, chatId, "هذا المنشور غير موجود.");
    const rows = post.status === "pending" ? [...reviewKeyboard(key, post).inline_keyboard, [{ text: "🗑 حذف من قائمة الإدارة", callback_data: `delete:${key}` }], [{ text: "⬅️ مركز الإدارة", callback_data: "panel:home" }]]
      : post.status === "failed" ? [[{ text: "🔄 إعادة للمراجعة", callback_data: `retry:${key}` }, { text: "🗑 حذف", callback_data: `delete:${key}` }], [{ text: "⬅️ مركز الإدارة", callback_data: "panel:home" }]]
      : [[{ text: "⬅️ مركز الإدارة", callback_data: "panel:home" }]];
    await telegram(env, "sendMessage", { chat_id: chatId, text: `📄 ${post.title || "بلا عنوان"}\nالحالة: ${{pending:"بانتظار المراجعة",publishing:"قيد النشر",published:"تم النشر",rejected:"مرفوض",failed:"فشل النشر",ignored:"تم التجاهل"}[post.status] || post.status}\nالمنصة: ${post.platform || "غير محددة"}\nالقناة المحددة: ${post.selected_channel || post.platform || "غير محددة"}\nموعد النشر: ${post.scheduled_at || "غير مجدول"}\nرابط المقال: ${post.article_url || "—"}`, reply_markup: { inline_keyboard: rows } });
    return;
  }
  if (action === "delete") {
    const result = await mutateReviewState(env, (state) => {
      const post = state.pending?.[key];
      if (!post || !["pending", "failed"].includes(post.status)) return { changed: false, result: false };
      delete state.pending[key];
      appendAudit(state, senderId, "post_deleted_from_queue", key);
      return { changed: true, result: true };
    });
    await ownerMessage(env, chatId, result ? "🗑 تم حذف المنشور من قائمة الإدارة فقط؛ لم يتم حذف مقال Blogger." : "لا يمكن حذف هذا المنشور.");
    return;
  }
  if (action === "retry") {
    const result = await mutateReviewState(env, (state) => {
      const post = state.pending?.[key];
      if (!post || post.status !== "failed") return { changed: false, result: false };
      post.status = "pending";
      delete post.last_error;
      delete post.scheduled_at;
      appendAudit(state, senderId, "failed_post_requeued", key);
      return { changed: true, result: true };
    });
    await ownerMessage(env, chatId, result ? "تمت إعادة المنشور إلى قائمة المراجعة. راجعه ثم وافق عليه." : "لا يوجد منشور فاشل بهذا المعرف.");
    return;
  }
  if (action === "schedule") {
    const post = access.state.pending?.[key];
    if (!post || post.status !== "pending" || missingPostFields(post).length) return ownerMessage(env, chatId, "أكمل بيانات المنشور أولاً قبل جدولته.");
    await mutateReviewState(env, (state) => {
      state.edit_mode = state.edit_mode || {};
      state.edit_mode[senderId] = { key, mode: "schedule" };
      appendAudit(state, senderId, "schedule_started", key);
      return { changed: true, result: true };
    });
    await ownerMessage(env, chatId, "أرسل موعد النشر بتوقيت المغرب بهذا الشكل: YYYY-MM-DD HH:MM\nمثال: 2026-12-01 18:30\nلإلغاء العملية اكتب «إلغاء»");
    return;
  }

  if (action === "channel") {
    const post = access.state.pending?.[key];
    if (!post || post.status !== "pending") {
      await ownerMessage(env, chatId, "هذا المنشور غير متاح لتغيير القناة.");
      return;
    }
    await telegram(env, "editMessageReplyMarkup", {
      chat_id: chatId,
      message_id: query.message.message_id,
      reply_markup: { inline_keyboard: [
        [{ text: "🎮 بلايستيشن 3", callback_data: `setchannel:${key}:PS3` }],
        [{ text: "🎮 بلايستيشن 4", callback_data: `setchannel:${key}:PS4` }],
        [{ text: "🎮 بلايستيشن 5", callback_data: `setchannel:${key}:PS5` }],
      ] },
    });
    return;
  }

  if (action === "setchannel") {
    if (!["PS3", "PS4", "PS5"].includes(selectedField)) {
      await ownerMessage(env, chatId, "القناة المختارة غير صالحة.");
      return;
    }
    const result = await mutateReviewState(env, (state) => {
      const post = state.pending?.[key];
      if (!post || post.status !== "pending") {
        return { changed: false, result: { kind: "missing" } };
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
    }
    await ownerMessage(env, chatId, result.kind === "saved"
      ? `✅ تم حفظ وجهة النشر ${selectedField} لهذا المنشور وحده. سيتم النشر إلى القناة المطابقة للمنصة بعد الموافقة.`
      : "هذا المنشور غير موجود أو تمت معالجته مسبقاً.");
    return;
  }

  if (action === "setfield") {
    const allowedFields = ["title", "version", "format", "platform", "size", "password", "language", "rights"];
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
    const labels = { title: "الاسم", version: "النسخة", format: "الصيغة", platform: "المنصة", size: "الحجم", password: "كلمة السر", language: "اللغة", rights: "الحقوق" };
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
      if (missing.length || !["PS3", "PS4", "PS5"].includes(post.platform)) {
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

    try {
      await telegram(env, "sendPhoto", {
        chat_id: destination,
        photo: claim.post.image_file_id || claim.post.image_url,
        caption: formatApprovedPost(claim.post),
      });
    } catch (error) {
      await mutateReviewState(env, (state) => {
        const post = state.pending?.[key];
        if (!post || post.status !== "publishing") return { changed: false, result: null };
        post.status = "pending";
        delete post.publishing_at;
        return { changed: true, result: null };
      });
      await ownerMessage(env, chatId, `تعذر النشر إلى ${destination}. تحقق من أن البوت مشرف في القناة ويملك صلاحية النشر ثم حاول مجدداً.`);
      return;
    }

    try {
      await mutateReviewState(env, (state) => {
        const post = state.pending?.[key];
        if (!post || post.status !== "publishing") return { changed: false, result: null };
        post.status = "published";
        delete post.publishing_at;
        state.seen = Array.isArray(state.seen) ? state.seen : [];
        if (post.post_id && !state.seen.includes(post.post_id)) state.seen.push(post.post_id);
        return { changed: true, result: null };
      });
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
      if (post.status !== "pending") return { changed: false, result: { kind: "already" } };
      post.status = "rejected";
      appendAudit(state, senderId, "post_rejected", key);
      state.seen = Array.isArray(state.seen) ? state.seen : [];
      if (post.post_id && !state.seen.includes(post.post_id)) state.seen.push(post.post_id);
      return { changed: true, result: { kind: "rejected", title: post.title } };
    });
    await ownerMessage(env, chatId, result.kind === "rejected"
      ? `تم رفض المنشور: ${result.title}`
      : "هذا المنشور غير موجود أو تمت معالجته مسبقاً.");
    return;
  }

  const result = await mutateReviewState(env, (state) => {
    const post = state.pending?.[key];
    if (!post || post.status !== "pending") {
      return { changed: false, result: { kind: "missing" } };
    }
    state.edit_mode = state.edit_mode || {};
    state.edit_mode[senderId] = { key, mode: action === "edit" ? "field" : "image" };
    appendAudit(state, senderId, action === "edit" ? "post_edit_started" : "image_change_started", key);
    return { changed: true, result: { kind: "ready" } };
  });
  if (result.kind !== "ready") {
    await ownerMessage(env, chatId, "هذا المنشور غير موجود أو تمت معالجته مسبقاً.");
  } else if (action === "edit") {
    await telegram(env, "editMessageReplyMarkup", {
      chat_id: chatId,
      message_id: query.message.message_id,
      reply_markup: editFieldsKeyboard(key),
    });
  } else {
    await ownerMessage(env, chatId, "أرسل صورة الغلاف الجديدة هنا. لإلغاء العملية اكتب «إلغاء».");
  }
}

function commandMenuKeyboard(isAdmin, isOwner, botEnabled = true) {
  const rows = [
    [{ text: "🏠 الرئيسية", callback_data: "cmdmenu:home" }, { text: "❓ المساعدة", callback_data: "cmdmenu:help" }],
    [{ text: "🌐 البحث في المواقع", callback_data: "cmdmenu:websearch" }],
    ...(isAdmin ? [
      [{ text: "🔎 البحث في منشورات البوت", callback_data: "cmdmenu:find" }],
      [{ text: "⚙️ مركز الإدارة", callback_data: "cmdmenu:admin" }],
    ] : []),
    ...(isOwner ? [
      [{ text: botEnabled === false ? "▶️ تشغيل البوت" : "⏸ إيقاف البوت", callback_data: botEnabled === false ? "system:resume" : "system:pause" }],
      [{ text: "👥 قائمة المشرفين", callback_data: "cmdmenu:admins" }],
      [{ text: "➕ إضافة مشرف", callback_data: "cmdmenu:addadmin" }, { text: "➖ حذف مشرف", callback_data: "cmdmenu:removeadmin" }],
    ] : []),
    [{ text: "🙈 إخفاء لوحة الأزرار", callback_data: "cmdmenu:hide" }, { text: "👁 إظهار لوحة الأزرار", callback_data: "cmdmenu:show" }],
  ];
  return { inline_keyboard: rows };
}

function mainReplyKeyboard(isAdmin, isOwner) {
  const keyboard = [];
  if (isAdmin) {
    keyboard.push([{ text: "🏠 الرئيسية" }, { text: "🔎 البحث عن لعبة" }]);
    keyboard.push([{ text: "⚙️ مركز الإدارة" }, ...(isOwner ? [{ text: "👥 إدارة المشرفين" }] : [])]);
    keyboard.push([{ text: "❓ المساعدة" }]);
  } else {
    keyboard.push([{ text: "🏠 الرئيسية" }, { text: "❓ المساعدة" }]);
    keyboard.push([{ text: "🔎 بحث في المواقع" }]);
  }
  if (isAdmin) keyboard.push([{ text: "🌐 بحث في المواقع" }]);
  keyboard.push([{ text: "📋 جميع الأوامر" }]);
  return { keyboard, resize_keyboard: true, is_persistent: true, one_time_keyboard: false, input_field_placeholder: "اختر أمراً من القائمة…" };
}


function decodeHtml(value) {
  return String(value || "").replace(/&amp;/gi, "&").replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
}
function stripHtml(value) {
  return decodeHtml(String(value || "").replace(/<script\b[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ").trim();
}
function safePublicUrl(raw, base) {
  try {
    const url = new URL(raw, base), host = url.hostname.toLowerCase();
    if (!["http:", "https:"].includes(url.protocol) || !host ||
        host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") ||
        host.endsWith(".internal") || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) ||
        ![80, 443].includes(Number(url.port || (url.protocol === "https:" ? 443 : 80)))) return null;
    url.username = ""; url.password = ""; url.hash = "";
    return url;
  } catch { return null; }
}
async function fetchSearchPage(rawUrl, allowedHost) {
  let url = safePublicUrl(rawUrl);
  if (!url) return null;
  for (let hop = 0; hop < 4; hop += 1) {
    if (url.hostname !== allowedHost && !url.hostname.endsWith("." + allowedHost)) return null;
    let response;
    try {
      response = await fetch(url.toString(), {
        headers: { "user-agent": "Mozilla/5.0 (compatible; MARCO-RX6-Search/1.0)", "accept": "text/html,application/xhtml+xml" },
        redirect: "manual", signal: AbortSignal.timeout(9000),
      });
    } catch { return null; }
    if ([301,302,303,307,308].includes(response.status)) {
      const location = response.headers.get("location");
      if (!location) return null;
      url = safePublicUrl(location, url);
      if (!url) return null;
      continue;
    }
    if (!response.ok || !/text\/html|application\/xhtml\+xml/i.test(response.headers.get("content-type") || "")) return null;
    if (Number(response.headers.get("content-length") || 0) > 1800000) return null;
    return { html: (await response.text()).slice(0, 1800000), url: url.toString() };
  }
  return null;
}
function extractSiteResults(html, pageUrl, allowedHost) {
  const results = [], seen = new Set();
  const anchorPattern = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let match;
  while ((match = anchorPattern.exec(html)) && results.length < 80) {
    const hrefMatch = match[1].match(/\bhref\s*=\s*["']([^"']+)["']/i);
    if (!hrefMatch) continue;
    const target = safePublicUrl(hrefMatch[1], pageUrl);
    if (!target || (target.hostname !== allowedHost && !target.hostname.endsWith("." + allowedHost)) ||
        target.pathname === "/" || seen.has(target.toString())) continue;
    const inner = match[2], title = stripHtml(inner).slice(0, 180);
    const imageMatch = inner.match(/<img\b[^>]*(?:src|data-src)\s*=\s*["']([^"']+)["'][^>]*>/i);
    const image = imageMatch ? safePublicUrl(imageMatch[1], pageUrl)?.toString() : null;
    if (!title && !image) continue;
    seen.add(target.toString());
    results.push({ title: title || "صورة أو صفحة من الموقع", url: target.toString(), image });
  }
  const metaImage = html.match(/<meta\b[^>]*(?:property|name)\s*=\s*["'](?:og:image|twitter:image)["'][^>]*content\s*=\s*["']([^"']+)["'][^>]*>/i)
    || html.match(/<meta\b[^>]*content\s*=\s*["']([^"']+)["'][^>]*(?:property|name)\s*=\s*["'](?:og:image|twitter:image)["'][^>]*>/i);
  return { results, pageImage: metaImage ? safePublicUrl(metaImage[1], pageUrl)?.toString() : null };
}
function parseSiteSearch(text) {
  const value = String(text || "").trim();
  if (/^(?:ابحث|بحث)\s+عن\s+(.+)$/i.test(value)) return { site: "https://pspkg.com/ar/", query: value.match(/^(?:ابحث|بحث)\s+عن\s+(.+)$/i)[1].trim() };
  let match = value.match(/^(?:\/site_search|بحث في المواقع|ابحث في المواقع)\s+(\S+)\s*(?:\|\s*|\s+عن\s+)(.+)$/i);
  if (match) return { site: match[1], query: match[2].trim() };
  match = value.match(/^(?:ابحث|بحث)\s+في\s+(https?:\/\/\S+)\s+عن\s+(.+)$/i);
  if (match) return { site: match[1], query: match[2].trim() };
  match = value.match(/^(?:ابحث|بحث)\s+عن\s+(.+?)\s+في\s+(https?:\/\/\S+)$/i);
  if (match) return { site: match[2], query: match[1].trim() };
  return null;
}
function normalizeSearchText(value) {
  return String(value || "").normalize("NFKD").toLowerCase()
    .replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}
function searchRelevance(title, query) {
  const t=normalizeSearchText(title), q=normalizeSearchText(query);
  if(!t||!q) return 0;
  if(t===q) return 100;
  if(t.includes(q)) return 90;
  const tokens=q.split(/\s+/).filter(Boolean);
  const matched=tokens.filter(token=>t.includes(token)).length;
  return Math.round((matched/Math.max(tokens.length,1))*70) + (matched===tokens.length?10:0);
}
function searchCardKeyboard(session, index) {
  const rows=[];
  const nav=[];
  if(index>0) nav.push({text:"⬅️ السابق",callback_data:"srch:"+session.id+":"+(index-1)});
  nav.push({text:(index+1)+"/"+session.results.length,callback_data:"srch:"+session.id+":"+index});
  if(index<session.results.length-1) nav.push({text:"التالي ➡️",callback_data:"srch:"+session.id+":"+(index+1)});
  rows.push(nav);
  const item=session.results[index];
  rows.push([{text:"🌐 فتح صفحة اللعبة",url:item.url}]);
  if(item.download) rows.push([{text:"⬇️ رابط التحميل",url:item.download}]);
  return {inline_keyboard:rows};
}
function searchCardCaption(item, session, index) {
  const bits=["🎮 "+item.title,"🌐 المصدر: "+session.host];
  if(item.platform) bits.push("🎮 المنصة: "+item.platform);
  if(item.size) bits.push("💾 الحجم: "+item.size);
  bits.push("📄 صفحة اللعبة: "+item.url);
  if(item.download) bits.push("⬇️ رابط تحميل مستخرج من الصفحة");
  bits.push("النتيجة "+(index+1)+" من "+session.results.length);
  return bits.join("\n\n").slice(0,1020);
}
async function showSearchCard(env, chatId, session, index, messageId=null) {
  const item=session.results[index], caption=searchCardCaption(item,session,index), reply_markup=searchCardKeyboard(session,index);
  if(messageId) {
    if(item.image) {
      try {
        await telegram(env,"editMessageMedia",{chat_id:chatId,message_id:messageId,media:{type:"photo",media:item.image,caption},reply_markup});
        return;
      } catch {}
    }
    try {
      await telegram(env,"editMessageCaption",{chat_id:chatId,message_id:messageId,caption,reply_markup});
      return;
    } catch {}
    try {
      await telegram(env,"editMessageText",{chat_id:chatId,message_id:messageId,text:caption,reply_markup,disable_web_page_preview:false});
      return;
    } catch {}
  }
  if(item.image) {
    try { await telegram(env,"sendPhoto",{chat_id:chatId,photo:item.image,caption,reply_markup}); return; } catch {}
  }
  await telegram(env,"sendMessage",{chat_id:chatId,text:caption,reply_markup,disable_web_page_preview:false});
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
  if (["admin", "find", "admins", "addadmin", "removeadmin"].includes(action) && !isAdmin) {
    await ownerMessage(env, chatId, "⛔ هذا الأمر يتطلب صلاحية الإدارة.");
    return true;
  }
  if (["admins", "addadmin", "removeadmin"].includes(action) && !isOwner) {
    await ownerMessage(env, chatId, "⛔ هذا الأمر متاح للمالك فقط.");
    return true;
  }
  if (action === "hide") {
    await telegram(env, "sendMessage", { chat_id: chatId, text: "تم إخفاء لوحة الأزرار. استخدم «إظهار اللوحة» لإعادتها.", reply_markup: { remove_keyboard: true } });
    return true;
  }
  if (action === "show") {
    await telegram(env, "sendMessage", { chat_id: chatId, text: "تمت إعادة لوحة الأزرار.", reply_markup: mainReplyKeyboard(isAdmin, isOwner) });
    return true;
  }
  const prompts = {
    websearch: "أرسل اسم اللعبة للبحث، أو استخدم الصيغة:\nابحث في https://example.com عن اسم اللعبة",
    find: "أرسل: بحث ثم اسم اللعبة. مثال: بحث God of War",
    addadmin: "لإضافة مشرف، أرسل: إضافة مشرف @username أو إضافة مشرف ثم المعرّف الرقمي. يجب أن يفتح المستخدم البوت ويرسل «ابدأ» أولاً.",
    removeadmin: "لحذف مشرف، أرسل: حذف مشرف @username أو حذف مشرف ثم المعرّف الرقمي.",
  };
  if (prompts[action]) {
    await ownerMessage(env, chatId, prompts[action]);
    return true;
  }
  const commands = { home: "/start", help: "/adminhelp", admin: "/admin", admins: "/admins" };
  if (commands[action]) {
    await processFastCommand(env, { chat: query.message.chat, from: query.from, text: commands[action] });
    return true;
  }
  return true;
}

async function processSearchCallback(env, query) {
  const [prefix,id,indexText]=String(query.data||"").split(":");
  if(prefix!=="srch"||!id||!/^\d+$/.test(indexText||"")) return false;
  const sender=String(query.from?.id||""), chat=query.message?.chat;
  if(!sender||chat?.type!=="private"||String(chat.id)!==sender) return true;
  const current=await readReviewState(env), session=current.state.search_sessions?.[id];
  if(!session||String(session.owner)!==sender) {
    await ownerMessage(env,sender,"انتهت صلاحية جلسة البحث. أعد البحث عن اللعبة.");
    return true;
  }
  const index=Number(indexText);
  if(index<0||index>=session.results.length) return true;
  await showSearchCard(env,sender,session,index,query.message?.message_id||null);
  return true;
}
async function runSiteSearch(env, chatId, request) {
  const base=safePublicUrl(request.site);
  if(!base) { await ownerMessage(env,chatId,"⚠️ رابط الموقع غير صالح. أرسل رابطاً عاماً يبدأ بـ https:// أو http://"); return; }
  const query=String(request.query||"").slice(0,120).trim();
  if(!query) { await ownerMessage(env,chatId,"اكتب اسم اللعبة للبحث."); return; }
  const host=base.hostname.toLowerCase(), encoded=encodeURIComponent(query);
  const candidates=[
    new URL("/?s="+encoded,base.origin).toString(),
    new URL("/?q="+encoded,base.origin).toString(),
    new URL("/search?q="+encoded,base.origin).toString(),
    new URL("/search?query="+encoded,base.origin).toString(),
    new URL("/search/"+encoded,base.origin).toString(),
    new URL("/ar/?search="+encoded,base.origin).toString(),
    new URL("/ar/search?search="+encoded,base.origin).toString(),
    new URL("/ar/arabic-games/?search="+encoded,base.origin).toString(),
  ];
  await ownerMessage(env,chatId,"🔎 أبحث عن «"+query+"» داخل "+host+"…");
  const pool=[]; let pageImage=null;
  for(const candidate of [...new Set(candidates)]) {
    const page=await fetchSearchPage(candidate,host);
    if(!page) continue;
    const extracted=extractSiteResults(page.html,page.url,host);
    if(!pageImage) pageImage=extracted.pageImage;
    for(const item of extracted.results) {
      const score=searchRelevance(item.title,query);
      if(score<45) continue;
      const existing=pool.find(x=>x.url===item.url);
      if(!existing) pool.push({...item,score});
      else if(score>existing.score) Object.assign(existing,{...item,score});
    }
  }
  pool.sort((a,b)=>b.score-a.score);
  const results=[];
  for(const item of pool.slice(0,12)) {
    const page=await fetchSearchPage(item.url,host);
    let download=null,platform=null,size=null,image=item.image;
    if(page) {
      const titleMatch=page.html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
      if(titleMatch) item.title=stripHtml(titleMatch[1]).slice(0,180)||item.title;
      const imageMeta=page.html.match(/<meta\b[^>]*(?:property|name)\s*=\s*["']og:image["'][^>]*content\s*=\s*["']([^"']+)/i)
        ||page.html.match(/<meta\b[^>]*content\s*=\s*["']([^"']+)["'][^>]*(?:property|name)\s*=\s*["']og:image["']/i);
      if(imageMeta) image=safePublicUrl(imageMeta[1],page.url)?.toString()||image;
      const text=stripHtml(page.html);
      platform=text.match(/(?:الجهاز|المنصة|Platform)\s*:?\s*(PS[2345]|Nintendo Switch)/i)?.[1]||null;
      size=text.match(/(?:الحجم|Size)\s*:?\s*([\d.]+\s*(?:GB|MB|TB))/i)?.[1]||null;
      for(const link of page.html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
        const href=link[1].match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1];
        if(!href) continue;
        const label=stripHtml(link[2]);
        if(!/(تحميل|تنزيل|download|download now|تحميل الآن)/i.test(label)) continue;
        const target=safePublicUrl(href,page.url);
        if(target) { download=target.toString(); break; }
      }
    }
    results.push({title:item.title,url:item.url,image,download,platform,size});
  }
  if(!results.length) {
    await ownerMessage(env,chatId,"لم أجد نتائج مطابقة لاسم «"+query+"» في "+host+". جرّب اسماً أقصر أو تحقق من رابط الموقع.");
    return;
  }
  const id=crypto.randomUUID().replace(/-/g,"").slice(0,12);
  const session={id,owner:String(chatId),host,query,results,created_at:Date.now()};
  await mutateReviewState(env,state=>{
    state.search_sessions=state.search_sessions||{};
    for(const [key,value] of Object.entries(state.search_sessions)) if(Date.now()-Number(value.created_at||0)>86400000) delete state.search_sessions[key];
    state.search_sessions[id]=session;
    const keys=Object.keys(state.search_sessions);
    for(const key of keys.slice(0,Math.max(0,keys.length-30))) delete state.search_sessions[key];
    return {changed:true,result:true};
  });
  await ownerMessage(env,chatId,"📚 وجدت "+results.length+" نتيجة مرتبة حسب تطابق الاسم. استخدم التالي والسابق للتنقل داخل البطاقة.");
  await showSearchCard(env,chatId,session,0);
}

async function processFastCommand(env, message) {
  if (message.chat?.type !== "private") return false;
  let incoming = String(message.text || "").trim();
  if (["📋 جميع الأوامر", "جميع الأوامر", "الأوامر"].includes(incoming)) {
    const menuUserId = String(message.from?.id || "");
    if (!menuUserId) return true;
    const current = await readReviewState(env);
    const ownerId = String(current.state.owner_id || "");
    const admins = Array.isArray(current.state.admins) ? current.state.admins.map(String) : [];
    const isOwner = menuUserId === ownerId;
    const isAdmin = isOwner || admins.includes(menuUserId);
    await telegram(env, "sendMessage", {
      chat_id: menuUserId,
      text: "📋 قائمة الأوامر\nاختر الإجراء الذي تريده من الأزرار التالية:",
      reply_markup: commandMenuKeyboard(isAdmin, isOwner, current.state.bot_enabled),
    });
    return true;
  }
  const directSiteSearch = parseSiteSearch(incoming);
  if (directSiteSearch) {
    await runSiteSearch(env, message.from?.id, directSiteSearch);
    return true;
  }
  if (incoming === "🔎 بحث في المواقع" || incoming === "🌐 بحث في المواقع" || incoming === "بحث في المواقع") {
    await ownerMessage(env, message.from?.id, "يمكنك البحث بطريقتين:\n1) ابحث عن God of War — بحث بالاسم في PSPKG.\n2) ابحث في https://example.com عن God of War — بحث داخل موقع تحدده أنت.");
    return true;
  }
  const arabicCommands = [
    ["إضافة مشرف", "/addadmin"], ["حذف مشرف", "/removeadmin"],
    ["قائمة المشرفين", "/admins"], ["المشرفون", "/admins"],
    ["إدارة المشرفين", "/admins"], ["لوحة الإدارة", "/admin"], ["مركز الإدارة", "/admin"],
    ["مساعدة", "/adminhelp"], ["إلغاء", "/cancel"], ["ابدأ", "/start"], ["الرئيسية", "/start"],
    ["بحث", "/find"], ["🔎 بحث عن لعبة", "/find"], ["🔎 البحث عن لعبة", "/find"],
    ["⚙️ لوحة الإدارة", "/admin"], ["⚙️ مركز الإدارة", "/admin"],
    ["👥 المشرفون", "/admins"], ["👥 إدارة المشرفين", "/admins"],
    ["❓ مساعدة", "/adminhelp"], ["❓ المساعدة", "/adminhelp"], ["🏠 ابدأ", "/start"], ["🏠 الرئيسية", "/start"],
  ];
  const arabicMatch = arabicCommands.find(([label]) => incoming === label || incoming.startsWith(label + " "));
  if (arabicMatch) incoming = arabicMatch[1] + incoming.slice(arabicMatch[0].length);
  const siteSearch = parseSiteSearch(incoming);
  if (siteSearch) {
    await runSiteSearch(env, message.from?.id, siteSearch);
    return true;
  }
  if (incoming === "🔎 بحث في المواقع" || incoming === "بحث في المواقع") {
    await ownerMessage(env, message.from?.id, "أرسل طلبك بهذا الشكل:\nابحث في https://example.com عن اسم اللعبة\n\nسيبحث البوت داخل الموقع المحدد فقط، دون Google.");
    return true;
  }
  const userId = String(message.from?.id || "");
  if (["إخفاء اللوحة", "اخفاء اللوحة"].includes(incoming)) {
    if (!userId) return true;
    await telegram(env, "sendMessage", {
      chat_id: userId,
      text: "تم إخفاء لوحة الأزرار. لإعادتها اكتب: إظهار اللوحة",
      reply_markup: { remove_keyboard: true },
    });
    return true;
  }
  if (["إظهار اللوحة", "اظهار اللوحة", "إرجاع اللوحة", "ارجاع اللوحة"].includes(incoming)) {
    if (!userId) return true;
    const current = await readReviewState(env);
    const ownerId = String(current.state.owner_id || "");
    const admins = Array.isArray(current.state.admins) ? current.state.admins.map(String) : [];
    const isOwner = userId === ownerId;
    const isAdmin = isOwner || admins.includes(userId);
    await telegram(env, "sendMessage", {
      chat_id: userId,
      text: "تمت إعادة لوحة الأزرار.",
      reply_markup: mainReplyKeyboard(isAdmin, isOwner),
    });
    return true;
  }
  const command = incoming.split(/\s+/, 1)[0].toLowerCase().split("@", 1)[0];
  if (!command.startsWith("/")) return false;
  const user = message.from || {};
  const userId = String(user.id || "");
  if (!userId) return true;
  const operatingState = await readReviewState(env);
  if (operatingState.state.bot_enabled === false && !["/admin", "/start"].includes(command)) {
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
    "إلغاء — إلغاء العملية الحالية\n" +
    "تنبيه: أدوات الإدارة متاحة للمالك والمشرفين المعتمدين فقط.";

  if (["/adminhelp", "/help"].includes(command)) {
    await ownerMessage(env, userId, helpText);
    return true;
  }
  if (command === "/admin") {
    await clearAdminPanelMessages(env, userId);
    const state = await readReviewState(env);
    const admins = Array.isArray(state.state.admins) ? state.state.admins.map(String) : [];
    if (userId !== String(state.state.owner_id || "") && !admins.includes(userId)) {
      await ownerMessage(env, userId, "⛔ هذا الأمر يتطلب صلاحية الإدارة.");
      return true;
    }
    await showPanel(env, userId, state.state);
    return true;
  }
  if (command === "/find") {
    const state = await readReviewState(env);
    const admins = Array.isArray(state.state.admins) ? state.state.admins.map(String) : [];
    if (userId !== String(state.state.owner_id || "") && !admins.includes(userId)) {
      await ownerMessage(env, userId, "⛔ هذا الأمر يتطلب صلاحية الإدارة.");
      return true;
    }
    const term = incoming.slice(command.length).trim().toLowerCase();
    if (!term) { await ownerMessage(env, userId, "اكتب: بحث ثم اسم اللعبة."); return true; }
    const matches = Object.values(state.state.pending || {}).filter((post) => String(post.title || "").toLowerCase().includes(term)).slice(0, 10);
    await telegram(env, "sendMessage", { chat_id: userId, text: matches.length ? `نتائج البحث عن: ${term}` : "لم أجد منشورات مطابقة.", ...(matches.length ? { reply_markup: postListKeyboard(matches) } : { reply_markup: adminPanelKeyboard() }) });
    return true;
  }

  if (command === "/start") await clearAdminPanelMessages(env, userId);

  const outcome = await mutateReviewState(env, (state) => {
    state.admins = Array.isArray(state.admins) ? state.admins.map(String) : [];
    state.edit_mode = state.edit_mode || {};
    state.audit_log = Array.isArray(state.audit_log) ? state.audit_log : [];
    state.known_users = state.known_users || {};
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
    if (command === "/start") {
      const isAdmin = admins.includes(userId);
      const isOwner = userId === ownerId;
      return { changed: true, result: { messages: [{
        chatId: userId,
        text: "مرحباً بك في مساعد إدارة MARCO RX6!\n\n" +
          "تم تسجيل حسابك بنجاح. استخدم الأزرار أسفل الشاشة للوصول إلى الأوامر المتاحة لك.\n" +
          (isAdmin ? "لديك صلاحيات الإدارة المعتمدة." : "إذا أراد مالك البوت تعيينك مشرفاً، يمكنه إضافتك باستخدام @username الخاص بك."),
        reply_markup: mainReplyKeyboard(isAdmin, isOwner),
      }] } };
    }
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
    if (typeof item === "string") await ownerMessage(env, userId, item);
    else await telegram(env, "sendMessage", { chat_id: item.chatId, text: item.text, ...(item.reply_markup ? { reply_markup: item.reply_markup } : {}) });
  }
  return true;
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

  if (update.message && await processFastCommand(env, update.message)) {
    return json({ ok: true, processed: "command" });
  }

  if (update.message || update.callback_query) {
    try {
      const state = await readReviewState(env);
      const callbackData = String(update.callback_query?.data || "");
      const controlCallback = callbackData.startsWith("system:") || callbackData.startsWith("panel:") || callbackData.startsWith("srch:");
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
        return json({ ok: true, paused: true });
      }
    } catch {
      // Fail open only for normal operation if state lookup is temporarily unavailable.
    }
  }

  if (update.callback_query?.id) {
    try {
      await telegram(env, "answerCallbackQuery", {
        callback_query_id: update.callback_query.id,
        text: "تم استلام طلبك، جارٍ المعالجة…",
      });
    } catch {
      // Continue processing even if Telegram's transient callback acknowledgement fails.
    }
    try {
      if (await processCommandMenuCallback(env, update.callback_query)) return json({ ok: true, processed: "command_menu_callback" });
      if (await processSearchCallback(env, update.callback_query)) return json({ ok: true, processed: "search_callback" });
      await processReviewCallback(env, update.callback_query);
    } catch (error) {
      const chatId = update.callback_query.message?.chat?.id;
      if (chatId && update.callback_query.message?.chat?.type === "private") {
        try {
          await ownerMessage(env, chatId, "تعذر إكمال العملية حالياً بسبب مشكلة في سجل المراجعة. لم يتم تأكيد النشر.");
        } catch {
          // Preserve the original processing failure.
        }
      }
      return json({ ok: false, error: "Review action processing failed" }, 500);
    }
    return json({ ok: true, processed: "callback" });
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
        client_payload: { update, callback_answered: false },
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
    if (request.method === "GET" && url.pathname === "/privacy") {
      return privacyPage();
    }
    if (request.method === "GET" && url.pathname === "/setup-page") {
      return setupPage();
    }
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
