"""Start TatvaX locally:  python run.py

    python run.py --lan           also open it on phones and tablets on the same Wi-Fi, with voice input
    python run.py --demo          the demo school (instance-demo/), built on first use
    python run.py --demo-reset    rebuild it first, so streaks and due dates match today

The flags can be combined, for example  python run.py --demo --lan

With --lan the same port answers on http and on https (phones only allow the microphone on https).
TATVAX_HTTPS=off keeps it to plain http.

For production use a WSGI server instead, for example:
    gunicorn "run:app" --worker-class gthread --threads 8
"""

import os
import sys

from tatvax import create_app

# Windows consoles default to a legacy code page; make log output UTF-8 safe.
for stream in (sys.stdout, sys.stderr):
    if hasattr(stream, "reconfigure"):
        stream.reconfigure(encoding="utf-8", errors="replace")

DEMO = "--demo" in sys.argv or "--demo-reset" in sys.argv
# --https is still accepted; --lan now includes it.
LAN = any(flag in sys.argv for flag in ("--lan", "--network", "--mobile", "--https"))


def _https_wanted() -> bool:
    value = os.environ.get("TATVAX_HTTPS", "").strip().lower()
    if value in {"0", "false", "no", "off"}:
        return False
    try:
        import cryptography  # noqa: F401  (makes the certificate)
    except ImportError:
        print("Voice input on phones needs https, which needs the cryptography package: pip install -r requirements.txt")
        return False
    return True


if __name__ == "__main__":
    if DEMO:
        from tatvax import demo

        os.environ["TATVAX_DEMO"] = "1"  # the demo bar, with one-click switching between accounts
        os.environ["TATVAX_INSTANCE_DIR"] = str(demo.DEFAULT_DIR)
        os.environ["TATVAX_DATABASE"] = str(demo.DEFAULT_DIR / "tatvax.db")
        rebuild = "--demo-reset" in sys.argv or not (demo.DEFAULT_DIR / "tatvax.db").exists()
        if rebuild and not os.environ.get("WERKZEUG_RUN_MAIN"):  # not again in the debug reloader's child
            print("Building the demo school...")
            demo.build(demo.DEFAULT_DIR, reset=True)
    if LAN or os.environ.get("TATVAX_LAN", "").strip().lower() in {"1", "true", "yes", "on"}:
        os.environ["TATVAX_LAN"] = "1"
        os.environ["TATVAX_HTTPS"] = "1" if _https_wanted() else "0"

app = create_app()


def _print_network(port: int, https: bool) -> None:
    from tatvax import network

    addresses = network.lan_addresses()
    if not addresses:
        print("\nNo network found: connect this computer to Wi-Fi (or a hotspot), then start TatvaX again.")
        return
    links = network.urls(port, https, addresses)
    print("\nOn your phone (connected to the same Wi-Fi), open:")
    for i, link in enumerate(links):
        print(f"    {link}" + ("    <- most likely" if i == 0 and len(links) > 1 else ""))
    code = network.qr_terminal(links[0])
    if code:
        print("\n...or scan this with the phone's camera:\n")
        print(code)
    else:
        print("(Install the qrcode package to show a QR code here: pip install qrcode)")
    if https:
        print("\nThe first time, the phone warns that the connection isn't private: this computer made its own\n"
              "certificate. That's expected on your own Wi-Fi. Tap Advanced, then Proceed (Chrome, Brave, Edge)\n"
              "or Show Details, then visit this website (Safari). Voice input then works.")
        print(f"No warning, but no voice input: {network.urls(port, False, addresses)[0]}")
    else:
        print("\nVoice input on phones needs https, which is turned off (TATVAX_HTTPS=off).")
    print("The address and QR code are also in the app: profile menu -> On your phone.")
    if sys.platform == "win32":
        print("If the phone can't connect, allow Python through Windows Firewall on private networks\n"
              "(Windows asks the first time), and check the Wi-Fi is set to a Private network.")
    print()


if __name__ == "__main__":
    # TATVAX_LAN / TATVAX_HTTPS in .env (loaded by create_app) work like the flags.
    LAN = bool(app.config["LAN_MODE"])
    https = LAN and bool(app.config["LAN_HTTPS"])
    host = os.environ.get("TATVAX_HOST") or ("0.0.0.0" if LAN else "127.0.0.1")  # --lan: every network
    port = int(os.environ.get("PORT", os.environ.get("TATVAX_PORT", "5000")))
    debug = os.environ.get("TATVAX_DEBUG", "").lower() in {"1", "true", "yes"}
    if debug and https:  # Flask's debug server (with its reloader) speaks plain http only
        https = app.config["LAN_HTTPS"] = False
    print(f"TatvaX {app.config['VERSION']} is running at http://{'localhost' if host in ('127.0.0.1', '0.0.0.0') else host}:{port}")
    if DEMO:
        from tatvax import demo

        print(f"Demo school: sign in with any account in {demo.DEFAULT_DIR / 'DEMO_ACCOUNTS.txt'} "
              f"(password: {demo.DEMO_PASSWORD}), for example principal@sunrise.school")
    if not (app.config["FRONTEND_DIST"] / "index.html").exists():
        print("The React frontend isn't built yet: run `npm install` and `npm run build` in frontend/")
    if LAN and not os.environ.get("WERKZEUG_RUN_MAIN"):
        _print_network(port, https)
    elif host == "127.0.0.1":
        print("Only this computer can open it. To use TatvaX on your phone: python run.py --lan")

    if https and not debug:
        from tatvax import network

        tls = network.server_ssl_context(*network.ensure_certificate(app.config["INSTANCE_DIR"] / "certs", network.lan_addresses()))
        server = network.make_dual_server(host, port, app, tls)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            server.server_close()
    else:
        app.run(host=host, port=port, debug=debug, threaded=True)
