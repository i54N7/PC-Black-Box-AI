"""Offline security regression tests. No network, accounts or live services."""
import importlib.util
import io
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]


def load(path, name):
    spec = importlib.util.spec_from_file_location(name, ROOT / path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


WEB = load('BBA_V25_Deploy/request_json.py', 'web_request_json')
DESKTOP = load('desktop/collector/request_json.py', 'desktop_request_json')


class Requests(unittest.TestCase):
    def both_reject(self, raw, limit=40000):
        for module in (WEB, DESKTOP):
            with self.subTest(module=module.__name__, raw=raw[:80]), self.assertRaises(ValueError):
                module.decode_object(raw, limit)

    def test_valid_bilingual_object(self):
        raw = '{"question":"مرحبا BBA","values":[null,0,3.5,true]}'.encode()
        for module in (WEB, DESKTOP):
            self.assertEqual(module.decode_object(raw, 1024)['question'], 'مرحبا BBA')

    def test_duplicate_top_level(self):
        self.both_reject(b'{"op":"snapshot","op":"start"}')

    def test_duplicate_nested(self):
        self.both_reject(b'{"args":{"limit":1,"limit":2}}')

    def test_escaped_duplicate_key(self):
        self.both_reject(b'{"a":1,"\\u0061":2}')

    def test_nonfinite(self):
        for number in (b'NaN', b'Infinity', b'-Infinity', b'1e9999'):
            self.both_reject(b'{"x":'+number+b'}')

    def test_invalid_utf8(self):
        self.both_reject(b'{"x":"\xff"}')

    def test_utf16_rejected(self):
        self.both_reject('{"x":1}'.encode('utf-16'))

    def test_surrogate_rejected(self):
        self.both_reject(b'{"x":"\\ud800"}')
        self.both_reject(b'{"\\ud800":1}')

    def test_depth(self):
        for depth in (40, 2000):
            self.both_reject(b'{"x":'+b'['*depth+b'0'+b']'*depth+b'}')

    def test_invalid_top_level(self):
        for raw in (b'[]', b'null', b'1', b'"x"', b''):
            self.both_reject(raw)

    def test_extra_data(self):
        self.both_reject(b'{}{}')

    def test_size_limit(self):
        self.both_reject(b'{"x":1}', 5)
        for module in (WEB, DESKTOP):
            self.assertEqual(module.decode_object(b'{}', 2), {})

    def test_wsgi_exact_length(self):
        self.assertEqual(WEB.read_wsgi_object({'CONTENT_LENGTH':'2','wsgi.input':io.BytesIO(b'{}')}, 8), {})

    def test_wsgi_bad_length_without_reading(self):
        class NoRead:
            def read(self, size):
                raise AssertionError('must reject length before read')
        for length in ('', '0', '-1', '+2', ' 2', '２', '9', '1'*100, None):
            with self.subTest(length=length), self.assertRaises(ValueError):
                WEB.read_wsgi_object({'CONTENT_LENGTH':length,'wsgi.input':NoRead()}, 8)

    def test_wsgi_short_body(self):
        with self.assertRaises(ValueError):
            WEB.read_wsgi_object({'CONTENT_LENGTH':'3','wsgi.input':io.BytesIO(b'{}')}, 8)

    def test_wsgi_duplicate_body(self):
        raw = b'{"email":"a","email":"b"}'
        with self.assertRaises(ValueError):
            WEB.read_wsgi_object({'CONTENT_LENGTH':str(len(raw)), 'wsgi.input':io.BytesIO(raw)}, 1024)

    def test_copies_identical(self):
        self.assertEqual((ROOT/'BBA_V25_Deploy/request_json.py').read_bytes(), (ROOT/'desktop/collector/request_json.py').read_bytes())


if __name__ == '__main__':
    unittest.main()
