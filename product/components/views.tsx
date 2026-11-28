// The screens' views: what a screen draws, given its data. No fetch, no hook: a screen's part in the browser gives them
// what the route answered, and the Brain's sketches give them made-up data (brain/orders/<n>/sketch.json). So a sketch
// is drawn by the product's own components, and looks as the product would.
import Link from "next/link";
import type { ReactNode } from "react";
import type { Feedback } from "../lib/feedback.ts";
import { personById } from "../lib/people.ts";
import { fill, type Lang, type Words } from "../lib/words.ts";
import { Badge, Button, Card } from "./ui.tsx";

const SHORT = 160;

/** A date and time in the page's language. */
export function when(at: string, lang: Lang): string {
  return new Intl.DateTimeFormat(lang, { dateStyle: "medium", timeStyle: "short" }).format(new Date(at));
}

/** The inbox's list of items, newest first as given. */
export function InboxListView({ items, lang, w, link = true }: { items: Feedback[]; lang: Lang; w: Words; link?: boolean }) {
  if (!items.length) return <p className="note">{w.empty}</p>;
  return (
    <div className="stack">
      <p className="muted small">{fill(w.count, { n: items.length })}</p>
      <ul className="stack" style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {items.map((item) => {
          const what = item.what.length > SHORT ? `${item.what.slice(0, SHORT)}…` : item.what;
          return (
            <Card as="li" key={item.id}>
              {link ? (
                <Link className="card-link" href={`/inbox/${item.id}`} dir="auto">
                  {what}
                </Link>
              ) : (
                <span className="card-link" dir="auto">
                  {what}
                </span>
              )}
              <div className="card-meta">
                <Badge state={item.state}>{w[`state_${item.state}` as const]}</Badge>
                <span>{w[`screen_${item.screen}` as const]}</span>
                <span>{when(item.at, lang)}</span>
              </div>
            </Card>
          );
        })}
      </ul>
    </div>
  );
}

export type May = { decide: boolean; accept: boolean; close: boolean };

/** One item: its state, its words, its facts, what this person may press, and its history. */
export function ItemCardView({
  item,
  may,
  lang,
  w,
  busy = false,
  refusal = null,
  onAct,
  back,
}: {
  item: Feedback;
  may: May;
  lang: Lang;
  w: Words;
  busy?: boolean;
  refusal?: "closed" | "other" | null;
  onAct?: (action: "accept" | "close") => void;
  back?: ReactNode;
}) {
  const sender = personById(item.by);
  return (
    <div className="stack">
      {back}
      <Card>
        <div className="stack">
          <div className="row">
            <Badge state={item.state} data-testid="item-state">
              {w[`state_${item.state}` as const]}
            </Badge>
          </div>
          <p className="item-what" data-testid="item-what" dir="auto">
            {item.what}
          </p>
          <dl className="facts">
            <dt>{w.onScreen}</dt>
            <dd>{w[`screen_${item.screen}` as const]}</dd>
            <dt>{w.sentAt}</dt>
            <dd>{when(item.at, lang)}</dd>
            <dt>{w.sentFrom}</dt>
            <dd>{sender ? sender.name[lang] : w.anonymous}</dd>
            <dt>{w.contact}</dt>
            <dd dir={item.contact ? "auto" : undefined}>{item.contact ?? w.noContact}</dd>
          </dl>
          {item.state === "closed" ? <p className="note">{w.closedNote}</p> : null}
          {!may.decide ? (
            <p className="note" data-testid="read-only">
              {w.readOnly}
            </p>
          ) : null}
          {refusal ? (
            <p className="note note-danger" role="alert">
              {refusal === "closed" ? w.closedNote : w.errorGeneric}
            </p>
          ) : null}
          {may.accept || may.close ? (
            <div className="row">
              {may.accept ? (
                <Button disabled={busy} onClick={onAct ? () => onAct("accept") : undefined}>
                  {busy ? w.working : w.accept}
                </Button>
              ) : null}
              {may.close ? (
                <Button variant="secondary" disabled={busy} onClick={onAct ? () => onAct("close") : undefined}>
                  {w.close}
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      </Card>
      <Card title={w.history}>
        {item.history.length ? (
          <ol className="history">
            {item.history.map((step, n) => (
              <li key={n}>
                {fill(w.stepBy, { state: w[`state_${step.state}` as const], name: personById(step.by)?.name[lang] ?? step.by })} · {when(step.at, lang)}
              </li>
            ))}
          </ol>
        ) : (
          <p className="muted">{w.noHistory}</p>
        )}
      </Card>
    </div>
  );
}
