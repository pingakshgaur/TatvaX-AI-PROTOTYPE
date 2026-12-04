"""TatvaX 2.8: running on phones over the local network (python run.py --lan [--https])."""

import ipaddress

import pytest

from tatvax import create_app, network


@pytest.fixture
def lan_app(tmp_path, monkeypatch):
    dist = tmp_path / "dist"
    dist.mkdir()
    (dist / "index.html").write_text("<!doctype html><div id=root></div>", encoding="utf-8")
    monkeypatch.setattr(network, "lan_addresses", lambda: ["192.168.1.20", "10.0.0.5"])
    return create_app({
        "INSTANCE_DIR": tmp_path, "DATABASE": str(tmp_path / "lan.db"), "FRONTEND_DIST": dist, "TESTING": True,
        "LAN_MODE": True, "LAN_HTTPS": False, "LAN_PORT": 5000,
    })


def test_network_info_is_off_by_default(client):
    info = client.get("/api/network").get_json()
    assert info["enabled"] is False and info["urls"] == []
    assert client.get("/api/network/qr.svg?url=http://192.168.1.20:5000").status_code == 404


def test_network_info_lists_this_computers_addresses(lan_app):
    info = lan_app.test_client().get("/api/network").get_json()
    assert info["enabled"] is True and info["https"] is False
    assert info["urls"] == ["http://192.168.1.20:5000", "http://10.0.0.5:5000"]


def test_qr_code_only_for_the_servers_own_addresses(lan_app):
    client = lan_app.test_client()
    ok = client.get("/api/network/qr.svg?url=http://192.168.1.20:5000")
    assert ok.status_code == 200 and ok.mimetype == "image/svg+xml"
    assert ok.get_data(as_text=True).startswith("<svg")
    assert client.get("/api/network/qr.svg?url=https://evil.example").status_code == 404
    assert client.get("/api/network/qr.svg").status_code == 404


def test_https_urls(lan_app):
    lan_app.config["LAN_HTTPS"] = True
    lan_app.config["LAN_PORT"] = 8443
    lan_app.config["GOOGLE_SPEECH_KEY"] = "test-speech-key"
    client = lan_app.test_client()
    info = client.get("/api/network").get_json()
    assert info["urls"][0] == "https://192.168.1.20:8443"
    assert info["plain_urls"][0] == "http://192.168.1.20:8443"  # same port, no certificate warning
    assert client.get("/api/network/qr.svg?url=http://192.168.1.20:8443").status_code == 200
    boot = client.get("/api/bootstrap").get_json()["app"]
    assert boot["lan_https"] is True and boot["server_speech"] is True


def test_lan_addresses_skip_loopback_and_link_local(monkeypatch):
    class Probe:
        def __init__(self, *_a):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *_a):
            return False

        def connect(self, _addr):
            pass

        def getsockname(self):
            return ("192.168.0.9", 1234)

    monkeypatch.setattr(network.socket, "socket", Probe)
    monkeypatch.setattr(network.socket, "getaddrinfo", lambda *_a: [
        (None, None, None, None, (a, 0)) for a in ["127.0.0.1", "169.254.3.4", "172.20.0.1", "192.168.0.9", "10.1.1.1"]])
    assert network.lan_addresses() == ["192.168.0.9", "10.1.1.1", "172.20.0.1"]


def test_qr_terminal_draws_a_square_code():
    lines = network.qr_terminal("http://192.168.1.20:5000").splitlines()
    assert lines and all(len(line) == len(lines[0]) for line in lines)
    # Two rows of modules per line of text.
    assert len(lines[0]) in (2 * len(lines) - 1, 2 * len(lines))


def test_certificate_covers_the_lan_addresses_and_is_reused(tmp_path):
    from cryptography import x509

    cert_file, key_file = network.ensure_certificate(tmp_path, ["192.168.1.20"])
    cert = x509.load_pem_x509_certificate(cert_file.read_bytes())
    names = cert.extensions.get_extension_for_class(x509.SubjectAlternativeName).value
    assert {ipaddress.ip_address("192.168.1.20"), ipaddress.ip_address("127.0.0.1")} <= set(names.get_values_for_type(x509.IPAddress))
    assert "localhost" in names.get_values_for_type(x509.DNSName)
    assert key_file.read_text().startswith("-----BEGIN PRIVATE KEY-----")

    first = cert_file.read_bytes()
    network.ensure_certificate(tmp_path, ["192.168.1.20"])
    assert cert_file.read_bytes() == first  # same network: kept
    network.ensure_certificate(tmp_path, ["10.0.0.7"])
    assert cert_file.read_bytes() != first  # a new address: made again


def test_lan_https_keeps_cookies_usable_on_http(tmp_path, monkeypatch):
    # The same port answers http and https, so the session cookie can't be https-only.
    monkeypatch.setenv("TATVAX_HTTPS", "1")
    from tatvax.config import build_config

    config = build_config({"INSTANCE_DIR": tmp_path})
    assert config["LAN_HTTPS"] is True and config["LAN_MODE"] is True
    assert config["SESSION_COOKIE_SECURE"] is False
    monkeypatch.setenv("TATVAX_SECURE_COOKIES", "1")  # a real https deployment can still ask for it
    assert build_config({"INSTANCE_DIR": tmp_path})["SESSION_COOKIE_SECURE"] is True


def test_version_is_2_8(client):
    assert client.get("/api/bootstrap").get_json()["app"]["version"] == "2.8.0"


def test_new_dependencies_are_listed():
    from pathlib import Path

    requirements = (Path(__file__).resolve().parent.parent / "requirements.txt").read_text(encoding="utf-8")
    assert "qrcode" in requirements and "cryptography" in requirements


def test_https_server_works_after_truststore_takes_over_client_tls(lan_app, tmp_path):
    # create_app() injects truststore, which replaces ssl.SSLContext with a client-only class;
    # serving with that class reset every connection after the handshake.
    import ssl
    import threading
    import urllib.request

    from werkzeug.serving import make_server

    context = network.server_ssl_context(*network.ensure_certificate(tmp_path / "certs", ["127.0.0.1"]))
    server = make_server("127.0.0.1", 0, lan_app, threaded=True, ssl_context=context)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        client = ssl.create_default_context()
        client.check_hostname = False
        client.verify_mode = ssl.CERT_NONE
        with urllib.request.urlopen(f"https://127.0.0.1:{server.server_port}/api/health", context=client, timeout=10) as response:
            assert response.status == 200
    finally:
        server.shutdown()



def _serve_dual(app, tmp_path):
    import threading

    tls = network.server_ssl_context(*network.ensure_certificate(tmp_path / "certs", ["127.0.0.1"]))
    server = network.make_dual_server("127.0.0.1", 0, app, tls)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


def test_one_port_answers_both_http_and_https(lan_app, tmp_path):
    import ssl
    import urllib.request

    lan_app.config["LAN_HTTPS"] = True
    server = _serve_dual(lan_app, tmp_path)
    port = server.server_port
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/health", timeout=10) as plain:
            assert plain.status == 200
        client = ssl.create_default_context()
        client.check_hostname = False
        client.verify_mode = ssl.CERT_NONE
        for _ in range(3):  # several connections in a row, each on its own thread
            with urllib.request.urlopen(f"https://127.0.0.1:{port}/api/health", context=client, timeout=10) as secure:
                assert secure.status == 200
    finally:
        server.shutdown()
        server.server_close()


def test_a_refused_certificate_doesnt_stop_the_server(lan_app, tmp_path):
    import socket
    import ssl
    import urllib.request

    server = _serve_dual(lan_app, tmp_path)
    port = server.server_port
    try:
        strict = ssl.create_default_context()  # rejects the self-made certificate, like a phone at first
        with socket.create_connection(("127.0.0.1", port), timeout=10) as raw:
            with pytest.raises(ssl.SSLError):
                strict.wrap_socket(raw, server_hostname="127.0.0.1")
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/health", timeout=10) as plain:
            assert plain.status == 200
    finally:
        server.shutdown()
        server.server_close()


# --------------------------------------------------------------------------- voice input through the server

def _pcm(seconds=1.0):
    import base64
    import math
    import struct

    samples = int(16000 * seconds)
    raw = b"".join(struct.pack("<h", int(8000 * math.sin(i / 8))) for i in range(samples))
    return base64.b64encode(raw).decode()


def test_speech_to_text(client, monkeypatch):
    from tatvax import speech

    seen = {}

    def fake(pcm, locale):
        seen["bytes"], seen["locale"] = len(pcm), locale
        return "what is photosynthesis"

    monkeypatch.setattr(speech, "transcribe", fake)
    response = client.post("/api/stt", json={"audio": _pcm(), "language": "hi"})
    assert response.status_code == 200
    assert response.get_json() == {"text": "what is photosynthesis", "language": "hi"}
    assert seen == {"bytes": 32000, "locale": "hi-IN"}


def test_speech_to_text_checks_the_recording(client, monkeypatch):
    from tatvax import speech

    monkeypatch.setattr(speech, "transcribe", lambda *_a: "x")
    assert client.post("/api/stt", json={"audio": "not base64!"}).status_code == 400
    assert client.post("/api/stt", json={"audio": ""}).status_code == 400
    assert client.post("/api/stt", json={"audio": _pcm(21)}).status_code in (413,)


def test_speech_to_text_reports_a_service_failure(client, monkeypatch):
    from tatvax import speech

    def down(*_a):
        raise speech.SpeechError("unreachable")

    monkeypatch.setattr(speech, "transcribe", down)
    response = client.post("/api/stt", json={"audio": _pcm(), "language": "en"})
    assert response.status_code == 503 and "type your question" in response.get_json()["error"]


def test_speech_to_text_can_be_turned_off(app, monkeypatch):
    app.config["WEB_SPEECH"] = False
    client = app.test_client()
    assert client.post("/api/stt", json={"audio": _pcm()}).status_code == 503
    assert client.get("/api/bootstrap").get_json()["app"]["server_speech"] is False


def test_transcribe_reads_googles_answer(monkeypatch):
    from tatvax import speech

    class Answer:
        status_code = 200
        text = '{"result":[]}\n{"result":[{"alternative":[{"transcript":"namaste"}],"final":true}],"result_index":0}\n'

    calls = {}

    def post(url, params, data, headers, timeout):
        calls.update(url=url, lang=params["lang"], key=params["key"], type=headers["Content-Type"])
        return Answer()

    monkeypatch.setenv("TATVAX_GOOGLE_SPEECH_KEY", "test-speech-key")
    monkeypatch.setattr(speech.requests, "post", post)
    assert speech.transcribe(bytes(3200), "hi-IN") == "namaste"
    assert calls["url"].startswith("https://") and calls["lang"] == "hi-IN" and calls["key"] == "test-speech-key"
    assert "rate=16000" in calls["type"]

    Answer.text = '{"result":[]}\n'
    assert speech.transcribe(bytes(3200), "en-IN") == ""


def test_transcribe_requires_configured_key(app, monkeypatch):
    from tatvax import speech

    monkeypatch.delenv("TATVAX_GOOGLE_SPEECH_KEY", raising=False)
    with pytest.raises(speech.SpeechError):
        speech.transcribe(bytes(3200), "en-IN")

    app.config["GOOGLE_SPEECH_KEY"] = ""
    client = app.test_client()
    assert client.get("/api/bootstrap").get_json()["app"]["server_speech"] is False

    app.config["GOOGLE_SPEECH_KEY"] = "test-speech-key"
    assert client.get("/api/bootstrap").get_json()["app"]["server_speech"] is True
