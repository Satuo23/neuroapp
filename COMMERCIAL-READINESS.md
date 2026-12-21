# Cereora commercial readiness

## Current release

Preview is the default until the host explicitly enables billing. It opens all 40 games, personalised plans, advanced comparisons, unlimited ghost races and the Celestial Vault. The server refuses checkout, billing portal and webhook requests in preview. The page shows planned prices of A$9.99 per month and A$46.99 per year. Choosing a preference in the preview only records interest. Billing credentials stay on the server.

The proposed Free plan includes 15 games, the first level of The Mimic, the original double and Instinct, multiplayer, the six campaigns, five main worlds, daily training, baseline assessment, basic results and one completed ghost race per local day. Pro adds all three trainable timelines, the rest of the library, advanced comparisons, personalised plans, unlimited races, the Vault and its Eclipse trail. The selection and limit are in `assets/modules/entitlements.js`. Existing history remains available after a downgrade. A saved programme temporarily uses its accessible games or a three-game fallback.

## Review before charging anyone

| Area | Implemented and checked locally | Still required for a paid launch |
| --- | --- | --- |
| Accounts | Salted scrypt password hashes, random hashed session tokens, HttpOnly cookies, HTTPS Secure cookies, same-origin JSON writes, throttling and a restrictive script policy | Verify HTTPS headers, trusted proxy address and realistic traffic limits on the actual host. Review account support, abuse monitoring and incident response. |
| Recovery | Single-use backup codes, optional verified email, and short-lived support codes. Only code digests are stored. Reset revokes all sessions. | Test delivery and spam filtering on the production host. Verify ownership independently before any support recovery. |
| Privacy | Account and guest exports, deletion with confirmation, local guest clearing, no account API responses in offline cache | Publish terms and a privacy notice with the operator, contact, legal basis, audience, retention periods and processors. Review written reflections as sensitive content. Define retention and deletion across backups and provider records. |
| Storage | SQLite on one persistent disk. A local restore from an online snapshot retained sign-in, history and preferences and accepted new sessions. | Schedule encrypted off-host copies, set retention and monitor disk space. Rehearse a full service restore and measure recovery time. |
| Payments | Hosted Stripe Checkout, customer portal, server-side subscription state and signed webhook handling tested with simulated responses | Configure products, disclosures, renewal terms, cancellation, refunds, tax, support and actual Stripe tests. Reconcile missed webhooks before enabling charges. |
| Audio and input | Chromium emulation exercised offline speech playback, keyboard input and touch gestures | Check actual phones, browser and installed app modes, audio routing, interruptions and latency using the checklist below. |

### Limits of access control

The server owns membership state. It checks signed-in launches, the selected game and completed race count. Guest limits are local to each browser. The game code, art, offline data and trend calculations run on the device. Session upload accepts historical and queued records, and the daily count uses the player's local date. This design permits modified clients, unsynced races or simultaneous launches to bypass usage limits. Decide whether strict paid quotas require server-issued race reservations and server-hosted Pro content. Offline starts use guest training until sign-in is available. Signed-in progress queued offline may remain on the original device until it syncs. Clear device data separately when retiring a shared device.

### Live Stripe on Cereora

Activate the live site only after configuring the Stripe account, tax registrations, product, self-service portal and signed event destination. Set `STRIPE_SECRET_KEY` to the restricted live key, `STRIPE_WEBHOOK_SECRET` to the live endpoint signing secret and `NF_BILLING_MODE` to `live` in the application's private environment. Restart the app. Never paste credentials into the repository, tickets or logs.

The server resolves `cereora_pro_monthly_aud` and `cereora_pro_annual_aud` on startup. The prices must belong to the same product and be active, licensed, tax-inclusive AUD 9.99 per month and AUD 46.99 per year. Stripe Tax and the default live billing portal are used. Subscribe to the events listed below in live mode, independently of any sandbox endpoint. If the first lookup fails, billing remains in preview. If a later lookup fails, the previous verified price IDs preserve paid access and new checkout pauses until a successful restart. Do not switch to preview for maintenance after customers have subscribed.

### Stripe test environment

On Cereora, guests keep the open preview. For the test window, all signed-in accounts use Stripe test mode. Free-plan limits apply until a test subscription unlocks Pro. Test customers, events and subscriptions live in a separate private `stripe-sandbox.sqlite` file. The sandbox stores the player's internal ID when starting billing. Never import these rows into production billing.

1. Use a Stripe sandbox with one product, two active AUD licensed prices (999 cents per month and 4699 per year, tax exclusive), and a customer portal supporting payment method updates, invoices and cancellation at period end. Confirm the sandbox's tax settings and registration. Automatic tax is required by the same-site test. Keep sample details in the sandbox only.
2. Configure the Node application on the host. Store the restricted test key as `STRIPE_SECRET_KEY` and the endpoint signing secret as `STRIPE_WEBHOOK_SECRET`. Set `STRIPE_PRICE_ID`, `STRIPE_ANNUAL_PRICE_ID` and `STRIPE_PORTAL_CONFIGURATION_ID` to the matching sandbox object IDs. Use private server configuration. Keep all secrets outside source control and the web root. Grant only customer creation, Checkout and portal session access, and the reads needed for prices, subscription, invoice, invoice payment and charge lookups.
3. Deliver the following events to `https://cereora.com/api/stripe/webhook`, preserving the raw body and signature. Use a modern snapshot API with invoice parent and subscription item periods. Server requests use `2026-12-16.endive`.

   - `checkout.session.completed`
   - `checkout.session.async_payment_succeeded`
   - `checkout.session.async_payment_failed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `customer.subscription.paused`
   - `customer.subscription.resumed`
   - `invoice.paid`
   - `invoice.payment_failed`
   - `charge.refunded`
   - `charge.dispute.created`
   - `radar.early_fraud_warning.created`

4. Set `NF_BILLING_MODE=test` last and restart the application. Check that signed-out membership remains preview, and signed-in membership says test. If configuration is incomplete, the same-site sandbox stays off. Use only Stripe test payment methods. Test both plans with separate logins, recheck after signed webhook delivery and confirm access on a second device. Exercise cancellation, renewal, failed payment, expiry, duplicates and delayed webhooks. Review flagged payments in Stripe and the separate sandbox database's `stripe_reviews` table. An alert does not automatically cancel a subscription.
5. Return to `NF_BILLING_MODE=preview` and restart to finish testing. Verify the signed-in and guest views. End or expire sandbox subscriptions in Stripe as needed. No sandbox configuration authorises enabling live mode. Review tax-inclusive consumer price displays, support and disclosures before considering a separate paid release.

Checkout redirects never grant access. A signed event triggers retrieval of the current subscription from Stripe. Customer, account, environment and price must match. Only unexpired trials or active subscriptions with a paid latest invoice and an unexpired period grant Pro. Unresolved subscriptions and open checkouts can block deletion. After charging begins, preserve the configured billing service during maintenance so players can still manage subscriptions. Changing to preview does not cancel existing subscriptions. Stripe retains its own financial records. The local event ledger retains identifiers for deduplication and removes older entries on subsequent deliveries.

### Backup and restore drill

Run the backup under the service account, using the same `DATA_DIR` as the running server. Use a private destination outside public files.

```sh
DATA_DIR=/var/data/neuroforge NF_BACKUP_DIR=/private/snapshots node scripts/backup.mjs
```

The command uses SQLite online backup, includes committed WAL changes and checks integrity, foreign keys and core tables before renaming the completed snapshot. It prints the new path. The file contains account secrets in hashed form, login records, training data and billing references. Restrict access and encrypt copies. The command does not upload, schedule or prune backups.

For a drill, copy one snapshot into a fresh private directory as `training.sqlite`. Use a separate local origin, `NF_BILLING_MODE=preview` and an isolated test database containing sample players. Start the server with this directory and check sign-in, history, settings, trails and a new saved run. Never combine a restored file with stale WAL or SHM files. For disaster recovery, stop writes first, preserve the prior volume, invalidate restored login sessions and recovery codes, reconcile account erasures and billing changes since the snapshot, then verify before receiving traffic.

### Device acceptance checks

- On recent iOS Safari and Android Chrome, repeat in a browser tab and the installed app. Use speaker, wired and Bluetooth output where available. Start with a user tap.
- Test Reversal Protocol, Auditory Stroop, Impulse Firewall, Lightspeed and every audio-only mode. Verify distinct signals, volume, pause, mute, headset routing and return from a call or background interruption. Compare timing with the same device and output.
- Save the full library and relaunch offline. Check speech, sound cues and recovery when connectivity returns. A decoded buffer in automation cannot establish audible output or hardware latency.
- At 390 px test map selection, the six launch screens, text readability, all four arrow directions, left/right choices, reduced motion and high contrast. Review a full run and verify that feedback follows the response.

## Password recovery operations

The cPanel launcher on cereora.com uses the local sendmail service when executable. Test delivery to a controlled mailbox, including domain authentication and inbox placement. Other installations retain code-based recovery. Never log reset requests or mail bodies.

The one-time receipt option is limited to existing active live subscribers without a verified recovery address when the migration first runs. The latest invoice must have been paid and finalized before that migration. Check the receipt or invoice number, account, active contract, price and invoice against the existing Stripe subscription. A match sends the challenge exclusively to the invoice email. No answer discloses the match or recipient. New purchases, renewals after the cutoff and disputed subscriptions cannot qualify. A successful reset, verified email setup, or explicit replacement of the backup code retires this option permanently. A player should save the new backup code and verify an email after recovery.

If a player has lost every recovery method, verify their identity independently against evidence already tied to the account. A username, a receipt screenshot or a proposed new email alone is insufficient. If verification fails, stop. On the hosting account, use Node 24 in a private interactive terminal without recording or redirection. Run `node "$HOME/cereora-service/current/scripts/issue-recovery.mjs"` and follow the prompts. Give the one-time code only to the verified owner over a private verified channel. It expires in 15 minutes. Clear terminal scrollback. The tool does not change passwords, billing, saved progress or sessions. A successful reset invalidates all outstanding codes.
