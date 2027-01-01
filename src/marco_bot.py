from __future__ import annotations

import hashlib
import html
import json
import os
import re
import sys
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo
from typing import Any
from urllib.parse import urlsplit, urlunsplit

import feedparser
import requests
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
STATE_PATH = ROOT / "data" / "state.json"
BOT_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN", "").strip()
OWNER_ID = os.getenv("OWNER_TELEGRAM_ID", "").strip()
FEED_URL = (
    os.getenv("BLOGGER_FEED_URL")
    or "https://marcorx6.blogspot.com/feeds/posts/default?alt=atom&max-results=25"
).strip()
CHANNELS = {"PS3": "@MARCO_RX1", "PS4": "@MARCO_RX3", "PS5": "@MARCO_RX9"}
THEMES_CHANNEL = "@MARCO_RX7"
def target_channel(platform: str | dict[str, Any], selected_channel: str = "") -> str:
    """Route theme posts to their dedicated channel and games by platform."""
    if isinstance(platform, dict):
        post = platform
        if post.get("content_type") == "theme":
            return THEMES_CHANNEL
        selected_channel = str(post.get("selected_channel") or selected_channel)
        platform = str(post.get("platform") or "")
    selected = (selected_channel or "").strip().upper()
    fallback = (platform or "").strip().upper()
    return CHANNELS.get(selected) or CHANNELS.get(fallback, "")
REQUIRED = ("title", "version", "format", "platform", "size", "password", "article_url", "image_url")
FIELD_LABELS = {
    "theme_name": ("اسم الثيم", "اسم التيم", "theme name"),
    "size": ("الحجم", "حجم اللعبة", "size"),
    "version": ("رقم النسخة", "النسخة", "الإصدار", "الاصدار", "version", "cusa"),
    "format": ("الصيغة", "التنسيق", "format"),
    "language": ("اللغة", "اللغات", "language"),
    "password": ("كلمة السر", "كلمة المرور", "password", "pass"),
    "rights": ("الحقوق", "الناشر", "credits", "rights"),
}


def clean_url(value: str) -> str:
    value = (value or "").strip()
    parts = urlsplit(value)
    return urlunsplit((parts.scheme, parts.netloc, parts.path, "", "")) if parts.scheme else value

def display_platform(platform: str) -> str:
    """Show full console names in Telegram while retaining short internal IDs."""
    names = {
        "PS4": "Playstation 4",
        "PS2": "Playstation 2",
        "PS5": "Playstation 5",
        "PS3": "Playstation 3",
    }
    value = (platform or "").strip().upper()
    return names.get(value, platform or "غير محدد")


def extract_fields(markup: str) -> dict[str, str]:
    soup = BeautifulSoup(markup or "", "html.parser")
    candidates: list[str] = []
    for item in soup.find_all(["li", "p", "tr", "td", "div", "span"]):
        text = " ".join(item.stripped_strings).replace("\u200f", "").replace("\u200e", "")
        normalized = re.sub(r"\s+", " ", text).strip()
        if normalized:
            candidates.append(normalized)
    candidates.extend(
        re.sub(r"\s+", " ", line).strip()
        for line in soup.get_text("\n", strip=True).splitlines()
        if line.strip()
    )

    fields: dict[str, str] = {}
    for normalized in candidates:
        for key, labels in FIELD_LABELS.items():
            if key in fields:
                continue
            for label in labels:
                match = re.match(
                    rf"^\s*{re.escape(label)}\s*[:：=\-]\s*(.*?)\s*$",
                    normalized,
                    re.I,
                )
                if match and match.group(1) and match.group(1).strip().lower() not in {
                    "n/a", "na", "unknown", "غير محدد", "-"
                }:
                    fields[key] = match.group(1).strip()
                    break
    return fields

def extract_image(markup: str) -> str:
    soup = BeautifulSoup(markup or "", "html.parser")
    for img in soup.find_all("img"):
        parent = img.find_parent("a")
        candidate = (parent.get("href") if parent else None) or img.get("src") or img.get("data-src")
        if candidate and candidate.startswith("http"):
            # Blogger's /s320/ thumbnail can usually be upgraded to the original image.
            candidate = re.sub(r"/s\d+(-c)?/", "/s1600/", candidate)
            return candidate
    return ""



def detect_platform(tags: list[str]) -> str:
    """Recognize Latin and Arabic Blogger labels, including PS3 Arabic."""
    normalized = [re.sub(r"[^A-Z0-9]", "", tag.upper()) for tag in tags]
    raw = " ".join(tags).replace("٣", "3").replace("۳", "3").lower()
    for candidate in ("PS2", "PS3", "PS4", "PS5"):
        aliases = (candidate, "PLAYSTATION" + candidate[-1])
        if any(alias in tag for tag in normalized for alias in aliases):
            return candidate
        digit = candidate[-1]
        if re.search(rf"(?:بلاي\s*ستيشن|بلايستيشن|بلاى\s*ستيشن)\s*{digit}", raw):
            return candidate
    return ""

def parse_entry(entry: Any) -> dict[str, Any]:
    content = ""
    if getattr(entry, "content", None):
        content = entry.content[0].get("value", "")
    if not content:
        content = getattr(entry, "summary", "")
    links = getattr(entry, "links", [])
    article_url = next((x.get("href", "") for x in links if x.get("rel") == "alternate"), "")
    if not article_url:
        article_url = getattr(entry, "link", "")
    tags = [str(x.get("term", "")).strip() for x in getattr(entry, "tags", [])]
    platform = detect_platform(tags)
    normalized_tags = " ".join(tags).replace("٣", "3").replace("۳", "3").lower()
    content_type = "theme" if any(
        re.search(r"(?:^|[^a-z])themes?(?:$|[^a-z])|ثيم(?:ات)?", tag, re.I)
        for tag in tags
    ) else "game"
    fields = extract_fields(content)
    title = html.unescape(getattr(entry, "title", "")).strip()
    if content_type == "theme" and not title:
        title = fields.get("theme_name", "")
    if content_type == "theme":
        signals = " ".join([title, normalized_tags, BeautifulSoup(content, "html.parser").get_text(" ", strip=True), fields.get("version", "")])
        if platform not in {"PS3", "PS4"}:
            platform = ""
            for candidate in ("PS3", "PS4"):
                digit = candidate[-1]
                if re.search(rf"\b(?:{candidate}|PLAYSTATION\s*{digit})\b|بلاي\s*ستيشن\s*{digit}|بلايستيشن\s*{digit}", signals, re.I):
                    platform = candidate
                    break
    is_arabic_ps3 = content_type == "game" and platform == "PS3" and (
        "ps3arabic" in re.sub(r"[^a-z0-9]", "", normalized_tags)
        or bool(re.search(r"(?:معرب|مترجم|تعريب)", normalized_tags))
    )
    image_url = extract_image(content)
    post_id = str(getattr(entry, "id", "") or article_url or title)
    key = hashlib.sha256(post_id.encode("utf-8")).hexdigest()[:16]
    return {
        "key": key,
        "post_id": post_id,
        "title": title,
        "content_type": content_type,
        "platform": platform,
        "is_arabic_ps3": is_arabic_ps3,
        "article_url": clean_url(article_url),
        "image_url": image_url,
        **fields,
        "status": "pending",
    }


def missing_fields(post: dict[str, Any]) -> list[str]:
    required = ("title", "platform", "format", "size", "password", "article_url") if post.get("content_type") == "theme" else REQUIRED
    missing = [name for name in required if name != "image_url" and not str(post.get(name, "")).strip()]
    platform = str(post.get("platform", "")).strip().upper()
    supported = {"PS3", "PS4"} if post.get("content_type") == "theme" else {"PS3", "PS4", "PS5"}
    if platform and platform not in supported and "platform" not in missing:
        missing.append("platform")
    if not post.get("image_url") and not post.get("image_file_id"):
        missing.append("image_url")
    return missing


def format_post(post: dict[str, Any]) -> str:
    if post.get("content_type") == "theme":
        return (
            f"اسـم الـثـيـم // ▼\n{post.get('title', '')}\n\n"
            f"الـنـسـخـة // ⫸ {display_platform(str(post.get('platform', '')))}\n\n"
            f"الـصـيـغـة // ⫸ {post.get('format', '')}\n\n"
            f"الـحـجـم // ⫸ {post.get('size', '')}\n\n"
            "⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯\n\n"
            f"رابـط التحميل ▼\n\n{post.get('article_url', '')}\n\n"
            f"كلمة السر\n\n{post.get('password', '')}\n\nRX6 / 𝘛𝘌𝘈𝘔"
        )
    # The redesigned template is exclusive to Arabic PS3 posts.
    values = {k: str(post.get(k, "")) for k in ("title", "version", "format", "platform", "size", "article_url", "password")}
    is_arabic_ps3 = str(post.get("platform", "")).strip().upper() == "PS3" and bool(post.get("is_arabic_ps3"))
    translation_line = "\nاللعبـة مترجمـة قوائـم وحـورات لــ اللغـة العربيـة\n" if is_arabic_ps3 else ""
    return (
        f"اسـم اللـعـبـة // ▼\n{values['title']}\n\n"
        f"رقـم الـنـسـخـة // ⫸ {values['version']}\n\n"
        f"الـصـيـغـة // ⫸ {values['format']}\n\n"
        f"نـظـام التشغيل // ⫸ {display_platform(values['platform'])}\n\n"
        f"الـحـجـم // ⫸ {values['size']}\n"
        f"{translation_line}\n"
        "⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯⌯\n\n"
        f"رابـط التحميل ▼\n\n{values['article_url']}\n\n"
        f"كلمة السر\n\n{values['password']}\n\nRX6 / 𝘛𝘌𝘈𝘔"
    )

def api(method: str, payload: dict[str, Any]) -> dict[str, Any]:
    if not BOT_TOKEN:
        raise RuntimeError("Missing TELEGRAM_BOT_TOKEN secret")
    try:
        response = requests.post(
            f"https://api.telegram.org/bot{BOT_TOKEN}/{method}",
            json=payload,
            timeout=25,
        )
        try:
            data = response.json()
        except ValueError as exc:
            # Never include the request URL: it contains the bot token.
            detail = (response.text or "").strip().replace("\n", " ")[:300]
            raise RuntimeError(
                f"Telegram API returned non-JSON response for {method} "
                f"(HTTP {response.status_code}): {detail or 'empty response'}"
            ) from exc
        if not data.get("ok"):
            error_code = data.get("error_code", response.status_code)
            description = str(data.get("description", "Unknown Telegram API error"))
            # Telegram's description is useful for diagnosis; never log the token or request URL.
            raise RuntimeError(
                f"Telegram API rejected {method} "
                f"(HTTP {response.status_code}, error {error_code}): {description[:300]}"
            )
        return data.get("result", {})
    except requests.RequestException as exc:
        raise RuntimeError(f"Telegram network request failed: {method}: {type(exc).__name__}") from exc


def send_user(user_id: str, text: str, reply_markup: dict[str, Any] | None = None) -> dict[str, Any]:
    payload: dict[str, Any] = {"chat_id": user_id, "text": text}
    # Keep the existing reply keyboard visible; only replace it when a new one is supplied.
    if reply_markup is not None:
        payload["reply_markup"] = reply_markup
    return api("sendMessage", payload)


def send_owner(state: dict[str, Any], text: str) -> None:
    owner_id = str(state.get("owner_id") or OWNER_ID).strip()
    if not owner_id:
        raise RuntimeError("Missing owner Telegram ID in state and OWNER_TELEGRAM_ID secret.")
    send_user(owner_id, text)


def admin_ids(state: dict[str, Any]) -> list[str]:
    owner = str(state.get("owner_id") or OWNER_ID)
    configured = [str(value) for value in state.get("admins", []) if str(value).isdigit()]
    return list(dict.fromkeys(([owner] if owner else []) + configured))


def audit(state: dict[str, Any], actor: str, action: str, target: str = "") -> None:
    log = state.setdefault("audit_log", [])
    log.append({"actor": actor, "action": action, "target": target})
    del log[:-100]

def remember_private_user(state: dict[str, Any], user: dict[str, Any]) -> None:
    """Remember users who contacted the bot so the owner can resolve their username."""
    user_id = str(user.get("id") or "")
    if not user_id.isdigit():
        return
    username = str(user.get("username") or "").strip().lstrip("@").lower()
    known = state.setdefault("known_users", {})
    # Remove outdated username aliases for this ID if the user changed their username.
    for key, value in list(known.items()):
        if str(value.get("id", "")) == user_id and key != username:
            del known[key]
    if username:
        known[username] = {
            "id": user_id,
            "username": username,
            "first_name": str(user.get("first_name") or ""),
            "last_name": str(user.get("last_name") or ""),
        }


def resolve_admin_target(value: str, state: dict[str, Any]) -> str | None:
    value = (value or "").strip()
    if re.fullmatch(r"[0-9]{5,15}", value):
        return value
    username = value.lstrip("@").lower()
    if not re.fullmatch(r"[a-z0-9_]{5,32}", username):
        return None
    record = state.get("known_users", {}).get(username)
    return str(record.get("id")) if record and str(record.get("id", "")).isdigit() else None


def keyboard(key: str, ready: bool) -> dict[str, Any]:
    rows = []
    if ready:
        rows.append([{"text": "✅ موافقة ونشر", "callback_data": f"approve:{key}"}])
    rows.extend([
        [{"text": "✏️ تعديل البيانات", "callback_data": f"edit:{key}"},
         {"text": "🖼 تغيير الصورة", "callback_data": f"image:{key}"}],
        [{"text": "🔀 تغيير القناة", "callback_data": f"channel:{key}"}],
    ])
    if ready:
        rows.append([{"text": "🗓 جدولة النشر", "callback_data": f"schedule:{key}"}])
    rows.append([{"text": "❌ رفض المنشور", "callback_data": f"reject:{key}"}])
    return {"inline_keyboard": rows}


def send_preview(post: dict[str, Any], state: dict[str, Any]) -> None:
    """Notify admins briefly; the full post is opened from the shared queue."""
    recipients = admin_ids(state)
    if not recipients:
        raise RuntimeError("No owner/admin recipients configured.")
    post["review_messages"] = []
    missing = missing_fields(post)
    status = "⚠️ يحتاج استكمال بيانات" if missing else "✅ جاهز للمراجعة"
    markup = {"inline_keyboard": [[
        {"text": "📥 فتح قائمة الانتظار", "callback_data": "panel:queue"}
    ]]}
    for recipient in recipients:
        send_user(
            recipient,
            f"📥 منشور جديد في قائمة الانتظار\n{post.get('title', 'منشور بلا عنوان')}\n{status}",
            markup,
        )



def validate_state(state: Any) -> dict[str, Any]:
    """Reject damaged state instead of silently replacing important bot data."""
    if not isinstance(state, dict):
        raise RuntimeError("Bot state is not a JSON object; refusing to overwrite it.")
    defaults: dict[str, Any] = {
        "offset": 0, "seen": [], "pending": {}, "edit_mode": {},
        "initialized": False, "admins": [], "audit_log": [],
        "known_users": {}, "bot_enabled": True,
    }
    for field, default in defaults.items():
        state.setdefault(field, default)
    expected = {
        "seen": list, "admins": list, "audit_log": list,
        "pending": dict, "edit_mode": dict, "known_users": dict,
    }
    for field, expected_type in expected.items():
        if not isinstance(state.get(field), expected_type):
            raise RuntimeError(
                f"Bot state field '{field}' is damaged; refusing to overwrite saved data."
            )
    for key, post in state["pending"].items():
        if not isinstance(post, dict):
            raise RuntimeError(
                f"Bot state post '{key}' is damaged; refusing to overwrite saved data."
            )
    if not isinstance(state.get("offset", 0), int) or isinstance(state.get("offset", 0), bool):
        raise RuntimeError("Bot state offset is invalid; refusing to overwrite saved data.")
    return state


def load_state() -> dict[str, Any]:
    STATE_PATH.parent.mkdir(parents=True, exist_ok=True)
    if not STATE_PATH.exists():
        state = {"offset": 0, "seen": [], "pending": {}, "edit_mode": {}, "initialized": False}
    else:
        try:
            state = json.loads(STATE_PATH.read_text(encoding="utf-8"))
        except (OSError, UnicodeError, json.JSONDecodeError) as exc:
            raise RuntimeError(
                "Bot state file cannot be read; it was left untouched. Restore it from GitHub file history before retrying."
            ) from exc
    state = validate_state(state)
    # Keep the owner ID already stored in the repository. A stale or mistyped
    # OWNER_TELEGRAM_ID secret must not silently lock the real owner out.
    if not str(state.get("owner_id") or "").strip() and OWNER_ID:
        state["owner_id"] = OWNER_ID
    return state


def save_state(state: dict[str, Any]) -> None:
    validate_state(state)
    STATE_PATH.parent.mkdir(parents=True, exist_ok=True)
    temporary_path = STATE_PATH.with_name(STATE_PATH.name + ".tmp")
    payload = json.dumps(state, ensure_ascii=False, indent=2) + "\n"
    temporary_path.write_text(payload, encoding="utf-8")
    os.replace(temporary_path, STATE_PATH)


def handle_callback(update: dict[str, Any], state: dict[str, Any], callback_answered: bool = False) -> None:
    query = update["callback_query"]
    user_id = str(query.get("from", {}).get("id", ""))
    data = query.get("data", "")
    if not callback_answered:
        api("answerCallbackQuery", {"callback_query_id": query["id"]})
    if user_id not in admin_ids(state):
        return
    action, _, key = data.partition(":")
    post = state["pending"].get(key)
    if not post:
        send_user(user_id, "هذا المنشور غير موجود أو تمت معالجته مسبقاً.")
        return
    if post.get("status") != "pending":
        send_user(user_id, "تمت معالجة هذا المنشور مسبقاً؛ لن أكرر النشر.")
        return
    if action == "approve":
        missing = missing_fields(post)
        channel = target_channel(post.get("platform", ""), post.get("selected_channel", ""))
        if missing:
            send_user(user_id, "لا يمكن النشر بعد. أكمل البيانات التالية أولاً: " + ", ".join(missing))
            return
        if not channel:
            send_user(user_id, "النشر متوقف بأمان: تعذر تحديد قناة المنصة (PS3/PS4/PS5). لم يُرسل أي منشور.")
            return
        try:
            photo = post.get("image_file_id") or post.get("image_url")
            api("sendPhoto", {"chat_id": channel, "photo": photo, "caption": format_post(post)})
        except RuntimeError:
            send_user(user_id, "تعذر النشر إلى القناة. تحقق من أن البوت مشرف ويملك صلاحية نشر الرسائل.")
            return
        post["status"] = "published"
        state["seen"].append(post["post_id"])
        send_user(user_id, f"✅ تم النشر بنجاح في {channel}: {post['title']}")
    elif action == "reject":
        post["status"] = "rejected"
        state["seen"].append(post["post_id"])
        send_user(user_id, f"تم رفض المنشور: {post['title']}")
    elif action == "edit":
        state["edit_mode"][user_id] = {"key": key, "mode": "field"}
        send_user(user_id, "أرسل التعديل بصيغة: اسم الحقل=القيمة\nالحقول: الاسم، النسخة، الصيغة، المنصة، الحجم، كلمة السر، اللغة، الحقوق.\nلإلغاء العملية اكتب «إلغاء»")
    elif action == "image":
        state["edit_mode"][user_id] = {"key": key, "mode": "image"}
        send_user(user_id, "أرسل صورة الغلاف الجديدة هنا. لإلغاء العملية اكتب «إلغاء».")


def main_reply_keyboard(is_admin: bool, is_owner: bool) -> dict[str, Any]:
    if is_admin:
        rows = [
            [{"text": "🏠 الرئيسية"}],
            [{"text": "⚙️ مركز الإدارة"}]
            + ([{"text": "👥 إدارة المشرفين"}] if is_owner else []),
            [{"text": "❓ المساعدة"}],
        ]
    else:
        rows = [[{"text": "🏠 الرئيسية"}, {"text": "❓ المساعدة"}]]
    # Keep the menu available in the chat instead of hiding it after each selection.
    return {"keyboard": rows, "resize_keyboard": True,
            "one_time_keyboard": False, "is_persistent": True,
            "input_field_placeholder": "اختر أمراً من القائمة…"}


def handle_message(update: dict[str, Any], state: dict[str, Any]) -> None:
    message = update.get("message", {})
    if message.get("chat", {}).get("type") != "private":
        return
    sender = message.get("from", {})
    user_id = str(sender.get("id", ""))
    remember_private_user(state, sender)

    incoming_text = (message.get("text") or "").strip()
    arabic_commands = (
        ("إضافة مشرف", "/addadmin"), ("حذف مشرف", "/removeadmin"),
        ("قائمة المشرفين", "/admins"), ("المشرفون", "/admins"),
        ("إدارة المشرفين", "/admins"), ("لوحة الإدارة", "/admin"), ("مركز الإدارة", "/admin"),
        ("مساعدة", "/adminhelp"), ("إلغاء", "/cancel"), ("ابدأ", "/start"), ("الرئيسية", "/start"),
        ("⚙️ لوحة الإدارة", "/admin"), ("⚙️ مركز الإدارة", "/admin"),
        ("👥 المشرفون", "/admins"), ("👥 إدارة المشرفين", "/admins"),
        ("❓ مساعدة", "/adminhelp"), ("❓ المساعدة", "/adminhelp"), ("🏠 ابدأ", "/start"), ("🏠 الرئيسية", "/start"),
    )
    for label, alias in arabic_commands:
        if incoming_text == label or incoming_text.startswith(label + " "):
            incoming_text = alias + incoming_text[len(label):]
            break
    command = incoming_text.split(maxsplit=1)[0].lower().split("@", 1)[0] if incoming_text else ""
    # /start is intentionally available to everyone; it registers their username.
    if command == "/start":
        is_owner = user_id == str(state.get("owner_id") or OWNER_ID)
        is_admin = user_id in admin_ids(state)
        send_user(
            user_id,
            "مرحباً بك في مساعد إدارة MARCO RX6!\n\n"
            "تم تسجيل حسابك بنجاح. استخدم الأزرار أسفل الشاشة للوصول إلى الأوامر المتاحة لك.\n"
            + ("لديك صلاحيات الإدارة المعتمدة." if is_admin else "إذا أراد مالك البوت تعيينك مشرفاً، يمكنه إضافتك باستخدام @username الخاص بك."),
            main_reply_keyboard(is_admin, is_owner),
        )
        return
    if command in ("/admin", "/adminhelp", "/help"):
        send_user(
            user_id,
            "مساعد إدارة MARCO RX6\n"
            "الأوامر المتاحة (يمكنك كتابة الاسم العربي مباشرة):\n"
            "الأوامر الأصلية متاحة أيضاً: /start، /adminhelp، /admins، /addadmin، /removeadmin، /cancel\\n"
            "ابدأ — تسجيل الحساب\\n"
            "لوحة الإدارة — فتح لوحة التحكم\\n"
            "مساعدة — عرض التعليمات\n"
            "المشرفون — قائمة المشرفين (للمالك)\n"
            "إضافة مشرف @username أو المعرّف — إضافة مشرف (للمالك)\n"
            "حذف مشرف @username أو المعرّف — حذف مشرف (للمالك)\n"
            "إلغاء — إلغاء العملية الحالية\n"
            "تنبيه: أدوات الإدارة متاحة للمالك والمشرفين المعتمدين فقط."
        )
        return
    if user_id not in admin_ids(state):
        if command.startswith("/"):
            send_user(user_id, "⛔ هذا الأمر يتطلب صلاحية المالك أو مشرف معتمد.")
        return
    if command == "/admins":
        if user_id != str(state.get("owner_id") or OWNER_ID):
            send_user(user_id, "⛔ هذا الأمر متاح للمالك فقط.")
            return
        members = admin_ids(state)
        known_users = state.get("known_users", {})
        def admin_label(member: str) -> str:
            profile = next(
                (item for item in known_users.values() if str(item.get("id", "")) == member),
                {},
            )
            username = str(profile.get("username") or "").strip().lstrip("@").lower()
            display_name = " ".join(
                part for part in (str(profile.get("first_name") or ""), str(profile.get("last_name") or ""))
                if part
            ).strip()
            return f"@{username}" if username else (display_name or f"المعرّف: {member}")
        lines = [
            f"{'👑 المالك' if index == 0 else '🛡 المشرف'} · {admin_label(member)}"
            for index, member in enumerate(members)
        ]
        send_user(user_id, "إدارة المشرفين\n" + "\n".join(lines))
        return
    if command in ("/addadmin", "/removeadmin"):
        if user_id != str(state.get("owner_id") or OWNER_ID):
            send_user(user_id, "⛔ إدارة المشرفين متاحة للمالك فقط.")
            return
        parts = incoming_text.split(maxsplit=1)
        target = incoming_text[len(command):].strip()
        resolved_target = resolve_admin_target(target, state)
        if not resolved_target:
            if target.startswith("@"):
                send_user(user_id, "لم أجد اسم المستخدم. يجب أن يرسل الشخص /start أولاً أو يضغط «ابدأ» داخل البوت حتى يتم تسجيله، ثم أعد المحاولة. ويمكنك استخدام المعرّف الرقمي مباشرة.")
            else:
                send_user(user_id, "أرسل اسم مستخدم مسجلاً بعد أن يرسل صاحبه «ابدأ»، أو أرسل المعرّف الرقمي الصحيح. مثال: إضافة مشرف @username")
            return
        target = resolved_target
        admins = state.setdefault("admins", [])
        admins[:] = [str(value) for value in admins]
        if target == str(state.get("owner_id") or OWNER_ID):
            send_user(user_id, "المالك يمتلك جميع الصلاحيات بالفعل.")
            return
        if command == "/addadmin":
            if target in admins:
                send_user(user_id, "هذا المستخدم مشرف بالفعل.")
                return
            admins.append(target)
            known = state.get("known_users", {})
            profile = next((item for item in known.values() if str(item.get("id", "")) == target), {})
            label = "@" + str(profile.get("username")) if profile.get("username") else target
            audit(state, user_id, "admin_added", target)
            send_user(user_id, f"✅ تمت إضافة المشرف {label} (المعرّف: {target}).")
            send_user(target, "مرحباً بك في مساعد إدارة MARCO RX6. تم منحك صلاحية المشرف. أرسل /adminhelp للمساعدة.")
        else:
            if target not in admins:
                send_user(user_id, "هذا المستخدم ليس ضمن قائمة المشرفين.")
                return
            admins.remove(target)
            state.setdefault("edit_mode", {}).pop(target, None)
            audit(state, user_id, "admin_removed", target)
            send_user(user_id, f"تم سحب صلاحية المشرف {target}.")
        return
    mode = state["edit_mode"].get(user_id)
    if not mode:
        return
    if (message.get("text") or "").strip() in ("/cancel", "إلغاء"):
        state["edit_mode"].pop(user_id, None)
        send_user(user_id, "تم إلغاء التعديل.")
        return
    post = state["pending"].get(mode["key"])
    if not post:
        state["edit_mode"].pop(user_id, None)
        return
    if mode["mode"] == "schedule":
        value = (message.get("text") or "").strip()
        try:
            scheduled = datetime.strptime(value, "%Y-%m-%d %H:%M").replace(tzinfo=ZoneInfo("Africa/Casablanca"))
        except ValueError:
            send_user(user_id, "صيغة الموعد غير صحيحة. استخدم YYYY-MM-DD HH:MM بتوقيت المغرب.")
            return
        if scheduled <= datetime.now(ZoneInfo("Africa/Casablanca")):
            send_user(user_id, "يجب أن يكون الموعد في المستقبل. أرسل موعداً جديداً أو اكتب «إلغاء».")
            return
        post["scheduled_at"] = scheduled.isoformat()
        state["edit_mode"].pop(user_id, None)
        audit(state, user_id, "post_scheduled", mode["key"])
        channel = target_channel(post.get("platform", ""), post.get("selected_channel", ""))
        send_user(user_id, f"🗓 تمت جدولة «{post.get('title', 'المنشور')}» بتاريخ {scheduled.strftime('%Y-%m-%d %H:%M')} بتوقيت المغرب. سيتم النشر في {channel or 'قناة المنصة المحددة'} بعد حلول الموعد، ما لم تلغِ الجدولة.")
        return
    if mode["mode"] == "image":
        photos = message.get("photo", [])
        if not photos:
            send_user(user_id, "لم أجد صورة. أرسل الغلاف كصورة، وليس كملف.")
            return
        post["image_file_id"] = photos[-1]["file_id"]
        post["image_url"] = ""
    else:
        text = (message.get("text") or "").strip()
        if mode.get("field"):
            field = mode["field"]
            value = text
        else:
            if "=" not in text:
                send_user(user_id, "اكتب القيمة الجديدة مباشرة بعد اختيار الحقل.")
                return
            label, value = [part.strip() for part in text.split("=", 1)]
            aliases = {
                "الاسم": "title", "اسم اللعبة": "title", "النسخة": "version", "رقم النسخة": "version",
                "الصيغة": "format", "المنصة": "platform", "نظام التشغيل": "platform",
                "الحجم": "size", "كلمة السر": "password", "اللغة": "language", "الحقوق": "rights",
            }
            field = aliases.get(label.lower())
        if not field:
            send_user(user_id, "الحقل غير معروف. اضغط تعديل البيانات واختر أحد الحقول.")
            return
        if not value:
            send_user(user_id, "القيمة فارغة. أرسل القيمة الجديدة.")
            return
        if field == "platform":
            normalized = re.sub(r"\s+", " ", value.strip().upper())
            platform_aliases = {
                "PLAYSTATION 2": "PS2", "PLAYSTATION 3": "PS3",
                "PLAYSTATION 4": "PS4", "PLAYSTATION 5": "PS5",
            }
            value = platform_aliases.get(normalized, normalized)
            if value not in CHANNELS:
                send_user(user_id, "Supported publishing channels: Playstation 3, Playstation 4, and Playstation 5. Playstation 2 can be identified but has no configured publishing channel.")
                return
        post[field] = value
    state["edit_mode"].pop(user_id, None)
    audit(state, user_id, "post_edited", mode["key"])
    send_user(user_id, "تم حفظ التعديل. هذه معاينة البيانات المحدّثة:")
    if mode["mode"] == "image":
        api("sendPhoto", {"chat_id": user_id, "photo": post["image_file_id"], "caption": "🖼 تمت معاينة صورة الغلاف الجديدة."})
    send_user(user_id, format_post(post), keyboard(post["key"], not missing_fields(post)))


def process_update(update: Any, state: dict[str, Any], callback_answered: bool = False) -> None:
    """Process one valid Telegram update; ignore empty restart payloads safely."""
    if not isinstance(update, dict):
        return
    if "callback_query" in update:
        handle_callback(update, state, callback_answered=callback_answered)
    elif "message" in update:
        handle_message(update, state)


def poll_updates(state: dict[str, Any]) -> None:
    if not str(state.get("owner_id") or OWNER_ID).strip():
        raise RuntimeError("Missing owner Telegram ID in state and OWNER_TELEGRAM_ID secret.")
    result = api("getUpdates", {"offset": int(state.get("offset", 0)), "timeout": 0, "allowed_updates": ["message", "callback_query"]})
    for update in result:
        state["offset"] = max(int(state.get("offset", 0)), int(update["update_id"]) + 1)
        process_update(update, state)


def publish_due_scheduled(state: dict[str, Any]) -> None:
    now = datetime.now(ZoneInfo("Africa/Casablanca"))
    for key, post in list(state.get("pending", {}).items()):
        if post.get("status") != "pending" or not post.get("scheduled_at"):
            continue
        try:
            due = datetime.fromisoformat(str(post["scheduled_at"]))
            if due.tzinfo is None:
                due = due.replace(tzinfo=ZoneInfo("Africa/Casablanca"))
        except (TypeError, ValueError):
            post["status"] = "failed"
            post["last_error"] = "invalid_schedule"
            post.pop("scheduled_at", None)
            audit(state, "scheduler", "schedule_invalid", key)
            for recipient in admin_ids(state):
                send_user(recipient, f"⚠️ موعد نشر «{post.get('title', key)}» غير صالح. أُوقف النشر التلقائي لهذا المنشور؛ راجعه من السجل.")
            continue
        if due > now:
            continue
        missing = missing_fields(post)
        channel = target_channel(post.get("platform", ""), post.get("selected_channel", ""))
        if missing or not channel:
            post["status"] = "failed"
            post["last_error"] = "incomplete_or_platform_channel_unconfigured"
            audit(state, "scheduler", "scheduled_publish_failed", key)
            for recipient in admin_ids(state):
                send_user(recipient, f"⚠️ تعذّر نشر «{post.get('title', key)}» في موعده. راجع بيانات المنشور والمنصة المختارة.")
            continue
        try:
            published_message = api("sendPhoto", {
                "chat_id": channel,
                "photo": post.get("image_file_id") or post.get("image_url"),
                "caption": format_post(post),
            })
        except RuntimeError as exc:
            # A timeout may happen after Telegram accepted the message. Require
            # a human channel check before any retry to avoid duplicate posts.
            post["status"] = "failed"
            post["publish_uncertain"] = True
            post["publish_attempted_at"] = now.isoformat()
            post["last_error"] = str(exc)[:500]
            post.pop("scheduled_at", None)
            audit(state, "scheduler", "scheduled_publish_result_uncertain", key)
            for recipient in admin_ids(state):
                send_user(recipient, f"⚠️ تعذر تأكيد نتيجة نشر «{post.get('title', key)}». افحص القناة أولاً قبل إعادة المحاولة.")
            continue
        post["status"] = "published"
        post["published_at"] = now.isoformat()
        post["published_channel"] = channel
        if isinstance(published_message, dict) and published_message.get("message_id"):
            post["telegram_message_id"] = int(published_message["message_id"])
        post.pop("publish_uncertain", None)
        post.pop("last_error", None)
        post.pop("scheduled_at", None)
        if post.get("post_id") and post["post_id"] not in state.setdefault("seen", []):
            state["seen"].append(post["post_id"])
        audit(state, "scheduler", "scheduled_post_published", key)
        for recipient in admin_ids(state):
            send_user(recipient, f"✅ نُشر الموعد المجدول «{post.get('title', key)}» في {channel}.")

def poll_blogger(state: dict[str, Any]) -> None:
    publish_due_scheduled(state)
    feed = feedparser.parse(FEED_URL)
    bozo = bool(getattr(feed, "bozo", False))
    print(f"Blogger feed fetched: entries={len(feed.entries)} bozo={bozo}")
    if bozo and not feed.entries:
        detail = str(getattr(feed, "bozo_exception", "unknown feed error"))[:300]
        raise RuntimeError(f"Could not read Blogger feed: {detail}")
    # First run establishes a baseline, preventing old Blogger articles from flooding the review chat.
    if not state.get("initialized", False):
        state["seen"] = list(dict.fromkeys(
            str(getattr(entry, "id", "") or getattr(entry, "link", "") or getattr(entry, "title", ""))
            for entry in feed.entries
        ))
        state["initialized"] = True
        send_owner(state, f"✅ تم تفعيل مراقبة Blogger. تمت مزامنة {len(feed.entries)} منشوراً سابقاً دون نشرها. سأرسل المنشورات الجديدة للمراجعة فقط.")
        return
    seen = set(state.get("seen", []))
    pending_ids = {p.get("post_id") for p in state.get("pending", {}).values()}
    for entry in reversed(feed.entries):
        post = parse_entry(entry)
        if not post["post_id"] or post["post_id"] in seen or post["post_id"] in pending_ids:
            continue
        state["pending"][post["key"]] = post
        pending_ids.add(post["post_id"])
        print(f"New Blogger post queued: title={post.get('title', '')[:100]!r}, platform={post.get('platform') or 'unknown'}")
        send_preview(post, state)


def main() -> int:
    if not BOT_TOKEN:
        print("Configure TELEGRAM_BOT_TOKEN in GitHub Secrets.")
        return 2
    state = load_state()
    if state.get("bot_enabled") is False:
        print("MARCO RX6 bot is paused; skipping this run.")
        return 0
    if not str(state.get("owner_id") or OWNER_ID).strip():
        print("Set owner_id in data/state.json or configure OWNER_TELEGRAM_ID in GitHub Secrets.")
        return 2
    raw_update = os.getenv("TELEGRAM_UPDATE_JSON", "").strip()
    if raw_update:
        try:
            update = json.loads(raw_update)
        except json.JSONDecodeError as exc:
            raise RuntimeError("TELEGRAM_UPDATE_JSON is not valid JSON") from exc
        if isinstance(update, dict):
            process_update(
                update,
                state,
                callback_answered=os.getenv("TELEGRAM_CALLBACK_ANSWERED", "") == "1",
            )
        else:
            print("No Telegram update payload; continuing with the scheduled Blogger and publishing cycle.")
    elif os.getenv("SKIP_TELEGRAM_POLLING", "") != "1":
        poll_updates(state)
    if os.getenv("SKIP_BLOGGER_POLLING", "") == "1":
        # Cloudflare owns Blogger polling and scheduled Telegram publishing.
        # GitHub Actions only processes webhook updates and must never race
        # Cloudflare's publisher or publish the same scheduled post twice.
        if os.getenv("SKIP_SCHEDULED_PUBLISHING", "") != "1":
            publish_due_scheduled(state)
    else:
        poll_blogger(state)
    save_state(state)
    return 0


if __name__ == "__main__":
    sys.exit(main())
