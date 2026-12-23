import crypto from "node:crypto";

/** Letters and digits that cannot be confused when read aloud or typed from a phone screen. */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** True while sign-up needs a personal invite code. Set SIGNUP_MODE=invite in Vercel to switch it on. */
export function inviteOnly(): boolean {
  return process.env.SIGNUP_MODE?.trim().toLowerCase() === "invite";
}

/** What is stored and compared: upper case letters and digits only, so "k7m2-qx9a" works too. */
export function normalizeCode(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** A new random 8-character code. */
export function makeCode(): string {
  let out = "";
  for (let i = 0; i < 8; i += 1) out += ALPHABET[crypto.randomInt(ALPHABET.length)];
  return out;
}

/** How a code is shown to people: K7M2-QX9A. */
export function showCode(code: string): string {
  return code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}

/** Compares the shared guest code without leaking how many characters matched. */
export function sharedGuestCodeOk(given: string): boolean {
  const expected = process.env.GUEST_INVITE_CODE?.trim();
  if (!expected) return false;
  const a = crypto.createHash("sha256").update(given.trim()).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}
