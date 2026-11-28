"use client";
// The made-up sign-in: three made-up people, one press each. It sends to POST /api/sign-in, which sets a signed cookie.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PEOPLE } from "../lib/people.ts";
import { fill } from "../lib/words.ts";
import { Button, Card } from "./ui.tsx";
import { useWords } from "./Words.tsx";

export function SignInChooser({ current }: { current: string | null }) {
  const { lang, w } = useWords();
  const router = useRouter();
  const [now, setNow] = useState<string | null>(current);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const signedIn = PEOPLE.find((p) => p.id === now) ?? null;

  async function signIn(id: string) {
    setBusy(true);
    setFailed(false);
    const r = await fetch("/api/sign-in", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ person: id }),
    }).catch(() => null);
    if (r?.ok) {
      setNow(id);
      router.refresh();
    } else setFailed(true);
    setBusy(false);
  }

  return (
    <div className="stack">
      <p className="note" role="status" data-testid="sign-in-status">
        {signedIn ? fill(w.signedInNow, { name: signedIn.name[lang] }) : w.notSignedIn}
      </p>
      {failed ? (
        <p className="note note-danger" role="alert">
          {w.errorGeneric}
        </p>
      ) : null}
      <ul className="stack" style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {PEOPLE.map((p) => (
          <Card as="li" key={p.id}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <div>
                <h2 style={{ fontSize: "var(--text-large)" }}>{p.name[lang]}</h2>
                <p className="muted small" style={{ margin: 0 }}>
                  {w[`role_${p.role}` as const]} · {w[`roleSays_${p.role}` as const]}
                </p>
              </div>
              <Button variant={p.id === now ? "secondary" : "primary"} disabled={busy || p.id === now} onClick={() => signIn(p.id)}>
                {fill(w.signInAs, { name: p.name[lang] })}
              </Button>
            </div>
          </Card>
        ))}
      </ul>
    </div>
  );
}
