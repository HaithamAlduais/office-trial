// The design system drawn live: every token and the five parts, by the product's own components. The screen /design
// draws this sheet, and the Brain's /brain/designsystem/live draws its parts one by one (each inside an element
// data-kit-part, named as in brain/design.samples.json), so neither can drift from the parts.
import { COLORS, RADIUS, SPACE, TEXT } from "../lib/tokens.ts";
import { STATES } from "../lib/feedback.ts";
import type { Words } from "../lib/words.ts";
import type { ReactNode } from "react";
import { Badge, Button, Card, Field, PageHeader } from "./ui.tsx";

export function DesignSheet({ w }: { w: Words }) {
  return (
    <div className="stack">
      <h2>{w.tokens}</h2>
      <Card title={w.colors}>
        <div className="swatches">
          {Object.entries(COLORS).map(([name, value]) => (
            <div className="swatch" key={name}>
              <span className="swatch-chip" style={{ background: `var(--color-${name})` }} />
              <span>
                <code dir="ltr">--color-{name}</code>
                <br />
                <span className="muted" dir="ltr">
                  {value}
                </span>
              </span>
            </div>
          ))}
        </div>
      </Card>
      <Card title={w.spacing}>
        <div className="stack" style={{ gap: "var(--space-2)" }}>
          {Object.entries(SPACE).map(([name, value]) => (
            <div className="token" key={name}>
              <code dir="ltr">--space-{name}</code>
              <span className="token-bar" style={{ inlineSize: `var(--space-${name})` }} />
              <span className="muted" dir="ltr">
                {value}
              </span>
            </div>
          ))}
        </div>
      </Card>
      <Card title={w.corners}>
        <div className="row">
          {Object.entries(RADIUS).map(([name, value]) => (
            <div className="token" key={name}>
              <span className="token-corner" style={{ borderRadius: `var(--radius-${name})` }} />
              <span>
                <code dir="ltr">--radius-{name}</code>
                <br />
                <span className="muted" dir="ltr">
                  {value}
                </span>
              </span>
            </div>
          ))}
        </div>
      </Card>
      <Card title={w.type}>
        <div className="stack" style={{ gap: "var(--space-2)" }}>
          {Object.entries(TEXT).map(([name, value]) => (
            <div key={name}>
              <code className="small" dir="ltr">
                --text-{name} · <span dir="ltr">{value}</span>
              </code>
              <div style={{ fontSize: `var(--text-${name})` }}>{w.typeSample}</div>
            </div>
          ))}
        </div>
      </Card>

      <h2>{w.parts}</h2>
      <KitParts w={w} />
    </div>
  );
}

/** The five parts with their samples, each inside an element data-kit-part (its name in brain/design.samples.json);
 *  «only» draws one of them, «none» none. */
export function KitParts({ w, only }: { w: Words; only?: string }) {
  const parts: Record<string, ReactNode> = {
    "button": (
        <Card title={w.partButton}>
          <div className="row">
            <Button>{w.primary}</Button>
            <Button variant="secondary">{w.secondary}</Button>
            <Button variant="quiet">{w.quiet}</Button>
            <Button disabled>{w.disabled}</Button>
          </div>
        </Card>
    ),
    "card": (
        <Card title={w.partCard}>
          <Card title={w.sampleCardTitle}>
            <p className="muted" style={{ margin: 0 }}>
              {w.sampleCardBody}
            </p>
          </Card>
        </Card>
    ),
    "field": (
        <Card title={w.partField}>
          <div className="stack">
            <Field id="sample-field" label={w.sampleField} hint={w.sampleFieldHint}>
              <input id="sample-field" className="control" aria-describedby="sample-field-hint" />
            </Field>
            <Field id="sample-field-error" label={w.sampleField} error={w.sampleFieldError}>
              <input id="sample-field-error" className="control" aria-invalid aria-describedby="sample-field-error-error" />
            </Field>
          </div>
        </Card>
    ),
    "badge": (
        <Card title={w.partBadge}>
          <div className="row">
            {STATES.map((s) => (
              <Badge key={s} state={s}>
                {w[`state_${s}` as const]}
              </Badge>
            ))}
          </div>
        </Card>
    ),
    "page-header": (
        <Card title={w.partHeader}>
          <PageHeader level={2} title={w.sampleHeaderTitle} lead={w.sampleHeaderLead} actions={<Button variant="secondary">{w.secondary}</Button>} />
        </Card>
    ),
  };
  return (
    <>
      {Object.entries(parts)
        .filter(([key]) => !only || key === only)
        .map(([key, part]) => (
          <div key={key} data-kit-part={key}>
            {part}
          </div>
        ))}
    </>
  );
}
