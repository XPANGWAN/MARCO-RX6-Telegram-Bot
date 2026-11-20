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

    def test_audit_log_is_bounded(self):
        for index in range(105):
            audit(self.state, "123456789", "test", str(index))
        self.assertEqual(len(self.state["audit_log"]), 100)
        self.assertEqual(self.state["audit_log"][0]["target"], "5")


if __name__ == "__main__":
    unittest.main()
