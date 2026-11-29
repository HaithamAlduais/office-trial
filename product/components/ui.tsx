// The design system's five parts: Button, Card, Field, Badge and PageHeader (brain/design.md). Their looks are in
// app/globals.css, by token. A screen is made of these parts; it adds no colour of its own.
import type { ButtonHTMLAttributes, ReactNode } from "react";
import type { State } from "../lib/feedback.ts";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "quiet" };

export function Button({ variant = "primary", className, type = "button", ...rest }: ButtonProps) {
  return <button type={type} className={["button", `button-${variant}`, className].filter(Boolean).join(" ")} {...rest} />;
}

export function Card({ title, children, as: Tag = "section", ...rest }: { title?: ReactNode; children: ReactNode; as?: "section" | "li" | "div"; "data-testid"?: string }) {
  return (
    <Tag className="card" {...rest}>
      {title ? <h2>{title}</h2> : null}
      {children}
    </Tag>
  );
}

/** A label, its control (the child, with class «control» and the id given), a hint, a note under it and an error. */
export function Field({ id, label, hint, note, error, children }: { id: string; label: string; hint?: string; note?: ReactNode; error?: string | null; children: ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {hint ? (
        <span className="field-hint" id={`${id}-hint`}>
          {hint}
        </span>
      ) : null}
      {note}
      {error ? (
        <span className="field-error" id={`${id}-error`} role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}

export function Badge({ state, children, ...rest }: { state: State; children: ReactNode; "data-testid"?: string }) {
  return (
    <span className={`badge badge-${state}`} {...rest}>
      {children}
    </span>
  );
}

/** A page's title, its lead and its actions. A page has one, at level 1; a sample of it elsewhere takes level 2. */
export function PageHeader({ title, lead, actions, level = 1 }: { title: ReactNode; lead?: ReactNode; actions?: ReactNode; level?: 1 | 2 }) {
  const Heading = level === 1 ? "h1" : "h2";
  return (
    <header className="page-header">
      <div>
        <Heading>{title}</Heading>
        {lead ? <p>{lead}</p> : null}
      </div>
      {actions ? <div className="row">{actions}</div> : null}
    </header>
  );
}
