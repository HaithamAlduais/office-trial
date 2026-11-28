// The made-up sign-in: a signed cookie, and nothing a forger can make.
import { asked } from "./helpers.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { POST as signIn } from "../app/api/sign-in/route.ts";
import { POST as signOut } from "../app/api/sign-out/route.ts";
import { personFromValue, sessionValue } from "../lib/session.ts";
import { randomBytes } from "node:crypto";

test("sign-in: one of the three made-up people gets a signed, HttpOnly cookie", async () => {
  const r = await signIn(asked("/api/sign-in", null, { body: { person: "karim" } }));
  assert.equal(r.status, 200);
  const cookie = r.headers.get("set-cookie") ?? "";
  assert.match(cookie, /^inbox_session=karim\.[\w-]+; Path=\/; HttpOnly; SameSite=Lax; Max-Age=86400$/);
  const value = decodeURIComponent(cookie.split(";")[0].split("=")[1]);
  assert.equal(personFromValue(value)?.role, "member");
});

test("sign-in: over https the cookie is Secure", async () => {
  const r = await signIn(new Request("https://inbox.example/api/sign-in", { method: "POST", headers: { "content-type": "application/json" }, body: '{"person":"lena"}' }));
  assert.match(r.headers.get("set-cookie") ?? "", /; Secure$/);
});

test("sign-in: anyone else is refused, and so is a body that is not JSON", async () => {
  for (const body of [{ person: "someone" }, { person: "" }, {}, { person: ["lena"] }]) {
    assert.equal((await signIn(asked("/api/sign-in", null, { body }))).status, 400);
  }
  assert.equal((await signIn(asked("/api/sign-in", null, { body: "person=lena", headers: { "content-type": "application/x-www-form-urlencoded" } }))).status, 400);
});

test("sign-in: a cookie is believed only with its own signature", () => {
  const lena = sessionValue("lena") ?? "";
  const karim = sessionValue("karim") ?? "";
  assert.equal(personFromValue(lena)?.id, "lena");
  assert.equal(personFromValue(`lena.${karim.split(".")[1]}`), null, "another person's signature");
  assert.equal(personFromValue(`${lena}x`), null);
  assert.equal(personFromValue("lena"), null);
  assert.equal(personFromValue(".abc"), null);
  assert.equal(personFromValue(sessionValue("nobody-of-ours")), null, "a signed id that is not one of the three");
});

test("sign-in: a production run with no signing key signs nobody in", async () => {
  const before = { env: process.env.NODE_ENV, key: process.env.SESSION_SECRET };
  const env = process.env as Record<string, string | undefined>;
  try {
    env.NODE_ENV = "production";
    delete env.SESSION_SECRET;
    assert.equal((await signIn(asked("/api/sign-in", null, { body: { person: "lena" } }))).status, 503);
    env.SESSION_SECRET = "too-short";
    assert.equal((await signIn(asked("/api/sign-in", null, { body: { person: "lena" } }))).status, 503);
    env.SESSION_SECRET = randomBytes(32).toString("hex");
    assert.equal((await signIn(asked("/api/sign-in", null, { body: { person: "lena" } }))).status, 200);
  } finally {
    env.NODE_ENV = before.env;
    if (before.key === undefined) delete env.SESSION_SECRET;
    else env.SESSION_SECRET = before.key;
  }
});

test("sign-out: the cookie is taken away", async () => {
  const r = await signOut(asked("/api/sign-out", "lena", { body: {} }));
  assert.equal(r.status, 200);
  assert.match(r.headers.get("set-cookie") ?? "", /^inbox_session=; Path=\/; HttpOnly; SameSite=Lax; Max-Age=0$/);
});
