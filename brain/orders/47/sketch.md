# The feedback form shows how many characters are left   (round 1)
Issue: #47
Kind: change
Screens touched: home
Serves: none yet
Base: 4cb39c2
Versions: 1

## Today
The screen «home» (/), signed out (it is public), seen on the running product (its own dev server, at the test branch's commit 4cb39c2), at 390 and 1280, in English and Arabic: `pictures/home.<state>.before.<390|1280>.<en|ar>.png`. Under the box «What happened» there is its hint, then «On which screen». No count of characters is shown; the box stops at 2,000 (product/components/SendForm.tsx, `maxLength={WHAT_MAX}`).

## After
The same real page, with one element added: `pictures/home.<state>.after.<390|1280>.<en|ar>.png`, and the saved pages `home.after.<390|1280>.<en|ar>.html`. Mark 1 is outlined and numbered.

## What changes
1. Under the box «What happened», below its hint · a line in the form's small muted style, «{n} characters left» / «باقي {n} حرف», counting down from 2,000 as the person types; at 0 the box takes no more, as today.

## States
- with data: «1948 characters left» after an English sample sentence of 52 characters, and «باقي 1965 حرف» after an Arabic one of 35 (pictures `with-data`): each language has its own sample, so the numbers differ.
- empty and first time: «2000 characters left» / «باقي 2000 حرف» (pictures `empty`).
- very long text: the box full, «0 characters left» / «باقي 0 حرف» (pictures `long-text`).
- right to left: the Arabic pictures; the line sits under the hint on the right, as the hint does.
- loading, failed, no permission: the count is in the form only; the form's own sending and failed states are unchanged, and the screen is public (no permission state).

## Checks
Who may do it:        given anyone on «home», signed in or not, when they type in «What happened», then the line under the box shows 2000 less the characters typed, written as the pictures show it (digits with no separator: 2000, 1948).
What must be refused: given a box holding 2,000 characters, when the person types one more, then nothing is added and the line says 0.
What must stay:       given the form, when it is sent, then «Send», the box's hint, «On which screen» and «Contact» work and read as before; the thanks state is unchanged.

## Questions
No questions: the order's record leaves none (it has its words in both languages, where the line goes and that it shows all the time).
Decided by the office: the line uses the hint's own style (muted, small), so it reads as part of the box, not a warning.
Decided by the office: digits as the product writes them today (0-9, no thousands separator) in both languages.
Decided by the office: the line is read out by a screen reader when it changes (`aria-live="polite"`), as a count a person cannot see otherwise; the order did not ask it, and it costs nothing on the screen.
Owner's: nothing. No gaps.

## Not drawn
A warning colour near the limit; a count on «Contact»: the order did not ask for them.
