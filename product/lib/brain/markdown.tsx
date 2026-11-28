// A small markdown reader for the Brain's pages: headings, paragraphs, lists, quotes, code, tables, and inline code,
// bold, italic and links. It makes React elements only, never HTML from the text, so a file of the repository cannot
// put a script on the test site. Headings are one level down: the page has its own h1.
import type { ReactNode } from "react";
import Link from "next/link";

type LinkTo = (target: string) => string | null;

function inline(text: string, linkTo: LinkTo, key = "i"): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\[[^\]]+\]\([^)\s]+\))|(\*[^*\s][^*]*\*)/g;
  let at = 0;
  let n = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > at) out.push(text.slice(at, m.index));
    const token = m[0];
    const k = `${key}-${n++}`;
    if (m[1]) out.push(<code key={k}>{token.slice(1, -1)}</code>);
    else if (m[2]) out.push(<strong key={k}>{inline(token.slice(2, -2), linkTo, k)}</strong>);
    else if (m[3]) {
      const label = token.slice(1, token.indexOf("]("));
      const target = token.slice(token.indexOf("](") + 2, -1);
      const href = linkTo(target);
      out.push(href ? (href.startsWith("/") ? <Link key={k} href={href}>{inline(label, linkTo, k)}</Link> : <a key={k} href={href} rel="noreferrer">{inline(label, linkTo, k)}</a>) : <span key={k}>{label}</span>);
    } else if (m[4]) out.push(<em key={k}>{inline(token.slice(1, -1), linkTo, k)}</em>);
    at = m.index + token.length;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
}

const cells = (row: string) => row.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());

/** One line of markdown's inline marks (code, bold, italic, links), for a table's cell. */
export function MarkdownLine({ text, linkTo = (t: string) => (/^(https?:\/\/|#|\/)/.test(t) ? t : null) }: { text: string; linkTo?: LinkTo }) {
  return <span dir="auto">{inline(text, linkTo)}</span>;
}

/** The markdown `source` as React elements. `linkTo` turns a link's target into an address, or null to show its text
 *  alone; by default only web addresses and the page's own anchors are links. */
export function Markdown({ source, linkTo = (t) => (/^(https?:\/\/|#|\/)/.test(t) ? t : null) }: { source: string; linkTo?: LinkTo }) {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let k = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    const fence = /^\s*(```|~~~)/.exec(line);
    if (fence) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(fence[1])) body.push(lines[i++]);
      i++;
      blocks.push(
        <pre key={k++} className="md-code" dir="ltr">
          <code>{body.join("\n")}</code>
        </pre>,
      );
      continue;
    }
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      const level = Math.min(6, heading[1].length + 1);
      const Tag = `h${level}` as "h2";
      blocks.push(<Tag key={k++} dir="auto">{inline(heading[2], linkTo, `h${k}`)}</Tag>);
      i++;
      continue;
    }
    if (/^\s*\|/.test(line) && i + 1 < lines.length && /^\s*\|?\s*:?-{3,}/.test(lines[i + 1])) {
      const head = cells(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(cells(lines[i++]));
      blocks.push(
        <div key={k++} className="table-wrap">
          <table className="brain-table">
            <thead>
              <tr>
                {head.map((h, n) => (
                  <th key={n} dir="auto">{inline(h, linkTo, `th${k}-${n}`)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, rn) => (
                <tr key={rn}>
                  {r.map((c, cn) => (
                    <td key={cn} dir="auto">{inline(c, linkTo, `td${k}-${rn}-${cn}`)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }
    const item = /^(\s*)([-*]|\d+\.)\s+(.*)$/.exec(line);
    if (item) {
      const ordered = /\d/.test(item[2]);
      const items: string[] = [];
      while (i < lines.length) {
        const m = /^(\s*)([-*]|\d+\.)\s+(.*)$/.exec(lines[i]);
        if (m) items.push(m[3]);
        else if (lines[i].trim() && /^\s{2,}/.test(lines[i]) && items.length) items[items.length - 1] += ` ${lines[i].trim()}`;
        else break;
        i++;
      }
      const List = ordered ? "ol" : "ul";
      blocks.push(
        <List key={k++} className="md-list">
          {items.map((t, n) => (
            <li key={n} dir="auto">{inline(t, linkTo, `li${k}-${n}`)}</li>
          ))}
        </List>,
      );
      continue;
    }
    if (/^\s*>/.test(line)) {
      const quote: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) quote.push(lines[i++].replace(/^\s*>\s?/, ""));
      blocks.push(<blockquote key={k++} dir="auto">{inline(quote.join(" "), linkTo, `q${k}`)}</blockquote>);
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|\s*```|\s*~~~|\s*\||\s*[-*]\s|\s*\d+\.\s|\s*>)/.test(lines[i])) para.push(lines[i++].trim());
    if (!para.length) {
      para.push(lines[i++].trim());
    }
    blocks.push(
      <p key={k++} dir="auto">
        {inline(para.join(" "), linkTo, `p${k}`)}
      </p>,
    );
  }
  return <div className="md">{blocks}</div>;
}
