// "TatvaX on your phone": installing the app on this device, vibration, and a QR code and link
// for opening TatvaX on a phone on the same Wi-Fi (when the server was started with --lan).
import { Check, Copy, Download, Lock, LockOpen, Mic, Share2, Smartphone, Vibrate, Wifi, WifiOff } from "lucide-react";
import { useEffect, useState } from "react";

import { useApp } from "../context/AppContext.jsx";
import { api } from "../lib/api.js";
import { copyText } from "../lib/clipboard.js";
import { canShare, canVibrate, hapticsOn, isIOS, setHaptics, share, useInstall } from "../lib/mobile.js";
import { secureAddress } from "../lib/voice.js";
import { Dialog } from "./ui.jsx";

function InstallSection() {
  const { app, notify } = useApp();
  const { state, install } = useInstall();
  const [haptics, setHapticsState] = useState(hapticsOn);

  return (
    <section className="phone-section">
      <h3><Smartphone size={16} aria-hidden="true" /> This device</h3>
      {state === "installed" && <p className="small"><Check size={14} aria-hidden="true" /> TatvaX is installed here and opens like an app.</p>}
      {state === "available" && (
        <>
          <p className="small">Add TatvaX to your home screen. It opens full screen, like an app, and keeps your study notes for offline use.</p>
          <button className="btn btn-sm" type="button" onClick={async () => { if (await install()) notify("TatvaX is installed"); }}>
            <Download size={15} /> Install TatvaX
          </button>
        </>
      )}
      {state === "ios" && (
        <p className="small">To install on an iPhone or iPad: tap <b>Share</b> <Share2 size={13} aria-label="(the share icon)" /> in Safari,
          then <b>Add to Home Screen</b>.</p>
      )}
      {state === "needs-https" && (app.lan_https ? (
        <>
          <p className="small">Voice input, installing the app and offline notes need the secure (https) address. The phone warns
            once that the connection isn't private, because the computer made its own certificate: tap <b>Advanced</b>, then <b>Proceed</b>.</p>
          <button className="btn btn-sm" type="button" onClick={() => window.location.assign(secureAddress())}>
            <Mic size={15} /> Turn on voice (open the secure address)
          </button>
        </>
      ) : (
        <p className="small">Voice input, installing the app and offline notes need a secure (https) address. On the computer running
          TatvaX, start it with <code>python run.py --lan</code>.</p>
      ))}
      {state === "unavailable" && (
        <p className="small muted">This browser hasn't offered to install TatvaX. On a phone, open it in Chrome, Edge or Safari;
          on a computer, look for the install icon in the address bar.</p>
      )}
      {canVibrate && (
        <button className="btn btn-secondary btn-sm" type="button" aria-pressed={haptics} style={{ marginTop: 10 }}
          onClick={() => { setHaptics(!haptics); setHapticsState(!haptics); }}>
          <Vibrate size={15} /> Vibration: {haptics ? "on" : "off"}
        </button>
      )}
    </section>
  );
}

function NetworkSection() {
  const { notify } = useApp();
  const [info, setInfo] = useState(null);
  const [chosen, setChosen] = useState(0);
  const [plain, setPlain] = useState(false); // show the http address (no warning, no voice) instead
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api("/api/network").then(setInfo).catch(() => setInfo({ enabled: false, urls: [] }));
  }, []);

  if (!info) return <section className="phone-section"><span className="spinner" aria-label="Loading" /></section>;

  if (!info.enabled || !info.urls.length) {
    return (
      <section className="phone-section">
        <h3><WifiOff size={16} aria-hidden="true" /> Open on another phone or tablet</h3>
        {info.enabled
          ? <p className="small">This computer isn't connected to a network. Connect it to Wi-Fi or a hotspot, then start TatvaX again.</p>
          : (
            <>
              <p className="small">TatvaX is only open to this computer right now. To use it on a phone connected to the same Wi-Fi,
                start it from the terminal with:</p>
              <pre className="phone-command">python run.py --lan</pre>
              <p className="small muted">The terminal then shows the address and a QR code to scan. Voice input works on the phone too.</p>
            </>
          )}
      </section>
    );
  }

  const list = plain && info.plain_urls?.length ? info.plain_urls : info.urls;
  const url = list[Math.min(chosen, list.length - 1)];
  const secure = url.startsWith("https:");
  const copy = async () => {
    try {
      await copyText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch (err) {
      notify(err.message, { kind: "error" });
    }
  };

  return (
    <section className="phone-section">
      <h3><Wifi size={16} aria-hidden="true" /> Open on another phone or tablet</h3>
      <p className="small">Connect the phone to the <b>same Wi-Fi</b> as this computer, then scan the code with its camera.
        {secure && <> The first time, the phone warns that the connection isn't private: tap <b>Advanced</b>, then <b>Proceed</b>{isIOS() ? " (Safari: Show Details, then visit this website)" : ""}.</>}</p>
      <div className="phone-qr">
        {info.qr
          ? <img src={`/api/network/qr.svg?url=${encodeURIComponent(url)}`} alt={`QR code for ${url}`} width={196} height={196} />
          : <p className="small muted">Install the qrcode package on the computer (pip install qrcode) to show a QR code.</p>}
        <div className="phone-url">
          <code>{url}</code>
          <div className="phone-url-actions">
            <button className="btn btn-secondary btn-sm" type="button" onClick={copy}>
              {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Copied" : "Copy link"}
            </button>
            {canShare && (
              <button className="btn btn-secondary btn-sm" type="button" onClick={() => share({ title: "TatvaX", text: "Open TatvaX", url })}>
                <Share2 size={14} /> Share
              </button>
            )}
          </div>
          <span className={`tag ${secure ? "positive" : ""}`}>
            {secure ? <Lock size={12} aria-hidden="true" /> : <LockOpen size={12} aria-hidden="true" />} {secure ? "https · voice input on" : "http · no voice input"}
          </span>
          {info.plain_urls?.length > 0 && (
            <button className="link-btn small" type="button" onClick={() => setPlain(!plain)}>
              {plain ? "Show the https address (voice input)" : "Show the http address (no certificate warning)"}
            </button>
          )}
        </div>
      </div>
      {info.urls.length > 1 && (
        <div className="field" style={{ marginTop: 12 }}>
          <label className="label" htmlFor="phone-address">This computer has several network addresses. If the first doesn't open, try another:</label>
          <select id="phone-address" className="select" value={chosen} onChange={(e) => setChosen(Number(e.target.value))}>
            {list.map((u, i) => <option key={u} value={i}>{u}</option>)}
          </select>
        </div>
      )}
      <details className="phone-help">
        <summary>The phone can't open it?</summary>
        <ul className="small">
          <li>Check both devices are on the same Wi-Fi. Guest networks often keep devices apart.</li>
          <li>On Windows, allow Python through the firewall for <b>private</b> networks, and set the Wi-Fi to Private.</li>
          {secure && <li>“Your connection is not private” is expected: this computer made its own certificate. Choose <b>Advanced</b>, then <b>Proceed</b>.</li>}
          {!info.https && <li>Voice input needs https, which is turned off on the computer (<code>TATVAX_HTTPS=off</code>).</li>}
          <li>Brave and Firefox: voice input works too; TatvaX turns the recording into text itself.</li>
        </ul>
      </details>
    </section>
  );
}

export default function PhoneDialog({ open, onClose }) {
  return (
    <Dialog open={open} onClose={onClose} title="TatvaX on your phone">
      <div className="phone-dialog">
        <InstallSection />
        <NetworkSection />
      </div>
    </Dialog>
  );
}
