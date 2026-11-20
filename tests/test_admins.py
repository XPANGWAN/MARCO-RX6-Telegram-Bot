import unittest
from unittest.mock import patch

from src.marco_bot import admin_ids, audit, handle_message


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
        self.assertTrue(any("يرسل /start أولاً" in call.args[1] for call in send.call_args_list))

    def test_username_change_removes_stale_alias(self):
        self.state["known_users"] = {"oldname": {"id": "444444444", "username": "oldname"}}
        update = {"message": {"chat": {"type": "private"}, "from": {"id": 444444444, "username": "newname"}, "text": "/start"}}
        with patch("src.marco_bot.send_user"):
            handle_message(update, self.state)
        self.assertNotIn("oldname", self.state["known_users"])
        self.assertEqual(self.state["known_users"]["newname"]["id"], "444444444")

    def test_audit_log_is_bounded(self):
        for index in range(105):
            audit(self.state, "123456789", "test", str(index))
        self.assertEqual(len(self.state["audit_log"]), 100)
        self.assertEqual(self.state["audit_log"][0]["target"], "5")


if __name__ == "__main__":
    unittest.main()
