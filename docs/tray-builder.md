# كوّن صينيتك

The existing /studio and #studio destinations open the Arabic builder. The header, mobile drawer, homepage invitation and footer all reach it. Old /story and #story links now open the builder without adding a second history entry.

## Menu and order contract

- The unit is one whole menu size. The copper tray visualizes a set of individually priced dishes. Its layout carries no weight, guest count, packaging or portion-size promise.
- The former Studio limited its quantity selector to eight trays. MAX_TRAYS in src/tray/model.ts applies that limit to one design. Separate designs and other menu lines may share a cart.
- Only available, confirmed, positively priced charcoal and nutella variants from the canonical catalog qualify. The product detail flow uses dineInPrice with price as the fallback. A chosen add-on and one option per group each contribute their menu price. Checkout retains its delivery and coupon rules.
- Syrup preferences use the existing Studio choices. The healthy syrup option is independently priced by the selected menu option. Choosing no syrup clears the substitution.
- Half-and-half and the unpriced finishes in byRequest open an inquiry for the chosen dish on WhatsApp. The customer decides whether to send. These selections never become priced lines. The named Istanbul Mix remains an ordinary menu item.
- The size selector sets the first plate. Pressing + again repeats the latest configuration for that product. The name opens a new recipe. Pressing a plate, its size or a review line edits that dish. The minus control removes the last matching plate.
- The in-progress design uses session storage. Cart lines retain canonical IDs and human-readable preparation details in variantName. Structured choices and a design ID allow checkout to reopen and replace that group without disturbing unrelated lines. Identical dishes within a design share a quantity.
- The customer order endpoint recomputes configured lines from its current catalog and rejects mismatches with HTTP 409 before calculating discounts. This check covers tray metadata only. The existing general checkout and cash payment flow remain in place. This branch uses the repository's Express and JSON store.

## Rendering

The copper backdrop is a generated empty serving tray, delivered at 768 or 1536 pixels. The seven menu WebPs are 640-pixel encodings of the existing catalog assets. The cream dish uses the existing menu artwork. Photo crops are defined in src/tray/TrayView.tsx. If a bundled image fails, the original is tried before a neutral icon. Update the WebPs and crop coordinates when replacing the source photographs.

Each plate is an accessible HTML button. Relative placement keeps up to eight plates inside the same copper well. Motion handles exit lifetimes while the browser animates transform and opacity. Reduced motion skips the animations. Native dialogs handle focus, Escape and restoration. The builder is lazy-loaded and its mobile checkout action replaces the floating chat and bottom navigation while editing.

## Verification

Run `npm ci`, `npm run lint`, `npm run build` and `node --import tsx --test tests/tray.test.mjs tests/tray-order.test.mjs`. The HTTP test runs against an isolated temporary database. Use a separate working directory and database copy for manual order tests because the server writes database.json in its working directory.

Check narrow phones, tablet and desktop with an empty and full tray. Repeat a customized plate, edit one copy, reopen it from checkout, test unavailable products and review a mixed request without sending a message. Verify a stale quote leaves the cart intact.
