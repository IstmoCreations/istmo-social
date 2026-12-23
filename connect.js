// Mundi Social sign-in relay. Meta sends the person back here (an https address it accepts); this
// page passes the one-time sign-in code on to the Mundi Social app running on their own computer or
// LAN, and nowhere else. It never stores or displays the code.
// Same rule as src/lib/meta-connect/local-origin.ts; tests/meta-login-relay.test.ts holds both to one table.

// Each IPv4 part written plainly (no leading zero): a browser reads 010 as octal, so http://010.0.0.1 is 8.0.0.1.
const LOCAL_ORIGIN = /^http:\/\/(localhost|(?:0|[1-9]\d{0,2})(?:\.(?:0|[1-9]\d{0,2})){3})(:\d{1,5})?$/;

export function isLocalOrigin(origin) {
  const match = LOCAL_ORIGIN.exec(origin);
  if (!match) return false;
  const host = match[1];
  if (host === "localhost") return true;
  const [a, b, c, d] = host.split(".").map(Number);
  if ([a, b, c, d].some(n => n > 255)) return false;
  return (a === 127 && b === 0 && c === 0 && d === 1) || a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

const NOT_FOR_THIS_APP = { error: "This sign-in link is not for this app." };

function decodeOrigin(tail) {
  if (!/^[A-Za-z0-9_-]+$/.test(tail)) return null;
  try {
    const b64 = tail.replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
    return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(binary, ch => ch.charCodeAt(0)));
  } catch { return null; }
}

export function relayTarget(search) {
  const q = new URLSearchParams(search);
  const state = q.get("state") || "";
  const dot = state.indexOf(".");
  if (dot !== 64 || !/^[0-9a-f]{64}$/.test(state.slice(0, 64))) return NOT_FOR_THIS_APP;
  const origin = decodeOrigin(state.slice(65));
  if (origin === null || !isLocalOrigin(origin)) return NOT_FOR_THIS_APP;
  const out = new URLSearchParams();
  const error = q.get("error");
  if (error) out.set("error", /^[a-z_]{1,40}$/.test(error) ? error : "unknown");
  else if (q.get("code")) out.set("code", q.get("code"));
  else return NOT_FOR_THIS_APP;
  out.set("state", state);
  return { url: `${origin}/api/meta/callback?${out.toString()}` };
}
