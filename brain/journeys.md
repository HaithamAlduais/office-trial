# The journeys of «Feedback inbox»

Each journey is a person's way through the screens, step by step, with the exact words of what they press. `brain generate` merges this file into `brain/map.json`: the steps put each screen in its journeys, and the arrows below are the ones that are meant. Each journey is walked in a real browser by the test of the same name in `product/e2e/journeys.spec.ts`. A screen is named by its path or its id.

## 1.1 · A user sends feedback and a member sees it — user

| n | who | screen | element (exact words) | feature | next |
|---|---|---|---|---|---|
| 1 | user | `/sign-in` | «Sign in as Maya» | POST /api/sign-in | `/` |
| 2 | user | `/` | «Send» | POST /api/feedback | — |
| 3 | member | `/sign-in` | «Sign in as Karim» | POST /api/sign-in | `/inbox` |
| 4 | member | `/inbox` | the new item's words | GET /api/feedback | `/inbox/[id]` |
| 5 | member | `/inbox/[id]` | the item, read only | GET /api/feedback/[id] | — |

## 1.2 · A member sees no Accept, and the route refuses it — member

| n | who | screen | element (exact words) | feature | next |
|---|---|---|---|---|---|
| 1 | member | `/sign-in` | «Sign in as Karim» | POST /api/sign-in | `/inbox/[id]` |
| 2 | member | `/inbox/[id]` | «You can read this item. Only an admin may accept or close it.» | POST /api/feedback/[id]/accept | — |

## 1.3 · An admin accepts, and the state changes — admin

| n | who | screen | element (exact words) | feature | next |
|---|---|---|---|---|---|
| 1 | admin | `/sign-in` | «Sign in as Lena» | POST /api/sign-in | `/inbox` |
| 2 | admin | `/inbox` | the item's words | GET /api/feedback | `/inbox/[id]` |
| 3 | admin | `/inbox/[id]` | «Accept» | POST /api/feedback/[id]/accept | — |

## 1.4 · The switch turns every screen to Arabic, right to left — public

| n | who | screen | element (exact words) | feature | next |
|---|---|---|---|---|---|
| 1 | public | `/` | «العربية», then the title «أرسل ملاحظة» | — | — |
| 2 | public | `/inbox` | the title «الوارد» | GET /api/feedback | — |
| 3 | public | `/sign-in` | the title «الدخول» | — | — |
| 4 | public | `/design` | the title «نظام التصميم» | — | — |

## Arrows that are meant

| from | to | label |
|---|---|---|
| `/` | `/sign-in` | the header's «Sign in» |
| `/` | `/inbox` | the header's «Inbox» |
| `/` | `/design` | the header's «Design» |
| `/sign-in` | `/` | «Sign in as Maya»: a user goes on to send |
| `/sign-in` | `/inbox` | «Sign in as Karim» or «Lena»: a member or an admin goes on to the inbox |
| `/inbox` | `/inbox/[id]` | an item of the list |
| `/inbox/[id]` | `/inbox` | «← Back to the inbox» |
