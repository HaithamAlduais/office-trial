# The design system of «Feedback inbox»

It is the product's own, with no outside kit. You can see it on one page, `/design`. Kit index: `product/components/ui.tsx`.

## Tokens

- **Every colour, space, corner and size of type is a token.** They are written in one place, `product/lib/tokens.ts`. The root layout sets them on `:root` as CSS variables: `--color-*`, `--space-1`…`--space-7`, `--radius-small|large|round`, `--text-small|body|large|title` and `--font`.
- **The styles, `product/app/globals.css`, use the variables alone.** No colour is written there or in a screen. A check holds this: `product/tests/design.test.ts`.
- **The colours:** a warm light background, white surfaces, one blue accent, and one colour for each state: New in blue, Accepted in green, Closed in grey. Red is kept for errors only. Text on a surface is near black; a hint is the muted grey.
- **The type** is the system's own font, with Arabic faces named after it. Nothing is fetched from outside.

## The five parts

They are in `product/components/ui.tsx`. A screen is made of these parts and adds no colour of its own.

| Part | What it is for | Its rules |
|---|---|---|
| **Button** | One press. | Three kinds: `primary` (the one main press of a card, such as Send or Accept), `secondary` (another press beside it, such as Close), and `quiet` (a press that is almost a link, as in the header). It is at least 44 px high, so a thumb can hit it. A disabled button says what is happening («Saving…») rather than just turning grey. |
| **Card** | One thing: an item, a person, a form. | A white surface with a line around it and large corners. Cards stack with `--space-4` between them. A card may have one `h2` title. |
| **Field** | One question in a form. | A label above the control, then a hint, then an error, in that order. The label is always visible: a placeholder is never the label. An error says what to change and is tied to the control (`aria-describedby`, `aria-invalid`). |
| **Badge** | An item's state. | One badge per state, by its own colour and its word: New, Accepted, Closed (جديدة، مقبولة، مغلقة). The word is always there, so colour is never the only sign. |
| **Page header** | A page's title, one sentence on what the page is for, and its actions. | One per page, at level 1. A sample of it elsewhere takes level 2, so a page has one `h1`. |

## Two languages, both complete

- **The page's language comes from a cookie**, set by the switch in the header. In Arabic the page is `dir="rtl"`.
- **Sides are logical** (`margin-inline-start`, `padding-inline`, `border-block-end`…), so Arabic mirrors itself. No style names a left or a right; the check above holds this too.
- **Every word is in `product/lib/words.ts`**, in both languages, with the same keys and the same `{places}`. Arabic is written in Arabic, and `product/tests/words.test.ts` holds that. A word is never put together from pieces in a page.
- **An arrow that points back** points the reading way: «←» in English and «→» in Arabic.
- **Text a person wrote keeps its own direction.** Feedback, a contact and the like are shown with `dir="auto"`. An English line on an Arabic page then stays left to right, with its full stop at its end.
- **Code and token names are written left to right** (`dir="ltr"`) on an Arabic page too, so `--color-bg` never reads «color-bg--».

## Sizes

- **The content is at most 880 px wide**, with `--space-4` at its sides.
- **At 390 px wide** (a phone) the header wraps onto two lines, cards keep their padding at `--space-4`, and an item's facts stack, each label above its value. Nothing scrolls sideways.
- **Focus is always visible**: a 3 px outline in the focus colour.

## What a new screen must do

1. Use the five parts and the tokens; add no colour and no physical side.
2. Put every word in `lib/words.ts`, in both languages.
3. Show every state the route can answer (loading, sign in first, refused, not found, error, empty) as well as the content.
4. Give the Brain what the router cannot say: its names, who may open it, its module and its states, in `product/lib/brain/readers/screens.ts`; its steps in `brain/journeys.md`. Then run `node brain-ui/brain.mjs generate`: `office/brain` fails until `brain/map.json` holds it.
