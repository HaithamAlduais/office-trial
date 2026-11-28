// A sketch drawn by the product's own components: each part of the tree is the design system's part, each view is the
// screen's own view (components/views.tsx), given the sketch's made-up data. Nothing in a sketch is code.
import type { ReactNode } from "react";
import type { Feedback } from "../feedback.ts";
import type { Lang, Words } from "../words.ts";
import { Badge, Button, Card, Field, PageHeader } from "../../components/ui.tsx";
import { InboxListView, ItemCardView } from "../../components/views.tsx";
import type { SketchNode, Text } from "./orders.ts";

export function say(t: Text | undefined, lang: Lang, w: Words): string {
  if (t === undefined) return "";
  if (typeof t === "string") return t;
  if ("word" in t) return (w as Record<string, string>)[t.word] ?? t.word;
  return t[lang];
}

export function SketchNodes({ nodes, lang, w, prefix = "s" }: { nodes: SketchNode[]; lang: Lang; w: Words; prefix?: string }): ReactNode {
  return nodes.map((node, i) => {
    const key = `${prefix}-${i}`;
    if ("view" in node) {
      if (node.view === "InboxList") return <InboxListView key={key} items={node.items as Feedback[]} lang={lang} w={w} link={false} />;
      return <ItemCardView key={key} item={node.item as Feedback} may={node.may} lang={lang} w={w} />;
    }
    switch (node.part) {
      case "Card":
        return (
          <Card key={key} title={node.title ? say(node.title, lang, w) : undefined}>
            <div className="stack">{node.children ? <SketchNodes nodes={node.children} lang={lang} w={w} prefix={key} /> : null}</div>
          </Card>
        );
      case "Badge":
        return (
          <Badge key={key} state={node.state}>
            {say(node.text, lang, w)}
          </Badge>
        );
      case "Button":
        return (
          <Button key={key} variant={node.variant ?? "primary"} disabled={node.disabled}>
            {say(node.text, lang, w)}
          </Button>
        );
      case "Field": {
        const id = `${key}-field`;
        const value = say(node.value, lang, w);
        const control =
          node.control === "textarea" ? (
            <textarea id={id} className="control" defaultValue={value} readOnly />
          ) : node.control === "select" ? (
            <select id={id} className="control" defaultValue={value} disabled>
              <option value={value}>{value}</option>
            </select>
          ) : (
            <input id={id} className="control" defaultValue={value} readOnly />
          );
        return (
          <Field key={key} id={id} label={say(node.label, lang, w)} hint={node.hint ? say(node.hint, lang, w) : undefined} error={node.error ? say(node.error, lang, w) : undefined}>
            {control}
          </Field>
        );
      }
      case "PageHeader":
        return <PageHeader key={key} title={say(node.title, lang, w)} lead={node.lead ? say(node.lead, lang, w) : undefined} />;
      case "Row":
      case "Stack":
        return (
          <div key={key} className={node.part === "Row" ? "row" : "stack"}>
            <SketchNodes nodes={node.children} lang={lang} w={w} prefix={key} />
          </div>
        );
      case "Text":
        return (
          <p key={key} className={[node.muted ? "muted" : "", node.small ? "small" : ""].filter(Boolean).join(" ") || undefined} style={{ margin: 0 }}>
            {say(node.text, lang, w)}
          </p>
        );
      case "Note":
        return (
          <p key={key} className={node.danger ? "note note-danger" : "note"}>
            {say(node.text, lang, w)}
          </p>
        );
    }
  });
}
