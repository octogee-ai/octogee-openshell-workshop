# Decisions

## 2026-12-17 — Dispatch has the last word

Why: Once the sleigh is packed, changing the address on screen cannot change where the gift goes.

If dispatch locks the order before an edit finishes, return `ORDER_LOCKED` (HTTP 409). Keep the saved address and order version intact. Do not record an `order.address_corrected` event. The customer should still see their typed address and a way to reach Elf Support.
