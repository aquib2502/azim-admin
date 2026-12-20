# Design: Azim & Co. admin

The admin is a stock register for a family shop, kept on a desk computer and a phone. It should
read like a well-kept ledger: black ink on white paper, ruled lines, figures that line up, and
nothing that asks for attention unless something needs it. Every later screen follows this file.
If a screen needs something this file does not cover, add it here first.

Owner's rules, which override any skill or habit: very professional; black, white and greys;
**colour only for warnings and errors**; shadcn/ui (neutral); dense but calm; works at 375 px.

## Tokens (`src/app/globals.css`)

Light theme only. Never add a dark theme or a theme switcher (and so never `next-themes`, which
also stores in localStorage). Use the semantic classes, never raw hex or Tailwind palette colours
(`text-red-600`, `bg-amber-50`) in components.

| Role | Class | Use |
|---|---|---|
| Page | `bg-background` (white) | content area, cards, dialogs |
| Second layer | `bg-sidebar`, `bg-muted` | sidebar, table header row, quiet blocks |
| Text | `text-foreground` | body, figures, headings |
| Secondary text | `text-muted-foreground` | descriptions, meta, column headers, empty messages (6:1 on white) |
| Lines | `border` (`--border`) | table rules, card edges, separators |
| Control edges | `border-input` | inputs and selects: darker than `--border` so fields are visible (about 3:1) |
| Primary action | `bg-primary` (near black) | one per screen or dialog |
| Error | `text-destructive`, `bg-destructive-surface`, `border-destructive/25` | failures, invalid fields, destructive confirm |
| Warning | `text-warning`, `bg-warning-surface`, `border-warning-border` | low stock, rate limit, unsaved changes |
| Charts | `--chart-1` … `--chart-5` | five greys, darkest first; series also differ by pattern or label |

There is no success green and no accent colour. Success is a short toast in neutral, or simply the
new state on screen. Colour is always paired with an icon or words, never alone.

Radius: `--radius` 8 px. Controls and table frames `rounded-lg`, small things `rounded-md`. No pills
except badges. Shadows only on things that float (menus, dialogs, sheets); none on cards.

## Type

One family: **Geist** (`font-sans`), with **Geist Mono** (`font-mono`) only for SKUs, ids and codes.
`tabular-nums` is on for the whole body, so figures align in every column.

| Use | Classes |
|---|---|
| Screen title (h1, via PageHeader) | `text-xl font-semibold tracking-tight` |
| Section heading (h2) | `text-base font-semibold` |
| Body, table cells, inputs (desktop) | `text-sm` (inputs are 16 px on phones, so iOS does not zoom) |
| Labels, buttons | `text-sm font-medium` |
| Column headers, meta, captions | `text-xs text-muted-foreground` (header) or `text-sm text-muted-foreground` |

Sentence case everywhere. No uppercase labels, no letter-spaced eyebrows, no italics for emphasis,
no weight above 600.

## Spacing and layout

4 px grid, Tailwind steps only (no `mt-[13px]`).

- Sidebar 240 px (`bg-sidebar`), groups Overview, Stock, Catalogue, Website. Rows 32 px desktop,
  40 px on phones. On phones the sidebar is a sheet opened from the top bar.
- Top bar 48 px desktop, 56 px phone, white with a hairline under it, holding the sidebar toggle.
- Content column: `max-w-[1400px]`, padding 16 px phone, 24 px desktop.
- PageHeader, then 20 px, then the screen's toolbar (filters) and its table or form.
- Controls are 32 px tall on desktop and 40 px on phones (`h-10 md:h-8`, already in Button/Input).
  Keep at least 8 px between tap targets.

## Plain words

The owner is not a technical person. Screens use everyday words, whatever the code calls things:

| In code | On screen |
|---|---|
| variant | item, or "size and colour" |
| ledger | Stock history |
| tracked / untracked | counted / not counted |
| media | Photos |
| slug | Link on website |
| dashboard / analytics | Today (now) / Reports (over time) |
| removed (reason) | Sold or taken out |

Settings most people never change (link, short name, search words, size chart, discount) sit in
`MoreOptions`, which opens by itself when a field inside has an error.

## Navigation

`src/components/layout/nav.ts` lists six sections, each with a few words under it. Related screens
are tabs (`SectionTabs`), not extra sidebar items. A route must exist before it is added there.
Log out sits apart in the sidebar footer. Never navigate away to handle an expired session:
ReauthDialog opens over the page.

Buttons are the same everywhere: "Add …" at the top of a list; "Edit" and "Delete", in words, on
each row.

## Tables (`DataTable`)

Every list uses `DataTable` from `@/components/data-table/data-table`:

- frame `rounded-lg border`, header row `bg-muted/60` with `text-xs` muted headers, rows 44 px
  with hairline rules, `hover:bg-muted/50`;
- numbers and quantities `align: "right"`; SKUs in `font-mono text-xs`;
- on phones hide secondary columns with `hideBelow`; keep the columns that name the row and its
  main figure. The table scrolls sideways inside its frame if it still does not fit;
- pagination footer "21–40 of 134" with previous and next; 20 rows per page unless the screen has a
  reason;
- row actions: a small `outline` or `ghost` button, or a `…` dropdown when there are more than two.

States, all required:

| State | Look |
|---|---|
| Loading | five skeleton rows in the real columns; `aria-busy` |
| Refetching (page change) | rows stay, dimmed to 60% |
| Empty | one centred muted sentence: what is missing and how to add it ("No colours yet. Add one with New colour.") |
| Error | red band with the message from `errorMessage` and "Try again" |

## Forms

- React Hook Form + Zod, built from shadcn `Field`, `FieldLabel`, `FieldError`, `FieldDescription`
  (this shadcn version has no `form` component). Every field has a visible label; placeholders only
  show an example format.
- Give every field a default value. On a failed save call `applyFieldErrors(form, error)`: it
  puts each `fields[path]` message under its field and returns the message for the whole form
  (`fields[""]`, unknown fields, or the general message). Show that in `FormAlert` above the
  buttons.
- Validate on submit, then on change for fields already marked invalid.
- Buttons at the end, right aligned on desktop, full width on phones: secondary (`outline`) then
  primary. The primary button shows a spinner and is disabled while saving, so a double click
  saves once.
- Money is typed in rupees and stored in paise (task A3's helpers). Show it as `₹1,250.00`
  (`en-IN`).
- Long forms warn before leaving with unsaved changes: call `useUnsavedChanges(isDirty)` from
  `@/components/layout/leave-guard` and use `GuardedLink` (or `useLeaveGuard().requestLeave`) for
  links out of the screen. Sidebar links, Back/Forward and closing the tab are already covered.
- A long form has a sticky save bar at the bottom (`border-t bg-background`): "Unsaved changes" in
  warning colours on the left, Cancel and the primary button on the right (side by side on phones).
  While saving, the fields sit in a disabled `fieldset`.
- Choice lists use `NativeSelect` (`@/components/ui/native-select`): the system picker on phones.
- Editable rows (variants, a product's pictures) are a ruled table from `lg` up and one bordered
  block per row below it, with visible labels and the row's name and order buttons at its head.
- A switch in a list saves at once; a switch in a form saves with the form.

## Pictures

- `MediaPicker` (`@/components/media-picker/media-picker`) is the only way to choose an image. Do not
  add another upload control to a form.
- Pictures sit whole (`object-contain`) on `bg-muted` tiles with a hairline edge; the shop's photos
  come in every shape. 24 to a page in a grid with the table's pagination footer.
- A chosen tile has a 2 px dark ring and a dark badge: a tick, or its number when order matters.
- Always say what is accepted where something can be uploaded ("JPEG, PNG or WebP, up to 8 MB
  each"), and list every file that was refused with its reason.

## Colour swatches and size tables

- The shop's own colours are data, not interface colour: a 20 px square with a `border-input` edge
  (so white shows), always beside the colour's name.
- A size guide is edited as a table (`SizeGuideEditor`), scrolling inside its frame on phones with
  the remove-row buttons held at the right edge.

## Website content

For the screens that change what customers see (home page sections, pages, shop details).

- Anything chosen from the catalogue (products, categories, pictures) is a ruled list in website
  order with move up, move down and remove on each row; on phones the buttons take their own line.
  The same thing cannot be chosen twice.
- Say what the website will not show, in warning colours with an icon, on the row itself: "Hidden on
  the website: switched off", "Deleted. It is removed when you save.", "Not shown: no products chosen".
- A button's destination is chosen ("Goes to": all products, a category, a search, a page), with
  "Another link" for a typed address. Nobody has to know an address.
- Never prefill wording the owner would publish.
- Records without a version number use `useSavedCopy` and `ChangedElsewhere`; long forms use `SaveBar`.
- Links out to the website or WhatsApp open in a new tab (`rel="noopener noreferrer"`).

## Dialogs

- `Dialog` for a short task that must keep the page behind it (stock change, reauth). Title is
  the task ("Add stock"), not "Confirm".
- `ConfirmButton` (AlertDialog) for anything destructive or irreversible. Title is a question naming
  the thing ("Delete the colour Black?"), description says what happens. The confirm button is
  solid red and named for the action ("Delete"); a refusal (`IN_USE` and friends) is shown inside
  the dialog in the server's words.
- Prefer inline editing or a page over a dialog when the task has more than a handful of fields.

## Stock changes

A ledger row cannot be erased, so every change to stock (`StockDialog`) works the same way:

- the item and its SKU under the title, then "Current 5 → New 8" in large figures, read afresh
  when the dialog opens;
- the primary button names the figure ("Add 10", "Remove 7", "Set to 3") and is off while the
  entry would be refused;
- the stock is read once more on pressing; if it moved, nothing is sent and another press is asked
  for. A figure that could not be read again is not shown as current;
- no closing while saving; a tap outside never closes it;
- if no answer comes back, the fields lock and the only ways on are "Try again" and "Close".
  Leaving the screen then still warns, and reloading or closing the tab asks first.

On phones the inventory is one block per variant (figure top right, buttons under the name), not
a table with columns.

## Today and Reports

Stock only: there are no order, sales, revenue or visitor figures, because none are recorded. Today
says so in words.

- Today answers "what do I have now": four big actions, one stock bar split by level (with every
  figure listed under it), the shelf's pieces and value, then what is running low or sold out.
- Reports answers "what happened": three totals first (came in, went out, difference), then the
  chart. Stock over time is a line graph: "came in" solid, "went out" dashed, straight segments. Always a legend or a direct
  label, one axis, no animation, and the same figures as a table. Beyond 31 days the bars are weeks.
- While nothing is counted, Today shows the way to start instead of zeros.
- Filtering a list may be kept in its address (`replaceState`), so other screens can link to it.

## Feedback

- Toasts (`sonner`, bottom right, raised 80 px (104 px on phones) so they never cover a form's sticky
  save bar) for completed actions: short past tense, no exclamation marks
  ("Colour saved"). Errors that need action stay on the page, not in a toast.
- Loading uses skeletons in the shape of the content, never a spinner in the middle of a screen.
  Spinners only inside the button that is working.
- Stock state, when shown: the figure, with words under it ("Low stock", "Sold out", "In stock",
  "Not tracked"). Low uses the warning colours, sold out the error colours, the others stay grey.

## Copy

Plain Indian English for a shop owner, British spelling (colour, catalogue). Short and specific:
buttons are verbs naming the action ("Save product", "Add stock"), headings are nouns. Errors say
what happened and what to do ("Cannot reach the server. Check the connection and try again.").
No exclamation marks, no "Oops", no "Successfully", no jargon (session, token, 401, mutation). No
invented figures, prices or claims anywhere, including placeholders and empty states.

## Motion

Only state changes: colour on hover (`transition-colors`), dialogs and sheets fading in (shadcn
defaults), table dimming while refetching. Nothing loops, bounces or animates on page load.
`prefers-reduced-motion` turns transitions off.

## Avoid

Gradients, glass or blur, coloured shadows or glows, cards inside cards, rows of identical stat
cards with icons, eyebrow labels over headings, emoji, colour as the only signal, localStorage or
sessionStorage (the sidebar remembers its state in the `sidebar_state` cookie).
