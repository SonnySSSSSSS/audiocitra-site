"""Exercise the local scroll player in Chrome using Python Playwright.

    python -B tools/check_scroll_layout.py spanda tula --sizes 390x844,1440x900
    python -B tools/check_scroll_layout.py --capture D:/temp/scroll-check

This is a resting-pose check. Jump between distant stops and finish CSS
transitions for repeatable measurements. Scrub and reverse the film separately.
Use ``--playback`` to verify the first move and both directions of the Tulā and Spanda pulses.
Use ``--traverse`` to exercise every adjacent move in both directions.
Use ``--rotate`` to turn the screen during the first download and again during playback.
Use ``--early-scroll`` to scroll once while story.json is still pending.
"""

import argparse
from contextlib import suppress
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import re
import threading

from playwright.sync_api import Error as PlaywrightError
from playwright.sync_api import TimeoutError as PlaywrightTimeoutError
from playwright.sync_api import sync_playwright
from check_scroll_media import PRODUCTS, ROOT


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def handle(self):
        try:
            super().handle()
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass  # Chrome can cancel preloading a move when the stop changes.


def go(page, i, n):
    page.evaluate(
        """([i,n]) => {
        const story = document.querySelector('.scrolly'), stage = story.querySelector('.sc-stage');
        const top = scrollY + story.getBoundingClientRect().top - (parseFloat(getComputedStyle(stage).top) || 0);
        const step = (story.offsetHeight - stage.offsetHeight) / (n - 1);
        scrollTo({top: top + i * step, behavior: 'instant'});
    }""",
        [i, n],
    )


def layout_errors(page):
    return page.evaluate("""() => {
        const story = document.querySelector('.scrolly'), select = s => [...story.querySelectorAll(s)];
        const bounds = s => story.querySelector(s).getBoundingClientRect();
        const stage = bounds('.sc-stage'), nav = bounds('.sc-nav'), image = bounds('canvas');
        const focus = story.scrollyState.focus, stack = story.classList.contains('sc-stack');
        const charts = select('.sc-chart[data-s="in"]'), problems = new Set();
        function check(r, name, text = false) {
            if (!r.width || !r.height) return;
            if (r.left < -2 || r.right > innerWidth + 2 || r.top < stage.top - 2 || r.bottom > nav.top + 2)
                problems.add('cut off: ' + name);
            if (stack && r.top < image.bottom - 3)
                problems.add('above caption area: ' + name);
            if (!stack && focus && r.right > stage.left + focus[0] + 3 && r.left < stage.left + focus[2]
                && r.bottom > stage.top + focus[1] && r.top < stage.top + focus[3])
                problems.add('over subject: ' + name);
            if (text) for (const chart of charts) {
                const c = chart.getBoundingClientRect();
                if (r.bottom > c.top + 5 && r.top < c.bottom) problems.add('over chart: ' + name);
            }
        }
        for (const line of select('[data-s="in"] .ln > span')) {
            if (line.parentElement.scrollWidth > line.parentElement.clientWidth + 1)
                problems.add('line clipped: ' + line.innerText.trim().slice(0,35));
            const range = document.createRange();
            range.selectNodeContents(line);
            for (const rect of range.getClientRects()) check(rect, line.innerText.trim().slice(0,35), true);
        }
        for (const c of charts) {
            for (const el of [c, ...c.querySelectorAll('b,p,svg')]) check(el.getBoundingClientRect(), 'chart');
        }
        if (document.documentElement.scrollWidth > innerWidth + 1) problems.add('horizontal overflow');
        if (nav.bottom > innerHeight + 1) problems.add('navigation offscreen');
        for (const link of select('.sc-nav a:not([hidden])')) {
            const r = link.getBoundingClientRect();
            if (r.width && (r.left < 0 || r.right > innerWidth + 1)) problems.add('link clipped: ' + link.innerText);
        }
        return [...problems];
    }""")


def wait_stop(page, index, stops, label):
    chapter, beat, frame = stops[index]
    try:
        page.wait_for_function(
            """([i, draw, beat]) => {
            const s = document.querySelector('.scrolly').scrollyState;
            return s.shown === i && s.drawn === draw && s.beat === beat;
            }""",
            arg=[index, f"{chapter}:{frame}", beat],
            timeout=9000,
        )
    except PlaywrightTimeoutError as exc:
        raise RuntimeError(f"{label}: stop {index} {chapter}/{beat} frame {frame} did not settle") from exc


def wait_layout_settled(page):
    """Let late fonts/images and sticky geometry reach a stable resting pose."""
    page.evaluate(
        """async () => {
        await document.fonts.ready;
        let previous = '', stable = 0;
        for (let i = 0; i < 30 && stable < 2; i++) {
            await new Promise(requestAnimationFrame);
            const s = document.querySelector('.scrolly'), stage = s.querySelector('.sc-stage');
            const nav = s.querySelector('.sc-nav').getBoundingClientRect();
            const r = s.getBoundingClientRect();
            const current = [r.top, r.bottom, stage.getBoundingClientRect().top, nav.top, nav.bottom]
                .map(v => v.toFixed(2)).join(',');
            stable = current === previous ? stable + 1 : 0;
            previous = current;
        }
        }"""
    )


def adjacent_move(page, start, destination, n, stops, packets, label):
    """Drive one adjacent span, optionally requiring a real decoded interior."""
    start_chapter, _, start_frame = stops[start]
    dest_chapter, _, dest_frame = stops[destination]
    start_draw = f"{start_chapter}:{start_frame}"
    dest_draw = f"{dest_chapter}:{dest_frame}"
    go(page, start, n)
    wait_stop(page, start, stops, f"{label} {start}->{destination}")
    page.wait_for_timeout(100)
    watch_counter = start_chapter == dest_chapter == "more" and "m4" in (
        stops[start][1], stops[destination][1]
    ) and page.locator(".sc-fig").count() > 0
    if watch_counter:
        page.evaluate("""() => {
            const counter = document.querySelector(".sc-fig");
            window.counterChanges = 0;
            window.counterObserver = new MutationObserver(rows => { window.counterChanges += rows.length; });
            window.counterObserver.observe(counter, {childList: true, subtree: true});
        }""")
    go(page, destination, n)
    if packets:
        try:
            page.wait_for_function(
                """([lo, hi, first, last]) => {
                const s = document.querySelector('.scrolly').scrollyState;
                return s.shown > lo && s.shown < hi && s.video === true && s.decoded > 0 &&
                    s.drawn && s.drawn !== first && s.drawn !== last && s.drawn !== 'dissolve';
                }""",
                arg=[min(start, destination), max(start, destination), start_draw, dest_draw],
                timeout=9000,
            )
        except PlaywrightTimeoutError as exc:
            raise RuntimeError(f"{label} {start}->{destination}: no decoded intermediate picture") from exc
    wait_stop(page, destination, stops, f"{label} {start}->{destination}")
    if watch_counter:
        changes = page.evaluate("() => { counterObserver.disconnect(); return counterChanges; }")
        if changes:
            raise RuntimeError(f"{label}: hidden Listen counter changed {changes} times during FX Auto")


def rotate_check(browser, url, slug):
    """Block the first portrait still. Each new orientation must load and paint its own copy."""
    manifest = json.loads((ROOT / "3d/scroll" / f"{slug}-story/story.json").read_bytes())
    stops = [(c["id"], beat, f) for c in manifest["chapters"] for beat, f in c["stops"]]
    held = []
    with browser.new_context(
        viewport={"width": 390, "height": 844},
        # Exercise iPhone scroll correction in Chrome. Actual compositing needs Safari.
        user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 26_5 like Mac OS X) AppleWebKit/605.1.15 Mobile Safari/604.1",
        has_touch=True,
        is_mobile=True,
        device_scale_factor=2,
        reduced_motion="no-preference",
    ) as context:
        page = context.new_page()

        def hold_first_portrait(route):
            held.append(route)

        pattern = f"**/3d/scroll/{slug}-story/m/s00.webp*"
        page.route(pattern, hold_first_portrait, times=1)
        page.goto(f"{url}/{slug}.html")
        page.wait_for_selector(".scrolly.sc-on", state="attached", timeout=12000)
        wait_layout_settled(page)
        phase = "first portrait request"
        try:
            with page.expect_request(pattern, timeout=5000):
                go(page, 0, len(stops))
            phase = "landscape during a pending portrait request"
            with page.expect_response(f"**/3d/scroll/{slug}-story/d/s00.webp*", timeout=5000):
                page.set_viewport_size({"width": 844, "height": 390})
            wait_stop(page, 0, stops, phase)
            if not held:
                return ["first portrait request was not intercepted"]
            # The player may already have cancelled the outdated request.
            with suppress(PlaywrightError):
                held[0].continue_()
            # Exercise the first stop a few CSS pixels before its boundary. WebKit
            # can report this as a small negative raw position during rotation.
            page.evaluate(
                """() => {
                    const story = document.querySelector('.scrolly'), stage = story.querySelector('.sc-stage');
                    const top = scrollY + story.getBoundingClientRect().top - (parseFloat(getComputedStyle(stage).top) || 0);
                    scrollTo({top: top - 3, behavior: 'instant'});
                }"""
            )
            page.wait_for_function(
                """() => {
                    const u = document.querySelector('.scrolly').scrollyState.u;
                    return u < -.001 && u > -.01;
                }""",
                timeout=3000,
            )
            phase = "portrait after landscape"
            with page.expect_response(pattern, timeout=5000):
                page.set_viewport_size({"width": 390, "height": 844})
            wait_stop(page, 0, stops, phase)
            # An animation frame can fire after reflow but before ResizeObserver.
            # A change of stage height must not count as a push to a later stop.
            wait_layout_settled(page)
            phase = "caption reflow while pinned"
            # A ResizeObserver fires after the frame callbacks but before paint.
            # Check at that point, since waiting for the next frame hides a flash.
            visible = page.evaluate("""async () => {
                const text = document.querySelector('.sc-text');
                const canvas = document.querySelector('.sc-stage canvas');
                const probe = document.createElement('canvas');
                probe.width = probe.height = 8;
                const ctx = probe.getContext('2d', {willReadFrequently:true});
                const old = text.style.height, h = text.offsetHeight;
                const painted = await new Promise(resolve => {
                    const observer = new ResizeObserver(() => {
                        if (text.offsetHeight === h) return;
                        observer.disconnect();
                        ctx.drawImage(canvas, 0, 0, 8, 8);
                        resolve(ctx.getImageData(0, 0, 8, 8).data.some((v,i) => i%4 === 3 && v));
                    });
                    observer.observe(text);
                    text.style.height = (h + 2) + 'px';
                    setTimeout(() => {observer.disconnect(); resolve(false);}, 2000);
                });
                text.style.height = old;
                return painted;
            }""")
            if not visible:
                return [f"{phase}: no visible frame during caption resize"]
            wait_layout_settled(page)
            phase = "rotation during the first move"
            go(page, 1, len(stops))
            page.wait_for_function(
                """() => {
                    const s = document.querySelector('.scrolly').scrollyState;
                    return s.stop === 1 && s.shown > .05 && s.shown < .8;
                }""",
                timeout=5000,
            )
            page.set_viewport_size({"width": 844, "height": 390})
            wait_stop(page, 1, stops, phase)
            phase = "iPhone short scroll and reverse"
            page.set_viewport_size({"width": 390, "height": 844})
            wait_layout_settled(page)
            for direction, stop in [(1, 2), (-1, 1)]:
                page.evaluate("dy => scrollBy({top:dy,behavior:'instant'})", 140 * direction)
                wait_stop(page, stop, stops, phase)
                page.wait_for_function("""i => {
                    const s = document.querySelector('.scrolly').scrollyState;
                    return s.stop === i && Math.abs(s.u-i) < .001;
                }""", arg=stop, timeout=4000)
            phase = "Skip after iPhone recentering"
            page.locator(".sc-nav .sc-skip").click(timeout=3000)
            page.wait_for_function("document.activeElement.matches('.sc-end')", timeout=3000)
        except (PlaywrightTimeoutError, RuntimeError) as exc:
            return [f"{phase}: {exc}"]
    return []


def early_scroll_check(browser, url, slug, size):
    """Scroll once while story.json is held, then require the first pose."""
    w, h = size
    held = []
    with browser.new_context(
        viewport={"width": w, "height": h},
        has_touch=min(w, h) < 600,
        is_mobile=min(w, h) < 600,
        device_scale_factor=2 if min(w, h) < 600 else 1,
        reduced_motion="no-preference",
    ) as context:
        page = context.new_page()
        pattern = f"**/3d/scroll/{slug}-story/story.json*"

        def hold_story(route):
            held.append(route)

        page.route(pattern, hold_story, times=1)
        manifest = json.loads((ROOT / "3d/scroll" / f"{slug}-story/story.json").read_bytes())
        stops = [(c["id"], beat, f) for c in manifest["chapters"] for beat, f in c["stops"]]
        try:
            with page.expect_request(pattern, timeout=5000):
                page.goto(f"{url}/{slug}.html")
            page.wait_for_selector(".scrolly.sc-on", state="attached", timeout=12000)
            page.evaluate("document.fonts.ready")
            # Wait for the browser's actual scroll event before allowing ready()
            # to attach its listener. A later event would conceal the regression.
            page.evaluate("""() => {
                window.earlyScrollSeen = false;
                addEventListener('scroll', () => { window.earlyScrollSeen = true; }, {once: true});
            }""")
            go(page, 0, len(stops))
            page.wait_for_function("() => window.earlyScrollSeen && scrollY > 0", timeout=5000)
            if not held:
                return [f"{slug} manifest was not intercepted"]
            held.pop().continue_()
            wait_stop(page, 0, stops, f"{slug} early-scroll")
        except (PlaywrightTimeoutError, RuntimeError) as exc:
            return [f"{slug} early-scroll: {exc}"]
    return []


def check(browser, url, slug, size, capture, playback=False, traverse=False):
    w, h = size
    label = f"{slug} {w}x{h}"
    mobile = min(w, h) < 600
    opts = dict(
        viewport={"width": w, "height": h},
        has_touch=mobile,
        is_mobile=mobile,
        device_scale_factor=2 if mobile else 1,
        reduced_motion="no-preference",
    )
    manifest = json.loads((ROOT / "3d/scroll" / f"{slug}-story/story.json").read_bytes())
    stops = [(c["id"], beat, f) for c in manifest["chapters"] for beat, f in c["stops"]]
    n = len(stops)
    errors = []
    media_tracks = set()
    index_tracks = set()
    with browser.new_context(**opts) as context:
        page = context.new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))

        def on_request(request):
            match = re.search(rf"/3d/scroll/{slug}-story/([md])/(index\.json|[ms]\d+\.(?:webp|bin))", request.url)
            if match:
                track, filename = match.groups()
                (index_tracks if filename == "index.json" else media_tracks).add(track)
                if not request.url.endswith(f"?v={manifest['v']}"):
                    errors.append(f"out-of-date media URL: {request.url}")

        def on_response(response):
            if response.status >= 400 and "/3d/scroll/" in response.url:
                errors.append(f"{response.status} {response.url}")

        page.on("request", on_request)
        page.on("response", on_response)
        page.goto(f"{url}/{slug}.html")
        page.wait_for_selector(".scrolly.sc-on", state="attached", timeout=12000)
        page.evaluate("document.fonts.ready")
        # Alternate halves to hit the player's long-distance cut in both directions.
        for a in range((n + 1) // 2):
            for i in (a, a + (n + 1) // 2):
                if i >= n:
                    continue
                go(page, i, n)
                wait_stop(page, i, stops, f"{label} layout")
                page.evaluate("""async () => {
                    await new Promise(requestAnimationFrame);
                    for (const a of document.querySelector('.sc-stage').getAnimations({subtree:true}))
                        if (a instanceof CSSTransition) a.finish();
                    await new Promise(requestAnimationFrame);
                }""")
                wait_layout_settled(page)
                go(page, i, n)
                wait_stop(page, i, stops, f"{slug} layout re-anchor")
                errors.extend(f"{slug}/stop-{i}: {e}" for e in layout_errors(page))
                if capture:
                    path = capture / f"{w}x{h}" / slug / f"{i:02}.jpg"
                    page.screenshot(path=path, type="jpeg", quality=91, scale="css")
        state = page.evaluate("""() => {
            const s = document.querySelector('.scrolly'), stage = s.querySelector('.sc-stage');
            const ratio = stage.clientWidth / stage.clientHeight;
            const connection = navigator.connection;
            const phone = s.classList.contains('sc-stack') && innerWidth < 700 &&
                (ratio < .56 || connection?.effectiveType === '3g' || navigator.deviceMemory <= 2);
            return {track: phone ? 'm' : 'd'};
        }""")
        if index_tracks != {state["track"]}:
            errors.append(f"track indices requested {sorted(index_tracks)}, expected only /{state['track']}/")
        if media_tracks != {state["track"]}:
            errors.append(f"media tracks requested {sorted(media_tracks)}, expected only /{state['track']}/")
        if playback or traverse:
            index = json.loads((ROOT / "3d/scroll" / f"{slug}-story" / state["track"] / "index.json").read_bytes())
            moves = index["moves"]
            if traverse:
                for i in range(n - 1):
                    adjacent_move(page, i, i + 1, n, stops, len(moves[i]), label)
                for i in reversed(range(n - 1)):
                    adjacent_move(page, i + 1, i, n, stops, len(moves[i]), label)
            else:
                adjacent_move(page, 0, 1, n, stops, len(moves[0]), label)
                for i in {"tula": (16,), "spanda": (6, 7)}.get(slug, ()):
                    adjacent_move(page, i, i + 1, n, stops, len(moves[i]), label)
                    adjacent_move(page, i + 1, i, n, stops, len(moves[i]), label)
        page.locator(".sc-nav .sc-skip").click()
        page.wait_for_function(
            """() => document.activeElement.matches('.sc-end') &&
            (document.querySelector('.scrolly').getBoundingClientRect().bottom <= 105 ||
            document.scrollingElement.scrollHeight - scrollY - innerHeight <= 2)""",
            timeout=3000,
        )
    return n, errors


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("products", nargs="*")
    parser.add_argument("--sizes", default="1440x900,390x844")
    parser.add_argument("--capture", type=Path, help="optional output directory outside the checkout")
    parser.add_argument(
        "--playback", action="store_true", help="require one adjacent H.264 move to decode and paint"
    )
    parser.add_argument(
        "--traverse", action="store_true", help="exercise every adjacent move forward and backward"
    )
    parser.add_argument("--rotate", action="store_true", help="rotate during the first download and move")
    parser.add_argument("--early-scroll", action="store_true", help="scroll while story.json is pending")
    args = parser.parse_args()
    if set(args.products) - set(PRODUCTS):
        parser.error("Choose from " + ", ".join(PRODUCTS))
    sizes = [tuple(map(int, s.split("x"))) for s in args.sizes.split(",")]
    total, issues = 0, 0
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(ROOT))) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        url = f"http://127.0.0.1:{server.server_port}"
        try:
            with sync_playwright() as pw:
                with pw.chromium.launch(channel="chrome", headless=True, args=["--mute-audio"]) as browser:
                    if args.early_scroll:
                        for product in args.products or PRODUCTS:
                            early_errors = early_scroll_check(browser, url, product, sizes[0])
                            issues += len(early_errors)
                            print(product, "early-scroll", early_errors or "OK", flush=True)
                    if args.rotate:
                        for product in args.products or PRODUCTS:
                            rotate_errors = rotate_check(browser, url, product)
                            issues += len(rotate_errors)
                            print(product, "rotate", rotate_errors or "OK", flush=True)
                    for size in sizes:
                        for product in args.products or PRODUCTS:
                            n, errors = check(
                                browser, url, product, size, args.capture, args.playback, args.traverse
                            )
                            total += n
                            issues += len(errors)
                            print(product, size, n, "stops", errors or "OK", flush=True)
        finally:
            server.shutdown()
    print(f"{total} stop checks, {issues} issues")
    return int(issues > 0)


if __name__ == "__main__":
    raise SystemExit(main())
