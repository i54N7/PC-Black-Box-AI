"""Bounded, unambiguous JSON decoding for untrusted BBA requests."""
import json
import math

MAX_DEPTH = 32


def _pairs(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError('duplicate field')
        result[key] = value
    return result


def _constant(value):
    raise ValueError('non-finite number')


def _float(value):
    number = float(value)
    if not math.isfinite(number):
        raise ValueError('non-finite number')
    return number


def decode_object(raw, maximum):
    if not isinstance(raw, bytes) or not 0 < len(raw) <= maximum:
        raise ValueError('invalid length')
    try:
        result = json.loads(raw.decode('utf-8', errors='strict'), object_pairs_hook=_pairs,
                            parse_constant=_constant, parse_float=_float)
        if not isinstance(result, dict):
            raise ValueError('object required')
        stack = [(result, 1)]
        while stack:
            value, depth = stack.pop()
            if depth > MAX_DEPTH:
                raise ValueError('too deeply nested')
            if isinstance(value, dict):
                for key, item in value.items():
                    key.encode('utf-8', errors='strict')
                    stack.append((item, depth + 1))
            elif isinstance(value, list):
                stack.extend((item, depth + 1) for item in value)
            elif isinstance(value, str):
                value.encode('utf-8', errors='strict')
        return result
    except (UnicodeError, RecursionError, OverflowError) as exc:
        raise ValueError('invalid JSON') from None


def read_wsgi_object(env, maximum):
    length = env.get('CONTENT_LENGTH', '')
    if not isinstance(length, str) or not 1 <= len(length) <= 10 or not length.isascii() or not length.isdecimal():
        raise ValueError('invalid length')
    length = int(length)
    if not 0 < length <= maximum:
        raise ValueError('invalid length')
    try:
        raw = env['wsgi.input'].read(length)
    except (OSError, EOFError):
        raise ValueError('invalid body') from None
    if not isinstance(raw, bytes) or len(raw) != length:
        raise ValueError('incomplete body')
    return decode_object(raw, maximum)
