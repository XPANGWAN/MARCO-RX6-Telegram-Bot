import unittest
from types import SimpleNamespace

from src.marco_bot import extract_fields, extract_image, format_post, missing_fields, parse_entry, process_update, target_channel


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

    def test_operating_system_label_uses_full_console_name_for_all_platforms(self):
        base = {
            "title": "Test game", "version": "1.00", "format": "PKG",
            "size": "10GB", "article_url": "https://example.com/game",
            "password": "none",
        }
        expected = {
            "PS3": "Playstation 3",
            "PS4": "Playstation 4",
            "PS5": "Playstation 5",
        }
        for platform, console_name in expected.items():
            with self.subTest(platform=platform):
                message = format_post({**base, "platform": platform})
                self.assertIn(f"نـظـام التشغيل // ⫸ {console_name}", message)

    def test_arabic_ps3_game_keeps_playstation_3_operating_system_label(self):
        entry = SimpleNamespace(
            content=[{"value": "<ul><li>الحجم: 8GB</li></ul>"}], summary="",
            links=[{"rel": "alternate", "href": "https://example.com/ps3-arabic"}],
            tags=[{"term": "بلايستيشن 3 معربة"}], title="لعبة بلايستيشن 3 معربة",
            id="blogger-ps3-arabic-os",
        )
        post = parse_entry(entry)
        message = format_post({**post, "version": "BLUS12345", "format": "ISO", "password": "none"})
        self.assertIn("نـظـام التشغيل // ⫸ Playstation 3", message)
        self.assertNotIn("Playstation 3 Arabic", message)
        self.assertNotIn("PS3 Arabic", message)

    def test_arabic_ps3_uses_dedicated_template_with_dynamic_format_and_fixed_os(self):
        entry = SimpleNamespace(
            content=[{"value": "<ul><li>الحجم: 12.3GB</li></ul>"}], summary="",
            links=[{"rel": "alternate", "href": "https://example.com/game"}],
            tags=[{"term": "PS3 ARABIC"}], title="Metal Gear Solid V",
            id="blogger-ps3-arabic-template",
        )
        post = parse_entry(entry)
        message = format_post({
            **post, "version": "BLUS31491", "format": "ISO",
            "size": "12.3GB", "password": "RX6",
        })
        self.assertIn("الـصـيـغـة // ⫸ ISO", message)
        self.assertIn("نـظـام التشغيل // ⫸ Playstation 3", message)
        self.assertIn("اللعبـة مترجمـة قوائـم وحـورات لــ اللغـة العربيـة", message)
        self.assertIn("https://example.com/game", message)
        self.assertIn("كلمة السر\n\nRX6", message)

    def test_regular_ps3_template_is_unchanged(self):
        message = format_post({
            "title": "Regular PS3", "version": "BLUS00001", "format": "PKG",
            "platform": "PS3", "size": "5GB", "article_url": "https://example.com/regular",
            "password": "none",
        })
        self.assertIn("نـظـام التشغيل // ⫸ Playstation 3", message)
        self.assertNotIn("اللعبـة مترجمـة", message)

    def test_theme_posts_use_dedicated_template_and_channel(self):
        entry = SimpleNamespace(
            content=[{"value": """
                <img src="https://blogger.googleusercontent.com/img/s1600/theme.jpg">
                <ul><li>الصيغة: P3T</li><li>الحجم: 2MB</li><li>كلمة السر: RX6</li></ul>
            """}], summary="",
            links=[{"rel": "alternate", "href": "https://marcorx6.blogspot.com/2027/01/theme.html"}],
            tags=[{"term": "Themes"}, {"term": "Playstation 4"}],
            title="Midnight Theme", id="blogger-theme-ps4",
        )
        post = parse_entry(entry)
        self.assertEqual(post["content_type"], "theme")
        self.assertEqual(post["platform"], "PS4")
        self.assertEqual(target_channel(post), "@MARCO_RX7")
        self.assertEqual(missing_fields(post), [])
        message = format_post(post)
        self.assertIn("اسـم الـثـيـم // ▼\\nMidnight Theme", message)
        self.assertIn("الـنـسـخـة // ⫸ Playstation 4", message)
        self.assertIn("الـصـيـغـة // ⫸ P3T", message)
        self.assertIn("الـحـجـم // ⫸ 2MB", message)
        self.assertIn("رابـط التحميل ▼\\n\\nhttps://marcorx6.blogspot.com/2027/01/theme.html", message)
        self.assertIn("كلمة السر\\n\\nRX6\\n\\nRX6 / 𝘛𝘌𝘈𝘔", message)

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

    def test_extracts_fields_from_paragraphs_tables_and_nested_spans(self):
        markup = """
        <div><span>الحجم:</span><span>20GB</span></div>
        <p>رقم النسخة: CUSA12345</p>
        <tr><td>الصيغة:</td><td>ISO</td></tr>
        <div>كلمة السر = RX6</div>
        """
        fields = extract_fields(markup)
        self.assertEqual(fields["size"], "20GB")
        self.assertEqual(fields["version"], "CUSA12345")
        self.assertEqual(fields["format"], "ISO")
        self.assertEqual(fields["password"], "RX6")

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
