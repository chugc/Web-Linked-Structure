"""Navigation classification; no file/custom protocol reaches the OS shell."""
import ipaddress
from urllib.parse import urlsplit

ORIGIN = 'http://127.0.0.1:19829/'


def classify(url):
    try:
        if not isinstance(url, str) or not url or '\\' in url or any(ord(c) < 32 or ord(c) == 127 for c in url):
            return 'deny'
        if '%0a' in url.lower() or '%0d' in url.lower():
            return 'deny'
        parsed = urlsplit(url)
        if parsed.username is not None or parsed.password is not None:
            return 'deny'
        port = parsed.port  # Reject malformed ports even on external links.
        if parsed.scheme == 'http' and parsed.hostname == '127.0.0.1' and port == 19829:
            return 'internal'
        if parsed.scheme in ('https', 'http') and parsed.hostname:
            if parsed.hostname.lower() == 'localhost':
                return 'deny'
            try:
                if ipaddress.ip_address(parsed.hostname).is_loopback:
                    return 'deny'
            except ValueError:
                pass
            return 'external'
        if parsed.scheme in ('mailto', 'tel') and parsed.path and not parsed.netloc:
            return 'external'
    except ValueError:
        pass
    return 'deny'
