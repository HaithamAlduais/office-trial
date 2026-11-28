"use client";
// The inbox's list. It asks GET /api/feedback and shows what the route answers: the list, or why there is none.
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Feedback } from "../lib/feedback.ts";
import { Card } from "./ui.tsx";
import { InboxListView } from "./views.tsx";
import { useWords } from "./Words.tsx";

type Seen = { kind: "loading" } | { kind: "sign_in" } | { kind: "refused" } | { kind: "error" } | { kind: "list"; items: Feedback[] };

export function InboxList() {
  const { lang, w } = useWords();
  const [seen, setSeen] = useState<Seen>({ kind: "loading" });

  useEffect(() => {
    let live = true;
    fetch("/api/feedback", { cache: "no-store" })
      .then(async (r) => {
        if (r.status === 401) return { kind: "sign_in" } as const;
        if (r.status === 403) return { kind: "refused" } as const;
        if (!r.ok) return { kind: "error" } as const;
        const body = (await r.json()) as { items: Feedback[] };
        return { kind: "list", items: body.items } as const;
      })
      .catch(() => ({ kind: "error" }) as const)
      .then((next: Seen) => {
        if (live) setSeen(next);
      });
    return () => {
      live = false;
    };
  }, []);

  if (seen.kind === "loading") return <p className="muted" role="status">{w.loading}</p>;
  if (seen.kind === "sign_in")
    return (
      <Card data-testid="inbox-sign-in">
        <div className="stack">
          <p>{w.needSignIn}</p>
          <div className="row">
            <Link className="button button-primary" href="/sign-in">
              {w.goSignIn}
            </Link>
          </div>
        </div>
      </Card>
    );
  if (seen.kind === "refused")
    return (
      <p className="note" data-testid="inbox-refused">
        {w.refused}
      </p>
    );
  if (seen.kind === "error")
    return (
      <p className="note note-danger" role="alert">
        {w.errorGeneric}
      </p>
    );
  return <InboxListView items={seen.items} lang={lang} w={w} />;
}
