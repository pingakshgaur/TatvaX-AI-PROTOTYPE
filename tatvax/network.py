"""Running TatvaX for phones on the same Wi-Fi: the computer's network addresses, a QR code to open
them, a self-signed certificate, and a server that answers both http and https on one port.

    python run.py --lan    http://<this computer's address>:5000 and https://<the same>:5000

Phones only allow the microphone (voice input), installing the app and offline use on https
addresses, so the same port speaks both: plain http needs no certificate warning, https turns
voice on after the phone's one-time "not private" warning.
"""

import ipaddress
import logging
import socket
import ssl
from datetime import datetime, timedelta, timezone
from pathlib import Path

from flask import Blueprint, Response, current_app, request

from .security import error

log = logging.getLogger(__name__)
bp = Blueprint("network", __name__, url_prefix="/api/network")

# create_app() hands outgoing HTTPS to the operating system's trust store (truststore), which
# replaces ssl.SSLContext with a client-only class. The server's own TLS needs the original.
_SERVER_SSL_CONTEXT = ssl.SSLContext  # this module is imported before create_app() runs
try:
    from truststore import _api as _truststore_api

    _SERVER_SSL_CONTEXT = _truststore_api._original_SSLContext
except (ImportError, AttributeError):
    pass


# --------------------------------------------------------------------------- addresses

def _usable(address: str) -> bool:
    try:
        ip = ipaddress.ip_address(address)
    except ValueError:
        return False
    # Loopback only reaches this computer; 169.254.x.x means a network adapter got no address.
    return ip.version == 4 and not (ip.is_loopback or ip.is_link_local or ip.is_multicast or ip.is_unspecified)


def _private_first(address: str) -> tuple:
    ip = ipaddress.ip_address(address)
    # Home and school Wi-Fi hand out 192.168.x.x most often; virtual adapters (WSL, Hyper-V,
    # Docker) usually sit on 172.16-31.x.x, so those go last.
    if address.startswith("192.168."):
        rank = 0
    elif address.startswith("10."):
        rank = 1
    elif ip.is_private:
        rank = 2
    else:
        rank = 3
    return rank, address


def lan_addresses() -> list[str]:
    """This computer's IPv4 addresses on its networks, the one used for the internet first."""
    found: list[str] = []
    # The address the operating system would use to reach the internet. A UDP "connection" sends
    # nothing; it only picks the outgoing network adapter.
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as probe:
            probe.connect(("10.255.255.255", 1))
            found.append(probe.getsockname()[0])
    except OSError:
        pass
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            found.append(info[4][0])
    except OSError:
        pass
    primary = [a for a in found[:1] if _usable(a)]
    rest = sorted({a for a in found[1:] if _usable(a)} - set(primary), key=_private_first)
    return primary + rest


def urls(port: int, https: bool, addresses: list[str] | None = None) -> list[str]:
    scheme = "https" if https else "http"
    return [f"{scheme}://{address}:{port}" for address in (lan_addresses() if addresses is None else addresses)]


# --------------------------------------------------------------------------- QR codes

def _qr(text: str):
    try:
        import qrcode
    except ImportError:
        return None
    code = qrcode.QRCode(border=2, error_correction=qrcode.constants.ERROR_CORRECT_M)
    code.add_data(text)
    code.make(fit=True)
    return code.get_matrix()


def qr_svg(text: str) -> str | None:
    """A QR code as a small SVG of square modules, or None when the qrcode package is missing."""
    matrix = _qr(text)
    if matrix is None:
        return None
    size = len(matrix)
    path = "".join(f"M{x},{y}h1v1h-1z" for y, row in enumerate(matrix) for x, on in enumerate(row) if on)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" shape-rendering="crispEdges">'
            f'<rect width="{size}" height="{size}" fill="#fff"/><path d="{path}" fill="#000"/></svg>')


def qr_terminal(text: str) -> str | None:
    """A QR code drawn with half-block characters, two rows of modules per line of text."""
    matrix = _qr(text)
    if matrix is None:
        return None
    lines = []
    for y in range(0, len(matrix), 2):
        top, bottom = matrix[y], matrix[y + 1] if y + 1 < len(matrix) else [False] * len(matrix)
        # Dark modules are drawn as spaces on a light terminal and vice versa, so draw the light
        # ones: a phone camera reads light-on-dark codes in either terminal theme.
        lines.append("".join({(False, False): "█", (False, True): "▀", (True, False): "▄", (True, True): " "}[(t, b)]
                             for t, b in zip(top, bottom)))
    return "\n".join(lines)


# --------------------------------------------------------------------------- HTTPS

def ensure_certificate(folder: Path, addresses: list[str]) -> tuple[Path, Path]:
    """A self-signed certificate for localhost and this computer's addresses, kept in folder and
    made again when an address it doesn't cover appears (for example on a different Wi-Fi)."""
    from cryptography import x509
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import ec
    from cryptography.x509.oid import NameOID

    folder.mkdir(parents=True, exist_ok=True)
    cert_file, key_file = folder / "tatvax-lan.crt", folder / "tatvax-lan.key"
    wanted = {"127.0.0.1", *addresses}
    if cert_file.exists() and key_file.exists():
        try:
            cert = x509.load_pem_x509_certificate(cert_file.read_bytes())
            names = cert.extensions.get_extension_for_class(x509.SubjectAlternativeName).value
            covered = {str(ip) for ip in names.get_values_for_type(x509.IPAddress)}
            if wanted <= covered and cert.not_valid_after_utc > datetime.now(timezone.utc) + timedelta(days=7):
                return cert_file, key_file
        except (ValueError, x509.ExtensionNotFound):
            pass  # unreadable: make a new one

    key = ec.generate_private_key(ec.SECP256R1())
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "TatvaX on this network")])
    now = datetime.now(timezone.utc)
    cert = (
        x509.CertificateBuilder()
        .subject_name(name).issuer_name(name)
        .public_key(key.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(now - timedelta(minutes=5))
        .not_valid_after(now + timedelta(days=825))  # the longest validity phones accept
        .add_extension(x509.SubjectAlternativeName(
            [x509.DNSName("localhost"), *(x509.IPAddress(ipaddress.ip_address(a)) for a in sorted(wanted))]), critical=False)
        .add_extension(x509.BasicConstraints(ca=False, path_length=None), critical=True)
        .add_extension(x509.ExtendedKeyUsage([x509.oid.ExtendedKeyUsageOID.SERVER_AUTH]), critical=False)
        .sign(key, hashes.SHA256())
    )
    key_file.write_bytes(key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8,
                                           serialization.NoEncryption()))
    try:
        key_file.chmod(0o600)
    except OSError:
        pass
    cert_file.write_bytes(cert.public_bytes(serialization.Encoding.PEM))
    return cert_file, key_file


def server_ssl_context(cert_file: Path, key_file: Path) -> ssl.SSLContext:
    """The TLS context for serving TatvaX over https (TLS 1.2 or newer, Python's server default).
    Its Python-level property setters look up ssl.SSLContext, the replaced class, by name and so
    must not be used; load_cert_chain is safe."""
    context = _SERVER_SSL_CONTEXT(ssl.PROTOCOL_TLS_SERVER)
    context.load_cert_chain(str(cert_file), str(key_file))
    return context


# --------------------------------------------------------------------------- http and https on one port

_TLS_HANDSHAKE = 0x16  # the first byte a browser sends when it starts https


def make_dual_server(host: str, port: int, app, tls: ssl.SSLContext):
    """A threaded Werkzeug server that looks at the first byte of each connection: a TLS handshake
    is answered over https with `tls`, anything else as plain http."""
    from werkzeug.serving import ThreadedWSGIServer, WSGIRequestHandler

    class Handler(WSGIRequestHandler):
        def make_environ(self):
            environ = super().make_environ()
            if hasattr(self.connection, "cipher"):  # a TLS socket
                environ["wsgi.url_scheme"] = "https"
            return environ

        def log_request(self, code="-", size="-"):
            if code != 200 or not str(self.path).startswith("/assets/"):  # keep the terminal readable
                super().log_request(code, size)

    class DualServer(ThreadedWSGIServer):
        def finish_request(self, request, client_address):  # runs in the connection's own thread
            connection = request
            try:
                request.settimeout(15)
                first = request.recv(1, socket.MSG_PEEK)
                if first and first[0] == _TLS_HANDSHAKE:
                    connection = tls.wrap_socket(request, server_side=True)
                connection.settimeout(None)
            except (ssl.SSLError, OSError):
                # A phone that refused the certificate closes the connection mid-handshake; it shows
                # its own warning page, so there is nothing to report here.
                return
            try:
                super().finish_request(connection, client_address)
            finally:
                if connection is not request:
                    try:
                        connection.close()
                    except OSError:
                        pass

    return DualServer(host, port, app, handler=Handler)


# --------------------------------------------------------------------------- API

def _info() -> dict:
    config = current_app.config
    enabled = bool(config.get("LAN_MODE"))
    https = bool(config.get("LAN_HTTPS"))
    port = int(config.get("LAN_PORT") or 5000)
    addresses = lan_addresses() if enabled else []
    return {
        "enabled": enabled,
        "https": https,  # the same port also answers on https (voice input on phones)
        "port": port,
        "urls": urls(port, https, addresses),           # the address to open: https when it's there
        "plain_urls": urls(port, False, addresses) if https else [],  # http: no certificate warning, no voice
        "qr": _qr("x") is not None,
    }


@bp.get("")
def info():
    """Where phones on the same network can open TatvaX (only while started with --lan)."""
    return _info()


@bp.get("/qr.svg")
def qr():
    # Only for this server's own addresses: the endpoint is not a general QR code generator.
    target = request.args.get("url", "")
    info = _info()
    if target not in info["urls"] + info["plain_urls"]:
        return error("Unknown address", 404)
    svg = qr_svg(target)
    if svg is None:
        return error("QR codes need the qrcode package: pip install qrcode", 501)
    return Response(svg, mimetype="image/svg+xml", headers={"Cache-Control": "no-store"})
