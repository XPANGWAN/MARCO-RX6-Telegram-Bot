import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from types import SimpleNamespace

from src.marco_bot import admin_ids, audit, handle_message, keyboard, main_reply_keyboard, poll_blogger, send_owner, target_channel


class AdminManagementTests(unittest.TestCase):
    def setUp(self):
        self.state = {
            "owner_id": "123456789",
            "admins": [],
            "pending": {},
            "edit_mode": {},
            "seen": [],
        }

    def test_owner_is_always_authorized_and_admins_are_unique(self):
        self.state["admins"] = ["222222222", "222222222", "123456789"]
        self.assertEqual(admin_ids(self.state), ["123456789", "222222222"])

    def test_only_owner_can_add_and_remove_admins(self):
        with patch("src.marco_bot.send_user") as send:
            handle_message({"message": {"chat": {"type": "private"}, "from": {"id": 123456789}, "text": "/addadmin 222222222"}}, self.state)
            self.assertEqual(self.state["admins"], ["222222222"])
            self.assertEqual(self.state["audit_log"][-1]["action"], "admin_added")

            handle_message({"message": {"chat": {"type": "private"}, "from": {"id": 222222222}, "text": "/removeadmin 333333333"}}, self.state)
            self.assertEqual(self.state["admins"], ["222222222"])
            send.assert_any_call("222222222", "⛔ إدارة المشرفين متاحة للمالك فقط.")

            handle_message({"message": {"chat": {"type": "private"}, "from": {"id": 123456789}, "text": "/removeadmin 222222222"}}, self.state)
            self.assertEqual(self.state["admins"], [])
            self.assertEqual(self.state["audit_log"][-1]["action"], "admin_removed")

    def test_start_registers_username_for_owner_lookup(self):
        update = {"message": {
            "chat": {"type": "private"},
            "from": {"id": 444444444, "username": "NewAdmin", "first_name": "New"},
            "text": "/start",
        }}
        with patch("src.marco_bot.send_user"):
            handle_message(update, self.state)
        self.assertEqual(self.state["known_users"]["newadmin"]["id"], "444444444")

    def test_admins_list_shows_usernames_instead_of_private_ids(self):
        self.state["admins"] = ["222222222"]
        self.state["known_users"] = {
            "ownername": {"id": "123456789", "username": "OwnerName"},
            "adminname": {"id": "222222222", "username": "AdminName"},
        }
        update = {"message": {
            "chat": {"type": "private"},
            "from": {"id": 123456789, "username": "OwnerName"},
            "text": "/admins",
        }}
        with patch("src.marco_bot.send_user") as send:
            handle_message(update, self.state)
        response = send.call_args.args[1]
        self.assertIn("@ownername", response)
        self.assertIn("@adminname", response)
        self.assertNotIn("123456789", response)
        self.assertNotIn("222222222", response)

    def test_add_and_remove_admin_by_registered_username(self):
        self.state["known_users"] = {
            "ahmed123": {"id": "222222222", "username": "ahmed123"}
        }
        with patch("src.marco_bot.send_user"):
            handle_message({"message": {"chat": {"type": "private"}, "from": {"id": 123456789}, "text": "/addadmin @Ahmed123"}}, self.state)
            self.assertEqual(self.state["admins"], ["222222222"])
            handle_message({"message": {"chat": {"type": "private"}, "from": {"id": 123456789}, "text": "/removeadmin @ahmed123"}}, self.state)
            self.assertEqual(self.state["admins"], [])

    def test_unknown_username_requires_start(self):
        with patch("src.marco_bot.send_user") as send:
            handle_message({"message": {"chat": {"type": "private"}, "from": {"id": 123456789}, "text": "/addadmin @unknownuser"}}, self.state)
        self.assertEqual(self.state["admins"], [])
        messages = [call.args[1] for call in send.call_args_list]
        self.assertTrue(any("/start" in message and "أولاً" in message and "تسجيله" in message for message in messages))

    def test_username_change_removes_stale_alias(self):
        self.state["known_users"] = {"oldname": {"id": "444444444", "username": "oldname"}}
        update = {"message": {"chat": {"type": "private"}, "from": {"id": 444444444, "username": "newname"}, "text": "/start"}}
        with patch("src.marco_bot.send_user"):
            handle_message(update, self.state)
        self.assertNotIn("oldname", self.state["known_users"])
        self.assertEqual(self.state["known_users"]["newname"]["id"], "444444444")

    def test_adminhelp_responds_even_before_admin_authorization(self):
        update = {"message": {
            "chat": {"type": "private"},
            "from": {"id": 555555555},
            "text": "/adminhelp",
        }}
        with patch("src.marco_bot.send_user") as send:
            handle_message(update, self.state)
        self.assertTrue(any("/addadmin" in call.args[1] for call in send.call_args_list))

    def test_edit_changes_only_the_selected_post(self):
        first = {"key": "first", "title": "Old title", "status": "pending"}
        second = {"key": "second", "title": "Untouched title", "status": "pending"}
        self.state["pending"] = {"first": first, "second": second}
        self.state["edit_mode"] = {
            "123456789": {"key": "first", "mode": "field", "field": "title"}
        }
        update = {"message": {
            "chat": {"type": "private"},
            "from": {"id": 123456789},
            "text": "Updated title",
        }}
        with patch("src.marco_bot.send_user"), patch("src.marco_bot.api"):
            handle_message(update, self.state)
        self.assertEqual(self.state["pending"]["first"]["title"], "Updated title")
        self.assertEqual(self.state["pending"]["second"]["title"], "Untouched title")
        self.assertNotIn("123456789", self.state["edit_mode"])

    def test_image_edit_changes_only_the_selected_post(self):
        self.state["pending"] = {
            "first": {"key": "first", "image_file_id": "old-first", "status": "pending"},
            "second": {"key": "second", "image_file_id": "keep-second", "status": "pending"},
        }
        self.state["edit_mode"] = {"123456789": {"key": "first", "mode": "image"}}
        update = {"message": {
            "chat": {"type": "private"},
            "from": {"id": 123456789},
            "photo": [{"file_id": "new-first"}],
        }}
        with patch("src.marco_bot.send_user"), patch("src.marco_bot.api"):
            handle_message(update, self.state)
        self.assertEqual(self.state["pending"]["first"]["image_file_id"], "new-first")
        self.assertEqual(self.state["pending"]["second"]["image_file_id"], "keep-second")

    def test_publish_due_scheduled_post_uses_test_channel_and_marks_seen(self):
        from src.marco_bot import publish_due_scheduled
        from datetime import datetime, timedelta
        from zoneinfo import ZoneInfo
        due = (datetime.now(ZoneInfo("Africa/Casablanca")) - timedelta(minutes=10)).isoformat()
        post = {
            "key": "scheduled1", "post_id": "blogger-1", "title": "Scheduled game",
            "platform": "PS4", "version": "CUSA12345", "format": "PKG",
            "size": "10GB", "password": "none", "article_url": "https://example.com/game",
            "image_url": "https://example.com/cover.jpg", "status": "pending", "scheduled_at": due,
        }
        state = {"owner_id": "123456789", "admins": [], "pending": {"scheduled1": post}, "seen": [], "audit_log": []}
        with patch("src.marco_bot.target_channel", return_value="@MARCO_RX6_TEST"), \
             patch("src.marco_bot.api") as api_call, patch("src.marco_bot.send_user"):
            publish_due_scheduled(state)
        api_call.assert_called_once()
        self.assertEqual(api_call.call_args.args[0], "sendPhoto")
        self.assertEqual(api_call.call_args.args[1]["chat_id"], "@MARCO_RX6_TEST")
        self.assertEqual(post["status"], "published")
        self.assertIn("blogger-1", state["seen"])
        self.assertNotIn("scheduled_at", post)

    def test_load_state_refuses_corrupt_json_without_overwriting_it(self):
        from src.marco_bot import load_state
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "state.json"
            original = "{ damaged json"
            path.write_text(original, encoding="utf-8")
            with patch("src.marco_bot.STATE_PATH", path):
                with self.assertRaisesRegex(RuntimeError, "left untouched"):
                    load_state()
            self.assertEqual(path.read_text(encoding="utf-8"), original)

    def test_load_state_refuses_wrong_root_or_damaged_collections(self):
        from src.marco_bot import load_state
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "state.json"
            for damaged in ("[]", json.dumps({"pending": []}), json.dumps({"admins": {}})):
                path.write_text(damaged, encoding="utf-8")
                with patch("src.marco_bot.STATE_PATH", path):
                    with self.assertRaises(RuntimeError):
                        load_state()
                self.assertEqual(path.read_text(encoding="utf-8"), damaged)

    def test_save_state_replaces_file_atomically_and_keeps_unicode(self):
        from src.marco_bot import save_state, load_state
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "state.json"
            state = {"owner_id": "123456789", "admins": [], "pending": {
                "post": {"title": "لعبة عربية", "status": "pending"}
            }}
            with patch("src.marco_bot.STATE_PATH", path):
                save_state(state)
                self.assertFalse(path.with_name("state.json.tmp").exists())
                self.assertEqual(load_state()["pending"]["post"]["title"], "لعبة عربية")

    def test_scheduled_publish_network_uncertainty_requires_manual_check(self):
        from src.marco_bot import publish_due_scheduled
        from datetime import datetime, timedelta
        from zoneinfo import ZoneInfo
        due = (datetime.now(ZoneInfo("Africa/Casablanca")) - timedelta(minutes=2)).isoformat()
        post = {
            "key": "scheduled-uncertain", "post_id": "blogger-uncertain",
            "title": "Uncertain scheduled game", "platform": "PS4",
            "version": "CUSA12345", "format": "PKG", "size": "10GB",
            "password": "none", "article_url": "https://example.com/game",
            "image_url": "https://example.com/cover.jpg", "status": "pending",
            "scheduled_at": due,
        }
        state = {"owner_id": "123456789", "admins": [], "pending": {
            "scheduled-uncertain": post
        }, "seen": [], "audit_log": []}
        with patch("src.marco_bot.target_channel", return_value="@MARCO_RX6_TEST"), \
             patch("src.marco_bot.api", side_effect=RuntimeError("network timeout")), \
             patch("src.marco_bot.send_user") as notify:
            publish_due_scheduled(state)
        self.assertEqual(post["status"], "failed")
        self.assertTrue(post["publish_uncertain"])
        self.assertIn("publish_attempted_at", post)
        self.assertNotIn("scheduled_at", post)
        self.assertEqual(state["audit_log"][-1]["action"], "scheduled_publish_result_uncertain")
        self.assertTrue(any("افحص القناة أولاً" in call.args[1] for call in notify.call_args_list))

    def test_scheduled_publish_accepts_legacy_naive_morocco_datetime(self):
        from src.marco_bot import publish_due_scheduled
        from datetime import datetime, timedelta
        from zoneinfo import ZoneInfo
        due = (datetime.now(ZoneInfo("Africa/Casablanca")) - timedelta(minutes=2)).replace(tzinfo=None).isoformat()
        post = {
            "key": "scheduled-naive", "post_id": "blogger-naive",
            "title": "Legacy scheduled game", "platform": "PS4",
            "version": "CUSA12345", "format": "PKG", "size": "10GB",
            "password": "none", "article_url": "https://example.com/game",
            "image_url": "https://example.com/cover.jpg", "status": "pending",
            "scheduled_at": due,
        }
        state = {"owner_id": "123456789", "admins": [], "pending": {
            "scheduled-naive": post
        }, "seen": [], "audit_log": []}
        with patch("src.marco_bot.target_channel", return_value="@MARCO_RX6_TEST"), \
             patch("src.marco_bot.api", return_value={"message_id": 777}) as api_call, \
             patch("src.marco_bot.send_user"):
            publish_due_scheduled(state)
        self.assertEqual(post["status"], "published")
        self.assertEqual(post["telegram_message_id"], 777)
        self.assertEqual(post["published_channel"], "@MARCO_RX6_TEST")
        self.assertEqual(api_call.call_count, 1)

    def test_unknown_commands_receive_permission_feedback(self):
        update = {"message": {
            "chat": {"type": "private"},
            "from": {"id": 555555555},
            "text": "/admins",
        }}
        with patch("src.marco_bot.send_user") as send:
            handle_message(update, self.state)
        send.assert_called_once()
        self.assertIn("يتطلب صلاحية", send.call_args.args[1])

    def test_saved_owner_id_is_not_overwritten_by_environment(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "state.json"
            path.write_text(json.dumps({"owner_id": "123456789", "admins": []}), encoding="utf-8")
            with patch("src.marco_bot.STATE_PATH", path), patch("src.marco_bot.OWNER_ID", "999999999"):
                from src.marco_bot import load_state
                loaded = load_state()
        self.assertEqual(loaded["owner_id"], "123456789")

    def test_audit_log_is_bounded(self):
        for index in range(105):
            audit(self.state, "123456789", "test", str(index))
        self.assertEqual(len(self.state["audit_log"]), 100)
        self.assertEqual(self.state["audit_log"][0]["target"], "5")

    def test_send_owner_uses_saved_owner_id_without_environment_secret(self):
        with patch("src.marco_bot.OWNER_ID", ""), patch("src.marco_bot.send_user") as send:
            send_owner(self.state, "hello")
        send.assert_called_once_with("123456789", "hello")

    def test_platform_channel_routing_uses_production_channels(self):
        self.assertEqual(target_channel("PS3"), "@MARCO_RX1")
        self.assertEqual(target_channel("PS4"), "@MARCO_RX3")
        self.assertEqual(target_channel("PS5"), "@MARCO_RX9")
        self.assertEqual(target_channel("UNKNOWN"), "")

    def test_first_blogger_poll_records_baseline_and_notifies_saved_owner(self):
        entry = SimpleNamespace(id="blogger-post-1", link="https://example.com/post", title="Old post")
        feed = SimpleNamespace(bozo=False, entries=[entry])
        state = {"owner_id": "123456789", "initialized": False, "seen": [], "pending": {}}
        with patch("src.marco_bot.feedparser.parse", return_value=feed), \
             patch("src.marco_bot.FEED_URL", "https://example.com/feed"), \
             patch("src.marco_bot.OWNER_ID", ""), \
             patch("src.marco_bot.send_user") as send, \
             patch("src.marco_bot.send_preview") as preview:
            poll_blogger(state)
        self.assertTrue(state["initialized"])
        self.assertEqual(state["seen"], ["blogger-post-1"])
        send.assert_called_once()
        self.assertEqual(send.call_args.args[0], "123456789")
        preview.assert_not_called()

    def test_publish_button_is_hidden_until_post_is_ready(self):
        incomplete = keyboard("abc123", False)["inline_keyboard"]
        complete = keyboard("abc123", True)["inline_keyboard"]
        self.assertFalse(any(button["callback_data"].startswith("approve:") for row in incomplete for button in row))
        self.assertTrue(any(button["callback_data"] == "approve:abc123" for row in complete for button in row))


    def test_main_reply_keyboard_stays_visible_after_selection(self):
        for is_admin, is_owner in ((False, False), (True, False), (True, True)):
            markup = main_reply_keyboard(is_admin, is_owner)
            self.assertFalse(markup["one_time_keyboard"])
            self.assertTrue(markup["is_persistent"])
            self.assertTrue(markup["resize_keyboard"])

    def test_send_user_preserves_keyboard_unless_replaced(self):
        from src.marco_bot import send_user
        with patch("src.marco_bot.api") as api_call:
            send_user("123", "Done")
            self.assertNotIn("reply_markup", api_call.call_args.args[1])
            send_user("123", "Start", {"keyboard": [[{"text": "ابدأ"}]]})
            self.assertEqual(api_call.call_args.args[1]["reply_markup"], {"keyboard": [[{"text": "ابدأ"}]]})


if __name__ == "__main__":
    unittest.main()
