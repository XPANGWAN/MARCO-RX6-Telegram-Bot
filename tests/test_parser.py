import unittest
from types import SimpleNamespace

from src.marco_bot import extract_fields, extract_image, missing_fields, parse_entry, process_update, target_channel


class BloggerParserTests(unittest.TestCase):
    def test_routes_to_correct_production_channel(self):
        self.assertEqual(target_channel("PS3"), "@MARCO_RX1")
        self.assertEqual(target_channel("PS4"), "@MARCO_RX3")
        self.assertEqual(target_channel("PS5"), "@MARCO_RX9")
        self.assertEqual(target_channel("PS4", "PS5"), "@MARCO_RX9")
        self.assertEqual(target_channel("PS2"), "")


    def test_detects_arabic_ps3_arabic_blogger_label(self):
        entry = SimpleNamespace(
            content=[{"value": "<ul><li>الحجم: 10GB</li></ul>"}], summary="",
            links=[{"rel": "alternate", "href": "https://example.com/ps3-arabic"}],
            tags=[{"term": "بلايستيشن 3 معربة"}], title="لعبة PS3 معربة",
            id="blogger-ps3-arabic",
        )
        post = parse_entry(entry)
        self.assertEqual(post["platform"], "PS3")
        self.assertEqual(target_channel(post["platform"]), "@MARCO_RX1")

    def test_detects_latin_ps3_arabic_label(self):
        entry = SimpleNamespace(
            content=[], summary="",
            links=[{"rel": "alternate", "href": "https://example.com/ps3"}],
            tags=[{"term": "PS3 ARABIC"}], title="PS3 Arabic game", id="blogger-ps3-latin",
        )
        self.assertEqual(parse_entry(entry)["platform"], "PS3")

    def test_process_update_ignores_null_restart_payload(self):
        process_update(None, {})
        process_update("null", {})
        process_update([], {})

    def test_extracts_fields_when_value_is_inside_strong(self):
        markup = """
        <ul>
          <li><strong>الحجم :63GB</strong></li>
          <li><strong>النسخة:CUSA12555</strong></li>
          <li><strong>الصيغة:</strong> PKG</li>
          <li><strong>اللغة:</strong>العربية</li>
          <li><strong>كلمة السر: 4GAMER</strong></li>
          <li><strong>الحقوق:4GAMER</strong></li>
        </ul>
        """
        fields = extract_fields(markup)
        self.assertEqual(fields["size"], "63GB")
        self.assertEqual(fields["version"], "CUSA12555")
        self.assertEqual(fields["format"], "PKG")
        self.assertEqual(fields["language"], "العربية")
        self.assertEqual(fields["password"], "4GAMER")
        self.assertEqual(fields["rights"], "4GAMER")

    def test_extracts_large_blogger_image(self):
        markup = '<a href="https://blogger.googleusercontent.com/img/s1280/cover.jpg"><img src="https://blogger.googleusercontent.com/img/s320/cover.jpg"></a>'
        self.assertEqual(extract_image(markup), "https://blogger.googleusercontent.com/img/s1600/cover.jpg")

    def test_missing_data_is_not_guessed(self):
        missing = missing_fields({"version": "CUSA00001", "platform": "PS4"})
        self.assertIn("size", missing)
        self.assertIn("password", missing)
        self.assertIn("image_url", missing)


if __name__ == "__main__":
    unittest.main()
