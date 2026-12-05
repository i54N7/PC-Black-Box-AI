"""Regression coverage for Windows Git CRLF checkouts."""
import unittest
from pathlib import Path

from build_frontend import desktop_chart, desktop_signalroom, source_text

ASSETS = Path(__file__).resolve().parent.parent / "BBA_V25_Deploy" / "web"


def strict_replace(text, old, new):
    if text.count(old) != 1:
        raise ValueError("integration anchor")
    return text.replace(old, new, 1)


class CheckoutLineEndings(unittest.TestCase):
    def test_transforms_identically_on_windows_and_lf(self):
        for filename, transform in (
            ("landing03-signalroom.js", desktop_signalroom),
            ("landing03-cinematic-chart.js", desktop_chart),
        ):
            with self.subTest(filename=filename):
                raw = (ASSETS / filename).read_bytes().replace(b"\r\n", b"\n")
                windows = raw.replace(b"\n", b"\r\n")
                expected = transform(source_text(raw), strict_replace)
                self.assertEqual(transform(source_text(windows), strict_replace), expected)
                self.assertNotEqual(expected, source_text(raw))

    def test_missing_anchor_is_not_ignored(self):
        with self.assertRaises(ValueError):
            desktop_chart(source_text(b"unrelated source\r\n"), strict_replace)


if __name__ == "__main__":
    unittest.main()
