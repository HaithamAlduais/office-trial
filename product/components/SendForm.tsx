"use client";
// The «send feedback» screen's form, and its «thank you» state. It sends to POST /api/feedback; the route decides.
import { useState, type FormEvent } from "react";
import { SCREENS, WHAT_MAX, CONTACT_MAX } from "../lib/feedback.ts";
import { Button, Card, Field } from "./ui.tsx";
import { useWords } from "./Words.tsx";
import { charsLeftLine } from "../lib/words.ts";

export function SendForm() {
  const { w } = useWords();
  const [step, setStep] = useState<"form" | "sending" | "thanks">("form");
  const [typed, setTyped] = useState(0);
  const [error, setError] = useState<"what" | "other" | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const what = String(data.get("what") ?? "").trim();
    if (!what || what.length > WHAT_MAX) {
      setError("what");
      return;
    }
    setError(null);
    setStep("sending");
    const sent = await fetch("/api/feedback", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ what, screen: data.get("screen"), contact: data.get("contact") }),
    }).catch(() => null);
    if (sent?.status === 201) {
      setTyped(0);
      setStep("thanks");
      return;
    }
    setStep("form");
    setError(sent?.status === 400 ? "what" : "other");
  }

  if (step === "thanks") {
    return (
      <Card data-testid="thanks">
        <div className="stack">
          <h2>{w.thanksTitle}</h2>
          <p className="muted">{w.thanksBody}</p>
          <div className="row">
            <Button variant="secondary" onClick={() => setStep("form")}>
              {w.sendAnother}
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <form className="stack" onSubmit={onSubmit} noValidate>
        <Field id="what" label={w.fieldWhat} hint={w.fieldWhatHint} error={error === "what" ? w.errorWhat : null}
          note={
            <span className="field-hint" aria-live="polite">
              {charsLeftLine(w, typed, WHAT_MAX)}
            </span>
          }
        >
          <textarea
            id="what"
            name="what"
            className="control"
            maxLength={WHAT_MAX}
            required
            onChange={(event) => setTyped(event.currentTarget.value.length)}
            aria-invalid={error === "what"}
            aria-describedby={error === "what" ? "what-hint what-error" : "what-hint"}
          />
        </Field>
        <Field id="screen" label={w.fieldScreen}>
          <select id="screen" name="screen" className="control" defaultValue="send">
            {SCREENS.map((s) => (
              <option key={s} value={s}>
                {w[`screen_${s}` as const]}
              </option>
            ))}
          </select>
        </Field>
        <Field id="contact" label={w.fieldContact} hint={w.fieldContactHint}>
          <input id="contact" name="contact" className="control" maxLength={CONTACT_MAX} autoComplete="email" aria-describedby="contact-hint" />
        </Field>
        {error === "other" ? (
          <p className="note note-danger" role="alert">
            {w.errorGeneric}
          </p>
        ) : null}
        <div className="row">
          <Button type="submit" disabled={step === "sending"}>
            {step === "sending" ? w.sending : w.send}
          </Button>
        </div>
      </form>
    </Card>
  );
}
