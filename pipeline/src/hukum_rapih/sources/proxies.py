"""Free Indonesian proxies for peraturan.go.id, which answers Indonesian IPs only
(docs/sources.md, decision 0030).

The proxies come from ProxyScrape's free list for Indonesia. Each is tested against the site in
parallel; requests then go through the ones that answered, fastest first, at most TRIES of them
per request, DELAY apart, and the wait doubles after each failure up to BACKOFF_MAX.
BLOCKED_IN_A_ROW answers of 403 or 429 in a row stop the run. TLS is always verified and only
public GETs are sent, so a proxy can drop or break an answer but not change it unnoticed.
"""

from __future__ import annotations

import sys
import time
from concurrent.futures import ThreadPoolExecutor

import httpx

from .. import USER_AGENT

SITE = "https://peraturan.go.id"
PROXY_LIST = ("https://api.proxyscrape.com/v4/free-proxy-list/get?request=display_proxies"
              "&country=id&proxy_format=protocolipport&format=text")
DELAY = 2.0              # seconds between requests, as the importer
BACKOFF_MAX = 60.0       # seconds: the longest wait after failures in a row
TRIES = 4                # proxies tried per request before giving up on it
BLOCKED_IN_A_ROW = 5     # 403/429 answers in a row that stop the run


class Blocked(RuntimeError):
    """The site answered 403 or 429 BLOCKED_IN_A_ROW times in a row: stop before it bans us."""


class NotReached(RuntimeError):
    """No proxy tried for a request got a 200 answer."""


def client_for(proxy: str | None) -> httpx.Client:
    """A client through ``proxy`` (None: directly), certificates verified."""
    return httpx.Client(proxy=proxy, timeout=httpx.Timeout(15, read=40), verify=True,
                        http2=False, follow_redirects=True, headers={"User-Agent": USER_AGENT})


def reaches(proxy: str | None) -> float | None:
    """Seconds the site's front page took through ``proxy`` (None: directly), or None."""
    start = time.monotonic()
    try:
        with client_for(proxy) as c:
            r = c.get(SITE + "/", timeout=12)
    except Exception:  # noqa: BLE001 - a dead proxy, or one httpx cannot use (socks4://), is no route
        return None
    return time.monotonic() - start if r.status_code == 200 and "peraturan" in r.text.lower() else None


def listed() -> list[str]:
    """The proxies on ProxyScrape's list, as ``protocol://ip:port``."""
    text = httpx.get(PROXY_LIST, headers={"User-Agent": USER_AGENT}, timeout=30).text
    return [p.strip() for p in text.splitlines() if "://" in p]


def working(proxies: list[str]) -> list[str]:
    """The ``proxies`` that reach the site, fastest first, tested in parallel."""
    with ThreadPoolExecutor(40) as pool:
        timed = [(t, p) for p, t in zip(proxies, pool.map(reaches, proxies)) if t is not None]
    return [p for _, p in sorted(timed)]


def route() -> list[str | None]:
    """[None] when the site answers directly, else the listed proxies that reach it."""
    return [None] if reaches(None) else working(listed())


class Rotating:
    """GETs on the site through ``route`` (proxies, or None for directly): the same proxy while
    it answers, the next one after a failure."""

    def __init__(self, route: list[str | None], delay: float = DELAY):
        self.route, self.delay = route, delay
        self.at, self.last, self.failing, self.refused = 0, 0.0, 0, 0

    def get(self, path: str) -> httpx.Response:
        """The 200 answer for ``path`` (or a full URL on the site). Raises NotReached, or
        Blocked once the site refused BLOCKED_IN_A_ROW times in a row."""
        url = SITE + path if path.startswith("/") else path
        tries = min(TRIES, len(self.route))
        for _ in range(tries):
            self._wait()
            proxy = self.route[self.at % len(self.route)]
            try:
                with client_for(proxy) as c:
                    r = c.get(url)
            except Exception as e:  # noqa: BLE001 - a broken proxy fails in ways httpx does not wrap
                # (socksio's ProtocolError on a malformed SOCKS5 reply ended run 46150453977)
                print(f"{proxy or 'direct'} failed on {path}: {type(e).__name__}", file=sys.stderr)
            else:
                if r.status_code == 200:
                    self.failing = self.refused = 0
                    return r
                if r.status_code in (403, 429):
                    self.refused += 1
                    if self.refused >= BLOCKED_IN_A_ROW:
                        raise Blocked(f"{r.status_code} {BLOCKED_IN_A_ROW} times in a row, last on {path}")
            self.failing += 1
            self.at += 1
        raise NotReached(f"{path}: no answer through {tries} route(s)")

    def _wait(self) -> None:
        gap = min(BACKOFF_MAX, self.delay * 2 ** self.failing)
        wait = gap - (time.monotonic() - self.last)
        if wait > 0:
            time.sleep(wait)
        self.last = time.monotonic()
