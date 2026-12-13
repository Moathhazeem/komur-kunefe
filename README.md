# KÖMÜR KÜNEFE

## Running the storefront

Use Node 22+, npm ci, then npm run dev. Express runs on port 3000. For production run npm run build, then npm start with NODE_ENV=production behind HTTPS. Deploy the Express server with dist and runtime dependencies. Use persistent storage for database.json, which still holds the menu, settings, offers, reviews and delivery interest. Accounts and new orders use Supabase. Historical JSON orders and browser-only identities are not imported.

## Club configuration

Use .env.example as the server configuration reference. The existing project already has the migration and komur-store function. Do not push local Auth defaults to production.

- Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY. The browser gets only these public values and the phone feature flag from /api/auth/config.
- Store KOMUR_SIGNING_KEY from the ignored local .env in the hosting secret store. It is an Ed25519 PKCS8 private key in base64. Never put it in frontend variables. To rotate it, generate a new pair, replace the public JWK x in supabase/functions/komur-store/index.ts, redeploy the function and update Express in coordination. The function checks the signature of the timestamp and exact body before calling Postgres. It uses its own service credential. Keep server clocks synchronized.
- Set KOMUR_ADMIN_EMAIL to the owner address. Require confirmed emails in Supabase Auth. Register through /account and verify the owner's mailbox before visiting /admin. Access is checked on the server for every privileged action.
- Configure production SMTP and the site URL in Supabase Auth. Allow the exact HTTPS /account and /reset redirect URLs. Open email links in the browser that started the flow. Enable KOMUR_PHONE_AUTH=true only with a working Supabase SMS provider.
- Tables use RLS without client policies and revoked client privileges. Only the backend can call the business RPC. Never expose service credentials to a browser.

## Loyalty operations

Members earn one ember per whole shekel of goods after coupon and club discounts, excluding delivery. Checkout reserves 100 embers for each ₪5 discount on orders with at least ₪30 in merchandise after coupons and before club discounts. Delivery never counts toward this minimum. Admin settings affect new orders. Completion posts earnings once. Cancellation is final and restores reserved points, reversing any prior earnings. If those earnings were already spent, a negative balance offsets future earnings. Manual adjustments require a customer-visible reason. The branch QR contains only the membership code. Scan with a keyboard reader or type the code into a manual order to credit the member. It cannot authorize spending.

The four display levels start at 0, 100, 300 and 1000 lifetime earned embers, less reversals. Adjustments and redemption do not advance levels. Guest tracking requires the original device token.

## Verification

Run npm run lint, npm run build and node --import tsx --test tests/tray*.mjs. For local integration use a separate checkout with a disposable Supabase CLI stack (supabase start), the local URL http://127.0.0.1:54321, local anon and service_role keys, empty signing key, auto-confirmed local email and KOMUR_ADMIN_EMAIL=owner@example.test. Run Express with PORT=3938 and a disposable catalog. Set CLUB_TEST_PASSWORD to a stable local test password and run node tests/club.local.mjs. Set KOMUR_TEST_ANON and KOMUR_TEST_LOCAL_DB to the local anon and service_role values to include valid tray submission in the tray tests. Never use hosted credentials in tests.
