"use client";
// One item. It asks GET /api/feedback/[id] for the item and for what this person may do; it shows Accept and Close by
// that answer alone, and sends them to the routes, which decide again.
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { Feedback } from "../lib/feedback.ts";
import { Card } from "./ui.tsx";
import { ItemCardView, type May } from "./views.tsx";
import { useWords } from "./Words.tsx";

type Seen =
  | { kind: "loading" }
  | { kind: "sign_in" }
  | { kind: "refused" }
  | { kind: "not_found" }
  | { kind: "error" }
  | { kind: "item"; item: Feedback; may: May };

async function look(id: string): Promise<Seen> {
  try {
    const r = await fetch(`/api/feedback/${encodeURIComponent(id)}`, { cache: "no-store" });
    if (r.status === 401) return { kind: "sign_in" };
    if (r.status === 403) return { kind: "refused" };
    if (r.status === 404) return { kind: "not_found" };
    if (!r.ok) return { kind: "error" };
    const body = (await r.json()) as { item: Feedback; may: May };
    return { kind: "item", item: body.item, may: body.may };
  } catch {
    return { kind: "error" };
  }
}

export function ItemView({ id }: { id: string }) {
  const { lang, w } = useWords();
  const [seen, setSeen] = useState<Seen>({ kind: "loading" });
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<"closed" | "other" | null>(null);

  useEffect(() => {
    let live = true;
    look(id).then((next) => {
      if (live) setSeen(next);
    });
    return () => {
      live = false;
    };
  }, [id]);

  const act = useCallback(
    async (action: "accept" | "close") => {
      setBusy(true);
      setRefusal(null);
      const r = await fetch(`/api/feedback/${encodeURIComponent(id)}/${action}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      }).catch(() => null);
      if (r?.status === 409) setRefusal("closed");
      else if (!r?.ok) setRefusal("other");
      setSeen(await look(id));
      setBusy(false);
    },
    [id],
  );

  const back = (
    <Link href="/inbox" className="small">
      {w.back}
    </Link>
  );

  if (seen.kind === "loading") return <p className="muted" role="status">{w.loading}</p>;
  if (seen.kind === "sign_in")
    return (
      <Card data-testid="item-sign-in">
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
  if (seen.kind === "refused") return <p className="note">{w.refused}</p>;
  if (seen.kind === "not_found")
    return (
      <div className="stack">
        <p className="note">{w.notFound}</p>
        {back}
      </div>
    );
  if (seen.kind === "error")
    return (
      <p className="note note-danger" role="alert">
        {w.errorGeneric}
      </p>
    );
  return <ItemCardView item={seen.item} may={seen.may} lang={lang} w={w} busy={busy} refusal={refusal} onAct={act} back={back} />;
}
