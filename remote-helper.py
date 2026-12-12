#!/usr/bin/env python3
"""Runs on the machine being controlled. The Ads daily remote page (remote.html, host side) forwards
the viewer's mouse/keyboard events here over a local WebSocket and this script performs them.

  pip install websockets pyautogui
  python remote-helper.py            # keep it running; macOS asks for Accessibility permission once
  python remote-helper.py --selftest

Only pages from ALLOWED may connect (any other site open in the browser is refused), and it listens on
127.0.0.1 only, so nothing on the network can reach it directly."""
import asyncio, json, os, sys, urllib.request

PORT = int(os.environ.get("REMOTE_HELPER_PORT", 47821))
ALLOWED = ["https://patapee2546-glitch.github.io", f"http://127.0.0.1:{PORT}", f"http://localhost:{PORT}"]
LIVE = "https://patapee2546-glitch.github.io/ads-daily/remote.html"


def page():
    """The remote page, served from this helper so page and helper share one local origin (Chrome blocks public site -> local program)."""
    local = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "site", "remote.html")
    if os.path.exists(local):
        with open(local, "rb") as f: return f.read()
    return urllib.request.urlopen(LIVE, timeout=20).read()
MAC = sys.platform == "darwin"
BUTTON = {0: "left", 1: "middle", 2: "right"}
# KeyboardEvent.code (physical key) -> pyautogui key name
KEYS = {"Enter": "enter", "NumpadEnter": "enter", "Backspace": "backspace", "Tab": "tab", "Escape": "esc", "Space": "space",
        "ArrowUp": "up", "ArrowDown": "down", "ArrowLeft": "left", "ArrowRight": "right",
        "Delete": "delete", "Home": "home", "End": "end", "PageUp": "pageup", "PageDown": "pagedown", "CapsLock": "capslock",
        "ShiftLeft": "shiftleft", "ShiftRight": "shiftright", "ControlLeft": "ctrlleft", "ControlRight": "ctrlright",
        "AltLeft": "optionleft" if MAC else "altleft", "AltRight": "optionright" if MAC else "altright",
        "MetaLeft": "command" if MAC else "winleft", "MetaRight": "command" if MAC else "winright",
        "Minus": "-", "Equal": "=", "BracketLeft": "[", "BracketRight": "]", "Backslash": "\\", "Semicolon": ";",
        "Quote": "'", "Comma": ",", "Period": ".", "Slash": "/", "Backquote": "`"}


def key(code):
    if not isinstance(code, str): return None
    if code in KEYS: return KEYS[code]
    if len(code) == 4 and code.startswith("Key"): return code[3].lower()
    if len(code) == 6 and code.startswith("Digit"): return code[5]
    if code.startswith("F") and code[1:].isdigit() and 1 <= int(code[1:]) <= 12: return code.lower()
    return None


def next_lang():
    """Switch the controlled Mac to its next keyboard language. The usual shortcut (Ctrl+Space / Globe) is swallowed by the
    controlling machine before the browser sees it, so the remote page sends {"k": "lang"} instead. Returns the new source id."""
    import ctypes
    vp = ctypes.c_void_p
    C = ctypes.cdll.LoadLibrary("/System/Library/Frameworks/Carbon.framework/Carbon")
    F = ctypes.cdll.LoadLibrary("/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation")
    C.TISCreateInputSourceList.restype = vp; C.TISCreateInputSourceList.argtypes = [vp, ctypes.c_bool]
    C.TISCopyCurrentKeyboardInputSource.restype = vp
    C.TISGetInputSourceProperty.restype = vp; C.TISGetInputSourceProperty.argtypes = [vp, vp]
    C.TISSelectInputSource.argtypes = [vp]
    F.CFArrayGetCount.restype = ctypes.c_long; F.CFArrayGetCount.argtypes = [vp]
    F.CFArrayGetValueAtIndex.restype = vp; F.CFArrayGetValueAtIndex.argtypes = [vp, ctypes.c_long]
    F.CFEqual.restype = ctypes.c_bool; F.CFEqual.argtypes = [vp, vp]
    F.CFBooleanGetValue.restype = ctypes.c_bool; F.CFBooleanGetValue.argtypes = [vp]
    F.CFStringGetCString.restype = ctypes.c_bool; F.CFStringGetCString.argtypes = [vp, ctypes.c_char_p, ctypes.c_long, ctypes.c_uint32]
    k = lambda n: vp.in_dll(C, n)
    prop = C.TISGetInputSourceProperty
    def name(src):
        b = ctypes.create_string_buffer(200); F.CFStringGetCString(prop(src, k("kTISPropertyInputSourceID")), b, 200, 0x08000100); return b.value.decode()
    lst = C.TISCreateInputSourceList(None, False)   # enabled sources only
    srcs = [x for x in (F.CFArrayGetValueAtIndex(lst, i) for i in range(F.CFArrayGetCount(lst)))
            if F.CFEqual(prop(x, k("kTISPropertyInputSourceCategory")), k("kTISCategoryKeyboardInputSource"))
            and F.CFBooleanGetValue(prop(x, k("kTISPropertyInputSourceIsSelectCapable")))]
    if not srcs: return None
    cur = C.TISCopyCurrentKeyboardInputSource()
    i = next((i for i, x in enumerate(srcs) if F.CFEqual(x, cur)), -1)
    nxt = srcs[(i + 1) % len(srcs)]; C.TISSelectInputSource(nxt)
    return name(nxt)


def act(m, gui):
    """Perform one event. Input comes from the network: every field is checked, unknown ones are ignored."""
    k = m.get("k")
    if k in ("m", "d", "u"):
        x, y = m.get("x"), m.get("y")
        if not all(isinstance(v, (int, float)) and 0 <= v <= 1 for v in (x, y)): return
        # ponytail: maps onto the primary screen only; a second monitor needs its offset added here
        w, h = gui.size(); px, py = min(w - 1, int(x * w)), min(h - 1, int(y * h))
        if k == "m": gui.moveTo(px, py)
        elif m.get("b") in BUTTON: (gui.mouseDown if k == "d" else gui.mouseUp)(px, py, button=BUTTON[m["b"]])
        return px, py
    elif k == "w":
        dy, dx = m.get("dy"), m.get("dx")
        if dy in (-1, 1): gui.scroll(-dy * 3)
        if dx in (-1, 1): gui.hscroll(dx * 3)
    elif k == "lang":
        if MAC: return next_lang()
    elif k in ("kd", "ku"):
        name = key(m.get("c"))
        if name: (gui.keyDown if k == "kd" else gui.keyUp)(name)


def trusted():
    """macOS drops clicks/keys from a program without Accessibility permission, silently. True elsewhere."""
    if not MAC: return True
    import ctypes
    try:
        f = ctypes.cdll.LoadLibrary("/System/Library/Frameworks/ApplicationServices.framework/ApplicationServices").AXIsProcessTrusted
        f.restype = ctypes.c_bool   # returns a 1-byte Boolean; read as the default int, leftover register bits made "no" look like "yes"
        return f()
    except Exception: return True   # cannot tell -> do not block


class Fake:
    def __init__(self): self.calls = []
    def size(self): return (1000, 500)
    def __getattr__(self, n): return lambda *a, **kw: self.calls.append((n, a, kw))


def selftest():
    assert key("KeyA") == "a" and key("Digit7") == "7" and key("F5") == "f5" and key("Enter") == "enter"
    assert key("F13") is None and key("Nope") is None and key(5) is None
    g = Fake()
    act({"k": "m", "x": 0.5, "y": 1}, g); act({"k": "d", "b": 2, "x": 0, "y": 0}, g); act({"k": "kd", "c": "KeyZ"}, g)
    act({"k": "w", "dy": 1, "dx": 0}, g)
    assert g.calls == [("moveTo", (500, 499), {}), ("mouseDown", (0, 0), {"button": "right"}), ("keyDown", ("z",), {}), ("scroll", (-3,), {})], g.calls
    g = Fake()
    for bad in ({"k": "m", "x": 2, "y": 0}, {"k": "m", "x": "1", "y": 0}, {"k": "d", "b": 9, "x": 0, "y": 0}, {"k": "kd", "c": "rm -rf"}, {"k": "x"}, {}):
        act(bad, g)
    assert g.calls == [], g.calls
    assert trusted() in (True, False)
    print("selftest ok")


async def main():
    import pyautogui, websockets
    pyautogui.FAILSAFE = False   # the remote user will touch screen corners; that must not abort the helper
    pyautogui.PAUSE = 0

    async def handle(ws):
        print("page connected", flush=True)
        await ws.send(json.dumps({"trusted": trusted()}))
        st = {"rx": 0, "moved": None, "err": ""}   # shown on the controlling side, so a dead mouse explains itself

        async def report():
            while True:
                await asyncio.sleep(1); await ws.send(json.dumps({"trusted": trusted(), **st}))
        rep = asyncio.ensure_future(report())
        try:
            async for raw in ws:
                try:
                    m = json.loads(raw)
                    if not isinstance(m, dict): continue
                    to = act(m, pyautogui); st["rx"] += 1
                    if m.get("k") == "lang": st["lang"] = to
                    # the real test of permission: did the pointer actually get there (macOS drops events silently)
                    if isinstance(to, tuple) and m.get("k") == "m": st["moved"] = max(abs(a - b) for a, b in zip(pyautogui.position(), to)) <= 2
                except Exception as e:   # one bad event must not drop the session
                    st["err"] = repr(e)[:120]; print("skip:", e)
        finally: rep.cancel()
        print("page disconnected", flush=True)

    from websockets.datastructures import Headers
    from websockets.http11 import Response

    def http(conn, req):   # plain browser visit (no WebSocket upgrade) -> hand out the page
        if req.headers.get("Upgrade"): return None
        if req.path.split("?")[0] != "/": return conn.respond(404, "not found\n")
        try: body = page()
        except Exception as e: return conn.respond(503, f"cannot load the remote page: {e}\n")
        return Response(200, "OK", Headers({"Content-Type": "text/html; charset=utf-8", "Content-Length": str(len(body)), "Cache-Control": "no-store"}), body)

    async with websockets.serve(handle, "127.0.0.1", PORT, origins=ALLOWED, process_request=http):
        print(f"remote-helper ready: http://127.0.0.1:{PORT}/ (Ctrl+C to stop)", flush=True)
        if not trusted():
            print("!! เครื่องนี้ยังไม่อนุญาตให้กดเมาส์/พิมพ์: เปิดสวิตช์ของ Terminal ในหน้าที่เด้งขึ้น (การช่วยการเข้าถึง) แล้วปิด-เปิดตัวช่วยใหม่", flush=True)
            import subprocess; subprocess.Popen(["open", "x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility"])
        await asyncio.Future()


if __name__ == "__main__":
    selftest() if "--selftest" in sys.argv else asyncio.run(main())
