# Product

<!-- impeccable:product-schema 1 -->

Written from the owner's brief and the design spec (azim-backend/docs/superpowers/specs, section 7).
The owner was not interviewed for this file; facts marked *(inferred)* come from the brief alone.

## Platform

web

## Users

The owner of Azim & Co. and anyone they give an account to. They use the panel on a desktop
computer and on a phone *(inferred: in the shop, between customers)*, to manage products, stock and
the shop's website content.

## Product Purpose

The back office of a small Indian shop selling Islamic books, prayer caps, thobes, miswak and attar.
It keeps an exact stock count with a ledger that is never edited, and lets the owner change the
storefront (home page sections, pages, settings) without a developer. Success: stock figures the
owner trusts, and website changes made in minutes.

## Capabilities and Constraints

- Screens: login, dashboard, analytics, inventory, ledger, products, categories, colours, media,
  home page sections, pages, settings (spec section 7).
- Every stock change is a ledger row that cannot be erased.
- Money in paise, shown in rupees with `en-IN` grouping. Days in Asia/Kolkata.
- No localStorage or sessionStorage. Works at 375 px wide.

## Brand Commitments

Black, white and greys; colour only for warnings and errors; very professional; dense but calm
(owner's decisions). No logo file yet: the name "Azim & Co." is set as text.

## Evidence on Hand

None for the panel. Never invent prices, stock, ratings, reviews, certifications or delivery
promises.

## Product Principles

1. The figures must be right and look right: aligned, exact, never rounded away.
2. Nothing typed is lost: an expired session or a failed save keeps the form as it was.
3. Every refusal explains itself in plain words.
4. Quiet by default; colour means something needs attention.
