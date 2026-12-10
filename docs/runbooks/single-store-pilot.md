# Single-store Pilot Delivery

Project status navigation: [candidate register](./project-candidate-register.md), [scenario evidence](../spec/design/business-scenario-coverage.md#current-scenario-evidence-view), and [remediation results](./project-documentation-remediation.md). Windows/WSL batches and macOS source-tree checks retain separate host/revision/diff identities; subsequent changed inputs require an explicit evidence-applicability review.

Owner direction: 2026-09-10. Target: one Store, Dine-in and Pickup.
This is the active delivery sequence, not evidence of operational readiness or a promised date.
Delivery and later-phase expansion retain their existing gates.

The [current acceptance table](#current-acceptance-and-remaining-work) is the single
status summary for these milestones. It distinguishes proven local InternalTest flows
from remaining recovery, operating handover and real Store activation conditions.
Historical journey records later in this document preserve their original scope; they
do not override that table or establish live Provider readiness.

## Accepted deployment and login scope (2026-09-22)

The Owner selected the current Windows/WSL installation for the present local
InternalTest demonstration, using the existing local test employee account. Later
migration targets a cloud Linux host. Enterprise employee-directory integration,
real Store activation and real Payment remain later gates; do not block the present
local demo on a fictitious enterprise account or claim those later gates passed.

Use manual startup with the existing WSL commands below. No Windows scheduled task,
WSL boot configuration or automatic machine startup has been installed by this
choice. After a machine reboot, start Docker Desktop and Ubuntu/WSL, then run the
existing startup/readiness command from `/home/gangzhao/src/bop-rms` using the pinned
Node/pnpm toolchain. Start supervision after readiness succeeds. If maintenance is
present, follow its diagnosis rather than force a start.

The customer payment mode now comes from the runtime file `payment.json` in the
pilot runtime directory, served at `/bff/customer/payment-configuration`
(internal simulation and the local root entry for InternalTest when the file is
absent; Stripe when it is present), so rebuilding the customer frontend uses a
normal `pnpm --filter @bop-rms/customer-pwa build` with no build-time payment flag.
With several Stores in `stores.json`, each Store's own `payment.json` (its own directory) is the
one its guests get: the app reads it again from the Store a guest enters, and a browser in no Store
yet gets no merchant's key ([DEC-PER-STORE-PAYMENT-KEY](../spec/design/per-store-payment-key.md)).
A guest whose Store's payment form can't be read sees "Online payment is unavailable" and asks
staff; take payment at the counter.
No QR-token URL is needed for the local root entry. Switching the installation to
Stripe test mode (and the later live-mode gate) follows
[Switching the pilot to Stripe](./pilot-stripe-switch.md).

Current demonstration entry points:

- [Employee workspace](https://127.0.0.1:4443/internal-test/staff): choose
  `Enter DEMO staff workspace`; no new employee password or role is required.
- [Pickup ordering](https://127.0.0.1:4443/): the supported local root entry loads
  the synthetic Pickup context through the existing protected entry endpoint.
- [Dining table selection](https://127.0.0.1:4443/internal-test/dining): select the
  table assigned in the staff workspace and use its current joining code.

Use synthetic orders and simulated payments only. The local TLS certificate and
private installation remain protected; the separately approved batch600 imported the exact localhost public certificate
into the current Windows user's Root store, with normal Windows HTTPS verification.
No LocalMachine trust was changed. See the
[certificate scope and rollback](../spec/design/pilot-windows-demo-tls-trust-proposal.md);
the certificate expires2026-10-20; renew it beforehand with the `renew` mode of
`pilot-provision-tls.mjs`, restart the services and replace the trusted certificate on each
device ([renewal steps](../../tooling/environment/README.md#renewing-the-local-pilot-certificate)). Future cloud migration must preserve paired database/simulator and
installation recovery material, replace local demo identity/payment with approved
services when entering real operations, and prove host startup/recovery there.

## Windows/WSL InternalTest candidate recorded 2026-09-22

Current code/config identity recorded by616: HEAD
`a0f35440cacff1ab55be78edfb08cb4de90c1a26`, with3366current inputs summarized by
SHA256 `98ec992f549ec323145eb625474deda4e6fe8015f1ace75fd5bc4b6f6eedb1b5`.
The private `.local/pilot-v14/candidate616-inputs.json` lists per-file hashes for
apps/packages/tooling/workflows and selected root configuration. It excludes
private installation, business data and documentation; it identifies these current
inputs only, not prior test revisions or a signed release. Any covered code change
requires a new identity and assessment of affected evidence.

Use the existing ignored `.local/pilot-v14/` configuration and database
`bop_rms_wp2402_pilot_v14` (198 canonical migrations, WP-2402 batch546).
The fresh quiesced v13 snapshot and canonical upgrade preserved 8709 business rows,
354 original object ACL entries, 16 column grants, all30 installation files and
the paired simulator. The upgraded target has383 business tables; the two new
Payment tables received the separately approved SELECT/INSERT grants. All seven
services passed startup/readiness. Batches553–556 enabled and verified automatic
local simulated compensation through actual operator acknowledgement and closure.

The original v13 database/configuration and `recovery-546` remain retained. **Do not
start v13 after v14 has accepted writes without reconciling those writes.** Older
v12/v11 installations are historical recovery material. Recovery does not mean
merely restarting an older database. The historical instructions below do not
select the current runtime.

From the repository root in WSL2/Linux with the pinned Node and pnpm versions:

```bash
NODE_ENV=development node tooling/environment/pilot-start.mjs .local/pilot-v14 --require-compensation --require-batch-cancellation --require-dining-exception-projection --require-reconciliation-projection --require-daily-settlement
node tooling/environment/pilot-service.mjs health business-worker .local/pilot-v14
node tooling/environment/pilot-service.mjs health kitchen-queue-worker .local/pilot-v14
node tooling/environment/pilot-service.mjs health dining-exception-worker .local/pilot-v14
node tooling/environment/pilot-service.mjs health reconciliation-worker .local/pilot-v14
node tooling/environment/pilot-service.mjs health daily-settlement-worker .local/pilot-v14
```

For supervisor status or controlled maintenance, use:

```bash
node tooling/environment/pilot-supervisor-control.mjs status .local/pilot-v14
node tooling/environment/pilot-supervisor-control.mjs stop .local/pilot-v14
```

Stop supervision before service stop/restart or recovery. The controller waits for
its in-flight scan to drain; it verifies the Linux process start identity before
signalling. Recovery holds a maintenance lease through snapshot, restore and service
resumption. Once maintenance is complete and services are ready, enable supervision:

```bash
node tooling/environment/pilot-supervisor-control.mjs start .local/pilot-v14
```

Repeated start adopts the same supervisor. Unknown process identities and stale
leases fail closed; do not delete locks blindly. If status explicitly reports `stale`,
use the controller to remove only the verified exited-process lease, then start:

```bash
node tooling/environment/pilot-supervisor-control.mjs clear-stale .local/pilot-v14
node tooling/environment/pilot-supervisor-control.mjs start .local/pilot-v14
```

A controller error is not permission to remove the lock manually. A live process with
an unexpected identity is deliberately refused. Batch569 verifies actual child-process
exit, stale cleanup and refusal to clear or signal a live unrelated child; it does not
prove recovery after an OS reboot or clear a stale maintenance lease.
Recovery attempts are bounded to
three per service with backoff; sustained healthy process identity resets that
budget. A running process is not proof of business readiness or financial success.

Daily settlement runs in its own process (batch494), using the last fully closed Store
Business Date and durable run identity. WP-2423 (settlement-coverage): an InternalTest or hosted
Store is covered from its own first business day without a file; a recorded
`daily-settlement-coverage.json` is an explicit record that may not start before the Store's
records and never shortens coverage. A Pilot Store keeps its issued record (below) and fails closed
without it. Batch498 adds oldest-first backlog processing
from protected `daily-settlement-coverage.json`, with the first fully supported
2026-09-20 window bound to its original Store configuration evidence. Keep this file
with the installation keys/configuration during recovery. Discovery is bounded to3660
days and refuses gaps; earlier initial partial-day coverage is not claimed.
Actual v13 evidence confirms a matched run,
restart reuse and repeated background cycles without changing the persisted result.
A daily worker failure remains visible through its own health and does not terminate
the operational reconciliation/projection process. Backlog ordering and restart recovery
have focused tests; actual v13 currently reuses its one eligible completed day.
Batch561 verifies the new supervisor recovering an actual terminated daily-settlement
worker to a new process with a completed cycle. Duplicate supervisor startup and
maintenance stop are rejected while supervision is held; shutdown drains and releases
the lease. Continuous local process supervision is enabled in batch563 after actual maintenance
exclusion acceptance. Batch562 adds identity-checked start/status/stop commands;563
holds maintenance exclusion across the complete recovery operation. This does not
provide OS/WSL reboot startup or certify every failure mode. Batch495 adds at most three
backoff retries for explicitly recognized daily dependency-unavailable failures; other
workloads keep their existing failure behavior. Batch496 proves one real PostgreSQL
connection-acquisition outage in an isolated restored installation: the same process
retries successfully and persists a matched check after connectivity returns. This does
not certify all-worker recovery, database restart or external Provider resilience.

The startup command adopts matching running services without restarting them.
It requires API database readiness, completed cycles for all declared business
workloads and Kitchen, completed fresh Dining exception and reconciliation recovery cycles, and a
CA-validated HTTPS shell. Use
`https://127.0.0.1:4443/internal-test/staff` for the configured DEMO employee entry.
Detailed service commands are in [environment recovery](../../tooling/environment/README.md#existing-isolated-pilot-service-recovery-wp-2402).
These commands assume the private configuration and database already exist;
they do not install a fresh machine or approve real Store activation.

## Interrupted maintenance diagnosis

Read maintenance ownership before attempting to recover an interrupted stop or backup:

```bash
node tooling/environment/pilot-maintenance-status.mjs .local/pilot-v14
```

`OwnerActive` means the recorded boot/process-start identity is still present.
`OwnerExitedReviewRequired` and `OwnerIdentityChangedReviewRequired` retain the
lease and block new service mutations. `NoMaintenanceLease` means only that this
lock is absent; it is not a readiness result. Legacy, malformed or changing leases
produce an unavailable error rather than a cleanup instruction.

Do not apply the supervisor's clear-stale command to maintenance locks. Docker
backup/restore activity may outlive its parent. Before releasing maintenance,
inspect the interrupted operation, any remaining Docker/database work and whether
the paired database/simulator snapshot is complete. Do not start a partly restored
target or switch installations merely because the parent exited.

For an exited `Stop` owner, when all seven services have already stopped, use:

```bash
NODE_ENV=development node tooling/environment/pilot-maintenance-clear-stop.mjs .local/pilot-v14
```

The command rechecks process identity, service PID files, ingress ports, worker discovery,
and competing supervisor/restart locks before releasing the unchanged maintenance lease.
It does not signal or start services. `StoppedMaintenanceReleased` means the stop is
confirmed; run the normal startup procedure separately when ready. A surviving service,
unknown PID, active/changed owner, `Recovery`/`Unspecified` operation or concurrent cleanup
retains the maintenance lock and reports unavailable.

If the original Stop owner exited while some services remain, explicitly finish the stop:

```bash
NODE_ENV=development node tooling/environment/pilot-maintenance-clear-stop.mjs .local/pilot-v14 --finish-stop
```

This mode stops ingress first, then the five workers, using the normal service command's
PID, executable, arguments and process-start identity checks. It never force-kills an
unknown process, starts services or takes over a Recovery lease. The temporary maintenance
access permits only stopping; nested maintenance, start and restart remain blocked. Any
failed stop retains the original lease and permits another explicit attempt after the cause
is resolved. The lease is removed only after all seven independent stopped checks pass.
Successful release still leaves services stopped; follow normal startup separately.

A leftover `maintenance-clear-stop.lock` after the cleanup controller itself was interrupted
requires manual review; do not remove it while a cleanup process might still be running.
Batch582 covers actual original owner exit and surviving-process refusal;583 adds ordered
partial-stop/retry and stop-only context tests, plus real wrong-PID signalling refusal.
Batch584 additionally proves actual v14 partial-stop recovery: customer ingress stopped,
control process exited with the Stop lease retained and API still running, finish-stop
confirmed all seven services stopped, and normal full-feature startup restored them and
supervision. The private drill wrapper initially rejected the supervisor's successful
`started` response; independent status confirmed `running` and no maintenance lease,
without repeating the drill. Interrupted backup/restore recovery and OS reboot acceptance
remain unresolved; these Stop modes do not establish completed recovery from an interrupted
restore.

For new recovery runs, the private recovery folder contains durable
`dump-started.json` / `dump-completed.json` and
`restore-started.json` / `restore-completed.json` phase records. Each Started record
is flushed before Docker execution. A missing Completed record means the outcome
is unknown; it does not prove the in-container process stopped. Even all four
records do not establish a complete paired snapshot: the recovery command must
also verify PostgreSQL contents, simulator integrity and installation files before
writing its final evidence.

Batch588 changes Docker command/phase-record failure handling: the Recovery lease
is retained and source auto-resumption is suppressed. Inspect remaining Docker and
database activity and the private recovery evidence before deciding how to resume.
Neither Stop cleanup mode can release this Recovery lease. Command timeout/nonzero
exit must not be interpreted as cancellation of the in-container job. This adds
safe failure containment; interrupted-restore resolution remains an outstanding
operational requirement.

Batch591 extends failure containment to the whole recovery after stopping begins:
source/target/installation integrity failures, incomplete stop and resource-cleanup
failures also retain the Recovery lease and suppress automatic source restart.
Seven injected orchestration cases with real private maintenance locks cover these
outcomes and normal completion; no new live interruption drill was run. A retained
lease still requires interrupted-operation review before any resumption.

Batch592 writes private `source-baseline.json` before the first Docker dump command,
after services stop and the simulator is copied. It records source/target/container
binding, PostgreSQL/simulator inventories, the installation manifest digest, required
restart features and a hash of the original Recovery lease. Exclusive creation and
file/directory synchronization preserve the record; failure blocks the command.
This baseline is evidence for subsequent source comparison, not an unlock token or
proof that an interrupted restore has ended. Earlier snapshots lack this record and
must not be treated as if it had existed before their operations.

Batch593 adds a read-only review for interrupted operations that already have a
batch592 baseline. From the repository root, use the original recovery arguments:

```sh
NODE_ENV=development node --import ./tooling/environment/register-workspace-typescript.mjs tooling/environment/pilot-recovery-review.mjs <runtime-directory> <isolated-target> <container> <recovery-label>
```

The original Recovery owner must have exited. The command checks the unchanged
lease/baseline, stopped services, absence of restart/supervisor controls, container
processes, database connections, source PostgreSQL/simulator contents and installation
backup. `SourceComparisonMatchedReviewRequired` reports only that source comparison
passed; the lock remains, no service starts, and target restoration is unverified.
A remaining dump/restore/shell process, unknown process, active connection, changed
source, missing baseline or changed lease blocks comparison. Review and controlled
resumption remain required; this command is not a release mechanism. Its current
evidence is injected boundary tests plus actual Docker output-format inspection,
not an actual interrupted database recovery acceptance.

The Owner approved local v14 source resumption on2026-09-22 in the
[source-resumption proposal](../spec/design/pilot-v14-recovery-source-resume-proposal.md).
For that authorized scope, batch596 adds the explicit controller:

```sh
NODE_ENV=development node --import ./tooling/environment/register-workspace-typescript.mjs tooling/environment/pilot-recovery-resume.mjs <runtime-directory> <isolated-target> <container> <recovery-label>
```

It acquires an exclusive private resume control, performs a fresh source review,
retains the original lease during startup and records Started/Completed privately.
Only successful original-service readiness and completed recording release that
unchanged lease. Existing attempt records or a concurrent controller block startup.
Startup/record failure attempts to stop all services and retains maintenance; source
writes from a partial restart may require further review. A leftover controller or
attempt record must not be removed blindly. After `SourceResumed`, confirm no
maintenance lease, then use the existing supervisor start command above.

Batch610 records private Linux boot/process-start identity, recovery label and
original lease digest before source review. The controller rechecks its unchanged
owner record before service actions and lease release, and removes only its own
unchanged metadata during normal cleanup. Diagnose a leftover control read-only:

```sh
node tooling/environment/pilot-recovery-resume-owner.mjs .local/pilot-v14
```

The explicit successor-controller implementation is prepared under
[the takeover proposal](../spec/design/pilot-v14-resume-takeover-proposal.md).
The Owner-authorized615exercise proves actual before-start controller interruption
and explicit original-source resumption. Do not infer permission to delete a
stale control from an exited-owner diagnosis. Each successor retains prior evidence
and uses separate attempt records; missing lease or an orphaned takeover guard
requires review rather than automatic release.

`NoResumeControl` means no control directory was found. `OwnerActive` means its exact
recorded process is still present. `OwnerExitedReviewRequired` and
`OwnerIdentityChangedReviewRequired` require inspection of the original lease,
Started/Completed evidence, source state and running services; they do not authorize
retry or lock deletion. `OwnerUnrecordedReviewRequired` covers an older empty control
or interruption before metadata was recorded. Malformed, linked or public metadata
fails closed. For a confirmed exited owner, batch611also binds the attempt markers and original
lease digest. `BeforeStartupReviewRequired` has no Started/Completed marker;
`StartupInterruptedReviewRequired` has Started only;
`CompletionRecordedReviewRequired` has both, in order and bound to the same lease.
`OriginalPresent` means the current lease bytes match that attempt. An absent lease
is reported only with valid Started/Completed evidence as
`AbsentAfterCompletionRecord`; it does not prove present service health or supervisor
resumption. Conflicting, changed, linked/public or incomplete evidence fails closed.
Active owners are not classified from changing attempt files.

This command changes no files or services. Actual child-exit tests
prove identity diagnosis; resuming a crashed controller after partial startup is
still unimplemented and must not be claimed from these results.

Batch597 observes actual pg_restore, terminates only its own Docker client, waits
for container work to end and compares the original v14 source. The first resume
attempt refused before startup for an undetermined cause; a later full review of
the same baseline/lease passed and source resumption completed. All required source
services passed readiness, the unchanged lease was released and supervision
restarted. The isolated target was never promoted; no Restore Completed marker was
fabricated. This covers this client-interruption/source-resumption case, not OS
reboot or interrupted-resume-controller recovery.

Batch589 verifies the current normal recovery path against v14: the separate restored
database matches 384 PostgreSQL tables / 21,249 rows; the paired simulator matches
4 tables / 65 rows; all 30 installation files and four private phase records are
preserved. The source services and supervision were restored, and applications were
not switched to the target. This proves normal recovery with the new phase records,
not resolution of an interrupted Docker command.

Batch590 separately demonstrates actual Docker-client timeout containment in an
isolated temporary container: the container task continued and finished after the
client timed out, while the Recovery lease remained and no Completed phase record
was inferred. The temporary container was removed; the live pilot was untouched.
The private `.local/recovery590` lease is retained test evidence, not the active v14
installation. This proves failure containment, not safe release of an interrupted
restore's lease or a completed source/target recovery decision.

## Daily settlement handover

From the repository root, read existing complete-day results without executing settlement:

```bash
NODE_ENV=development node --import ./tooling/environment/register-workspace-typescript.mjs tooling/environment/pilot-daily-settlement-status-cli.mjs .local/pilot-v14
```

The output lists up to31 days from newest to oldest; a Store whose first business day has not
closed yet lists none (`firstCoveredBusinessDate: null`). It uses the same coverage rule as the
worker and the monitor, so a Store without a coverage file is read from its own first business
day. `coverageScanComplete` means
this scan reached the configured first complete day; it does not mean every result
exists or matches. Check `missingDays`, `reviewDays` and each day's outcome. A failed
read emits a generic error and no partial success report. Missing results must be
investigated against the daily worker health; this command does not start work.

### Rolling out Store-first-day settlement coverage (v15, 2026-11-06)

What changes: every Store's daily settlement worker settles from that Store's own first business
day. No file is written for this: nothing is created or changed in the runtime root or in any
`stores/*` directory, and the optional `settlement` command is not needed. Existing
`daily-settlement-coverage.json` files (the runtime root and `stores/demo-2`) stay as they are; a
recorded start that is later than the Store's first day no longer limits coverage.

Rollout is an ordinary image deploy (Planned updates): build `bop-rms-pilot:local` from the
revision, open the window, `docker compose -f compose.pilot.yaml up -d pilot ops` (the supervisor
in `pilot` restarts every Store's settlement worker), wait for `/ready`, `/`, `/app` and `/menu`,
end the window. No migration and no grant change.

Expected first cycles (first business days read on v15 data, 2026-11-06, read-only):

| Store directory                                                      | First business day | Before                             | After rollout                    |
| -------------------------------------------------------------------- | ------------------ | ---------------------------------- | -------------------------------- |
| runtime root (installation Store)                                    | 2026-09-19         | settled from 2026-09-20 (recorded) | 2026-09-19 is compared too       |
| `stores/demo-2`                                                      | 2026-10-30         | settled from 2026-10-31 (recorded) | 2026-10-30 is compared too       |
| `stores/demo-3`                                                      | 2026-11-01         | never settled                      | every closed day from 2026-11-01 |
| `stores/merchant-2`, `stores/dessert`, `stores/hotpot`, `stores/tea` | 2026-11-04         | never settled                      | every closed day from 2026-11-04 |

The worker walks at most 32 steps per cycle, so a Store with many days catches up over a few
cycles (minutes). To confirm, run the status command for each Store directory in the ops
container from the main checkout (same `PILOT_*` variables as the deploy):

```bash
for d in "" /stores/demo-2 /stores/demo-3 /stores/merchant-2 /stores/dessert /stores/hotpot /stores/tea; do
  docker compose -f compose.pilot.yaml exec -T ops node --import ./tooling/environment/register-workspace-typescript.mjs \
    tooling/environment/pilot-daily-settlement-status-cli.mjs ".local/pilot-v15$d"
done
```

Each line must show `firstCoveredBusinessDate` equal to the Store's first business day above and,
once the worker has caught up, every listed day `"state":"Recorded"` with `missingDays: 0` (the
runtime root lists only its newest 31 days, so its `coverageScanComplete` stays false). A Store
that still shows `Missing` days after several cycles, or `DAILY_SETTLEMENT_STATUS_UNAVAILABLE`,
needs the settlement worker's health file and service log; Home shows `settlement.not_run` for a
closed day not settled 6 hours on. Rollback is the previous image (Planned updates); it writes
nothing to undo, and results already recorded stay recorded (append-only).

Batches572–573 read persisted results for2026-09-20 and2026-09-21: both Matched,
with no missing day within the configured complete-day coverage. Today, initial
partial-day history, independent exceptions and real Provider settlement remain
separate. In particular, this does not resolve the known unlinked capture exception.
Include this status plus the current exception workbench and service health in an
operator handover; a Matched day alone is not a complete handover acceptance.

## Table QR codes (WP-2423 Q11)

Store Managers and Owners manage table codes on **Table QR codes** (`/app/operations/tables`,
permission `dining.table.qr.manage`); see
[DEC-TABLE-QR-ISSUANCE](../spec/design/table-qr-issuance-pilot.md).

- **First setup**: Create code for each table, then Print all codes. Print the downloaded page at
  100% scale (each code 6 cm); cut and place each code on its table.
- **Damaged sticker**: Print that table again. The code does not change.
- **Lost, stolen or copied code**: Replace that table's code at once, then print it. The old code
  stops admitting guests immediately; other tables are unaffected. If guests are seated, their phones
  must scan the new code and enter the table's joining code again; their orders and bill stay.
- **Table out of service**: Turn off its code. Guests who scan it are asked to see staff.
- **Before codes end** (180 days): the Table QR codes page and the Tables board warn 30 days ahead.
  Replace and print before the date under each code.
- **Network, server or printer down**: codes already on the tables keep working once service
  returns. Take orders at the counter or on paper meanwhile
  ([outage procedure](#store-outage-procedure-wp-2423-q9)). The downloaded print
  page works offline and can be printed from any computer or saved as PDF.
- **TEST-ONLY until the Secrets and Tls gates close**: codes are signed with the local internal-test
  key and point at `https://127.0.0.1:4443`, so phones cannot scan them. After the managed QR key and
  the public customer domain arrive, replace and reprint every code. The same applies to any later
  change of `customerOrigin` or a compromised QR key
  ([hosting](#hosting-customer-domain-certificate-and-managed-secrets-wp-2423)).

## Opening and closing the store (WP-2423)

Added after the 2026-10-17 store-day rehearsal (WP-2423 `3cd0f8dd` M6). Home shows the same lists
as an **Opening and closing** card, each line with what the store's records say now ("Done", "3
left") and a link to the screen where it is done; lines for screens a staff member does not have
are left out. The card reads the same sources as **Right now** (orders, pickups, tables,
exceptions) and the last closed day's settlement.

**TEST-ONLY store hours.** The DEMO store's published hours are **12:00 AM–11:59 PM every day**, a
test value so the internal-test store is always "Open" whenever someone tests it. Guests see these
hours (for example on the "isn't taking orders right now" page while ordering is paused). They are
not the store's real hours. Before real customers, the Owner sets the real opening hours in
`Store setup` → hours and publishes them; until then, whether guests can order is controlled only
with `Pause ordering` / `Resume` on `Orders` (订单 → 暂停点单 / 恢复), or on `Hours & ordering`
(组织 → 门店 → 营业时间与点单 → 暂停点单 / 恢复所有服务).

### When you open

1. Sign in on the counter tablet and open **Home**. The **Store system** card (Owner, Store
   Manager) must say "Everything is working"; if not, see
   [What each alert means and what to do](#what-each-alert-means-and-what-to-do) or the
   [outage procedure](#store-outage-procedure-wp-2423-q9).
2. If online ordering was paused at closing: `Hours & ordering` → `Resume` (组织 → 门店 → 营业时间与点单 → 恢复).
3. **Settlement for the last closed day** (Owner, Store Manager): Home shows "Matches the payment
   provider", "N payments to look at" or "Not checked yet". Anything but a match: open
   `Settlement` for that day and follow its "What to do".
4. **Pickups from earlier days**: Home shows them apart from today's. On `Pickup` → "From earlier
   days — check and close": hand over any the customer is collecting now; a manager marks the rest
   `Mark not collected`.
   **Earlier orders not finished**: accepted pickups the kitchen never finished are on neither
   `Pickup` nor today's tickets, so Home counts them apart and `Orders` lists them first. Contact the
   guest if you can; make and hand over the order if they come back, otherwise cancel it from
   `Orders`, which refunds them. Closing the kitchen ticket refunds nothing.
5. **Tables still open from before**: on `Tables`, a manager or the owner closes each table whose
   guests have left.
6. Open `Orders` (订单) and `Kitchen` (后厨, kitchen display) and leave them on for the day; the Orders screen
   must stay open whenever the store is open (paid pickups have 30 minutes to be accepted).

### Before you close

1. **Stop new orders**: when you stop taking orders, `Hours & ordering` → `Pause ordering` with
   `Which services` `All services` and `How long (minutes)` (组织 → 门店 → 营业时间与点单 → 暂停点单，哪些服务
   “所有服务”，暂停多久（分钟）); one pause lasts at most 240 minutes. Guests who scan then see "isn't taking orders right now".
   Tables already seated can still order on their phones: tell them it is last orders.
2. **Every order made and served or handed over**: `Orders` shows nothing left open. A paid pickup
   still waiting at the end of the day: call the customer if the order shows contact details; if it
   was not collected, a manager presses `Mark not collected`.
3. **Tables closed once the guests have left**: only the Owner or a Store Manager closes a table
   (cashiers see "A manager or the owner closes the table"). Home shows how many open tables are
   served and waiting to be closed.
4. **Exceptions handled or noted for tomorrow**: Home "Open exceptions" → `View exceptions`.
5. **Settlement**: today's online payments are checked against the payment provider automatically
   after the business day ends; look at the result when you open (step 3 above). Compare
   `Settlement` "Store card machine" with the card machine's own batch report for the day.
6. Leave the counter tablet charging. Signing out is not required; a staff screen signs itself out
   after 30 minutes without use.

## Changing the menu (WP-2423 item 3)

**Setting up many drinks.** On `Menu`, press `New dish`. Fill in the first drink in full, with its
choice groups and each choice's extra. Then press `Save and add another` (it asks you to check the
allergens first): the form keeps everything except the names, descriptions, price and the allergen
tick, so each next drink is its names, its price and one tick. To start from a drink you already
have, choose it under `Same as`: its choices, extras, allergens and kitchen marks are copied, never
its name or price, and its allergens count only once you tick `I checked every allergen of this
dish.`. A fee is never carried on or copied, because a dish declared a fee can't be changed back.
Above `List it`, `{n} dishes still need allergens` shows what the listing would refuse.

**A new topping reaches no dish by itself.** Add it under `Option sets`; the page says it is not on
any dish yet and links to the first dish using that group, with the choice ticked and
`Use on other dishes` open. Choose the dishes (`All in this section`, or one by one) and answer
whether it contains anything on your allergen list: yes adds those allergens to each dish's own
declaration. It adds only what each dish is missing and leaves their other extras alone; to change
existing extras, tick that box, check each line and confirm the money. Keep the screen on during the
run. If it stops it names the dish and `Try again` carries on; after a reload, `has it` shows what is
done. A store that keeps stock does this under `Option recipes` instead, because a choice can change
what is deducted.

**When to list.** List before or after service. `List it` can take up to a minute, and guests at
other restaurants on the same system wait a moment longer while it finishes. During service use
`Sold out today` and `Hide`, which act at once and need no listing.

**When a choice runs out during service** (pearls, Large cups). There is no sold-out switch for one
choice yet, so:

1. Whoever finds out tells the counter and the servers at once; servers tell tables as they order.
2. A manager opens `Option sets`, opens the group, clears `Offered` on that choice and saves. New
   orders can't include it from that moment, on phones and at the counter.
3. Guests see it greyed out at once and can't choose it; a dish that starts with it (Hot on soy
   milk) starts with nothing chosen, so the guest picks another. `List it` still works for other
   changes (prices, new dishes) while it is off. When it is back, tick `Offered` again and save:
   guests can choose it at once, as the dish's usual choice again, with nothing to list
   ([DEC-MENU-LIST-CHOICE-OFF-NOW](../spec/design/menu-list-choice-off-now.md)).
4. An order already placed with it: the kitchen or the counter tells the guest and offers another
   choice. At a table paying at the end, open the order under `Orders`: if the kitchen has not
   started it, use `Take dishes off the bill`; if it has, record `Comp or discount` on the table with
   the reason. Then enter the changed dish as a new round. For an order already paid, use
   `Cancel items`, which refunds it, and take a new order for the change.

A combo offers its dishes without their choices (no size, sugar or ice), so staff ask the guest for
those and tell the kitchen by word or on the slip.

If the store system can't be reached, the menu can't be changed: guests keep seeing the listed menu,
staff say what has run out, and it is corrected and listed after recovery.

## Chinese TEST demo menu (WP-2423 item 8 ③)

The pilot's internal-test menu for a Cantonese and Sichuan restaurant is
[`docs/pilot/demo-menu-chinese-test.json`](../pilot/demo-menu-chinese-test.json): 22 dishes in six
sections, each with an English and a Chinese name, the four choice groups (spice level, portion,
add rice, hot or iced), allergens and TEST prices (checked by
`tooling/environment/pilot-demo-menu.test.mjs`). Prices are for testing only; keep "TEST" in the
menu or section name while it is on the pilot.

To put it on the pilot, a manager enters it on the back office's catalog pages, in this order:
choice groups and their options with prices; each dish with its English and Chinese name,
description, allergens, tax class, price and the choice groups listed for it; the sections in the
order of the file; then publish the menu. Guests see each name in their phone's language; the
kitchen shows the Chinese name first with the English one under it. Check one dish of each
section on a phone in both languages and on the kitchen screen before testing with staff.

## Counter and Pickup handover (WP-2423 M21, M127, M53)

- **Handing over.** After the guest's code matches, `Pickup` shows one button,
  `Hand over to customer · Order N`: check every item on the card, then tap it. For an order taken
  at the counter (no code), call the number and tap `Called and handed over · Order N`; the record
  says the number was called, never that a name was checked. If someone else is collecting, tap
  `Someone else is collecting` and fill in their initial and the confirmation as before. A guest
  who cannot show a valid code, or whose code expired or locked, still goes through the full
  in-person check.
- **A counter guest who does not pay.** Card declined: try another card. Guest not paying, entered
  by mistake, or guest left: a Store Manager or Owner taps `Cancel order` on the counter screen,
  in "Sent, not paid yet" or on `Orders`, and chooses why (`Back to edit` cancels it as entered by
  mistake and keeps the items on the screen to send again). Nothing was charged; the order stays on
  `Orders` as "Cancelled before payment by staff" with the reason, and its items go back to stock
  at once. Front-of-house staff cannot cancel: they ask the manager, or the order is released at its
  pay-by time. A paper order entered after an outage can never be cancelled this way: it was paid
  during the outage, so record its payment.
- **Kitchen notes.** At the counter, `Change` on an order line opens `Note for the kitchen`, as
  on a table round; the kitchen ticket shows it.
- **When the system is down.** Nothing here changes the outage procedure below: take paper slips,
  charge the card machine, and enter them as paper orders once the system is back.
- **A counter guest who only has cash.** The counter cannot record cash yet (WP-2423 M52, not
  built), online or after an outage. Until it can, take card only at the counter: tell the guest
  before charging and offer the card machine. Never take cash you cannot record, and never write
  down a card number.
- **If a retry says "Not confirmed yet".** Tap `Cancel order` again: the reason chosen first is kept
  and the order is never cancelled twice. If it still fails, check `Orders`: a cancelled order shows
  "Cancelled before payment by staff".

## Guests starting free tables (WP-2423 item 5)

[DEC-DINING-GUEST-TABLE-START](../spec/design/dining-guest-table-start.md). Off by default; only for a
Store where guests pay each round first.

- **Who can do what.** Turning it on: the Owner, on `Store features` (`Guests starting tables`).
  Turning it off: the Owner, or anyone who may pause ordering (Store Manager, Area Manager, and Front
  of House once permission catalog v26 is installed), from the line at the top of `Tables`
  (`Guests can start free tables. Turn off`, then `Yes, turn off`: it asks once, because only the
  Owner can turn it back on). Anyone else asks a manager, or pauses scanning on one table from its
  panel.
- **Too many starts.** Each Store allows 40 scanned starts in 10 minutes, each table 3. Past that a
  guest scanning a free table is told to ask staff (they get no Start button), and `Tables` says
  `Many tables started by scanning`. It clears by itself. If it isn't your guests (photos of the codes), turn the switch off and open tables
  for the guests in front of you.
- **Queue at the door.** Turn it off: new tables then need staff, and tables already started finish
  as usual. Turning it off never strands a table.
- **Tables that free themselves.** With nothing owed and nothing unfinished: 20 minutes after the last
  activity if nobody ordered, 90 minutes if they did (the kitchen's last step counts as activity).
  In the last 10 minutes the table's row and the top of `Tables` say `frees itself in N min`. A
  finished dish nobody marked served counts as handed over; there is no cleaning step, and Home
  doesn't list those dishes as waiting to be served. The System never closes a table with an unpaid
  round, an unfinished dish, a refund in progress, an open call or a merge: those stay on `Tables`
  for staff, as any other table. A table still open 10 minutes past its time reads
  `Hasn’t freed itself · open the table`: something holds it (open the table to see what), or the
  workload below has stopped.
- **Next party at a quiet table.** After 5 quiet minutes with nothing owed, a new phone is asked
  whether it is with the people there. "No, we just sat down" closes the table and starts a new one;
  the earlier party's phones go to their receipt, and the new table's row on `Tables` says
  `a new party ended the last visit`. Nobody is asked while staff have paused scanning at that table
  (the pause is the brake: a phone asked before it can't end the table either), while a dish put in
  the table's cart in the last 20 minutes is still there, or when the Store has no scanned start
  left. A party still at the table that wants more scans again.
- **A table closed by hand** needs no `Cleaned` tap at such a Store. Any other table waiting for
  cleaning stops refusing guests after 5 minutes, and `Tables` says `guests can start it now`.
- **Network or device down.** Store network down: guests on mobile data can still start tables and
  pay; staff can't see it; pause ordering from any connection to stop new scans. Host down: scanning
  fails; use the paper order sheet in the outage procedure below. Provider down: rounds can't be paid
  on the phone and the guest is told; take a round already placed on the card machine or in cash from
  its order (`Take payment at the table`), and new orders at the counter or on a staff round. A guest with no phone or a
  dead battery: staff `Open table` or `Take order`, as always.
- **Monitoring.** The `business-guest-table-close` workload (`freeing tables guests started`) runs every
  minute. If it stops, tables stay open and the next party joins the last one: restart the worker, and
  close tables by hand meanwhile. The log line `GUEST_TABLE_START_BUDGET_SPENT` (code only) means guests
  at free tables were told to ask staff because more than 40 tables started in 10 minutes; if that was
  nobody real, replace the table codes or turn the switch off.

## Store outage procedure (WP-2423 Q9)

What staff do when the store network, the pilot host, the payment Provider, the card machine or a
store tablet fails. Authority: IDR-0039 (Handoff Package §87.11.1: no printer, no offline command
queue; continuity pauses new orders and payments; staff fulfil only already-paid work from evidence
they can see; never write down card numbers, key a card by hand, take cash or invent a success
state; card-machine receipts taken during an outage go on an incident sheet and are entered after
recovery with reference, reason and a duplicate check) and
[DEC-COUNTER-PAYMENT-RECORD](../spec/design/counter-payment-record.md) (store card machine, no
cash, "Recorded after outage" within 72 hours). Every step below names a screen that exists today;
where the product cannot do what a real store needs, the step says so and the gap is listed at the
end. Staff-facing names are the on-screen English labels.

**Status**: procedure written 2026-10-14; **not rehearsed**. The rehearsal below is an external
gate (it needs the Owner's staff, the store's devices and network, and the card machine).

**Several Stores on one installation** (DEC-BRAND-MULTI-STORE-ONE-INSTALLATION): when the
installation serves more than one Store of the brand, the pilot host is one failure point for all
of them. If the host is down, **every Store runs this procedure on its own**: its own incident
lead, its own paper slips and incident sheet (write the Store's name at the top of each), its own
card machine, and its own back-entry after recovery, signed in to that Store (Home shows the Store
name; switch Store before entering anything). Never enter one Store's slips or card-machine
receipts while signed in to another Store. A failure confined to one Store (its network, its
tablet, its card machine) is handled by that Store alone; the other Stores keep trading normally.
An Area Manager covering several Stores is the incident lead only for the Store they are in.
When the whole installation is down, BOP calls every merchant: see
[Whole installation down](#whole-installation-down-bop-tells-every-merchant-wp-2423-batch-71).

### Stores that send paid orders straight to the kitchen

Only where the Owner turned on "Send paid orders straight to the kitchen" on Store features
([DEC-PAID-ORDER-AUTO-ACCEPT](../spec/design/paid-order-auto-accept.md)). Nobody presses Accept, so
what staff do when something fails is different:

- **Who can do what:** the Owner, Store Manager, Area Manager and Front of House can turn it off on
  Orders or Tables ("Paid orders go straight to the kitchen · Turn off") and use "Pause ordering" on
  Orders and the kitchen board. Only the Owner turns it on. Kitchen staff can do neither: they ask
  someone at the counter.
- **Kitchen tablet dead, Orders still working:** new paid orders stop going to the kitchen within 3
  minutes of the last board read and wait on Orders, saying "Kitchen screen was off". Orders already
  sent show one warning on every screen after 3 minutes ("No kitchen screen has been open…"). Open
  the board on another device, or work from Orders on paper: tap "Making it by hand" on each order
  you make that way (a pickup is then not refunded by itself; pickups and table rounds both leave the
  warning), and turn the switch off. Turning the switch off stops new orders being sent; it does not
  clear the warning for orders already sent.
- **Store network down:** orders stop being sent within 3 minutes. Orders paid on mobile data wait on
  Orders and follow the outage hold below. When screens return, make what is on the kitchen list or
  tap "Can't make it · refund".
- **Out of something:** on Orders, "Can't make it · refund" gives back what is left of the payment,
  tip included, to the card, while the kitchen has not started it; the dialog shows the amount.
  Anyone who can accept can do it; it is recorded in their name and listed on the manager's Home and
  in tonight's summary. After the kitchen started, it is an ordinary refund or item cancellation by
  a manager.
- **Refunding a dish (WP-2423 M10/M14/M16/M163):** on the payment's refund page, each refunded dish
  asks "Stop making it too", ticked while the kitchen has not started it: the kitchen board then
  shows "N refunded · don't make it" and the pickup card leaves those units out of the bag (a pickup
  with everything refunded leaves the queue). Untick it when the guest keeps the food. A cashier can
  record a refund request with a reason; it waits on Approvals and Home ("Asked by …, waiting for
  you to send") for a manager or the owner to send. A refund that needs no approval, or was
  approved, is sent by the system within a minute even if the page was closed; if the card company
  or network is down it stays on Approvals and Home as not sent and keeps being tried. Never refund
  it another way while it is listed. If too much was refunded and the guest gives money back, a
  manager or the owner records "Take money back" on the payment (cash, or charged on the card
  machine with the slip): the refund stays as it was and the day's settlement shows the line.
- **A pickup nobody touched:** 30 minutes after it was sent it closes and refunds by itself, with
  warnings at 5 minutes, 2 minutes and 30 seconds on every screen. Any kitchen step on it stops it,
  and so does "Making it by hand" on Orders. While the kitchen is still recording steps on other
  tickets it waits until the kitchen has been quiet for 10 minutes. If no staff screen is on at its
  time (an outage), nothing is refunded until staff are back, and then not for 15 minutes. A table
  round is never refunded by itself: it stays until someone acts.
- **"did not reach the kitchen":** the order was accepted but its ticket never arrived. Make it from
  the order details on Orders and tap "Making it by hand" (pickups and table rounds), or tap "Can't
  make it · refund", then tell the operator.
- **What the guest is told after "Can't make it":** the amount the order shows afterwards. It is what
  was left of the payment, so less than they paid if a dish was taken off earlier, and nothing if it
  was already refunded in full. "Refund pending" means it is on its way to their card, not yet
  confirmed: say it will reach their card, never that it already has.
- **At closing:** the closing reminder counts paid orders the kitchen has not started for 5 minutes
  or more (not ones just sent or being made by hand); tonight's summary names every "Can't make it" refund, every automatic refund and
  every "Making it by hand", with who did it.

### Roles during an outage

- **Incident lead**: the Store Manager or Owner on shift. Only they can pause online ordering
  (`Hours & ordering`, permission `operations.ordering.pause`), record card-machine refunds and see
  `Settlement` and `Exceptions`.
- **Counter**: Front of House. Takes paper orders and card-machine payments; after recovery enters
  pickup slips in `Counter order` (柜台点单) and dine-in slips on their table in `Tables` (桌台) →
  `Take order for table …` (为桌台 X 点单), ticking `Recorded after an outage (taken on paper)`
  (停电/断网后补录（纸质记录）). Front of House, Store Manager and Owner have both.
- **Kitchen**: works from paper tickets while the Kitchen board is down. When the kitchen display
  itself loses its connection it says so above the tickets, **收不到新单 · 01:40 起断网 / Can't
  receive new orders — offline since 01:40**, with what to do (WP-2423 batch 63): **请前台改用纸单；
  手上的单照做；检查 Wi-Fi。 / Ask the counter for paper tickets; keep cooking what you have; check
  the Wi-Fi.** The tickets already on screen stay; an empty board offline never says there is
  nothing to make.
- **Pilot operator**: the person who runs the pilot host (today the Owner's machine; P4 cloud host
  later). Restarts services; not on the shop floor.
- **Role changes (WP-2423 role presets)**: a turned-on role change applies to signed-in staff at
  their next action the server checks; a refund or comp the server already accepted stays done,
  one sent after the change is checked against the new role (a removed power is refused with "no
  access", nothing half-done). Do not edit, approve or turn on a role during an outage: staff keep
  the role they have, and the owner makes the change on `Roles` once screens load again (a change
  left waiting is still there; send or withdraw it then).
- **Roles for your kind of shop (WP-2423 DEC-STORE-TYPE-STARTER-ROLES)**: on Store setup ("Who
  does what") or Roles the owner picks the kind of shop and presses "Use these roles". The new
  roles wait for approval like any new role; a sole owner approves them there. During an outage
  the panel says it did not load: staff keep their roles, and the owner presses Try again once
  screens load (the same request; nothing is done twice).

### Who to call (Owner input, not yet provided)

Fill in before UAT and keep a printed copy at the counter. Do not commit real numbers to Git.

| Need                           | Contact (Owner fills in) | Notes                                             |
| ------------------------------ | ------------------------ | ------------------------------------------------- |
| Incident lead / Owner          | _OWNER INPUT_            | Decides pause, closing early, customer goodwill   |
| Pilot operator (host restart)  | _OWNER INPUT_            | Alerts reach them once channels are set up (Q13)  |
| Internet provider              | _OWNER INPUT_            | Account number kept off Git                       |
| Card machine provider support  | _OWNER INPUT_            | Ask whether the machine has its own mobile data   |
| Payment Provider (online card) | _OWNER INPUT_            | Stripe account is an external gate (P2); none yet |

### Kit to keep at the counter (Owner input)

- A backup internet path that does not depend on the store line: a phone hotspot or a mobile router,
  charged, with its name and password on a card in the drawer. _OWNER INPUT: device and plan._
- One backup device able to show the Kitchen board (any tablet or phone with a current Chrome or
  Edge; the board works at phone width), charged, with its charger.
- Printed copies of this section's checklist, 30 paper order slips, the incident sheet and a sign:
  "Online ordering is paused — please order at the counter."
- Confirm with the card machine provider whether the machine keeps working when the store internet
  is down (built-in mobile data) and write the answer here: _OWNER INPUT_. If it cannot approve
  cards, the store cannot take payment (no cash, no card numbers on paper, no "pay later" IOUs).

### 1. Detect: what staff see

Check from a phone on mobile data (Wi-Fi off) to tell a store-network fault from a host fault: if the
customer menu or `Orders` loads on mobile data, the host is up and only the store network is down.

| Failure                       | What staff see                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | What customers see                                                                                                                                                                                                                                                                    |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Store network down            | `Orders`: "Orders could not be refreshed. Showing the last update; retrying automatically." (the last list stays). Kitchen board: the last tickets stay on screen, read-only: "Read-only until reconnected — Offline — showing the last update from HH:MM. Actions are paused until the connection returns. Trying again automatically." Start, Finished and Mark ready are greyed out; the board retries by itself (5 s, then up to every 30 s) and returns to normal on its own. `Pickup` and `Tables` keep their last list the same way with handoff and table actions paused. | Guests on mobile data **can still order and pay online**; the store cannot see those orders. Guests on store Wi-Fi see "You are offline. Transaction and identity actions are unavailable."                                                                                           |
| Pilot host down               | Same as above on every device, including on mobile data; Kitchen shows the same read-only board, worded "Connection lost — showing the last update from HH:MM …". `Exceptions`: "Data may be out of date".                                                                                                                                                                                                                                                                                                                                                                        | Pages fail to load or show "Try again"; scanning a table code cannot start a visit. A guest whose payment was in progress may see "Payment confirmation pending. Do not submit another payment." or "Payment result unknown".                                                         |
| Payment Provider down         | Nothing on screen; guests tell you ("my phone can't start the payment"). A round whose payment failed stays unpaid on its table ("Awaiting payment"). From the second guest, assume it is system-wide and tell the manager.                                                                                                                                                                                                                                                                                                                                                       | The phone says "We couldn't start your payment" and that the order hasn't been charged, offers Try again, and points to the table page when the dishes are already saved there. Pilot today uses simulated online payments; the real Provider behaviour is an external gate (P2/Q22). |
| Card machine down             | Nothing in the product.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Counter and paper orders cannot be paid.                                                                                                                                                                                                                                              |
| Kitchen tablet dead or frozen | Only that device. `Orders` on the counter tablet still works.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Nothing, unless orders stop being made.                                                                                                                                                                                                                                               |

### 2. Immediate actions (first 5 minutes)

1. **Counter**: tell the incident lead; note the start time on the incident sheet.
2. **Store network down**: join every store tablet to the backup hotspot. The Kitchen board recovers
   on its own once connected (press `Refresh` to try at once) and reopen `Orders`. While the board
   says "Read-only until reconnected", the tickets shown are as of the time given and new orders do
   not appear on it; its action buttons are paused and nothing is queued for later. If they recover
   within a few minutes, carry on normally and go to step 5 (check what arrived meanwhile).
3. **Pause online ordering** if the network does not recover within 5 minutes, the host is down,
   or the kitchen cannot see orders. Incident lead, from any device that has a connection (their
   phone on mobile data is fine): on `Orders` press `Pause ordering` and choose how long (it pauses
   all services; 订单 → 暂停点单), or `Hours & ordering` → `Pause ordering` with `Which services`
   `All services` (组织 → 门店 → 营业时间与点单 → 暂停点单，哪些服务“所有服务”) and `How long (minutes)`
   long enough to cover the outage (at most 240; it can be resumed early). New scans
   then show "<Store> isn't taking orders right now … order with a staff member." If the host is down
   the pause cannot be set, and nothing can be ordered online anyway.
   - Pause does **not** stop guests already seated at a table from adding rounds and paying on their
     phones. Tell each seated table: "Please order with us at the counter for now." Their paid rounds
     are not lost; they wait in `Orders` until accepted (dine-in rounds do not expire).
4. Put the sign at the door and on the counter. Switch to paper (section 3).
5. **Paid pickup orders you cannot see are held, not refunded.** A paid online pickup order must
   normally be accepted within 30 minutes of payment ("Accept within N min" in `Orders`). The system
   knows the store is offline when no signed-in staff screen (`Orders`, `Kitchen`, `Counter order`)
   has reached it for more than 5 minutes. If an order's 30 minutes end while the store is offline
   (store network down, or host down), it is **not** closed or refunded: it waits as "Paid during an
   outage · decide", and the customer's order page says "The store hasn't confirmed your order yet.
   Please wait or contact the store." Once staff screens are back, the store has **15 minutes** to
   accept or refund each held order; after that an order nobody accepted is refunded automatically
   as before. Keep at least one `Orders` screen open whenever the store is open: an order whose 30
   minutes end while a staff screen is open is refunded as usual if nobody accepts it. In the last 5
   minutes every signed-in staff screen (Home, `Orders`, `Kitchen`, `Tables` and the rest) shows "Order
   N will be refunded automatically in N min unless someone accepts it." and chimes at 2 minutes and
   30 seconds (sound starts once someone has touched that screen); the kitchen display says to ask
   the counter, since kitchen staff cannot accept. A screen that lost its connection keeps counting
   down from the last deadline it read. Still pause
   online ordering so no new online orders arrive. See section 5 step 1 for the decision.
6. **Kitchen tablet failure only**: sign in on the backup device as the kitchen staff member
   (today the internal-test staff page, "Start kitchen display as …"; real staff accounts wait for the
   Cognito gate), open `Kitchen`, set the device never to sleep. The board shows the current tickets
   again; nothing was lost. No paper needed unless no device is available. A device signed in with
   the ordinary staff sign-in ("Enter as …", for the counter or office) shows `Kitchen` as
   "View only on this screen"; press "Start kitchen display here" (it signs that staff member out)
   and choose "Start kitchen display as …" so Finished and Start work on that device. Reload every
   kitchen tablet after a deploy: a page left open keeps the previous steps until it reloads.
7. **Host down**: call the pilot operator. Operator restarts the pilot with the steps in
   [v15 container recovery](#v15-container-recovery). If the host itself is lost (disk or machine
   failed, cloud instance or account gone), the operator rebuilds it from the off-site copy:
   [Whole host lost](#whole-host-lost-dec-pilot-host-loss-restore). That takes hours, not minutes:
   stay on paper slips and the card machine for the rest of the day, keep every slip and the card
   machine's batch report, and tell guests "our ordering system is down today, please order with us".

   **What staff see meanwhile (merchant-outage-recovery):** a screen that was open keeps what it last
   showed, marked "Orders could not be refreshed. Showing the last update; retrying automatically."
   (订单无法刷新。显示的是上次更新的内容；正在自动重试。). A screen opened or reloaded while the
   system cannot answer says **暂时连不上 / Can't connect right now** and "正在自动重试"; while the
   pilot service itself is stopped, a reload shows the maintenance page instead. Either way the
   screen comes back by itself once the system answers: nobody needs to reload. While a screen is
   reconnecting it cannot warn about paid orders about to be refunded automatically: check `Orders`
   on a screen that is still connected, or work from paper slips. A device with no network says
   **这台设备没有联网** and `Accept` (接单) waits for the network; a list that only could not be
   refreshed still accepts (the server refuses an outdated accept).
   A staff page (`Orders`, `Kitchen`, `Tables`, Home …) reloaded with no network at all comes from the
   copy this device kept the last time it opened a staff page: **这台设备没有联网 / This device is
   offline**, "请检查无线网络" and the paper-slip steps with each table's last bill; with the network
   but no system it says **现在连不上系统**. It goes back to the system by itself. The device keeps
   that copy only when it trusts the pilot's certificate (see the certificate steps above): a
   browser that opens the pilot past a certificate warning shows its own error page instead.

#### When guests can't start a phone payment

A guest's table page holds the dishes once a round is placed, even when the payment didn't start. Look
at the table before entering anything, so nothing is made or charged twice:

1. **Tables** → the table → **Take order for table <table>** (为桌台 X 点单).
2. If it says "A guest at this table is ordering or paying on their phone. Wait a minute, then send again.":
   wait. That lasts at most 60 seconds, while the phone's checkout holds the table's cart.
3. If it offers **Add them to this round**: use it. Nothing is retyped, and the phone can't double it.
4. If the guest's round shows unpaid on the table: don't enter it again and don't cancel it. Open the
   table's order (`Tables` → `Take payment on the table's order`, or `Orders`) → the round →
   **Take payment at the table** (在桌边收款). Opening it settles the guest's phone payment first, so you
   know before you charge anything. It shows the amount with the tip the guest chose. Charge it on the
   card machine, then `Paid on card machine` (or choose Cash, enter what they handed you, `Cash received`).
   The round goes to the kitchen paid, and the guest's phone can no longer pay it (their phone says staff
   already took payment). While the card service is down, a guest whose phone couldn't start paying is
   taken this way too: nothing needs the card service.
   - "The guest tried to pay on their phone and it didn't go through": tell them you're taking it here.
   - "may still go through, so don't charge the card machine or take cash yet": don't charge. Ask the
     guest to check their phone, then `Check again` in a minute. If the card service stays down until the
     round's time to pay ends, a manager cancels the round after checking with the guest, then you enter
     it for the table and charge it on the card machine; a phone charge that still arrives is refunded
     automatically.
   - "The guest already paid for this round on their phone": don't charge it.
   - "The guest just paid for this round on their phone" after you recorded: nothing was recorded; refund
     the card machine charge on the machine.
   - "still going through" after you recorded: nothing was recorded. Ask the guest, wait a minute, try
     again; if their phone payment goes through, refund the machine charge on the machine.
5. From the second guest, tell the manager: it is probably system-wide. From the third failed start within
   10 minutes Home also says so (**Guests' phone payments are not starting**, see
   [the alert](#alert-payment-starts-failing)). The manager can set dine-in payment timing to pay at the end
   for new tables (`Hours & ordering`; it applies only to tables opened after it), while seated tables order
   through staff.

At a table that pays at the end there is no phone payment to start: staff settle at the table, and can stop
a stuck phone payment from the table's checkout (`Stop the phone payment`).

### 3. Taking orders on paper

- Write one slip per order (template below). Use the menu prices on the printed or on-screen menu;
  the amount charged must be the menu total **including tax** and the tip the customer chooses.
  Write the total the card machine charged (or the cash taken) on the slip: the back-entry records
  it, and any difference from the order is recorded with why
  ([DEC-PAPER-SLIP-AMOUNT](../spec/design/paper-slip-amount.md)).
- **Payment**: on the store card machine only, before the order goes to the kitchen. Write the
  slip's approval/reference code and the time. Never write a card number, expiry or CVV; never key a
  card by hand; no cash; no "pay later".
- If the card machine cannot approve, do not take the order.
- Pickup: give the customer the slip number (P-01, P-02, …) and call it when ready.
- Dine-in: write the table number; one slip per round. After recovery each slip is entered on that
  table, so it joins the table's order (section 5 step 5). Seated guests who already paid a round
  online keep their phone's order number: write it on the incident sheet as "paid online, order N".
- A customer who says they paid online but you cannot see it: ask for the phone's screen. If it
  shows "Payment confirmed" (or the order status shows "Payment received") with an order number,
  write the order number on the incident sheet, make the order and treat it as paid; do **not**
  charge on the card machine. If it shows "Payment confirmation pending" or "Payment result unknown",
  **do not take a second payment**: write the order number and the customer's first name on the
  incident sheet, and ask them to wait or return; settle it once the system is back (section 5).
  If they will not wait and want the food now, the incident lead decides; if the card machine is
  used, mark the incident-sheet line "possible duplicate" so it is checked and refunded after
  recovery.

#### Paper order slip (print and cut)

```text
+---------------------------------------------+
| PAPER ORDER    Slip no. ______  (P-01...)   |
| [ ] Pickup  name: ____________              |
| [ ] Dine-in table: ______  round: ___       |
| Taken at (time): ____:____  by: _________   |
|---------------------------------------------|
| Qty | Item               | Options / note   |
|  _  | __________________ | ________________ |
|  _  | __________________ | ________________ |
|  _  | __________________ | ________________ |
|  _  | __________________ | ________________ |
| Allergy asked? [ ] yes -> see manager       |
| Table allergies (tick): [ ]peanut [ ]tree nut|
|  [ ]milk [ ]egg [ ]wheat [ ]soy [ ]sesame    |
|  [ ]fish [ ]shellfish [ ]mustard [ ]sulphite |
|---------------------------------------------|
| Total incl. tax $______  Tip $______        |
| Card machine total $______                  |
| Paid at (time): ____:____                   |
| Slip ref / approval code: __________        |
|   (NO card number, NO cash)                 |
|---------------------------------------------|
| Kitchen: made [ ]  handed/served [ ] ____   |
| After recovery: entered as order no. ______ |
|   by ______ at ____:____                    |
+---------------------------------------------+
```

Allergy requests are not taken on paper beyond "ask the manager": the Kitchen board's allergen cues
are not available on paper, so the manager checks the recipe before the item is made (IDR-0041).
Tick the table's allergies on every slip of that table (WP-2423 M171), the same ticks staff set
under `Tables` → the table → `Allergies at this table` when screens work; never write a guest's
name or health details. When screens return, set the same ticks on the table so its later tickets
show them in red.

A choice or extra that runs out while screens are down (pearls, say): tell the kitchen at once,
strike it on the printed menu at the counter, and write "no ___" on every slip that would have
had it. When screens return, mark it under `Item availability` → `Extras and choices` (WP-2423
M24) so guests stop seeing it.

#### Incident sheet

```text
INCIDENT SHEET    Date ________  Lead ____________
Started ____:____  Paused online ____:____  Resumed ____:____  Ended ____:____
Cause: [ ] store network [ ] host [ ] Provider [ ] card machine [ ] tablet
| Time | Slip no. / online order no. | What happened | Paid how (card machine ref / online) | Checked after recovery |
|      |                             |               |                                      |                        |
Notes (possible duplicates, refunds, goodwill given):
```

#### Allergic reaction at the table (WP-2423 M168)

The product has no incident screen for this; this paper procedure is the pilot's path.

1. Call 911 at once if the guest has trouble breathing, swelling of the face or throat, or feels
   faint. Help them use their own auto-injector if they have one. Do not give food or drink.
2. Stop serving the dish: `Item availability` → the dish → `Sold out until further notice`. For a
   shared extra (a sauce, pearls), use `Extras and choices` instead. On paper, strike it on the
   printed menu and tell the kitchen.
3. Tell the manager or owner at once.
4. Fill in the paper **Allergic reaction log** below. Write "reaction reported", nothing more about
   the guest's health, and no guest name on it. If contact details are needed (the guest asks to
   be called back), the manager writes them on a separate sheet kept locked in the office.
5. Keep the kitchen ticket (or slip) of that order, and print the dish's allergen answers from
   `Allergens` (or photograph the Menu page row) the same day.
6. The manager checks the dish's allergen answers and recipe (`Menu` → the dish, and `Recipes`)
   before putting it back on with `Back on`.

Keep the log with the store's food-safety records (how long is an external fact for the Owner to
confirm with the local health unit; until then keep it at least two years).

```text
ALLERGIC REACTION LOG          Store ____________  Page ___
| Date | Time | Table / order no. | Dish and choices (as on the ticket) | Action taken (911? dish stopped?) | Who was told | Outcome | Signed |
|      |      |                   |                                     |                                   |              |         |        |
```

#### Food-safety paper records (WP-2423 M170)

The product's temperature and cleaning pages are not part of the pilot; these records are kept on
paper in a binder at the kitchen pass, and the manager signs each page at close.

- **Fridge and freezer temperatures**, twice a day (opening and mid-afternoon): unit, time, °C,
  initials. Fridge 4 °C or below, freezer −18 °C or below; anything warmer is written down with
  what was done (moved stock, called for repair).
- **Deliveries**: the delivery's own temperature is recorded on `Receiving` when it is entered
  (°C for chilled and frozen lines). If the screen is down, write it on the delivery note.
- **Cleaning and sanitising**: area, time, product used, initials, daily.
- **Food handler certificates**: a copy for each staff member who handles food, with its expiry.
- For an inspector: the binder, plus `Receiving`, `Waste`, `Stock counts` and `Allergens` on the
  screen (print each page from the browser).

### 3a. Tables that pay at the end (pay later) during an outage

Added 2026-10-27 (WP-2423 item 8 ①, [DEC-TABLES-SERVER-MAIN](../spec/design/tables-server-main-screen.md);
[DEC-DINE-IN-PAY-LATER](../spec/design/dine-in-pay-later.md)). A table that pays at the end has no
payment per round, so section 3's "card machine before cooking" does not apply to it. The `Tables`
page shows the same steps under "While the connection is down" while it cannot reach the store
system (staff cannot open this document offline).

- **New rounds**: one paper slip per round with the table and round number; no payment now. Pass it
  to the kitchen as in section 4. Guests on mobile data may still send rounds from their phones,
  which the store cannot see: the incident lead pauses online ordering (section 2) and staff tell
  seated tables to order with them for now.
- **Serving**: tick each dish on its slip when it is served.
- **Comps and discounts**: only the incident lead (a manager) decides. Write on the slip which dish,
  comp / percent off / amount off, the reason and the manager's name. Never just leave a dish off the
  bill (AGENTS.md: no sales suppression); it is recorded in recovery step 5 before the payment. A
  comp written by mistake is crossed out on the slip and signed by the manager (never torn off). If
  the guests then refuse a comped dish, write "refused" beside it and tell the kitchen not to make
  it; the manager takes it off the bill in recovery step 5 (gap G15, handled).
- **Guests and tea** (WP-2423 item 8 ⑦, when the store asks for the party size and has a tea
  charge): write the number of guests on the table's first slip and add the tea by hand, one per
  guest at the menu's tea price (fewer only where staff agreed, for example a child not charged:
  write why and who agreed). It is never left off the bill. When screens come back, record the
  number of guests on the table (the tea then follows it) or, if the tea was charged differently,
  change the tea count on the table with the reason.
- **Moving a table** (WP-2423 item 8 ⑧): on the table's first slip write "moved from table A to
  table B" and the time, and carry the slips to table B. When screens come back, open table A on
  `Tables` and use `Move to…` to record it (table A is then marked for cleaning). The guests'
  phones move with the party (table-move-payment, 2026-11-06): their order, bill and any payment
  they had started carry on at table B, and the table page says "Staff moved your party from
  table A to table B". Point a guest to table B's code only when their phone says "Your table
  moved to table B" (table A's code was replaced or turned off since); scanning it and tapping
  `Join this table` works for any phone. If the card machine or the network is down at table B,
  take the round with the counter payment as usual. A table with a party can't be joined to
  another yet.
- **Setting up the tea item** (owner, once): on `Menu`, press `New dish`, enter its name and
  price, and under its allergens choose `A fee, not food (tea, corkage, sauce bar): no allergens,
never goes to the kitchen`; save, and press `List it`. Do not hide it: guests never see the tea
  item on their menu, and a hidden item can't be added by staff. Then on `Store features` choose it
  under `Tea charge` (only listed, priced items shown here can be chosen; one hidden from this store
  says so). Nothing else needs marking: a fee and the Store's tea item stay off the kitchen board and
  count as served. If your kitchen does plate it, untick `Not prepared by the kitchen` on that dish.
- **The bill**: the last bill seen on `Tables` (if it was open) plus the paper rounds, at the menu
  prices including tax. The guests choose the tip (none is chosen for them).
- **Payment**: on the store card machine as usual, or in cash (rounded to 5 cents, change given).
  On the incident sheet write the table, total, tip, time and the card slip's reference code, or
  for cash the amount received and the change. Never write a card number, expiry or CVV.
- **Payment provider down only** (screens work): guests cannot pay on their phones (Home says
  **Guests' phone payments are not starting**); take the table's
  payment on the card machine or in cash from `Tables`. If a guest's phone payment stays "in
  progress", press `Stop the phone payment` first (a payment the guest did finish is kept).
- **Guests leave without paying**: the incident lead writes it on the incident sheet; it is recorded
  in recovery step 5 as "Guests left without paying" (manager), never left open or deleted.
- **A round waiting for staff OK** (WP-2423 item 8 ⑤, added 2026-11-06): a guest round staff had not
  yet sent to the kitchen is not on the bill. If staff served it or charged for it during the outage
  (on paper), it is part of the sale: when screens come back, press `Send to kitchen` on it first so
  it is on the bill. Cancel only a round the guests did not get. Then record the payment after the
  outage; the amount recorded must equal the bill after those decisions. Checkout refuses any
  payment, including one entered after an outage, while a round still waits, and says so.
- **Guests paying by dish** (WP-2423 同桌结账, added 2026-11-10): what guests already paid on their
  phones stays paid. During an outage take each guest's dishes on the card machine or in cash and
  write on the incident sheet which dishes each payment was for; when screens come back the
  dishes not yet paid show under `Not chosen yet` on `Tables` — record what was taken there as the
  rest (paper payment), so each dish is paid once. A guest whose card failed gets their dishes back
  under `Not chosen yet` by itself.
- **A tablet fails**: carry on from another store tablet or a phone signed in to the merchant
  workspace (PIN switch on shared tablets); nothing is stored only on the failed device.

### 4. Kitchen without the Kitchen board

- The counter passes each paid paper slip to the kitchen; the kitchen keeps slips in time order on a
  rail and ticks "made" on the slip. There is no printer (IDR-0039).
- Tickets already on the board when it went down disappear from the screen. Before switching to
  paper, the counter reads the last `Orders` list (it stays on screen) and writes a slip for each
  accepted, unfinished order, marked "online order N".
- When the board returns, older online orders are still there; the kitchen presses `Finished` on
  them as it finishes them as usual. Do not remake an online order that a paper slip already covers.
- **Merging tables** (WP-2423 item 8 ⑨): to seat one party with another, open the first table on
  `Tables` and use `Merge into…` to choose the other table (both must pay at the end, still be
  ordering, and have nothing paid or split yet; a table that hasn't ordered can only be merged
  into one that has). Its rounds, bill and guests join the other table, the tea follows the
  guests, and the first table waits for cleaning; its phones scan the other table's code to join
  (no host needed). If the guests have dishes in their cart they haven't sent, ask them to send
  or clear them first. There is no un-merge: if tables were merged by mistake, split the bill with
  `Each pays own rounds` when paying. Without screens, write "table A merged into table B" and the
  time on table A's first slip, carry the slips to table B, and record it with `Merge into…` when
  screens come back.
- **Fees and items the kitchen does not make** (WP-2423 item 8a): a fee (tea, corkage, sauce bar,
  bag fee) and a dish marked `Not prepared by the kitchen` never appear on the board, on a table
  or on a pickup. A pickup is ready as soon as the rest of it is, and one with nothing to prepare
  is ready at once and can be handed over. It is not offered `Cancel`: if the guest no longer
  wants it, hand it over or refund it; the page says
  `Nothing to prepare: hand it over or refund it.` To take one off a table's bill use `Comp or discount`,
  because it counts as served from the moment it is ordered. On paper the counter writes them on the
  bill, not on the kitchen's slip.
- **Kitchen sections** (WP-2423 item 8 ⑧): the owner names the sections once on `Store features`
  under `Kitchen sections`, and gives each dish its section on `Menu` (a dish with none shows under
  `No section`). The board can then show one section on a screen, chosen on that screen and kept
  on that device; it counts the orders waiting in the other sections. Without the
  board, the counter writes the section beside each dish on the slip and hands the slip to that
  section first. A screen left on one section shows only that section: switch it back to
  `All sections` if one screen has to cover the whole kitchen. A combo's dishes go to their own
  sections; a combo dish with no section shows on every section's screen until someone finishes it,
  and `Kitchen sections` lists those dishes so the owner can mark them.
- **Steps on the board** (DEC-KITCHEN-ONE-TAP): each dish has its own `Finished`; `Start cooking` is
  optional: it tells guests and servers the dish is being made and closes the cancel window. A tap
  waits 5 seconds and `Undo` takes it back with nothing recorded. After that use `Recently finished`, `Remake`, `Not ready yet` (within
  two minutes). A combo's dish finished by mistake while the combo is still open cannot be taken back:
  make it anyway and tell the server. A dish struck through with "Cancelled · don't make it" is off
  the order: stop. If the connection drops, taps not yet sent come back and the board says so: tap
  them again once it recovers; nothing is sent later on its own. Past 3 minutes in the kitchen, a
  cancel screen warns the dish may already be cooking: ask the kitchen first.

### 5. Recovery (when screens load again)

Do these in order, before resuming online ordering.

If the whole BOP installation (the host) was down, ordering could not be paused and is already open
again: if you need time for these steps, pause first (`Orders` → `Pause ordering`) and press
`Resume` when done ([Whole installation down](#whole-installation-down-bop-tells-every-merchant-wp-2423-batch-71)).

1. **Decide orders paid during the outage first** (within 15 minutes of screens coming back): `Orders`
   shows "Paid during an outage — decide" with the number of held orders; press `Show these orders`
   (or filter Order status "Paid during an outage — decide"). Each shows "decide within N min". For
   each one: if the kitchen made it from a paper slip or can make it now, press `Accept` (then press
   `Finished` in Kitchen and mark it handed over in Pickup if it was already handed over); if it cannot be
   made or the customer is gone, a manager or owner presses `Refund instead` → `Refund order`. The
   customer is refunded in full to their original payment method and their order page says "The
   store couldn't accept your order, so your payment was refunded to your original payment method."
   An order not decided within the 15 minutes is refunded automatically. If the screens drop again
   before the 15 minutes end, the order is held again and the 15 minutes restart when they return.
2. **Accept what is waiting**: `Orders` shows "N orders are waiting to be accepted" and each paid
   pickup order's "Accept within N min"; accept every paid order you can make or have made, most
   urgent first. Dine-in rounds paid during the outage appear here too (Order status `Submitted`).
3. **Check customers who paid online during the outage** (incident sheet "paid online, order N" and
   "pending" lines): open each order in `Orders`. Paid and still open → make or confirm it, then
   hand over / serve. "Awaiting payment" or not found → the online payment did not complete; take
   payment on the card machine through `Counter order` as a normal counter order (for a dine-in
   round, through `Tables` → `Take order for table …` as in step 5, without "Recorded after an
   outage"). Never charge both.
4. **Enter paper pickup orders** in `Counter order`, one per paid slip, by the counter staff who
   took them or the lead (dine-in slips: step 5):
   - tick "Recorded after an outage (taken on paper)", enter "Paid at (store time, from the paper
     order)" from the slip (within the last 3 days), add the same items, options and tip;
   - enter the slip's total in "Amount on the card machine slip ($)" (cash: "Cash taken, from the
     slip ($)"). If it differs from the order, choose why ("A price changed since the slip was
     written" or "Charged the wrong amount"); never change the dishes to make it match. The order and
     its payment stay at the order's amount and the difference is recorded in your name, so the card
     machine net in Settlement matches the batch. Up to $5.00 either way you record it; more and the
     page says to give the slip to a manager, who records it on `Orders` → `Sent, not paid yet`
     with the same amount and reason ([DEC-PAPER-SLIP-AMOUNT](../spec/design/paper-slip-amount.md));
   - if the guest already took it during the outage, tick "Already made and handed over during the
     outage" (停电/断网时已做好并交给客人); leave it unticked if the guest is still waiting;
   - choose how it was paid during the outage (card machine with the slip's approval code, or cash)
     and press `Send and record paper order` (发送并录入纸质订单): the order and its payment are
     recorded together ([DEC-PAPER-ORDER-PAID-AT-SEND](../spec/design/paper-order-paid-at-send.md)).
     Ticked, the page says "Recorded after the outage as already handed over. The kitchen and Pickup
     finish it by themselves within a minute; nothing to tap": the kitchen marks it made and Pickup
     records it handed over in your name, when it catches up; the slip's time stays on the paper
     order's record ([DEC-PAPER-SLIP-AMOUNT](../spec/design/paper-slip-amount.md),
     G5). If it says "It could not be marked as already handed over", or it is still on the Kitchen
     board after 2 minutes (the business worker is down), mark it ready in Kitchen and, in Pickup,
     `Called and handed over · Order N` (one tap). Unticked, the page says to do that yourself
     when it is handed over. A paper order is never cancelled: it was paid;
   - if the page says "Paper order N: its payment isn't recorded yet" (纸质订单 N：付款还没录入),
     record it there from the slip before the time shown. The order is never taken off by its time
     ([DEC-PAPER-ORDER-NEVER-RELEASED](../spec/design/paper-order-never-released.md)): if the time
     passes, it stays on `Sent, not paid yet` (已发送、未付款) and on Home ("Paper orders whose
     payment isn't recorded"). Enter the slip again as a new paper order, then a manager or the
     Owner taps `Link the re-entered order` (关联重新录入的订单) on the old one and picks the new
     order. The dialog shows the paper order's dishes amount and each new paper order's (from any
     business day, even one already made and handed over); one whose dishes come to less cannot be
     picked, so enter the whole slip again. The old one then shows on Orders as "Closed by staff ·
     entered again as order N, which carries its sale" and the sale counts once;
   - write the order number on the paper slip ("entered as order no.").
   - Pressing `Send order` again with the same screen never creates a second order. If the screen
     says there was no answer, or that the order is still being sent, send it again on the same
     screen (`Send and record paper order`), even after correcting the paid-at or a dish: the order
     already recorded comes back ("Order N paid", or "already recorded and in the day's
     takings"), never a second sale. "Already ordered as order N" (已下单，订单 N) means the first send placed it:
     open it in `Orders` and do not enter the slip again. Only "didn't go through and nothing was
     charged" means nothing was recorded
     ([DEC-PAPER-SEND-IDEMPOTENT](../spec/design/paper-send-idempotent.md));
   - after reloading the page on the same tablet, the screen says the last send got no answer
     ("The last paper order sent from this tablet (time) got no answer…"); enter the same slip and
     send it there: the order already recorded comes back, never a second sale. On another tablet
     (or after another staff member signs in) the screen does not know the earlier send: look for
     the slip's order in `Orders` (time and amount, "Recorded after outage") before entering it
     again, as the paper form says;
   - an order that comes back "already paid; don't charge the guest again" was paid meanwhile
     (from `Orders` or another tablet): do not charge it again.
5. **Enter paper dine-in rounds** on their table, one per paid slip, in slip time order
   ([DEC-STAFF-DINE-IN-ROUND](../spec/design/staff-dine-in-round.md)). Do this before closing the
   table (step 8): the round joins that table's order, so the card-machine payment, tax, tip, sales
   and stock are recorded as dine-in for that table, and the guests' own phones show it as
   "Entered by staff". Do not enter dine-in slips in `Counter order`.
   - `Tables` → select the slip's table → `Take order for table …`;
   - tick "Recorded after an outage (taken on paper)", enter "Paid at (store time, from the paper
     order)" from the slip (within the last 3 days), add the same items, options, kitchen notes and
     tip. This works even after the store has closed for the day;
   - enter the slip's total in "Amount on the card machine slip ($)" (cash: "Cash taken, from the
     slip ($)"). If it differs from the order, choose why ("A price changed since the slip was
     written" or "Charged the wrong amount"); never change the dishes to make it match. The order and
     its payment stay at the order's amount and the difference is recorded in your name, so the card
     machine net in Settlement matches the batch. Up to $5.00 either way you record it; more and the
     page says to give the slip to a manager, who records it on `Orders` → `Sent, not paid yet`
     with the same amount and reason ([DEC-PAPER-SLIP-AMOUNT](../spec/design/paper-slip-amount.md));
   - if the round was already served during the outage, tick "Already made and served during the
     outage" (停电/断网时已做好并上桌) (a table that pays at the end also asks "Served at", from the
     slip);
   - `Send order`, then enter the slip reference and press `Paid on card machine`. Ticked, the page
     says the kitchen and the table's order finish it by themselves within a minute (the kitchen
     marks it made, Tables records it served, in your name). If it says it could not be marked, or
     the round still shows as cooking after 2 minutes, mark it ready in Kitchen and served on the
     table by hand;
   - write the order number on the paper slip ("entered as order no.").
   - If the page says guests at this table have items in their shared cart that haven't been sent,
     ask them to send or remove those items on their phone first; if a guest is paying on their
     phone right now, wait a minute and send again. If the table is marked unavailable, mark it
     available in `Tables` first. Sending gives the table a new table code: a code handed out and
     not yet used stops working; guests already at the table stay joined. If the table's session
     was already closed, the entry opens a new one for it; close it again in step 8.
   - **Tables that pay at the end** (section 3a), one table at a time, in this order — a comp
     can't be added once the table's payment is recorded:
     1. enter the table's paper rounds as in step 5 (`Tables` → `Take order for table …`, "Recorded
        after an outage (taken on paper)");
     2. mark the dishes served (`Serve all` on the table, or `Served` per dish);
     3. the manager records each comp or discount written on the slips (`Comp or discount` on the
        table: the dishes, how much and the reason; on a shared tablet the manager signs in). A comp
        recorded by mistake is undone on the order's page (`Undo comp` beside it, with the reason);
        a comped dish marked "refused" is taken off with `Take dishes off round …` on the order's page (a
        manager: its comp is undone with it). Both stay on the record ([DEC-COMP-REVERSAL](../spec/design/comp-reversal-b70.md));
     4. `Start checkout` if it was not started; check the bill matches the paper total; choose the tip
        the guests paid; tick "Paid while the system was down (enter it from paper now)" with the time
        from the incident sheet (within 3 days); choose card machine (slip reference) or cash (the
        cash and change were handled then: nothing to type but the slip); copy the total the slip
        took into "Amount on the card machine slip" / "Cash taken, from the slip". If it differs from
        the bill (a price changed since the slip was written, or the wrong amount was charged or
        taken), choose why: the bill is recorded as paid and the difference beside it, in your name,
        so the card machine batch and the drawer match Settlement; more than $5.00 is recorded by a
        manager at the same checkout. Never change the dishes or charge the guests again
        ([DEC-PAPER-SLIP-AMOUNT](../spec/design/paper-slip-amount.md), table bills, batch 72);
     5. guests who left without paying: the manager records `Guests left without paying`;
     6. `Close table …`, then `Cleaned` once it is cleaned.
6. **Expired online pickup orders** (rare since G1 is handled: only orders whose 30 minutes ended
   while a staff screen was still online, or held orders not decided within the 15 minutes): in
   `Orders` filter "Expired · refunded" for the outage period. For each one the kitchen actually made
   and handed over from paper: the customer has already been refunded automatically to their card;
   the order cannot be re-charged online. The
   incident lead contacts the customer if the order shows contact details, explains, and with their
   agreement takes payment on the card machine and enters it as a `Counter order` "Recorded after
   outage" (same items); if they decline or cannot be reached, record it on the incident sheet as a
   loss. Do not charge without the customer's agreement.
7. **Possible duplicates**: for every incident-sheet line marked "possible duplicate", open the
   online order. If it shows paid, the card-machine charge is the duplicate: refund it on the card
   machine at once, do **not** enter that paper slip in `Counter order`, and write "refunded on
   machine, ref …" on the incident sheet (the machine batch then shows the charge and its refund).
   If the online order is not paid, enter the slip as in step 4. If a duplicate was already entered
   as a counter order, the Store Manager or Owner cancels that counter order in `Orders` (recorded as
   refunded on card machine, `Record card-machine refund`) after refunding on the machine. Online
   refunds over CAD 100 or after 24 hours need the approval step (Q5).
8. **Close stale tables**: `Tables` lists "Open a long time" under "Needs action". For each table
   whose guests have left, select it and press `Close table …`: the system checks dishes, payments
   and exceptions before releasing the table, and says what is still open if it can't.
9. **Resume online ordering**: `Hours & ordering` → `Resume …`. Remove the signs.
10. **Exceptions** (Store Manager/Owner): Home "Open exceptions" → `View exceptions`. Look for
    "Paid without a fulfillable order" and "Payment reconciliation difference" created during the
    outage and resolve them as usual.

### 5b. Closing up during or after an outage (WP-2423 item 8 ②)

`Reports` → `Today's summary` is the closing summary (sales, what each payment method took, the tables
still open, today's cancellations). If it can't reach the store system it keeps the last figures
with their time ("Can't reach the store system · showing the figures from …"); card and cash taken
since then are not in them. At closing:

1. Run the card machine's batch (settlement) and compare its total with "Card machine … taken" less
   card refunds, plus the card-machine slips on the incident sheet taken after that time.
2. Count the table cash: "Table cash this system recorded (not the whole cash drawer)" plus the cash on the incident
   sheet. The drawer also holds cash from the merchant's own register; count it separately.
3. Write any difference on the incident sheet. Once the paper slips are entered (step 5), refresh
   `Today's summary`: it and that business day's settlement include them.

### 6. Day-end reconciliation after an outage day

- `Settlement` for the day:
  - **Store card machine**: "Taken on card machine" (count and tips), "Refunded on card machine",
    "Card machine net", and "N payments were recorded after outage". Compare with the card machine's
    own batch/settlement report for the same day. Count of paper slips with a reference = count of
    card-machine payments on the machine. Any difference goes on the incident sheet with the slip.
  - **Online**: Captured, Refunded, Net. Online and card machine totals are separate and must not be
    added to each other to match either source.
- **Cash for tables** (pay at the end): "Cash taken" and "Cash refunded" on `Settlement`; compare with
  the drawer count of table cash. "Comps and discounts by a manager" lists what managers took off
  bills that day (not money taken).
- A paper slip paid on the machine and not yet entered can still be entered for 72 hours; after that
  the system refuses it, and the incident lead records it on the incident sheet for the Owner.
- The pilot operator reads the daily settlement result for the day (see
  [Daily settlement handover](#daily-settlement-handover)) on the next day.
- Keep the incident sheet and paper slips with the day's card machine batch report.

### 7. Refunds and item cancellations while the Provider or network is down

Added after the 2026-10-17 store-day rehearsal (WP-2423 `3cd0f8dd` M8). What the product does today:

- **Online payment, refund asked for by the customer** (`Orders` → order → `Payment` → refund
  request): the request is recorded first, then sent to the payment provider. If the provider or
  the internet is down, the page says it is not confirmed the provider received it and that the
  refund stays recorded as not sent. Nothing is lost and it is never sent twice. When the provider
  is back, open the order again: the refund shows "Recorded, not sent yet" or "Not sent yet" with
  the send button; send it then. Nothing sends it automatically, so write the order number on the
  incident sheet ("refund to send") and do it in recovery.
- **A table paid on a guest's phone** (`Orders` → order → `Refund to the card`, manager PIN;
  [DEC-TABLE-ONLINE-REFUND](../spec/design/table-online-refund.md)): the approved refund is recorded
  first, then sent. If the provider or internet is down it shows "Going back to the card": tell the
  guest it is submitted. It keeps being sent automatically until the provider answers, never twice,
  so nothing goes on the incident sheet. If it shows "Card company refused", no money moved: refund
  it again, and if refused again the Owner contacts the provider. The daily settlement waits until
  every refund has an answer.
- **A table paid on the card machine** (`Record a card machine refund`, manager PIN): make the refund
  on the machine first, to the card that paid, then record it with the slip reference. Recording
  moves no money. If the machine is down nothing is refunded and nothing is recorded: do both when
  it is back, and it counts on the day it is recorded, so note it for that day's machine total.
- **Online payment, cancelling items** (`Cancel item and refund`): the items are cancelled at once
  (the kitchen stops them) and the refund stays "refund pending". When the provider is back, a
  manager or the owner presses `Check refund` on the cancelled item; it sends the refund then (never
  twice). Write the order number on the incident sheet.
- **Online payment, cancelling a whole order or round**: the refund is retried automatically by the
  store system until the provider answers; check the order shows "refunded in full" after recovery.
- **Card-machine payment** (counter orders and staff-entered table rounds): refund on the store card
  machine when it works, then record it on the order (`Record card-machine refund` or the refund
  request's card-machine step) with the machine's reference. If the card machine is down too, write
  the order number, amount and reason on the incident sheet, tell the customer the refund will be
  made on their card as soon as the machine works, and do it then.
- **Never** refund an online payment in cash or on the card machine, and never refund the same thing
  twice by two routes. If the store network is down but a phone on mobile data can reach the store
  system, a manager may send pending refunds from that phone.

### One-page checklist (print)

```text
STORE OUTAGE CHECKLIST                       keep at the counter
[ ] 1  Tell the lead. Write start time on the incident sheet.
[ ] 2  Phone on mobile data: does the menu / Orders load?  yes = store network, no = host.
[ ] 3  Store network: tablets onto backup hotspot. Refresh Kitchen, reopen Orders.
[ ] 4  Not back in 5 min, or host down: lead pauses online ordering
       (Orders > Pause ordering, choose how long). Sign on door.
[ ] 5  Tell seated tables: order at the counter for now.
[ ] 6  Host down: call the pilot operator.     Tablet dead: sign in on backup device.
[ ] 7  Paper slips. Card machine only, before cooking. Write slip ref + time.
       NO card numbers. NO cash. NO second payment for "pending" online payments.
[ ] 8  Kitchen works from slips on the rail; tick "made".
--- when screens are back ---
[ ] 9  Orders: "Paid during an outage — decide": Accept (made/can make) or
       Refund instead, each within 15 min of screens returning.
       Then accept everything else paid and waiting.
[ ] 10 Check every "paid online / pending" line on the incident sheet.
[ ] 11 Pickup slips: Counter order. Dine-in slips: Tables > Take order for
       table (same table), before closing it. Tick "Recorded after an outage",
       paid-at time from slip, same items + tip; To charge = slip total.
       Then Finished (Kitchen) and hand over (Pickup) / served (on the order).
[ ] 12 Orders: "Expired · refunded" in the outage period -> lead follows up.
[ ] 13 Refund any duplicate on the card machine, then record it.
[ ] 11a Pay-at-the-end tables, one at a time: paper rounds -> Serve all ->
       manager: Comp or discount from the slips -> Start checkout -> tick
       "Paid while the system was down", time, card ref or cash, slip total
       (and why it differs; > $5.00 a manager) -> Close table.
[ ] 14 Tables: close sessions of guests who left.
[ ] 15 Resume online ordering. Remove signs.
[ ] 16 Refunds "not sent yet" / item refunds "pending" on the incident sheet:
       send them (order > Payment, or Check refund on the item).
[ ] 17 Day end: Settlement "Store card machine" = card machine batch.
```

### Rehearsal before UAT (external gate: not done)

Run once with the Owner's real staff, devices, network and card machine, on the internal-test
installation (online payments simulated; TEST-ONLY). Real cards are charged only on the store card
machine: use one small real charge on the Owner's own card and refund it on the machine, which also
rehearses the refund record.

- **Roles**: incident lead (Store Manager), counter (Front of House), kitchen, pilot operator,
  observer (Owner or delegate, keeps time and fills the record sheet; does not help).
- **Script** (about 60 minutes, during a quiet hour or before opening):
  1. Normal service: two pickup orders and one dine-in round paid online, accepted, on the board.
  2. Store network down: unplug the store router. One observer phone on mobile data places and pays
     a pickup order. Staff detect, switch to hotspot, decide pause; take one paper pickup order and
     one paper dine-in round paid on the card machine (one real small charge, others with the
     machine's training mode if it has one, otherwise real and refunded).
  3. Kitchen tablet failure: power off the kitchen tablet; sign in on the backup device; board
     shows the same tickets.
  4. Host down: the operator stops the pilot (`docker compose -f compose.pilot.yaml stop pilot`) for
     15 minutes while a customer is on the payment page; staff run paper service; the operator
     restarts it.
  5. Recovery: steps 5.1–5.9 including entering both paper orders, the observer's online order,
     closing the table, resuming ordering.
  6. Day-end check: `Settlement` card machine section against the machine's report.
- **Pass criteria**: every paid order is either made and recorded once, or refunded with a record;
  no customer is charged twice; no card number or cash appears anywhere; online ordering is paused
  within 5 minutes of the decision and resumed after recovery; the backup kitchen device shows the
  board within 5 minutes; every paper slip has an order number after recovery; `Settlement` "Store
  card machine" matches the machine's batch; no stale table session remains; staff could follow the
  checklist without developer help.
- **Record sheet** (fill in, keep with WP-2423 evidence; no customer data, no card data):

```text
Date / time: ________  Installation and version: ________  Observer: ________
Participants (roles only): ________________________________
| Step | Started | Done | Result (pass/fail) | Problem seen | Follow-up (WP item) |
|  1   |         |      |                    |              |                     |
|  2   |         |      |                    |              |                     |
|  3   |         |      |                    |              |                     |
|  4   |         |      |                    |              |                     |
|  5   |         |      |                    |              |                     |
|  6   |         |      |                    |              |                     |
Card machine batch total ______  Settlement card machine net ______  Match [ ]
Overall: [ ] pass  [ ] fail      Owner sign-off: ________
```

### Product gaps found while writing this procedure

| #   | Gap                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Belongs to                  |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| G1  | Handled (DEC-OUTAGE-ACCEPTANCE-HOLD): orders whose deadline passes while the store is offline are held and decided within 15 minutes of staff returning (section 5 step 1). Remaining: no link from a paper slip to an online order; an accepted order already served from paper still reaches the kitchen board                                                                                                                                                                                                                                                                                                                                                                                                                               | Q1 remainder                |
| G2  | Handled 2026-10-14: a failed read keeps the last tickets as an explicit stale read-only board, actions off, retrying with backoff (IDR-0039); Pickup and Tables likewise                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Q9 follow-up (Q2 board)     |
| G3  | Handled 2026-10-15 (DEC-STAFF-DINE-IN-ROUND): paper dine-in rounds are entered on their table in `Tables` → `Take order for table …` (section 5 step 5) and report as dine-in                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Q7 slice 2                  |
| G4  | Handled 2026-11-30 (DEC-PAPER-SLIP-AMOUNT, batch 70): back-entry takes the slip's total; a difference from the order is recorded beside the payment with why and who (a manager above $5.00), and Settlement's card machine and cash nets add it, so they match the batch and the drawer. The order and its payment never change                                                                                                                                                                                                                                                                                                                                                                                                               | Q7 (follow-up)              |
| G5  | Handled 2026-11-30 (DEC-PAPER-SLIP-AMOUNT G5, batch 70): at back-entry staff tick "already made and handed over (served)"; Ordering records it append-only with who and the slip's time, and the business worker's paper-handover loop finishes the round from that fact in their name: Kitchen finishes the dishes (ingredients recorded as used), then Pickup hands a counter order over (HandedOverOnPaper) or Tables records a table round served. Fallback when the loop is down: by hand, as before                                                                                                                                                                                                                                      | Q7 (kitchen quick close)    |
| G6  | Card-machine payments have no partial refund; only whole-order cancellation with "refunded on card machine"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Q5                          |
| G7  | Handled 2026-10-15 (DEC-PILOT-ALERTS-BACKUP): the ops monitor alerts on the Home and, once the Owner sets up email/phone accounts, outbound; a whole-host outage needs the external heartbeat service (external gate)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Q13                         |
| G8  | No way to notify pickup customers of a delay or an expired order; only contact details shown on the order                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Q10 (notification Provider) |
| G9  | Staff on a backup device sign in through the internal-test staff page; real named accounts wait for the Cognito gate                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Step 9 (external)           |
| G10 | Real Provider behaviour for payments approved while the host was down (late webhook, capture discovery) is unproven; pilot uses simulated payments                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | P2/B5, Q22 (external)       |
| G11 | Closed (merchant-outage-recovery): [v15 container recovery](#v15-container-recovery) gives the current commands; the v14 section is retitled as history                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | P4 (runbook drift)          |
| G12 | Backup network, backup device, card machine connectivity and contacts are not yet provided                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Owner inputs (external)     |
| G13 | Handled 2026-11-30 (DEC-UNPAID-ROUND-STAFF-PAYMENT): a guest's unpaid round is taken on the card machine or in cash from its order (`Take payment at the table`), no cancelling or retyping; the phone can't also pay it (section "When guests can't start a phone payment" step 4). Remaining: real Provider cancel behaviour is the external gate G10                                                                                                                                                                                                                                                                                                                                                                                        | WP-2423 item 2              |
| G14 | Handled 2026-11-30 (DEC-PAYMENT-START-FAILURE-ALERT, batch 70): Home raises **Guests' phone payments are not starting** after 3 failed starts within 10 minutes (urgent at 6), none started since; it clears once one starts. Not yet seen live on a real Provider                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | WP-2423 item 2              |
| G15 | Handled 2026-11-30 ([DEC-COMP-REVERSAL](../spec/design/comp-reversal-b70.md)): before the table pays, a manager undoes a comp or discount made by mistake on the order's page (`Undo comp`, reason required; the comp stays on the record marked undone and its money goes back on the bill), and takes a comped dish the guests refused off the bill with `Take dishes off round …` (its comp is undone with it; its kitchen ticket is cancelled through the usual cancellation and its stock returns). Bills, reports and the day-end comps line count comps net of those undone. Remaining: a dish the kitchen marked started still can't come off (undo a discount and comp it in full instead); points used on a dish are not undone here | Item 4a follow-up (money)   |

## Whole installation down: BOP tells every merchant (WP-2423 batch 71)

Decision: [DEC-OUTAGE-NOTIFY-ALL-MERCHANTS](../spec/design/outage-notify-all-merchants.md). The
[Store outage procedure](#store-outage-procedure-wp-2423-q9) is what each Store does; this is what
**BOP** does when the installation itself is down (host, database, its network) and every merchant
on it is affected at once. Who: the pilot operator on duty (today the Owner); a second person makes
the calls while the operator restores the host.

**Status**: written 2026-12-01; **not rehearsed** (external gate: needs the Owner and at least one
merchant). Every merchant's contact, the heartbeat service and any text/email account are Owner
input; none exists yet.

### Before any outage: the contact sheet

A dead host cannot print anything, so print the sheet beforehand and keep one paper copy and one on
the operator's phone. Reprint it whenever a merchant joins or leaves or a contact changes.

1. The pilot operator keeps `<runtime>/merchant-contacts.json` (0600, owned by the pilot operator,
   never in Git, never copied to a shared folder). One entry per merchant Store, 1–3 people each:

   ```json
   {
     "schemaVersion": 1,
     "merchants": [
       {
         "store": "stores/<name>",
         "name": "<the name the merchant uses>",
         "language": "zh-Hans",
         "contacts": [{ "role": "Owner", "name": "<name>", "phone": "+1<number>", "text": true }]
       }
     ]
   }
   ```

   `store` is the Store's directory as listed in `stores.json` (`.` is the installation's own Store);
   `language` is `zh-Hans` or `en` (the language the messages are read in); `text: false` marks a
   number that only takes calls; `testOnly: true` marks a TEST merchant. Nothing else is accepted:
   no email, address or notes. Ask the merchant for this when they join and tell them why: so BOP can
   call them when the whole system is down. Remove their entry when they leave.

2. Print the sheet, from the repository root of the checkout on the host or in the `ops` container
   from `/app`. The same runtime has a different path in each: compose mounts the host's
   `.local/pilot-runtime` as the container's `/app/.local`, and `$PILOT_RUNTIME_DIRECTORY` is set
   only in the container.

   ```bash
   # On the host (v15):
   node tooling/environment/pilot-outage-contacts.mjs sheet .local/pilot-runtime/pilot-v15
   # In the ops container:
   docker exec bop-rms-pilot-ops-1 sh -c 'cd /app && node tooling/environment/pilot-outage-contacts.mjs sheet "$PILOT_RUNTIME_DIRECTORY"'
   ```

   Any other path exits 2 with `PILOT_OUTAGE_CONTACTS_ARGUMENT_INVALID runtime` and a line naming
   both forms.

   It lists BOP's support number (`ops.json` `support.phone`; a test number is marked), whether the
   heartbeat and alert channels are set up, every merchant in `stores.json` order with their people,
   numbers and language, a line per merchant to note the times you told them, and the three messages
   below in each language used, with BOP's number filled in. A Store without a contact shows
   **NO CONTACT ON FILE**. It never reads or prints a password, key, token or URL. The sheet holds
   names and numbers: shred old copies.

3. Before a real merchant goes live, the check must pass (exit 0):

   ```bash
   node tooling/environment/pilot-outage-contacts.mjs check .local/pilot-runtime/pilot-v15   # host; "$PILOT_RUNTIME_DIRECTORY" in the container
   ```

   It prints only `ok`, whether the support number and heartbeat are set, the number of alert
   channels, and which Store directories have no contact. A test support number passes only while
   every merchant is a TEST merchant. On v15 (2026-12-01) it fails: heartbeat not set, and none of
   the 6 TEST Stores has a contact.

### 1. Detect

- **Entry, database or supervisor down, host still up**: the `ops` monitor raises it on the root
  Home within about 2 minutes ("Customer ordering page is not loading", supervisor or database
  rows) and, once accounts exist, by email/phone ([Alerts](#alerts-and-scheduled-backups-wp-2423-q13)).
  Every Store's Home also shows the outage that stops its guests and staff.
- **Whole host or its internet down**: nothing on the host can send anything. Only the external
  heartbeat service notices the missing pings (grace 10 minutes) and alerts the Owner.
  **External gate**: no heartbeat account yet. Until then BOP hears of it when a merchant calls
  the support number, so keep that phone on during opening hours.
- **Confirm it is the installation, not one store**: from a phone on mobile data, open the customer
  page and `/app`. If they do not load, or two merchants report it, it is the installation: start
  step 2. If only one merchant is affected, it is that Store's own problem (its network, tablet or
  card machine): help them through the Store outage procedure; do not alarm the others.

### 2. Tell every merchant (within 10 minutes of detecting)

1. Note the start time on the sheet. Planned updates are different: they last at most 15 minutes
   and show "We're updating"; do not call for those.
2. Call or text the first contact of every merchant on the sheet, in sheet order, with message 1
   in their language. If nobody answers, text it (when "text OK") and try the next contact; note
   who was reached and when. Text from the support phone so replies come back to it.
3. Message 1 (start), as printed on the sheet:
   - 中文：【BOP 系统故障，____ 起】BOP 点单系统现在所有店都用不了，不是你们店的网络问题，不用重启设备。请马上：
     1. 改用纸单点单，按"停机流程"做，门口挂"请到柜台点单"；2. 刷卡机能刷就照常刷（用它自己的流动数据；离线模式只在
        刷卡机公司给你们开通过时才用），每笔收款写在纸单上，不要手抄卡号；3. 所有纸单和刷卡机小票都留好，恢复后要补录。
        我们每 30 分钟发一次进展，恢复时马上通知。
   - English: the same in plain English on the sheet (paper orders as in the outage procedure, the
     "Please order at the counter" sign, the card machine on its own mobile data, offline mode only if
     the card company set it up, never write down card numbers, keep every slip and card machine
     receipt for entry after recovery, an update every 30 minutes).
4. What staff and guests see meanwhile: if only the `pilot` container is down, the `front` page
   answers every page with "Ordering is paused for a moment / 点单暂时停顿", which tells guests at
   a table that staff can take their order and tells staff to keep taking orders at the counter or
   on paper, and reloads itself every 20 seconds (DEC-PILOT-MAINTENANCE-PAGE; Chinese, English and
   French). If the whole host or its network is down, nothing answers: browsers show their own error
   page, and the call is the only notice.

### 3. Updates every 30 minutes

Send message 2 to every merchant every 30 minutes, even with no news, and say when the next one
comes. Fill the time on the sheet each round. Merchants who called in get the same message, not a
separate story. Never promise a time you do not know; say "next update by …" instead.

### 4. Restore and hand back

1. Restore the host as in [v15 container recovery](#v15-container-recovery) (or the hosting
   section for a Pilot host). Do not open a planned-update window for an unplanned outage: those
   alerts are real.
2. Check from a phone on mobile data that the customer page and `/app` load, then that each
   Store's Home loads (`pilot-ops.mjs status` shows each Store's board).
3. Send message 3 (all clear) to every merchant. While the host was down no Store could set the
   pause (step 3 of the Store procedure), so online ordering is live again the moment the host is
   back; the message says so. It sends them to step 5 of the Store outage procedure, in order: on
   `Orders` (订单) decide "Paid during an outage — decide" (停电/断网期间付款 — 请处理) first,
   within 15 minutes; if the back-entry needs time while the store is busy, pause online ordering
   first (on `Orders` press `Pause ordering` and choose how long, 订单 → “暂停点单”; it pauses all
   services, ends on its own when the time is up and warns 5 minutes before); enter every paper slip
   and card machine receipt, ticking "Recorded after an outage (taken on paper)"
   (停电/断网后补录（纸质记录）), within 3 days: pickup slips on `Counter order` (柜台点单), dine-in
   slips on `Tables` (桌台) by opening the table and taking its order (the tick box is not on
   `Orders`); a Store that paused presses `Resume` (恢复) on `Orders`
   when done. These are the labels merchant-web renders; the tool's test checks the message names
   only those.
4. Next day, call each merchant to confirm the back-entry is done and their `Settlement` card
   machine net matches the machine's batch (section 6 of the Store procedure); note it on the
   sheet. Help any merchant who is stuck before the 3-day limit.
5. Write one line in WP-2423 (start, end, cause, merchants told and when, anything that went wrong);
   no names or numbers.

## Current demo handover snapshot (2026-09-22)

Batch602 reads existing authenticated staff queries between14:40:53Z and14:41:06Z.
This is a current operational readback, not an atomic cross-domain financial
snapshot or permission to act on historical demo orders. No business command ran.

| Area                  | Observed state                                                                                            | Operator next action                                                                                                                                                                           |
| --------------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Orders                | 29 total:20Pickup/9Dining;12Submitted,14Fulfilled,2Accepted,1unresolved phase. Full bounded list scanned. | Review the intended order before acting. Historical Submitted rows are not automatically new work, and availability of an acceptance action is not proof that payment/capacity is fulfillable. |
| Kitchen               | 19work items, allCompleted; complete scan and Fresh projection.                                           | No unfinished work item observed in this snapshot. This does not itself prove every order was handed off or every Dining session closed.                                                       |
| Dining tables         | 3tables operationallyAvailable;2have current Dining sessions. Complete scan.                              | Available describes table operational state, not vacancy. Inspect the session before seating, closing or reusing a table.                                                                      |
| Exceptions            | 5rows:1Open/4Resolved; Fresh projection.1Assigned/4Unassigned across the whole list.                      | Review the remaining Open case and its follow-up. Do not interpret resolved/unassigned rows as unowned active work or issue another refund merely to clear the list.                           |
| Closed-day settlement | Covered2026-09-20/21 bothRecorded/Matched;0missing/0review days within configured coverage.               | Current day and initial partial-day history remain outside this completed-day statement. Matched does not dispose of independent exceptions.                                                   |
| Service control       | Supervisor running; no maintenance lease.                                                                 | Use existing startup/maintenance procedures if state changes; no restart is needed for this handover.                                                                                          |

Batch604 resolves the formerly unknown row through validated Ordering history:
all its persisted batches were cancelled; the current phase is Cancelled/version2.
The normal-TLS staff HTTP list now returns29orders with0unknown phases and this
order's acceptance unavailable. The frontend accepts this terminal state without
actionable batches; other known states still require batch membership. Refresh the
existing workspace to load the updated frontend. This is source/HTTP/client-test
and served-asset evidence, not an agent-observed browser rendering.
No automatic closure, cancellation, refund, historical-data deletion or test-data
reset was performed during this diagnosis. The602table remains the historical
snapshot;604supersedes its one unresolved-phase count only.

Private aggregate evidence is `.local/pilot-v14/handover602-summary.json`; no session
cookie, CSRF token, order identifier or personal detail is included. Future reads
may differ as the demo is used. This snapshot supports the handover procedure below;
it is not a receiving operator's acknowledgment of all responsibilities.

## Operator handover acceptance

Status: five-workspace read-only walkthrough completed by the Owner on2026-09-22 (batch608); full operational handover remains incomplete. This is a
local InternalTest handover, not permission to admit real customers or take real
payments. The current deployment is Windows/WSL with the Owner-selected existing DEMO
employee account. A receiving operator must still acknowledge any actual handover.
Trusted real employee identity is required before moving beyond the local demo;
never invent accounts or an acknowledgment.

Operating-mode choice (batch616,2026-09-22): the Owner explicitly requests continued
agent-guided operation and does not take over independent operation yet. Continue
local synthetic/Payment-simulator use under that arrangement; do not repeatedly
request the same independent handover or mark it complete. This does not create
unattended agent monitoring, permanent operational staffing or real Store authority.
An independent handover is needed only when that transition is actually requested.

Owner-observed walkthrough results:

- Orders: Cancelled/version2 is rendered with payment access and without acceptance/serving controls; fresh DEMO re-entry recovered the earlier workspace-unavailable state.
- Kitchen: page renders and all visible work is Completed, as reported by the Owner.
- Dining: three tables render; DEMO-01/03 have linked sessions, DEMO-02 has none. All are operationally Available; this does not establish vacancy.
- Exceptions: Fresh list shows one Open/Assigned difference and four Resolved cases. Owner opened follow-up (Assigned/version3) and simulated CAD22.60 capture evidence. Absence of an internal operation is historical evidence, not a current refund/closure decision.
- Pickup: Fresh current page shows two Ready/Overdue records. Including completed pickups reveals Handed over history. This does not establish a full paginated count or perform another handoff.

Agent readback accompanying the Owner walkthrough (batch608,2026-09-22):
supervision is running with no maintenance lease. All five required workers have
recent completed cycles and no latest-cycle failure, including business event,
payment-wait and Dining-expiry workloads. The configured complete Business Dates
Sep20/21 are both Recorded/Matched, with no missing/review days in that coverage.
This is a read of existing results, not a new settlement or evidence for the current
unfinished day; the independent Open payment difference remains unresolved.

The two visible overdue pickups and two linked Dining sessions remain pending
operational review; do not clear historical demo records merely to empty the
queues. The independent simulated payment difference remains assigned and open.
These observations resolve the earlier request for first-page feedback. No further
repeat screenshot tour is required unless a relevant defect or state change appears.
Service/daily status is now read back; remaining handover covers incident handling and explicit
receipt of responsibility; no acknowledgment is inferred from successful browsing.

Use the current v14 installation and approved private launch/configuration material.
The configured DEMO staff entry is `https://127.0.0.1:4443/internal-test/staff`; it is
not evidence of a production employee account or multi-employee assignment.

| Step                              | Operator action                                                                                                                                                         | Required observable result / stop condition                                                                                                                                                                                                                                                  |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identify the installation         | Confirm v14, the exact candidate revision plus uncommitted change identity, InternalTest payment mode and agreed scope.                                                 | Source is the active installation; no restored target or old v13 is used. Missing deployment or identity decisions remain open.                                                                                                                                                              |
| Open the shift                    | Use the existing service health and supervisor status commands above; read maintenance status before any service action.                                                | API/database ready, customer HTTPS usable, required workers have fresh completed cycles. An active/unknown lease or unhealthy workload prevents a ready claim; follow diagnosis rather than delete locks.                                                                                    |
| Receive business work             | In the authenticated merchant workspace, review pending Dining/Pickup orders, Kitchen work, served/handoff status and active Dining sessions.                           | Receiving operator can explain which work is pending and use the existing business controls. Reuse unchanged completed flow evidence; use new synthetic orders only for a separately recorded missing operator scenario. Never refund or replay a completed sample merely to repeat a check. |
| Review money and exceptions       | Run the read-only daily settlement status command above; inspect the exception workbench and existing refund/receipt state.                                             | Account for missing/review days and unresolved cases individually. Keep the unlinked CAD22.60 capture open with its assigned follow-up; do not confuse it with the completed linked compensation or infer financial resolution from Matched days.                                            |
| Demonstrate incident handling     | Explain how to stop supervision before maintenance, identify an unknown payment outcome, and diagnose an interrupted recovery.                                          | Operator locates the relevant procedure and escalates uncertainty without repeating payment/refund submission or removing a Recovery lease. Actual outage exercises need their own scoped evidence; describing the procedure is not a completed drill.                                       |
| Close and transfer responsibility | Record the fully closed Store Business Date, pending orders/sessions, exceptions, service health, remaining actions and receiving role in the approved handover record. | Every pending action has an accountable role and next action. Current/initial partial-day coverage is not reported as closed coverage. Receipt of responsibility is explicitly acknowledged; an agent must not fabricate acknowledgment.                                                     |

Record the exercise date, candidate identity, each step's observed result, unresolved
actions and a controlled evidence reference. Keep employee identity/contact details,
order identifiers, credentials, payment details and screenshots with sensitive data
out of Git. Repository records should contain only minimized status and references.
A signed handover does not replace remaining release, recovery or external readiness
gates. Until the actual run-through and receiving-role acknowledgment exist, retain
`operator handover incomplete` in the acceptance table below.

## Current acceptance and remaining work

Current local milestone (620): Windows/WSL, DEMO identity, simulated payments and
assisted use are available with complete-flow evidence below. The new Owner/agent
Pickup618–619journey completes the guided sale-to-handoff exercise;615completes its
specifically authorized recovery drill. Independent takeover remains unaccepted by
Owner choice, not a prerequisite repeatedly imposed on assisted use. Actual Store
activation and formal release are still unapproved; this milestone does not complete
the broader real-store pilot gates.

The batch references below describe the Windows/WSL InternalTest candidate and source
state recorded for that milestone. They do not automatically describe the separate
uncommitted macOS development worktree; its assembled checks are recorded in the
Current local candidate row below. These batches prove local InternalTest behavior,
not real Provider or Store readiness. An older scenario is reusable only where its
covered code, contracts, configuration and evidence remain valid; it is not a fresh
v14 run.

| Required flow                                              | Existing evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Remaining acceptance or implementation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Pickup sale, Kitchen, handoff, receipt and ordinary refund | 415–417 actual customer/staff flow and CAD11.30 refund with Original/Refund receipts;618current v14 Owner checkout/payment and agent staff fulfillment with original Guest proof;619persisted Original/Paid receipt                                                                                                                                                                                                                                                     | Final assembled candidate review and applicable release checks                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Dining sale, serving, closing and ordinary refund          | 571 new v14 Guest sale, Kitchen/serving, actual employee CAD11.30 refund, originalGuest rendered Original/Refund, normal Order/Session closure and table release;438–448 multi-batch separation                                                                                                                                                                                                                                                                         | Final current-candidate scope review;571 closes the rendered refund receipt scenario without claiming retrospective395 Guest evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Unpaid cancellation and paid-batch preservation            | 424–426 and438–448 cancellation, Inventory rollback/replay and actual session/table recovery                                                                                                                                                                                                                                                                                                                                                                            | Reuse only unchanged covered inputs at final acceptance                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Late-payment compensation                                  | 554–556 new expired Pickup capture, automatic CAD22.60 refund, Kitchen blocked, Original/Refund receipts, actual employee acknowledgement and automatic Closed/Reconciled state                                                                                                                                                                                                                                                                                         | No further duplicate refund/acknowledgement required;556 fixes numeric lease ordering beyond9 records                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Reconciliation discovery and employee follow-up            | 547–551 livev14 discovery, actual acknowledgement/self-assignment, persisted evidence summary and background capture scanning                                                                                                                                                                                                                                                                                                                                           | Unlinked financial exception remains open; broader employee directory deferred by598local DEMO scope.558list owner readback passes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Daily settlement                                           | 494–498 durable daily worker;572–573 actual two-day persisted match through2026-09-21 and bounded read-only operator status                                                                                                                                                                                                                                                                                                                                             | Earlier initial partial-day coverage and final operating-day/handover acceptance remain unproven                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Recovery and operation                                     | 503/589 paired restoration;504–505 connection recovery;546 canonical198 cutover;561 actual worker recovery;563 supervisor/maintenance exclusion;569 exited-process lock cleanup;584 actual partial-stop recovery and seven-service restart;596–597 reviewed original-source resumption after actual Docker-client interruption                                                                                                                                          | Cloud/fresh-machine and OS-reboot provisioning deferred by598;612takeover tests and615actual before-start controller interruption/resumption pass;608read-only walkthrough recorded; responsibility acknowledgment and final handover remain outstanding; other crash phases are not certified                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Current Linux software gates / macOS pilot state           | Fresh disposable Linux run against the recorded 2026-09-26 212-path worktree passes frozen install with pinned pnpm 11.13.0, all 41 build tasks, root Vitest 110/110 files and 2,070/2,070 tests, plus all 41 workspace test tasks. The snapshot excludes `.env`, `.local`, host dependencies, caches and generated outputs; exact result is recorded in [WP-2402](../spec/work-packages/WP-2402.md#current-212-path-exact-tree-linux-software-gate-result-2026-09-26). | The fresh ordered current-tree isolated PostgreSQL section from Audit Record through Dining exits 0; all logged package/database summaries pass, including all nine Dining PostgreSQL configs. The current `customer-lab:acceptance` also passes 2/2 against isolated synthetic PostgreSQL. Exact results are recorded in [WP-2402](../spec/work-packages/WP-2402.md#current-tree-database-chain-exit-code-follow-up-selection-2026-09-26) and [Customer journey evidence](../spec/work-packages/WP-2402.md#current-customer-cross-domain-postgresql-journey-selection-2026-09-26). Darwin `pnpm verify` still stops at Linux `/proc` lifecycle tests; `.local/pilot-v14` runtime readback/final candidate identity remain open. Store/UAT, handover, external readiness, exact-head CI, release and production gates remain distinct/open |
| Formal release and real Store activation                   | Release policy and evidence validator exist; external readiness inventory records required owners and evidence                                                                                                                                                                                                                                                                                                                                                          | For the actual release image: protected source/build identity, all required security artifacts, signing and promotion evidence; real Store, Provider, devices, staffing and deployment gates remain external                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

Development-worktree evidence (2026-09-23): separately from the active Windows/WSL
InternalTest source identity616 above, branch `codex/wp-2402-pilot-submission` at
`03ad510c9b694a4bf994efb6703e11afa53e2fb7` has an uncommitted assembled WP-2402
candidate. Its exact static/build/unit, Merchant/Customer browser and isolated database
results are recorded in [WP-2402](../spec/work-packages/WP-2402.md#assembled-candidate-verification-2026-09-23)
and the [Make/repository crosswalk](./project-completion-review.md#make-to-repository-acceptance-crosswalk-2026-09-23).
This candidate passed the repository typecheck/lint/format/build, all41 workspace test
tasks (the sandbox-blocked API task was rerun with approved loopback access), Merchant
67/67 and Customer 91/91 browser tests, Recipe isolated acceptance, Customer isolated
lab and the 1,087-case database-ownership check. These are local synthetic/development
results and do not update the Windows/WSL candidate616 file manifest, its active runtime,
operational handover, exact release artifact identity or any external readiness gate.
The source remains uncommitted and has no new signed candidate identity.

Historical macOS checkout snapshot (2026-09-25, reconciled 2026-09-26): branch
`codex/wp-2402-pilot-submission` remains at `03ad510c9b694a4bf994efb6703e11afa53e2fb7` with
212 changed paths in this 2026-09-26 status refresh. The recorded exact-tree Linux build and software tests
passed on that dated set of paths; the current isolated PostgreSQL/Customer journey evidence remains
separately recorded. The current-tree aggregate selection and its
exact result, including why `pnpm verify` did not exit 0, are recorded in
[WP-2402 continuation evidence](../spec/work-packages/WP-2402-continuation-evidence-2026-09-24.md#current-checkout-full-verification-selection-2026-09-25).
Later Dining and Kitchen changes have their own targeted results in that same record. The fresh
Merchant typecheck now passes after the Dining E2E measurement guard; focused Dining and Kitchen
production journeys also pass. These targeted results do not rerun or upgrade the aggregate. The private
`.local/pilot-v14` installation is absent from this checkout, so no current runtime/Store readback,
new candidate manifest, or final pilot acceptance is established here.

Current Dining responsive browser refresh (2026-09-26): the focused production-fail-closed Dining
spec passes 2/2. Fresh floor and Store-switch captures at 1440/390/320 were inspected; mobile
reflows without horizontal overflow and the switched route renders only its selected synthetic
Store row. Unavailable floor fields remain disclosed. This updates the earlier Dining result in
the [dated WP-2402 selection](../spec/work-packages/WP-2402.md#dining-responsive-journey-refresh-selection-2026-09-26)
without changing the aggregate verification result or pilot gates.

Current-checkout responsive browser refresh (2026-09-25): Dining and Kitchen production-fail-closed
journeys pass 4/4, with fresh 1440/390/320 screenshots visually inspected. This confirms the current
synthetic route behavior and responsive layout only; it does not replace the missing private pilot
runtime, DEMO role/Store readback, Accepted Screen, UAT or release evidence. See the [dated WP-2402
browser record](../spec/work-packages/WP-2402-continuation-evidence-2026-09-24.md#current-checkout-dining-and-kitchen-browser-refresh-2026-09-25).

Current Customer PWA browser regression (2026-09-26): the existing Playwright projects pass 107/107
across `demo-desktop`, `demo-mobile` and `production-exclusion`. The configured projects cover 1440px
and 390px, and the Review journeys assert their 320px state. Payment uses intercepted synthetic
responses. This confirms repository browser composition and production demo exclusion only; it does
not prove the absent v14 runtime, a real Guest/Store context, Provider behavior, UAT or release
readiness. Full command and scope: [WP-2402](../spec/work-packages/WP-2402.md#current-customer-pwa-browser-regression-selection-2026-09-26).

Current Merchant browser regression follow-up (2026-09-26): the complete `production-fail-closed`
project passes 68/68, including the current Dining Store-switch and Kitchen journeys; the
`demo-desktop` and `demo-mobile` projects pass 28/28 across 14 synthetic showcase routes and the
keyboard workflow link. Both runs rebuilt the normal Merchant preview with its existing chunk-size
advisory. These repository browser results do not use the absent `.local/pilot-v14` runtime and do
not establish Windows/WSL DEMO identity, real Store membership/BFF/RLS, Store/UAT, operator handover,
Accepted Screen or release readiness. See the [production run](../spec/work-packages/WP-2402.md#current-merchant-production-browser-regression-after-dining-store-switch-addition-2026-09-26)
and [assisted-demo run](../spec/work-packages/WP-2402.md#current-merchant-assisted-demo-browser-regression-2026-09-26).

Release-scope clarification (batch614): Section87.7.2 requires the full artifact set
for each release image. The [release evidence policy](../security/release-evidence-policy.json)
and [deployment baseline](../security/release-deployment-pipeline-baseline.json)
retain those requirements. The existing `pnpm release-evidence-gate:check` tests the
validator; it does not run scanners, sign an image or attest the current candidate.
Local source-process operation under the accepted598scope is not image promotion.
Do not demand cloud credentials or repeat policy tests merely to reopen the local
demo, and do not infer formal release approval from local passing tests. A later
release must bind its actual evidence to its exact source and image digest.

Actual recovery drill (batch615): paired snapshot and isolated target retained;
actual resume child interrupted after durable owner recording and before service
startup; explicit takeover passed original-source comparison and required readiness,
preserved prior owner bytes and restored supervision. Final maintenance status is
NoMaintenanceLease; Windows normal-TLS staff entry returned200. The target was never
promoted. Do not repeat the exercise merely to create a newer passing record.
Partial-start source changes, orphaned takeover controls and host reboot retain
their documented review limits.

Current guided Pickup (618–619): the Owner added one DEMO Latte, obtained the
CAD11.30 server quote, saved checkout details and confirmed simulated payment.
The agent then used the current merchant session and exact order identity to accept
and complete Kitchen work. The Owner supplied the current Guest pickup proof;
normal proof verification and one handoff completed the single item. Readback shows
Completed with ordered1/handedOver1. A separate read-only Ordering owner query finds
an Original receipt, Paid state and zero refunds. No second payment/refund/handoff
was used for verification. Original-Guest receipt rendering is not claimed by this
server readback;415–417and571retain their distinct earlier browser receipt evidence.

Local flow evidence reconciliation (batch609): original571records retain
Fulfilled/Kitchen Completed, actual staff refund and original-Guest Original/Refund
receipt evidence (CAD11.30 confirmed, zero pending), then idempotent Order/Session
closure. Original554/556records retain CAD22.60 confirmed compensation, both receipts,
Kitchen exclusion and acknowledged Closed/Reconciled state.597retains actual
source-resumption evidence without target promotion. Pickup415–417completion is
supported by its recorded browser/tool runs; the private415initial order artifact
alone is not completion evidence. These are reused recorded journeys, not new runs.
The separate unlinked CAD22.60 exception reviewed by the Owner remains Open.

This reconciliation and608Owner walkthrough establish the cited local flow and
viewing evidence. Separately,615proves recovery after an actual source-resume
controller interruption before startup. These results do not create an exact-candidate
release attestation, cover every crash phase, or acknowledge an operator responsibility
transfer. Those remaining items must be reported individually, not bundled into a
request to repeat already accepted orders/refunds or the screenshot tour.

Current Windows entry evidence:600 imported the specifically approved localhost
public certificate into CurrentUser/Root and all three entry pages returned200
under normal Windows TLS validation. The Owner subsequently confirmed successful entry into the DEMO workspace in the
application browser (batch601). This is Owner-observed login acceptance; the agent
did not observe it through CUA, whose Windows sandbox failed to initialize. No
additional certificate import or repeat login test is needed for this evidence.

The unlinked CAD22.60 Provider-only capture remains an Open reconciliation exception
with original evidence and assigned follow-up. It is distinct from the linked
CAD22.60 compensation completed in554–556. No unsupported orphan refund or write-off
is authorized or inferred from compensation activation.

Use the [external readiness inventory](./pilot-integration-readiness-inventory.md)
for actual Store/Provider/operating evidence. Missing external facts must not be
invented, and passing local software scenarios does not satisfy those gates.

## Historical main-flow evidence through batch448

The following records describe their original runtime and enablement state;
current operation follows v14 above.

- Pickup: batches415–416 complete the migrated local customer/staff journey and
  ordinary refund of CAD11.30, with zero pending and Original/Refund receipts.
  Batch417 fixes merchant summary refresh while preserving unknown refund intents.
  Earlier batches353–355 remain historical evidence; the separately approved MFA
  access was executed in batch355.
- Dining: batches343–346 complete the rendered order, Kitchen, serving, Order and
  session closure journey. Batch395 completes the earlier batch340 refund request
  through actual staff preparation, simulated send and reconciliation; the public
  receipt history retains Original and Refund records. That refund has no fresh
  original-Guest rendered receipt acceptance.
- Dining exception discovery: the approved single-table SELECT was executed in
  batch393; actual API-role evidence confirms SELECT and no INSERT/UPDATE/DELETE.
  The current discovery page was empty, which does not prove a positive exception
  journey. Batch449 identifies the missing runtime creation path and adds unresolved
  closing evidence. Batches450–451 connect transaction-bound task creation and explicit
  routing; current business permissions pass, but the restricted API role lacks
  INSERT on the two task/association tables. The
  [bounded append-access proposal](../spec/design/pilot-v12-dining-task-append-access-proposal.md)
  was approved and its exact two INSERT grants executed in batch453. Prepared
  test routing was activated in batch454 after actual restricted-role creation,
  assignment, exact retry and rollback acceptance. The session-close UI now supports
  the unresolved path; a positive normal business exception journey is still pending. Do not reapply the grant merely because its approval is repeated.
- Dining exception recovery: batches400–404 connect owner evidence to append-only
  projection recovery and an independently controlled worker. Actual startup and
  completed worker cycles passed. Batch432 verifies complete current owner coverage
  in the same snapshot; its empty result is not a positive Dining exception journey.
- Reconciliation recovery: batch427 executes an empty owner-backed recovery page
  and starts the existing worker with a fresh completed cycle. No positive
  reconciliation exception is implied. Batch452 confirms this worker only recovers
  existing projections: the real reconciliation run repository and execution wiring
  remain unfinished. The service now validates complete persisted/replayed results.
  Batch432 adds complete current snapshot coverage;
  automatic compensation remains disabled. Batch428
  records one actual late simulated Pickup capture through Payment owner services.
  Batch429 fixes the expired pending-payment branch and recovers that original event
  as CapacityExpired with Kitchen blocked; exact replay passes. Batch430 executes
  its local simulated CAD22.60 compensation refund. Batches431–434 establish complete
  current configured-source coverage in one authenticated Repeatable Read transaction.
  Section88.22 permits source-checked read recovery; the initial fifteen-minute activation
  gate remains enforced, and historical first-alert timing is not certified. Batch435
  records the DEMO employee operations acknowledgment and derives Case Closed from
  actual Payment evidence, with zero further refund calls. Automatic compensation
  remains disabled. Batch436 appends the real CAD22.60 Refund receipt after the unchanged
  Original and proves exact recovery retry adds nothing. Batch440 completes a new
  original-Guest scenario using the actual thirty-minute deadline: late Test capture,
  compensation and actual rendered Original/Refund receipt, confirmedCAD11.30/pending0.
  Normal employee acknowledgment and owner closure then render Fresh/Resolved with no
  second refund. Old saved states for the earlier Case returned401 and are not evidence
  for that Case's original-Guest rendering.
- Employee exception page: the separately approved
  [Store role proposal](../spec/design/pilot-v12-exception-operator-authority-proposal.md)
  was executed in batch423. Batch435 normal employee workflow renders the same
  compensated exception as Fresh/Resolved/Completed after acknowledgment and owner
  closure. This is agent-operated local DEMO evidence, not independent live-store review.
  Incomplete or unsupported source coverage continues to keep the workbench Stale.

Batch423 executes the separately approved cancellation, compensation and
reconciliation permissions. Batches424–426 publish cancellation Workflow version2,
verify actual API-role Inventory failure rollback and exact replay, commit one
real failed/expired cancellation and activate the local worker with fresh readiness.
Automatic compensation remains disabled. Positive Dining/reconciliation exception
journeys, portable installation and final pilot release
acceptance remain incomplete. All
payment evidence above uses the local InternalTest simulator, not a real Provider.

## Historical delivery work through batch448

The Owner approved all four proposals and their permission scripts executed in
batch423. Actual employee/Brand publication rights, API table access, rendered
Stale/read-only exception workbench and empty reconciliation-source read pass.
Normal cancellation publication and activation now pass in424–426. Remaining
positive business journeys still require their own acceptance evidence.

| Path                                     | Prepared scope                                                                                           | Completion evidence still needed                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Expired unpaid Dining batch cancellation | [Publication, table INSERT and activation](../spec/design/pilot-v12-cancellation-activation-proposal.md) | Publication, actual cancellation, Inventory rollback/replay and activation pass424–426; mixed unknown-payment preservation passes441; first-batch current-version acceptance, stale-version rejection, exact replay and rendered separation pass443; paid first-batch Kitchen completed1/1 and ready pass444; first-batch serving1/1 with table/session/paid facts preserved pass445; controlled local decline and automatic second-batch cancellation with Inventory verification pass446; current cancellation-adjusted pricing, normal Order/session closure and actual Available/unlinked table pass448; original paid and submitted facts preserved |
| Late-payment compensation                | [Six Payment table SELECT/INSERT grants](../spec/design/pilot-v12-compensation-access-proposal.md)       | Owner disposition, confirmed refund and rendered operations/Case closure pass428–435; persisted Original/Refund and no-duplicate recovery pass436; original-Guest rendered receipt/operations closure pass440; safe automatic activation remains                                                                                                                                                                                                                                                                                                                                                                                                         |
| Reconciliation exception source          | [Two-table SELECT](../spec/design/pilot-v12-reconciliation-read-access-proposal.md)                      | Restricted-role source read and positive persisted exception; empty discovery does not establish coverage                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Employee exception workbench             | [Store-scoped employee action](../spec/design/pilot-v12-exception-operator-authority-proposal.md)        | Fresh rendered compensation review/acknowledgment and final state pass434–435; positive Dining/reconciliation episodes and historical visibility evidence remain                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Installation and recovery                | Existing protected configuration and batches412–413 restore retained                                     | Restored application read-only cutover passes422; fresh-machine provisioning/key recovery and broader restored operations remain                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Final pilot candidate                    | Connected main journeys and scoped evidence above                                                        | Remaining operational journeys, named release regression and applicable external Store/Provider/operator gates                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |

No entry above authorizes production activation. Existing accepted business
interpretations stay accepted while implementation or acceptance remains open.

## v15 container recovery

The current pilot runs as containers from `compose.pilot.yaml` (commands as in
`.claude/skills/pilot-v15-deploy/SKILL.md`). Run them from the repository root on the pilot host.

1. **Status:** `docker compose -f compose.pilot.yaml ps`.
2. **Restart the pilot service:**
   `PILOT_UID=… PILOT_GID=… PILOT_RUNTIME_DIRECTORY=.local/pilot-v15 PILOT_OFFSITE_DIR=<off-site folder> docker compose -f compose.pilot.yaml up -d pilot ops`
   (leaves `front` up, so guests and staff see the maintenance page meanwhile).
3. **Ready:** `curl -fsS http://localhost:4300/ready` answers 200.
4. **If it is not ready:** read `.local/pilot-runtime/pilot-v15/api.log` for the real error.
5. **End a maintenance window** (if one was started):
   `docker compose -f compose.pilot.yaml exec -T ops node tooling/environment/pilot-ops.mjs maintenance end "$PILOT_RUNTIME_DIRECTORY"`.
6. **Roll back** to the previous image: `docker tag bop-rms-pilot:pre-<sha> bop-rms-pilot:local`, then
   `up -d pilot ops` as in step 2.

Staff screens come back by themselves once `/ready` answers (see the outage procedure, step 7).

## History: v12–v14 recovery batches (not current)

Kept as the record of the earlier hosts; use [v15 container recovery](#v15-container-recovery) today.

Batch422 additionally starts the five-service application set against the restored
421 database using separate protected `.local/pilot-restore421` configuration and
the backed-up simulator. The original customer session reads the same order over
real HTTPS: Original and Refund receipt versions retained, confirmed refund
CAD 11.30 and pending CAD 0.00. The restored services are then stopped and the
original v12 services resume with their readiness gates passed. Existing runtime
keys/passwords were copied only within the private local installation; no admin
credentials were copied, no privileges changed and no financial commands issued.
Background recovery workers ran against the restored database, so that target is
now an exercised recovery environment; preserve `recovery-421` as the original
backup. This proves local application startup/session/receipt recovery with
retained keys, not fresh-machine provisioning or a complete new transaction on
the restored system.

Batch420 adds a [repository recovery command](../../tooling/environment/README.md#repository-local-recovery-drill)
for existing protected installations. Batch421 executes that entry successfully:
382 PostgreSQL tables/7249 rows and4 SQLite tables/48 rows match in the new isolated
`bop_rms_wp2402_restore_v12_421` target and protected `recovery-421` backup. The source
is preserved and the original service set resumes with readiness gates passed.
The command stops and resumes services and creates a new isolated target, so use
an explicit maintenance window and unused target/output names. It is not a
fresh-machine installer or application cutover test.

Batch419 extends the retained restore evidence through Ordering's public receipt
store using the existing restricted API role in explicit read-only transactions:
12 restored orders decode into 17 valid receipt records, including 12 Original
and 2 Refund records. Each order's decoded record count matches its restored
stored count. This verifies current receipt codec/owner-read compatibility;
it does not verify Guest authorization, an HTTP journey or application cutover.
At batch419 the services still used the original v12 database; current services use v14.

The Dining worker now runs the repository entry point, not a generated executable
wrapper. Existing installations need a protected `dining-exception-worker.json`
in the private runtime directory (directory mode700, file mode600). Its exact
fields are `schemaVersion: 1`, `environment: "InternalTest"`, the installation's
`database`, its already configured Test `providerAccountReference`, and `scope`
containing `tenantReference`, `brandReference`, and `storeReference` matching the
existing profile binding. Use the existing installation values; do not invent IDs,
copy credentials into this file, or distribute `.local/`. The loader validates the
binding and the worker rechecks it when opening resources. This is an existing
installation recovery procedure, not a fresh-machine installer.

Batch406 also moves Kitchen startup to a repository entry with protected
`kitchen-queue-worker.json` containing the existing actor and profile scope.
The old Kitchen process was stopped before the command identity changed; the new
process completed actual queue refresh cycles. No other service was restarted and
no privileges changed. See the [Kitchen configuration instructions](../../tooling/environment/README.md#kitchen-worker-repository-entry).

Batch407 moves the active business background composition to the repository too.
All currently enabled consumers and wait/expiry loops retain their existing
configuration and owners. Fresh event, payment-wait and Dining-expiry cycles pass
after the isolated process switch. See the [business worker configuration](../../tooling/environment/README.md#business-worker-repository-entry).
Cancellation and compensation remain disabled pending their separate approval
and activation work; private configuration is still needed for the installation.

Batch409 moves API startup to a repository entry with protected customer runtime
configuration. The actual replacement process passes database readiness and
HTTP200 public-menu reads for both Pickup and Dining. This verifies API startup
and those reads. The separate HTTPS/merchant migration was completed in batch410;
batches415–416 subsequently prove the rendered Pickup/refund journey. See the [API configuration instructions](../../tooling/environment/README.md#customer-api-repository-entry).

Batch410 completes the separate HTTPS/merchant entry migration. All currently
started pilot services now use repository entries with private data configuration.
The replacement HTTPS process passes CA-validated employee-entry, merchant-shell
and both-channel menu-proxy reads (HTTP200). Existing refund role mapping and
workstation values were preserved; permissions and pending approvals did not
change. See the [HTTPS/merchant configuration](../../tooling/environment/README.md#https-and-merchant-repository-entry).
Fresh installation, remaining exception journeys and final release acceptance remain open.

Use the [coordinated maintenance stop](../../tooling/environment/README.md#coordinated-local-maintenance-stop)
before a planned recovery window. It confirms all six known service types,
including optional workers, and reports partial failure explicitly. Process
stop/start evidence does not replace a current backup and isolated restore drill.

WP-2402 batch412 adds a current local isolated data restore drill. After coordinated
stop, an exported PostgreSQL snapshot and native SQLite backup were saved under
protected `.local/pilot-v12/recovery-20260921/`. Full PostgreSQL restore into the
new isolated `bop_rms_wp2402_restore_v12_20260921` matches all382 ordinary user
tables and7023 rows by per-table content digest/count. The SQLite backup matches
all4 simulator tables/45 rows and passes integrity checking. A second source
inventory confirms the source remained unchanged during the drill.

The restored database is retained without application/worker connections; source
configuration still points to v12. No credentials or keys were exported or rotated.
This proves current local data restoration within the existing cluster/roles and
with the original protected configuration retained. It does not prove new-machine
role/key recovery, application operation against the restored target, real Provider
reconciliation, production RPO/RTO or full pilot readiness. Preserve the private
backup/evidence and isolated target; do not clean up either without exact approval.

Batch413 additionally checks the restored database through the existing restricted
API role, using explicit read-only transactions. Restored `order_header`,
`payment_intent` and `dining_session` own-scope counts/content digests match the
backup. All three retain enabled and forced RLS; wrong Brand, wrong Store and
missing tenant context expose no rows. A subsequent correct-scope read still
succeeds. The role is neither superuser nor BYPASSRLS. This is direct read-only
verification of three tables, not complete authorization or restored application
journey acceptance; running services still use the original v12 database.

The following batch-specific paragraphs retain historical evidence. Their pending
statements describe that batch; the current status above supersedes them.

WP-2402 batches329–330 additionally record actual HTTPS closure of a fulfilled
Dining order and its session. Begin/Finalize and exact retries passed; the session
is Closed and its original table was released with one version increment.
This is an existing-order completion milestone, not a fresh complete Dining
journey or rendered-browser acceptance. Batch324 also passed composed startup
for all four services after the runtime module extraction.

WP-2402 batches335–338 completed one current persisted Dining API journey:
fresh Guest entry/join/binding, authorized Host transfer, Cart/Quote/details,
simulated payment Succeeded, acceptance, Kitchen readiness, serving, original
Guest receipt read (Original version1, reported Stale), Order closure, session closure
and table release. The receipt API deliberately marks immutable history Stale:
it does not compose current financial, delivery or support sources. This is not
a failed receipt issuance or a delay resolved by refreshing payment observations.
Live receipt status integration and its acceptance remain outstanding. Exact
closure retries preserved their original results. These trusted local HTTPS
results do not constitute rendered-browser, refund/cancellation/compensation or
complete pilot release acceptance.

WP-2402 batch340 adds actual Chromium evidence through the DEMO staff login:
closed Dining serving history, captured payment details, refundable item loading,
and a CAD 11.30 refund request calculated, recorded and read back from the server.
The request is Not dispatched (confirmed refund CAD 0.00); MFA-dependent execution
remains pending. This proves the staff request flow, not completed refund or the
full customer browser journey. No network responses were mocked.

WP-2402 batch341 adds the actual customer Chromium path from Pickup entry through
menu, item configuration, server Cart, current Quote, saved synthetic contact,
explicit simulated payment confirmation, order status and Original receipt. The
same new order was accepted through the staff page (version 2, initial batch
Accepted). Batch342 continues that same order through rendered Kitchen
accept/start/complete, customer readiness, staff proof verification and explicit
simulated handoff. The same original Guest then reads Order collected. Together
341–342 prove the rendered Pickup main journey without mocked responses. The
receipt explicitly retains the unavailable live-status notice; this does not
establish completed refund, cancellation or real Provider/Store activation.

WP-2402 batches343–345 add actual Dining browser entry: staff starts DEMO-02,
the table launcher establishes a Guest, the current code joins and binds the
Guest, and the sole participant becomes Host. Shared Cart, Quote, simulated
payment, Dine in order status and Original receipt passed. A stopped business
worker initially left the status projection absent; restarting that confirmed
stopped process restored the same order without charging again. Batch346
then completes staff acceptance, Kitchen completion, simulated serving, Order
closure and session closure through real controls; DEMO-02 is released. The
original customer page subsequently returns a masked 404. Batch347 traces the
runtime to current Dining membership authorization, which rejects Closed sessions
and released table assignments; Section25.5 makes session credentials invalid
after the session ends. This is not evidence of a missing Order. The page now
explains that the link or access session may be unavailable, without revealing
order existence or relaxing access. Expiry may also produce the same response;
the individual browser request reason was not instrumented. Do not require
post-close access through an ended Dining binding or replay payment/fulfillment.
This does not establish the separate receipt-resume path or full pilot readiness.

Runtime adapters are being moved from private configuration into
`tooling/environment/pilot-*.mjs`; private compatibility modules keep the current
service imports working. Credentials, bindings and simulator state stay local.
Do not distribute `.local/` as a release package.

## Historical v3 candidate (2026-09-19)

The local candidate is the ignored directory `.local/pilot-v3/` and its
separate database `bop_rms_wp2402_pilot_v3`. All181 migrations were applied; API and
Worker database identities are restricted. The earlier v2 database remains intact.
Source now includes migration0200_019 (182 total) for immutable Brand operation
results; it passed isolated database acceptance. The v3 migration status reports
MIGRATION_OUT_OF_ORDER because0200_019 is below its applied high-water mark.
In-place application is refused; preserve v3 and create the next complete-catalog
candidate after the remaining schema work, without ordering/checksum bypass.

The existing explicitly synthetic demonstration inputs now persist in v3: Brand
and Store drafts, Menu revision2 with one Product/SKU placement, and one CAD5.00
PriceBook draft. Six audit records accompany this initialization. These are local
development inputs, not actual Store, tax, issuer or Provider facts. The price
book has no published-current pointer and the Product has no tax classification.

There is no v3 business API configuration module or running complete application
yet. Database readiness and the passing isolated HTTP journeys do not establish
a usable pilot. The PostgreSQL Brand lifecycle repository now supports atomic creation, activation,
archive and immutable recovery, with actual database acceptance. The HTTP lifecycle
command is wired with a required current administration authority port. The actual
OIDC/operator bootstrap authority source still needs configuration and integration; Tenant context
rejects the candidate Draft organization. After that, prepare scoped sale configuration
through owner workflows and assemble its persisted sources into a long-lived
API/Worker configuration. Do not turn draft rows into
published facts by direct status edits or treat synthetic sources as live approval.

Current customer integration evidence (WP-2402): the same retained HTTP server
handles checkout details, original Order and Payment, and Additional Dining Payment
creation, replay, client handoff and terminal-backed result reads. Additional session submission, tip selection, clock recovery,
Inventory and Payment history use persistent owner compositions. First-batch recovery
after the Additional intent still returns the original record; replay does not repeat
the synthetic Provider call. This remains isolated database acceptance, not a deployed
application or a complete browser journey. Entry/Cart continuity and the full
customer/merchant browser journey still need to join that server configuration.
Combined acceptance uses one explicitly synthetic Provider account for the original
and Additional payment; live Provider configuration remains an external input.

Pickup and Dining configured Quote now enter that same server before checkout details. The
real configured Quote command reads existing Catalog and Pricing owner sources,
persists its request and Cart attachment, and the same Cart proceeds through capacity,
Order and Payment. Original seed policies and Guest/Cart binding history remain
explicit synthetic starting inputs. Dining also revalidates current session binding
and participation through owner readers. This does not yet prove Entry, Cart editing
or the full browser journey.

Separately, actual Dining Entry now continues through owner join/binding, two
participants' shared Cart mutations with Inventory checks, and persisted ordinary
(no-option, v1) Quote creation and recovery. The quote belongs to the actual Cart
and current rotated Guest; the old credential cannot recover it. That actual
quote now continues into a persistent Dining checkout commitment through the
current Identity/table/participant owner composition; repeated preparation recovers
the same commitment and Order-capacity link. The current-time continuation below
consumes this commitment through CheckoutSession and Order owners. Join, binding,
Cart and Quote share one server; the earlier QR Entry server remains separate.
A separate current-time Entry scenario now uses real Publishing/Store profile and
timing owners, a synthetic operating window around the current Toronto hour, and
fresh persisted Guest/Cart/Quote facts. The actual CheckoutSession allocation store
checks the database clock and persists the submission/payment operation identities
that Dining preparation then consumes. Allocation replay retains those identities
and one Audit record. The same allocation now continues into real Dining CheckoutSession validation and
persistence: current Catalog plus Recipe/Inventory observation checks the combined
quantity in this ordinary one-SKU Cart, and the validation references the original
Dining commitment. Repeated creation returns the original session without another
validation or create Audit; the old credential is denied. CheckoutSession creation and read now use the same Dining join/Cart/Quote HTTP
server: create201, replay200 and read200 return the same safe session view;
rotated old credentials receive404 for both create and read. The actual owner
record retains the original allocation/submission/payment/commitment identities.
The same server now also reads the checkout policy/current-details views and saves
the actual Cart's InSession receipt choice through the Dining details owner.
Save201 and replay200 recover one record and one Audit; the old credential cannot
save. Required policy documents are explicitly an empty synthetic fixture, not a
real Store legal-policy decision. This current Entry path now loads actual Catalog
and original Pricing Order snapshots and resolves Business Date through the published
Store operating configuration. Actual session Order submission atomically persists
one Order with both participants' two item lines, its Dining and details links,
Inventory final validation/reservation, Audit and outbox event; replay recovers
the same Order without a second finalization or reservation. The existing Entry
Recipe and stock site are reused, with an explicit synthetic owner-persisted
Workflow. This exposed and fixed the Ordering Cart cleanup's erroneous single-row
requirement; it now checks the actual submitted line count. Order submission is
currently exercised through the session service. Its actual session now also
persists an explicit synthetic zero-tip selection and seals the Dining payment
clock: the original operation/submission remain bound, identical retry recovers
the same tip and clock, changed-tip retry is rejected, and the deadline remains
30 minutes after the original payment request. Rotated old credentials cannot
select a tip or seal/recover the clock. There is one tip record and two append-only
commitment versions (prepared and PaymentPending). The same Dining server now
creates a Payment intent over HTTP201 for that actual Entry Order; replay200
recovers its identity and amount, and the old credential receives404. Actual
Order/Capacity/Inventory/current published Workflow admission precedes durable
Payment intent/attempt/operation writes. There is one of each and one simulated
Test Provider creation call. The response is a safe CAD5650minor projection with
no-store/no-referrer headers. The explicitly synthetic Provider returns
requires_payment_method; this is not captured money or a live Provider result.
Identity revalidation inside admission uses the same transaction for current
Dining context to avoid waiting on its own table lock. The same server now
serves client handoff using that actual intent and admission chain. Valid current
credentials receive only the synthetic client secret with no-store/no-referrer;
old credentials and a disabled current confirmation policy deny without another
Provider retrieval, and durable history remains unchanged.
The same-server result reader stays Pending after an actual persisted normalized
synthetic capture observation. Only the actual Payment terminal service commit
(with Event/Audit) changes it to Succeeded; identical retry is AlreadyCommitted,
there is one terminal fact, and old credentials receive404. This verifies local
persistence and safe result semantics with simulated money, not a live capture.
That Entry-created terminal event now resolves the actual paid Order context
with both participants' original item snapshots and drives merchant acceptance,
Order confirmation, Kitchen ticket creation and work-item Accept/Start/Complete
through Ready. The existing owner chain checks duplicate acceptance/event/work
recovery and preserves per-item quantities. Merchant identity/permissions, recipe
reviewers and routing authority remain explicitly synthetic fixtures.
Dining Entry now initializes its original Recipe through actual CreateDraft and
Publish services, so Inventory and Kitchen reuse the same published version and
its operation/review/Audit/Event evidence. No replacement Recipe is introduced at
Kitchen intake. Serving, customer status/receipt/refund continuity and the
long-lived application still need assembly on this Entry path.
The existing session PaymentIntent composition internally coordinates
Order, tip and clock; a separate session-order HTTP route is not required.
The historical closing-boundary scenario remains separate.
Commercial/tax and staff/abuse authorization fixtures remain explicitly synthetic.
This ordinary Entry-to-payment-intent evidence is not yet joined to the above configured-v2
Quote-to-Payment journey or accepted as a full browser/long-lived application.

The [ordinary-refund proposal](../spec/design/pilot-ordinary-refund-policy-proposal.md)
is Owner-accepted (2026-09-13). Do not reopen RF-D01–06 because implementation or
operational acceptance remains unfinished.

## Owner inputs

Record preparation status only, never credentials or personal evidence here.
Store/operator, selected Payment Provider, test account and deployment availability were requested.
Pending response does not block independent local integration.
Use the [Pilot evidence inventory](./pilot-integration-readiness-inventory.md) for actual activation.

## Current increment

[WP-2402](../spec/work-packages/WP-2402.md) is the current work owner.
[WP-2401](../spec/work-packages/WP-2401.md) supplies prior Pickup browser Cart and persisted Quote evidence.
The Order task handed off WP-2353 at 2d1f8c6 and is no longer writing; its scoped evidence is retained.

WP-2402 current submission increment: Dining has durable original-clock and tip evidence.
Pickup now has actual persisted Identity/CSRF → Cart/Quote → shared ASAP capacity →
atomic Order/Audit/Outbox, including lost-response recovery and revoked-session denial.
Pickup original payment-clock sealing and lost-response recovery are now also verified.
Pickup explicit tip persistence, exact amounts and current held-capacity permission are verified.
WP-2402 also has actual Item/ledger reservations, final Inventory records, formal Payment preparation
and fenced current capacity/Inventory/Workflow publication checks for Dining and ASAP Pickup.
Dated-lot and NoLot PostgreSQL journeys now pass for both Dining and ASAP Pickup under explicit
synthetic expiry configuration. Store-specific timing/expiry policy, runtime activation and
operator/browser journeys remain. Catalog/Pricing/BusinessDate and Store-binding/default-policy inputs in this
bounded database acceptance are synthetic; this is not a Store readiness declaration.

Payment persistence increment: WP-2402 now implements actual PostgreSQL Intent/Attempt/
operation/Audit claim and normalized observation recovery. Service-to-store acceptance proves
commit-before-Provider and no repeated Provider call after an unknown claim acknowledgement.
The Provider remains synthetic. Current preparation/Inventory/Workflow sources now use actual
owner persistence with synthetic Store configuration in acceptance. This does not activate
the runtime or establish deployment/Store/Provider readiness. See WP-2402 for current
source-specific evidence and remaining gates; do not treat earlier missing-source notes as current status.

Store operations increment (WP-2402): real HTTPS Merchant UI now exercises
pause/resume and saved configuration draft → validation → independent approval →
publication through persistent owner sources. Publication preserves exact reviewed
content even after a clock advance; permission denial, Audit failure rollback,
idempotent replay, effective-version selection and reload have database evidence.
Current evidence is the WP-2402 browser publication milestone bc1ea4/e3b3b1 and
affected closeout839504/58dfb5/24ec78. Synthetic reference validation, Store/Gate
facts and Provider session issuance remain explicit fixture inputs.
The application server now accepts merchantRuntime, which constructs persistent
authentication, service control and configuration handlers from one persistence
context. It rejects simultaneous merchantBff and merchantRuntime configuration.
Actual HTTPS/database milestone e4fe57/4dccee uses this factory. Supplying and
enabling real scoped runtime dependencies is still required. These checks establish
the configuration workflow, not full operational readiness or deployment.

Entry Worker increment (WP-2402, run659d35): the actual current-clock Dining Entry journey now delivers its original OrderCreated and PaymentSucceeded events through the persistent Worker after payment and Kitchen Ready. Payment status persistence and one consumer inbox are verified; retained connections close. Provider and internal authorization inputs remain explicit synthetic fixtures. Event publication does not establish current customer Order status after later transitions. Same-server customer status/receipt/refund and complete long-lived browser acceptance remain outstanding.

Same-server customer status increment (WP-2402,6a3cc8): Dining Entry's retained server now exposes its actual Order and both participant items with persistent Kitchen Ready and Payment Succeeded sources after Worker delivery. Current Guest access succeeds; old cookie and invalid CSRF deny. Creation projection still needs current order/delivery evolution for complete status semantics; this is not full browser, receipt/refund or pilot readiness evidence.

Dining serving increment (WP-2402,d8cf64): same Entry Order's two participant items are served via actual Dining service/Audit persistence after Kitchen Ready. Same-server customer status reads each item's served quantity after each write; replay and excess-quantity rejection pass. Actual delivery composition derives Fulfilled after all items are served. Merchant authority is still an explicit synthetic fixture; authenticated Merchant HTTP/browser, formal closure and receipt/refund continuity remain. This does not close the shared Dining session or release its table.

Entry original receipt increment (WP-2402,9d4ec7): same Dining Entry Order now reaches actual original receipt issuance and authenticated same-server customer retrieval after serving. Amount/tip use original payment; actual refund history, published template and issuer assignments are read. Concurrent issuance/replay and read-only retrieval pass. Legal issuer/template approval remain synthetic fixtures; receipt freshness/delivery retain Stale/Unavailable. Same-order refund amendments and full runtime/browser acceptance remain outstanding.

Entry refund increment (WP-2402,633469): the same Dining Entry Order now reaches ordinary full refund using original quote allocations, capture and Store business-date publication. Real request/dispatch/observation/recovery persistence and same-server customer receipt reads pass: Original -> RefundPending -> Refunded, with earlier records unchanged. A simulated post-send outcome-write failure recovers without a second refund send. Workforce/Provider transport remain explicit synthetic Test inputs; long-lived process, authentic browser/operator and Provider readiness are still outstanding.

Unified paying Guest entry (WP-2402,c8ec22): paying Dining Guest now scans into the same API server used for join, Cart, checkout, payment and receipt/refund retrieval in the persistent journey. Initial setup/first participant retain their earlier server. This proves shared process routing for that customer journey; ignored candidate API remains health-only until concrete runtime configuration is assembled.

Customer progress presentation (WP-2402): customer heading now reflects actual Kitchen preparation and Dining partial/all-item serving sources instead of always Order submitted. All-served text covers listed items only and does not close a session or settle payment. Unit/type/build checks and existing production App browser HTTP continuity test1b5864 pass; this browser scenario uses synthetic responses and remains distinct from full persistent pilot browser acceptance.

### Receipt financial observations (WP-2402 batches351–352)

The current runtime can return Payment-owned captured, confirmed-refund and
pending-refund totals separately from immutable receipt records. The page shows
the observation time and unresolved payment warning, and hides these amounts
as current information while offline. A failed optional source returns unavailable,
not zero. Delivery/support/cancellation availability and overall receipt freshness
are not inferred from this financial observation. API2258 and HTTPS2265 loaded
the change; worker761/768 remained running. The persisted345Order source read
matched CAD11.30 captured and zero refunds/pending amounts. This is owner-source
evidence, not an authenticated Guest/browser receipt acceptance; that remains
the next verification step. Ordinary refund dispatch authorization is still pending.

WP-2402 batch353 subsequently completes the actual Guest/browser receipt check:
a fresh Pickup journey makes one DEMO CAD11.30 payment, then the same Guest
sees Original receipt1 and separate captured11.30/confirmed-refund0/pending-refund0.
The added Refresh receipt button changes the observation time without changing
history. Actual browser offline mode hides current amounts, retains the accepted
receipt and disables refresh; network was restored afterward. This supersedes
the pending happy-path browser check above. Nonzero pending/confirmed refunds
and full refund execution remain separate acceptance requirements.

WP-2402 batch354 follows that same353Order through real employee acceptance,
Kitchen completion/readiness, proof verification and explicit DEMO pickup handoff.
The original Guest sees Order collected. Staff then records one CAD11.30 ordinary
refund request through the calculation/confirmation UI. The same Guest receipt
GET and rendered page show captured11.30, pendingrefund11.30 and confirmedrefund0;
the one Original receipt remains unchanged. No refund preparation or sending was
performed. This closes the nonzero-pending display check, while actual refund
execution and the confirmed-refund receipt transition remain gated/incomplete.

WP-2402 batch355 supersedes the MFA access gate above after explicit Owner approval
on 2026-09-21. Only the proposed local v12 grants and missing Required/unverified
row were applied; no MFA verification was invented. A real-command preparation
probe succeeded and rolled back. The same353/354 request then passed actual staff
UI preparation, one local simulated send and reconciliation, producing a refund
receipt. The original Guest now sees captured CAD11.30, confirmed refunds CAD11.30
and pending refunds CAD0.00. Receipt history contains two versions: the Original
with refunded0 remains unchanged and the new snapshot records refunded11.30.
This completes the local simulated ordinary-refund happy path, not real Provider
acceptance, independent approval/MFA escalation, cancellation or pilot release.
No application rebuild, service restart or unrelated regression was needed.

WP-2402 batch356 restores the missing v12 cancellation Draft configuration only
after matching its definition, scope and operation to the migrated database.
Unpublished configuration still refuses execution. Current runtime access confirms
only cancellation-history INSERT is missing among the five inspected write tables.
The separate Brand publication-authority and local activation request is detailed
in [the v12 cancellation proposal](../spec/design/pilot-v12-cancellation-activation-proposal.md).
Historical356 state superseded: scripts ran423; publication424, actual rollback/replay425 and cancellation/activation426 now pass.

WP-2402 batch357 adds cancellation workload composition behind explicit
`enableBatchCancellation: true` in the business-worker entry. The current entry
omits this option, so cancellation remains disabled. Enabled operation uses the
existing owner dispatcher with five-second nonoverlapping polling and bounded
stop/drain, plus a separate business-batch-cancellation health report. This code
and its 21 focused checks do not establish publication or live cancellation
acceptance. Include that component in readiness when activation is authorized;
complete actual failed-batch/Inventory/replay acceptance before enabling it.

After cancellation publication, permission and actual batch acceptance are satisfied,
use `node tooling/environment/pilot-start.mjs .local/pilot-v12 --require-batch-cancellation`
for the activation readiness gate. This flag does not enable cancellation. It requires
the configured worker's separate cancellation report to match PID/process start,
show a completed running cycle, and have report/completion ages no older than35s.
Missing, failed or stale evidence leaves startup incomplete without restarting
the observed process. The current runtime enables cancellation after batch426; retain this readiness flag.
WP-2402 batch358 covers these checks; it is not actual cancellation acceptance.

WP-2402 batch359 adds read-only compensation discovery through Ordering's public
owner query. The actual v12 API role returned zero PaidWithoutFulfillableOrder
candidates with no further page. This is not a successful compensation test:
no refund ran, and automatic compensation runtime/evidence composition and a
genuine persisted failure scenario still need completion. The read binding denies
wrong Store/purpose, expired configuration and non-development execution.

WP-2402 batch360 supports compensation-refund:<actionReference> in the local
Test simulator and returns the Snapshot contract expected by Payment compensation.
It shares the ordinary-refund journal and captured balance. Isolated SQLite
acceptance covers partial ordinary plus remaining compensation, process reopen/
exact retry without duplication, conflicting intent and over-refund refusal.
Current v12 services were not restarted and no current journal was changed;
this is adapter evidence, not an executed pilot compensation case.

WP-2402 batch361 adds the compensation disposition evidence composition. It
requires an exact immutable Ordering record and successful Payment terminal
identity under the caller transaction, with current scope/authorization checks.
Its six boundary tests, API typecheck and build passed. The verifier still needs
binding into the complete compensation runtime; it does not authorize refunds
on its own or establish a positive persisted compensation journey.

WP-2402 batch362 adds the compensation Provider observation bridge. It binds
intent/attempt/action/environment, checks authorization before the call and during
observation persistence, and returns a successful Snapshot only after the Payment
owner transaction completes. A failed write or revoked authorization does not
become confirmation. Six focused tests plus API typecheck/build passed after
fixture type fixes. The running pilot has not adopted this bridge yet; complete
compensation runtime composition and persisted positive acceptance remain open.

WP-2402 batch363 adds Payment-owned verification of committed full-refund
Provider observations against the successful terminal identity and captured amount.
Eight behavior tests and eight narrowly selected ownership-registration tests pass;
types, imports and actual ownership scan pass. A read-only query against an existing
ordinary simulated refund matches its real observation and rejects a wrong digest.
That probe creates no compensation case and is not compensation acceptance.
The complete runtime still needs the case/action/result evidence bindings.

WP-2402 batch364 supplies case-open/current-source and OnlineCard claim validators
for the compensation runtime. They re-read the public Payment source in the
retained transaction after validating the original disposition, bind Order/
Transaction/Intent/Attempt and immutable digests, and reject excess claims against
current ordinary/compensation balances. Later genuine observations may advance
source versions, but opening a new case requires an exact current snapshot.
This remains callback composition; runtime execution and operations reconciliation
are not yet enabled or accepted by an end-to-end compensation scenario.

WP-2402 batch365 adds stable InternalTest compensation IDs and scoped System
Audit generation. Recreating the factory for the same payment preserves operation,
case, action, refund, event and causation references. The simulator key remains
compensation-refund:<actionReference> even if an invalid retry changes amount,
so the existing request fingerprint refuses conflicting reuse. Four focused tests
pass. Preserve identity algorithm BOP_INTERNAL_COMPENSATION_V1 once cases persist;
these factories do not authorize or execute compensation.

WP-2402 batch366 adds Payment-owned compensation operation-result evidence validation against the latest persisted Case and committed refund/operations evidence. Four focused pending/rejection/authorization tests, Payment types and database ownership validation pass. This code is not yet activated in the local worker; positive confirmed/closed compensation acceptance remains open. No additional local permission changes or simulated financial transactions occurred.

WP-2402 batch367 adds the Payment action-outcome callback needed by automatic compensation. It distinguishes unknown invocation from partial/full provider confirmation and requires persisted observation evidence for confirmation phases. Fourteen focused tests, affected types/lint and ownership validation pass. Runtime activation and positive persistent compensation acceptance are still pending; no new simulated refund or permission change occurred.

WP-2402 batch368 assembles the durable compensation service with exact disposition/payment bindings and previously implemented evidence callbacks. Required named-actor operations authorization and disjoint refund-owner balances are explicit dependencies. Four composition tests, API types/build/lint and import boundary checks pass. The running worker has not activated this service; positive persistent compensation and operations closure are not yet accepted.

WP-2402 batch369 actual v12 preflight finds no compensation candidates and missing append permissions for all six compensation owner tables (four also lack read permission). The exact local proposal is docs/spec/design/pilot-v12-compensation-access-proposal.md; its guarded script is prepared and syntax checked, not executed. Automatic compensation remains inactive, and every future confirmed refund still requires named-actor Operations reconciliation before case closure.

WP-2402 batch370 implements named-actor compensation acknowledgment command and Payment-owned confirmed-refund preparation. It uses current Workforce session, selected Store and operations.order-exception.manage, derives evidence/Audit server-side, and replays an existing exact receipt without another append. Focused Payment7/API5 plus existing ordinary send4/reconciliation11 tests, types/build and boundaries pass. HTTP and rendered operations entry remain to be connected; no runtime acknowledgment or case closure is claimed.

WP-2402 batch371 adds the protected merchant compensation acknowledgment HTTP route and InternalTest merchant composition. Targeted HTTP security/redaction/replay test, API types/build/lint and import checks pass. Existing process has not restarted, no acknowledgment was written, and the operations page still needs a current-case preparation query plus controls. Response means acknowledgment recorded, not case closed.

WP-2402 batch372 adds the authenticated compensation preparation query: current Case version/state, confirmed refund amount/time, and whether operator acknowledgment exists. Missing source never becomes zero/refunded. Four query tests plus targeted HTTP test, API types/build/lint/import pass. Existing processes have not loaded it; page controls and actual persistent scenario remain pending.

WP-2402 batch373 adds contextual compensation reconciliation controls to the existing order-exception workbench. Staff review the confirmed refund, explicitly acknowledge it, and can retry the identical request after an unknown response. Stale/offline mutation is disabled; acknowledgment is not displayed as case closure. Ten unit tests and four production-preview Playwright tests pass, with affected types/lint/build. Browser responses were intercepted synthetic fixtures; actual database/worker/operator acceptance remains open and local ACL proposal is still pending.

WP-2402 batch374 connects compensation runtime to configured InternalTest resources and the shared simulated Provider. Background code may consume exact persisted operator acknowledgment but cannot create it. Four focused binding tests pass; actual v12 service construction and owner discovery succeed with zero candidates and no execution. Automatic worker activation, required local privileges and real durable compensation acceptance are still pending.

WP-2402 batch375 connects default-off compensation scheduling, owner-backed exception projection refresh, fixed failure Audit and lifecycle health reporting. Focused service/projection8, worker13 and local lifecycle/health24 tests plus worker types/build pass. The actual business entry still leaves compensation disabled. Required-readiness aggregation and real v12 compensation/operator acceptance remain pending; no financial, ACL or runtime activation occurred.

WP-2402 batch376 adds explicit compensation readiness selection. From the repository root, `node tooling/environment/pilot-start.mjs .local/pilot-v12 --require-compensation --require-batch-cancellation` requires both optional loops to report recent completed cycles from the current worker; it does not enable either loop. Default readiness remains compatible. Seventy-two focused health/start/controller tests and lint pass. This command has not been executed against the live runtime; actual enablement and acceptance remain pending.

WP-2402 batch377 connects the persistent merchant exception list to current session/Store authorization and the public Projection reader. Twenty-two affected tests, API types/build/lint and import validation pass. Metadata intentionally remains Stale until complete owner coverage is proven. Actual v12 catalog inspection confirms the existing projection table lacks API-role schema USAGE and SELECT/INSERT; the separate exception-projection access proposal is prepared and awaiting approval. No grant, service restart or actual compensation acceptance occurred. The earlier MFA change was already authorized and executed in355; it must not be requested or applied again as a new prerequisite.

WP-2402 batch378 supersedes377 projection-permission pending status: the Owner explicitly approved the exact local grant, and the guarded transaction committed. Actual v12 API-role readback confirms schema USAGE and table SELECT/INSERT, with UPDATE/DELETE false. A read through the public Projection store succeeds and returns zero rows. No business rows were inserted. Complete owner coverage, actual employee workbench acceptance and compensation execution remain outstanding; the view must remain Stale until coverage is proven.

WP-2402 batch379 adds Payment-owned paginated compensation case discovery for projection recovery, including closed cases. Six targeted tests, Payment types/lint and database ownership validation pass. Results are references requiring authoritative single-case hydration; this does not execute refunds or establish full exception coverage. Actual database execution awaits the separate Payment access approval, and recovery-loop integration remains pending.

WP-2402 batch380 connects compensation projection recovery to the default-off compensation scheduler. Each cycle repairs up to five existing cases using public Payment state and the existing idempotent Projection writer, including closed cases. Failed pages retry without advancing; completed scans restart from the beginning. Recovery has no financial or operator-acknowledgment command, and service discovery remains read-only. Sixteen focused tests and lint pass. Actual activation awaits separate Payment-table authorization; this does not establish full exception coverage or Fresh status.

WP-2402 batch381 adds the missing public Payment reconciliation-exception database reader. Five behavior tests, five precise ownership-registration tests, Payment types and ownership scan pass. Actual v12 API-role read is unavailable: the table exists and schema USAGE is present, but SELECT is absent. No grant was made. The reader preserves unresolved Order/payment bindings as null rather than fabricating references. Runtime reconciliation production, authoritative linkage, access authorization and complete workbench coverage remain unfinished.

WP-2402 batch382 adds optional authoritative Order/payment identity enrichment to reconciliation exception reads. Only a consistent operational record can resolve through the public Payment binding; daily settlement and missing records stay unassociated, conflicts fail. Eight behavior tests, six asset-registration tests, types and ownership scan pass. Both reconciliation tables lack API SELECT; the exact read-only proposal is docs/spec/design/pilot-v12-reconciliation-read-access-proposal.md. No grant or runtime activation occurred.

WP-2402 batch383 binds reconciliation exception reads to configured InternalTest scope and the public Payment intent binding reader in one transaction. Construction does not scan, and the local service exposes an explicit read-only method. Nine affected tests and lint pass. This is composition evidence, not actual database/employee acceptance; two-table SELECT approval and reconciliation projection integration remain pending.

WP-2402 batch384 implements an explicit reconciliation projection recovery method. Linked Open exceptions map to payment-state Unknown and compensation NotRequested; the same owner page is revalidated within the write transaction. Unlinked/conflicting records fail explicitly, and failed pages do not advance. Fourteen targeted tests and lint pass. The method is not scheduled or activated; actual reads still await the two-table approval. No complete source coverage or Fresh workbench claim is made.

WP-2402 batch385 adds a separate reconciliation-worker process, because failure of a child in the main composite worker would stop financial processing. The v12 entry is prepared but has not been started. Service controller supports this isolated process and its health report. Optional `--require-reconciliation-projection` on pilot-start includes it and requires a recent completed cycle; default startup is unchanged. Eighty-two affected tool/lifecycle tests and lint pass. Read permissions, actual projection/browser acceptance and fresh-install entry generation remain outstanding; a healthy cycle alone does not establish complete coverage.

WP-2402 batch386 supersedes385 private-entry installation gap: reconciliation-worker now uses a repository-owned entry with the selected installation directory and existing configured-resource loader. No private wrapper or secret copy is needed for that process. Sixty-eight affected controller/start/lifecycle tests and lint pass. It has not been launched; permissions and complete fresh-machine/pilot acceptance remain outstanding.

WP-2402 batch387 fixes legitimate unassociated reconciliation exceptions blocking the workbench. Only PaymentReconciliationDifference may lack Order/payment references; other exception types remain strict. The UI shows unavailable Order text and does not offer order-specific compensation. Such exceptions count in unfiltered Store dashboard totals but are not attributed to a channel/order type. Reconciliation projection retains them and appends a higher version if authoritative links become available; this supersedes384/386 unlinked-failure behavior. Twenty-nine affected tests, relevant types/lint and API build pass. No runtime restart or real browser acceptance occurred; access and fullpilot gates remain pending.

WP-2402 batch388 passes one production-preview browser scenario with both an unassociated reconciliation exception and linked compensation case. The first remains visible without order-specific action; the second queries only its exact case, and refreshed association appears correctly. Fresh demo-mode preview build passes with the existing chunk-size warning. Responses were synthetic/intercepted: real persistent workbench and compensation acceptance remain pending.

WP-2402 batch389 adds bounded Dining owner discovery of immutable exception-task associations. It returns references for later current Task/financial hydration and never treats task creation as payment resolution. Twenty-nine affected tests, Dining types and ownership scan pass. Actual v12 API discovery is unavailable because dining_exception_task exists with expected columns but lacks API SELECT. No permission change or successful live discovery is claimed; Task/financial/projection integration remains pending.

WP-2402 batch390 composes current Task and immutable Dining exception association in one scoped transaction. Exact Task version, tenant/Store/session and observation time are checked; writes and callbacks after transaction completion are denied. Completed Task does not imply financial clearance. Five focused composition tests and lint pass using mocked owner ports. Actual access, financial-resolution and projection acceptance remain pending.

WP-2402 batch391 adds current financial evidence for Dining exceptions through public Ordering/Payment reads and the existing settlement rule. Matching money alone does not clear an exception: a scoped committed finality matching current Order version/checkpoint and amounts is required. Pending or confirmed refunds requiring allocation reconciliation remain indeterminate. Five focused tests, API types/build/lint and import boundaries pass. Actual Task/financial/projection integration and live exception clearance acceptance remain pending.

### Latest local exception journey (WP-2402 batches455–460)

A new normal Dining order completed simulated CAD11.30 payment, acceptance, Kitchen preparation and serving. The ordinary refund completed in batch457: confirmed CAD11.30, pending CAD0.00, Refund receipt version2. Normal session closing committed Closed/version4 and created exactly one assigned Manager Task/version2; the exception workbench renders its Open DiningUnpaidBatch record. The merchant historical serving read was corrected to support OrderOpen/SessionClosed and verified in the running application.

Batch459 completes normal financial finality and order closure after binding immutable confirmed refund allocations. The public episode is ResolvedEpisode/Final and the normal exception workbench renders Resolved. The underlying Task remains Assigned; this does not claim Task lifecycle completion. Original gross capture and receipt history remain unchanged. The original Guest credential is invalid after session closure under Section25.5; do not revive it to provide post-close access.

Worker reliability remains unfinished. The exception worker stopped during this transition; its existing recovery entry successfully projected the final source. Batch460 adds bounded failure category/time retained after shutdown, without raw error details or automatic retries. The updated business-worker PID69477 and exception-worker PID69494 completed real cycles with no recorded failure after reload; this is a point-in-time observation, not sustained reliability evidence. Customer PID68352 loads the finality changes. Recurring worker exits still need diagnosis. Do not recreate the order, repeat its capture, or treat these local simulated results as live Store activation.

### Actual operational reconciliation (WP-2402 batch468)

The Owner approved and the guarded script applied the minimal local v12 reconciliation permissions: run SELECT/INSERT and record/exception INSERT. The explicit Operational runtime then persisted27 checks against existing Test payments:25 Matched and2 Unresolved, with zero Difference, Unavailable or Healed outcomes. The two unresolved payments still require customer action; they are not failures or completed payments.

Same-run replay returns Duplicate with zero Provider queries and no appended records. Actual rollback-only acceptance covers all three table appends and preservation of an exception's first opening across two runs, with no synthetic fixture rows surviving. The exception append implementation uses scoped lookup plus plain INSERT because PostgreSQL append-only rules prohibit the previous ON CONFLICT form. No protection rule was disabled.

Batch469 activates Operational execution in the canonical reconciliation-worker CLI. Minute slots and bounded100-check pages use stable run identities; no due sources means no new empty run. The first observed automatic run at03:59 UTC persisted27 checks (25 Matched,2 Unresolved), approximately13m16s after the prior run completed. Worker PID73773 reported25 completed cycles and no failure at that observation. Restart/backlog behavior has focused tests; broad-load timing, actual healing/discrepancy journeys and DailySettlement evidence remain separate acceptance work. These local simulator results do not authorize live Store/Provider activation.

Batch470 corrects daily reconciliation totals: a refund-only business date can include refunds of earlier captures, so daily refunds need not be bounded by that day's captures. Individual Operational payments retain their capture-backed limit. Invalid calendar dates are rejected. Focused Payment tests and an isolated PostgreSQL migration/constraint acceptance pass. Migration1400_021 is prepared (catalog196); the running v12 database remains at195 migrations. DailySettlement still requires its independent Provider/balance evidence source and runtime integration; these synthetic acceptance fixtures are not actual Provider settlement evidence.

Batch471 adds a read-only simulator journal window source independent of internal Payment totals. Actual existing-journal inspection returns23 captures and6 refunds with stable repeated content digest. Completed UTC windows are explicit; they are not yet resolved Store Business Dates. Daily source comparison and scheduling remain unimplemented. The source fails explicitly above100000 scoped journal rows and is restricted to the current InternalTest installation. No actual Provider settlement or live activation is established.

Batch473 connects the published Store configuration to the last closed Business Date window using historical reads and checks at both boundaries. Actual Toronto BusinessDate2026-09-20 spans08:00Z to next08:00Z; the independent simulator journal returns6 captures and0 refunds within that exact window. Internal Payment totals and persisted DailySettlement comparison remain pending. Configuration transitions within a day fail explicitly instead of using an assumed historical policy. No Store configuration or running database migration was changed.

Batch474 reads actual Payment-owned terminal captures for the same BusinessDate2026-09-20 window:6 internal and6 simulator captures, exact capture amounts equal. This proves the capture side only. Refund daily totals remain pending: ordinary refunds preserve Provider-created time in validated observations, while compensation providerConfirmedAt records observation time and cannot be substituted for refund occurrence. Full DailySettlement completion is not established.

Batch476 connects complete ordinary-refund recovery/confirmation history to the closed-day source. Actual scan finds4 ordinary refund operations, all resolved, with0ordinary refunds in BusinessDate2026-09-20. Compensation refund dates/totals remain separate and uncompleted; full daily reconciliation is not yet established. No new refund was issued.

Batch477 confirms actual recovery of both compensation refunds' single simulator refund records via their original request bindings. Separate Provider-created time is available; original providerConfirmedAt remains observation time. Neither refund falls within the inspected2026-09-20 business day. This is read-only diagnostic evidence; canonical compensation daily source, persisted DailySettlement and scheduling remain pending. No refund was reissued.

Batch479 assembles complete actual InternalTest daily sources for BusinessDate2026-09-20. Capture and combined ordinary/compensation refund totals both match the independent simulator journal; all4ordinary operations are resolved and2compensation refunds are individually bound. The prepared source bundle is protected locally. This is a complete read-only candidate, not yet a persisted DailySettlement run or automatic daily schedule, and not real Provider settlement evidence.

Batch480 persists the first actual DailySettlement run for BusinessDate2026-09-20:1 Matched check, exact Duplicate replay and complete stored-result readback. Source evidence was prepared before the run cutoff and retained locally. The running v12 still has195 migrations: canonical runner refuses pending1400_021 as out-of-order. This day's actual amounts satisfy the old constraint; refund-only-day deployment remains incomplete until a data-preserving replacement installation applies the full196-migration catalog. No bypass or history edit was used. Automatic daily scheduling is still pending.

### Current v13 installation recovery material (WP-2402 batch501)

`.local/pilot-v13/recovery-installation501` retains30 current installation files,
including `daily-settlement-coverage.json`, current database bindings, configured
Dining table files and original protected keys/passwords. Its private manifest
maps each saved file to its original source. Copy readback and a second source
comparison passed with no changes or external export. Keep this directory private;
do not commit, print or attach its contents.

This is an installation-only snapshot. It is not paired with a new PostgreSQL and
simulator snapshot and does not replace recovery-491. Do not combine snapshots
arbitrarily or reset daily coverage to a newer configuration. Batch502 updates
`pilot-recovery.mjs` to retain installation dependencies immediately after service
stop and recheck source and copied bytes before writing successful recovery evidence.
Batch503 executes this path:382 PostgreSQL tables/8455 rows,4 simulator tables/60 rows and30 installation files are preserved; original services resume successfully. A separately rebound isolated installation using the paired backup passes the configured daily financial-source read with original API-role access and matching simulator totals. No target workers are started and no new refund is dispatched. A complete future recovery must preserve these
files at the same controlled backup boundary and verify restored application
bindings and history before cutover. No fresh-machine recovery is claimed.

Batch504 adds bounded pre-transaction database-acquisition retry to reconciliation
and Dining exception workers: at most3 retries after5/10/20seconds, using the same
recovery cursor/scheduler. Scope, transaction, permission and malformed-result
errors still stop the workload. Twenty-eight focused tests pass; both updated
processes completed actual normal cycles after reload. Batch505 also proves actual pre-transaction connection failure and same-process
recovery for both workers against the isolated503 restore, with failed cycles not
counted as successful. General crash supervision and mid-transaction interruption
remain outside this evidence.

Batch506 finds a real precoverage discrepancy: simulator capture totals exceed
internal terminal facts by CAD22.60 before the first supported full day. Seven
captures match; one simulator capture has no matching Payment operation/intent
through the public owner reader. No refund occurs in that interval. This remains
unresolved and must not be hidden by the later daily coverage start or by
internal-intent-only operational scans. Private diagnostic evidence is retained;
no journal deletion or financial history rewrite has been performed.

Batch507 traces the same unmatched capture back to the earliest retainedv4
simulator. Its amount and behavior match the independent adapter self-test
recorded in WP-2402 batch15, which intentionally created no business paid result.
Exact original run identifiers were not retained, so test-residue attribution
remains an evidence-supported explanation rather than a proven exemption. The
record is preserved and remains in journal totals;491/503 restore did not create
it. No automatic refund, deletion or fabricated Payment record is justified.

## Historical Pickup journey record (batches415–417)

Earlier rendered Pickup evidence (WP-2402 batch415, 2026-09-21): a fresh customer
session completed menu, Cart, Quote, simulated payment, merchant acceptance,
Kitchen preparation, proof verification and explicit pickup handoff using the
repository-composed runtime. The same customer session displayed **Order collected**
and **Version 1: Original** receipt: CAD 11.30 captured, CAD 0.00 confirmed/pending
refunds. This is local DEMO evidence. Manual order refresh is required; receipt
live delivery/support remains unavailable. The four local authority proposals were executed in batch423; later exception, compensation and reconciliation evidence is summarized in the current acceptance table. Full pilot acceptance remains open.

Batch416 then completed an ordinary CAD 11.30 refund of that same order through
staff request, preparation, simulated send and reconciliation. The original
customer session shows confirmed refund CAD 11.30, pending CAD 0.00, preserved
Original and appended Refund receipt versions. Batch417 fixes the observed
merchant summary staleness: request recording/recovery, execution status reads
and successful send/reconciliation refresh the independent payment summary.
Manual refresh is also available. Failed reads hide summary amounts while keeping
the existing refund intent; browser recovery tests preserve same-request retries.
Actual existing-order manual refresh shows CAD 11.30 refunded and CAD 0.00 pending.

## Opening a TEST merchant on the internal test installation

**InternalTest only; external gates replaced by labelled test stand-ins** (WP-2423 item 13,
DEC-MULTI-MERCHANT-ONE-INSTALLATION A6). A real merchant needs Cognito, an independent approver,
real tax evidence and a Stripe account; this path never stands in for those. Both names must contain
"not production". In order, one deploy lock at a time; `run` means
`docker compose -f compose.pilot.yaml run --rm --no-deps -T -e NODE_ENV=development pilot node --import ./tooling/environment/register-workspace-typescript.mjs`
with `PILOT_UID`, `PILOT_GID`, `PILOT_RUNTIME_DIRECTORY=.local/pilot-v15` and `PILOT_OFFSITE_DIR` set.
Paths are as the container sees them (`.local/...` is `.local/pilot-runtime/...` on the host).

1. **Three new references** (UUIDv7): the opening operation `$OP`, its Owner `$OWNER` and an operator
   `$OPERATOR`. Everything else derives from `$OP`, so keep it. Rerunning with the same `$OP` finds
   the same merchant.
2. **Open it:** `run tooling/environment/pilot-internal-test-store-open.mjs merchant /app/.local/pilot-v15 --database bop_rms_pilot_v15 --migration-env .local/migrate-v14/migrate-v15.env --operation $OP --owner $OWNER --operator $OPERATOR --brand-code <CODE> --brand-name "<name> - not production" --store-code MAIN --store-name "<name> Main - not production" --time-zone America/Toronto --locale en-CA`.
   It prints the tenant, Brand, Store, membership and assignment references; the tax class and the
   empty menu are written with it. Keep the time zone and later the address in Ontario: the tax copy
   refuses another province.
3. **Roles,** as for any Store, with the same TEST keys as earlier Stores
   (`store-roles-v15`, `brand-roles-v15`; key and approver references as in their latest approval
   file): `store-role-provisioning.mjs prepare` with `--templates owner,store-manager,area-manager,front-of-house,kitchen,inventory-manager --owner-actor $OWNER --owner-membership <membership> --owner-store-assignment <assignment>`, then `sign`, then `apply`; `brand-role-provisioning.mjs prepare` with `--env-file ... --templates brand-owner,recipe-developer,recipe-reviewer --owner-actor $OWNER --owner-membership <membership>`, then `sign`, then `apply`. Write each merchant's plans in its own folder.
4. **First configuration, stock site and directory,** with
   `--store <store> --approver $OPERATOR --reason ... --approved-by Owner --approval "<wording>"`
   on the first two, and `--merchant $OP` on all three: `setup` (`--dry-run` first), `stock-site`,
   then `directory --merchant $OP --store <store> --name <name> --owner $OWNER`. The directory has
   the merchant's own table and pickup keys and the Owner's own TEST authenticator, and adds the
   Owner to the staff page as `owner-<name>`.
5. **Workflows:** `workflow-release-install.mjs` once each for `UnpaidDineInBatchCancellation` →
   `cancellation-workflow-draft-result.json`, `OrderFulfillmentPickup` →
   `internal-test-workflow-Pickup.json`, `OrderFulfillmentDineIn` →
   `internal-test-workflow-DineIn.json` and `OrderFulfillmentAdditionalRound` →
   `internal-test-workflow-AdditionalRelease.json`, each with `--output .local/pilot-v15/stores/<name>/<file>`,
   `--runtime-environment InternalTest`, the merchant's tenant, Brand and Store, the operator and
   approver of step 3, and a fresh `--operation` and `--approval-evidence`, issued within 15 minutes.
   Rerunning is safe: see "What a rerun does" in [Workflows](#6-workflows-workflow-release-install).
6. **No restart** (batch 79, [DEC-STORE-HOT-RELOAD](../spec/design/store-hot-reload.md)): the
   running services picked up `stores.json` when step 4 listed it, and the other merchants were
   not interrupted. Until step 5 is done its workers may report not running and are tried again;
   within about a minute after step 5, `supervisor.health.json` shows `stores/<name>:…` running.
   See [Opening or retiring a Store while running](#opening-or-retiring-a-store-while-running).
7. **In the product, as the Owner** (`/internal-test/staff`, `owner-<name>`), Store setup
   (`/app/organization/stores/<store>/setup`): one page, "Open your store" (DEC-STORE-FIRST-OPENING).
   - **Fill the page:** name, address, phone, business name and GST/HST number, order types, opening
     hours, last orders, preparation time, tips. Press **"Save my details"**: tax rates are not set
     yet, so only this is saved and no code is asked for.
   - **Tax:** `pilot-internal-test-store-open.mjs tax ... --merchant $OP` with the flags of step 4. It
     reads the address just saved. Before this the dish form's tax class list is empty and "Save
     dish" stays disabled.
   - **Reload the page.** Read "What you are approving", tick the box, press **"Publish my store
     setup"** and enter the authenticator code from `stores/<name>/internal-test-staff-totp.json`.
     Sole operator, the kitchen line, the standard receipt, the payment rules, the allergen list and
     the configuration all follow from that one press.
   - **If it stops,** the page says what to do. Press "Continue", here or on another device: what was
     done stays and nothing is written twice. The Store runs on its first configuration until the
     last step. A host or network failure during the run needs nothing more than that: a Store still
     opening normally has no guests yet.
   - **Two Owners:** the first presses "Send for approval"; the other opens the same page and presses
     "Approve and continue". They take turns until it is published.
   - **Other merchants:** the press makes about ten publishing writes. Since
     [DEC-MERCHANT-LOCK-SCOPE](../spec/design/merchant-lock-scope.md) those writes lock only this
     merchant's own publishing records, so other merchants should not see 503s while it runs. _Not
     yet confirmed on v15: check at the next live opening (batch 81). Until then, if other merchants
     do see 503s (a publishing record lock timeout in the postgres log), open outside service
     hours._
   - "All settings, step by step" under the page is the full wizard, for a Store that needs something
     the page does not ask. Once published, the Store's setup page is the wizard as for any other.
8. **Menu:** the allergen list was approved in step 7. An Owner without Brand-level allergen access
   leaves it to whoever holds it, on Allergens (`/app/compliance/allergens`); alone it is one press,
   "Approve this list on my own". Without a list, listing says so in plain words. Menu: new section,
   new dish; Edit it, enter the price again (the form shows it empty until listed), answer each
   allergen and tick the check; "List it".
9. **Tables:** Table QR codes: "Add a table", "Create code", "Print". The pickup link is on the same
   page. Tables: "Open table" before guests join.
10. **Day-end settlement** starts by itself (WP-2423 settlement-coverage): the Store's
    `daily-settlement-worker` runs from the restart and compares every closed business day with the
    payment provider, starting on the Store's own first business day (the day its first published
    configuration began to govern in). No file has to be recorded. The morning after its first
    business day, as the Owner, open Settlement for that day: it reads "Settled" or a settlement
    difference, never "Not compared with the payment provider yet". If it reads that, see
    [the alert row](#alert-settlement-not-run). Optional: `run tooling/environment/pilot-internal-test-store-open.mjs settlement /app/.local/pilot-v15/stores/<name> --database bop_rms_pilot_v15 --migration-env .local/migrate-v14/migrate-v15.env`
    writes `daily-settlement-coverage.json` as an explicit record of that same first day
    (`Recorded`, or `AlreadyRecorded` on a rerun; a different record is refused and left as it is).
    The worker does not need it.

Guests reach it only by its own table code or pickup link. A request that names no Store gets 404
`CUSTOMER_STORE_NOT_FOUND`, except the CSRF token and the public payment mode. Kitchen display: start
it from the staff page, "Start kitchen display at <Store>".

## Opening a TEST second Store on the internal test installation

**InternalTest only; a test-environment-only shortcut** (DEC-BRAND-MULTI-STORE-ONE-INSTALLATION,
coordinator 2026-10-30). Not before the coordinator says so. With two Stores the Brand Owner (a
person holding Brand Owner authority) still lists menu changes directly; anyone else's menu
changes wait for the Brand Owner (segment 9, coordinator 2026-10-31). A real Store is opened
through its governed opening (B2), never this way.

1. **Open the Store in the product.** The Brand's Owner, on the Stores page
   (`/app/organization/stores`, "Open a store"): name `DEMO Store 2 – not production`, a code
   (`DEMO_02`), its time zone and language. Note the new Store's reference (the Stores page
   result, or the `STORE_OPENED` audit record).
2. **Store roles.** As for any Store: `tooling/environment/store-role-provisioning.mjs`
   prepare → sign → apply for the new Store with `--templates
owner,store-manager,area-manager,front-of-house,kitchen,inventory-manager` (the opener is
   already a member there, so they may be named the Owner).
3. **Its first configuration and launch gate** (dry run first, then without `--dry-run`), in the
   container, with the paths the container sees (`/app/.local/...`):

   ```bash
   PILOT_UID=$(id -u) PILOT_GID=$(id -g) PILOT_RUNTIME_DIRECTORY=.local/pilot-v15 \
     docker compose -f compose.pilot.yaml run --rm --no-deps -T -e NODE_ENV=development pilot \
     node --import ./tooling/environment/register-workspace-typescript.mjs \
     tooling/environment/pilot-internal-test-store-open.mjs setup \
     /app/.local/pilot-v15 --database bop_rms_pilot_v15 \
     --migration-env .local/migrate-v14/migrate-v15.env \
     --store <new Store reference> --approver <another staff member's actor reference> \
     --reason "Multi-store live check" --approved-by "Owner" --approval "<the approval wording>" \
     --dry-run
   ```

   It copies the installation Store's published hours into the new Store (its own time zone),
   publishes them with a `SYNTHETIC-STORE-LIVE-GATE`, audits every step with the approval, and
   commits only if the services' api role reads the new Store's operating status. A refusal
   prints `PILOT_INTERNAL_TEST_STORE_OPEN_UNAVAILABLE (<reason>)` and changes nothing.

4. **Its stock site, then its runtime directory.** First its default stock site, before its first
   service (as a real restaurant's stock place exists before it opens), with the same flags as
   step 3 (dry run not offered; it writes only the site and its storage location, audited under
   the approver with the approval wording; run again it answers the same site and writes nothing):

   ```bash
   PILOT_UID=$(id -u) PILOT_GID=$(id -g) PILOT_RUNTIME_DIRECTORY=.local/pilot-v15 \
     docker compose -f compose.pilot.yaml run --rm --no-deps -T -e NODE_ENV=development pilot \
     node --import ./tooling/environment/register-workspace-typescript.mjs \
     tooling/environment/pilot-internal-test-store-open.mjs stock-site \
     /app/.local/pilot-v15 --database bop_rms_pilot_v15 \
     --migration-env .local/migrate-v14/migrate-v15.env \
     --store <new Store reference> --approver <another staff member's actor reference> \
     --reason "Multi-store live check" --approved-by "Owner" --approval "<the approval wording>"
   ```

   Then its runtime directory: the same command with `directory /app/.local/pilot-v15 --database
bop_rms_pilot_v15 --migration-env .local/migrate-v14/migrate-v15.env --store <new Store
reference> --name demo-2`. It reads the Store's own default stock site as the services do
   (`--stock-site` may name it; another Store's is refused; with none it refuses and says to run
   `stock-site` first), writes `stores/demo-2/` (owner-only) and lists it in `stores.json`. It
   holds only what the Store's services read: its own configuration (its own identities, the same
   on every run), the keys and passwords those services use (copied as they are) and an empty
   payment simulator — never the installation's pids, locks, health files, logs, evidence or
   migration credentials. Its stock starts empty: stock-tracked dishes show sold out there (Item
   availability says no stock has been received at this store yet) until its first delivery is
   recorded; untracked dishes sell. A Store directory that cannot be loaded never stops the
   others: the services log `PILOT_HTTPS_STORE_UNAVAILABLE`, `PILOT_CUSTOMER_STORE_UNAVAILABLE`
   or `PILOT_API_STORE_UNAVAILABLE` with its code and `stores/<name>`, and serve the other
   Stores; the supervisor shows attention for that Store's workers only. Each service tries it
   again every minute, so once its directory is fixed it starts without a restart. To redo it from
   the start: set `stores.json` aside, delete `stores/<name>/`, rerun the directory command, then
   restart in a planned update window (an entry taken out of the list is applied only at a
   restart). The
   directory command also creates the Store's TEST payment simulator through its own initialiser
   (its tables, no records); running it again on an existing Store is refused and leaves the
   Store's files as they are. A Store directory written before that (an empty
   `simulated-provider.sqlite`) is repaired with the same command and `provider
/app/.local/pilot-v15/stores/<name>` (no other flags; it adds missing tables and never removes a
   record).

5. **No restart** (batch 79): the running services start serving it within about 10 seconds of
   step 4 listing it, without a window for the other Stores; check `supervisor.health.json` shows
   `stores/<name>:…` running (see
   [Opening or retiring a Store while running](#opening-or-retiring-a-store-while-running)). Only
   the Owner (Store Owner or Brand Owner) adds
   someone from another Store to this one (Staff, "Your staff at other stores"): moving staff
   between Stores changes who can act there. A Store Manager or Area Manager who needs someone
   asks the Owner. Staff assigned to the new Store see it on the Stores page and switch to it;
   there, in Store setup, they set its name as guests see it, its address and contact, and its
   receipts, and save; they add its tables and print its codes (see "Its tables and pickup entry"
   below). Tax rates and tax names are not set in
   Store setup (Tax review shows them): a TEST Store gets them in the next step. If the
   installation is down, each Store follows the outage procedure on its own (see "Several Stores
   on one installation" above).
6. **Its tax, then its menu and prices.** InternalTest only, a test-environment-only shortcut: a
   real Store's tax configuration needs the Owner's tax registration and professional review
   evidence (External Evidence gate) and is never made this way. Once its address is saved in
   Store setup, the TEST Store gets its own synthetic tax configuration — the installation
   Store's rules, rates and tax classes, its own synthetic identities and evidence ending with the
   installation's — with the same flags as step 4:

   ```bash
   PILOT_UID=$(id -u) PILOT_GID=$(id -g) PILOT_RUNTIME_DIRECTORY=.local/pilot-v15 \
     docker compose -f compose.pilot.yaml run --rm --no-deps -T -e NODE_ENV=development pilot \
     node --import ./tooling/environment/register-workspace-typescript.mjs \
     tooling/environment/pilot-internal-test-store-open.mjs tax \
     /app/.local/pilot-v15 --database bop_rms_pilot_v15 \
     --migration-env .local/migrate-v14/migrate-v15.env \
     --store <new Store reference> --approver <another staff member's actor reference> \
     --reason "Multi-store live check" --approved-by "Owner" --approval "<the approval wording>"
   ```

   It writes through Pricing's own function as `<database>_internal_test_store_tax` (NOLOGIN
   NOBYPASSRLS, created or re-restricted with only its grants), audits it under the approver with
   the approval wording, commits only if the services' api role then reads it, and names it in
   `stores/<name>/internal-test-profile.json` (`storeTaxConfiguration`). Run again it answers
   `AlreadyPresent` and writes nothing. It refuses the installation's own Store, a Store not
   opened on the Stores page or not named "… – not production", one without a saved address
   (`store-address-not-set-in-store-setup`) and one in another province than the installation
   Store's tax configuration (`store-province-differs`): rates are never guessed. Tax review then
   shows its rates. No restart is needed: the next quote reads it (from 2026-11-01; earlier
   builds answered 503 `INTERNAL_QUOTE_TAX_CONFIGURATION_MISMATCH` until restarted).

   Run `tax` **before** "Use the live Store's settings" in Store setup: a configuration made first
   copies no Store tax settings and stays on "Tax settings are not the ones in force" until the
   draft is made again.

   **Store setup publication — required before guests can order there.** A guest quote uses the
   tax configuration the Store's published setup names; the Store's first setup (step 3) names
   none yet, so guests cannot be quoted until staff publish Store setup at the new Store. "Create
   configuration from saved setup" needs every setting set (Review lists those still missing):
   1. Identity: Brand or Store settings;
   2. Address and timezone: time zone, business day start, address;
   3. Service modes;
   4. Hours: weekly hours;
   5. Tax and payment: each fee (service charge, delivery fee, tip: set or turned off), payment
      settings, receipt template. A TEST Store opened with `setup` has no receipt template of its
      own yet (its first configuration names one that was never published): create it here, in
      order — the layout and required-fields presets → save template draft 1 (its language) →
      Submit → approve (a second staff member, or "Approve receipt template on my own" with sole
      operator on) → Publish → choose the saved template → "Check published receipt template" →
      "Use published receipt template" → "Save setup draft". Without the last two clicks the
      setup still names the old one.
      "Keep the receipt template in use today" and "Use the live Store's settings" cannot
      supply one that does not exist; creating the configuration then says so and nothing is
      created;
   6. Capacity: order limits;
   7. Contacts: contact details;
   8. Use the live Store's settings: tax settings (the Store's own, from `tax`), Brand settings,
      holidays and special hours, when it takes effect.

   Then, on Review, in order: "Create configuration from saved setup" → "Validate" → "Submit" →
   "Approve configuration independently" by a second staff member with Store configuration
   approval (not the person who submitted it) → "Publish". If a step answers "The result is
   unknown", use "Recover original configuration request" first: a request that never went
   through is recorded as not done ("That request did not go through; nothing changed") and the
   step can be sent again. A step that fails unexpectedly is logged by the API as
   `MERCHANT_STORE_CONFIGURATION_UNAVAILABLE` with its step and code.

   **One administrator.** A Store opened by the Brand Owner starts with one administrator, the
   owner. Steps that need a second person (receipt template and Store configuration approval)
   can be approved alone with sole operator on (Store setup; it is a Brand-wide setting, so turn
   it off again when a second administrator is in place). Role assignments are not covered by
   sole operator: assigning someone a role there always waits for another administrator.

   **Its tables and pickup entry.** On Table QR codes (Store Owner or Store Manager): "Add a
   table" with the name staff and guests see (for example "Table 5" or "Patio 2") and its seats;
   then "Create code" and "Print" (or "Print all codes") and place each code on its table.
   "Rename" changes a table's name; "Retire" takes a table with no guests out of service — its
   code stops working at once and it is kept, never deleted. Guests order pickup from the Store's
   own pickup link or poster on the same page ("Copy pickup link", "Print pickup poster"); it opens
   pickup ordering at this Store when pickup is on in Store features. The installation's first
   Store also keeps its address as before. A guest's payment (confirm, another card, back to an
   open payment, the payment check, the table payment) is always handled by the Store whose
   guest it is, with that Store's own TEST payment simulator (`stores/<name>/simulated-provider.sqlite`);
   a guest no Store knows is refused as before.

   **Its kitchen and receipts — required before it takes orders.** A Store with no kitchen routing
   takes no order and its menus can't be listed (WP-2423 item 11). The Owner or a Store Manager sets
   it up in the product: Store setup → Kitchen → "Set up one kitchen line for all dishes", in effect
   from that moment. If a recipe later needs something the kitchen lacks, the same section names the
   dish and fixes it. During service, a paid order missing from the Kitchen screen is made from the
   Orders page, or cancelled and refunded there.

   TEST-ONLY alternative, a copy of the installation Store's stations, rules and sections under the
   new Store's own names; keep it for internal live checks, never for a real Store:

   ```bash
   PILOT_UID=$(id -u) PILOT_GID=$(id -g) PILOT_RUNTIME_DIRECTORY=.local/pilot-v15 \
     docker compose -f compose.pilot.yaml run --rm --no-deps -T -e NODE_ENV=development pilot \
     node --import ./tooling/environment/register-workspace-typescript.mjs \
     tooling/environment/pilot-internal-test-store-open.mjs kitchen \
     /app/.local/pilot-v15 --database bop_rms_pilot_v15 \
     --migration-env .local/migrate-v14/migrate-v15.env \
     --store <new Store reference> --approver <another staff member's actor reference> \
     --reason "Multi-store live check" --approved-by "Owner" --approval "<the approval wording>"
   ```

   It writes through Kitchen's own routing store as `<database>_internal_test_kitchen` (NOLOGIN
   NOBYPASSRLS, only its grants), together with the installation Store's kitchen sections (under
   the new Store's own section identities), each dish's section and the dishes the kitchen does not
   prepare (parts the new Store already has are left alone), audits it under the approver with the
   approval wording, and then checks that the services' api role reads the routing and the setup.
   Run again it answers `AlreadyPresent`. Run it **before** the Store takes its first order: the
   kitchen routes an order by the routing in effect when the order was confirmed, and a routing
   never applies to earlier orders. An order confirmed before it never reaches the kitchen display
   (the failure log names `KITCHEN_ROUTING_NOT_IN_EFFECT_AT_CONFIRMATION`): staff make and hand
   over that order from the Orders page (or refund it), and the operator closes its dead letter
   with `dead-letter-operations.mjs discard`; recovering it does not help. It refuses the installation's own Store and a Store not opened on the Stores
   page, not active or not named "… – not production". No restart is needed. Receipts: the Store's Owner opens Store setup → "Receipts and
   privacy", checks "Business name on receipts" (the legal or operating name of the business
   that sells to guests; the Brand's name is offered the first time) and saves — with the
   registration numbers and privacy link empty if the business has none. That save is recorded
   and records the Store's receipt issuer; until then the Store's paid orders get no receipt and
   the receipt update fails with `DIGITAL_RECEIPT_DEPENDENCY_UNAVAILABLE`. A receipt update still
   waiting on its normal retry is then issued by itself; one that already failed eight times is
   recovered as below. Changing the name later names the new business on receipts issued from
   then on; issued receipts keep theirs.

   A failed order or payment update is logged by the business worker as `OUTBOX_CONSUMER_FAILED`
   with the consumer, the event type and the error code (never its content), and the worker's
   health says attention required while an update keeps failing. Updates that failed eight times
   before the fix are dead-lettered and do not go through by themselves: after the fix, recover
   them for that Store with `outbox-recovery-operations.mjs recover --operator <uuid>` run with
   `PILOT_RUNTIME_DIRECTORY` set to that Store's directory (for example
   `.local/pilot-v15/stores/demo-2`); consumers that already finished the update count it once.

   **Its kitchen display.** A kitchen display belongs to one Store. On the TEST-ONLY staff page,
   with several Stores, each person has one "Start kitchen display at <Store> as <person>" per
   Store they work at; the display opens that Store's tickets and shows its name, and the
   operator's shift is recorded at that Store. A kitchen page opened at another Store offers
   "Start kitchen display here", which signs out and opens this page, where staff choose that
   Store. Device registration and staff PINs work as before.

   **Its menu.** The Brand Owner switches to the new Store, opens Menu and chooses "Serve the
   menu here", then "List it". A menu is listed only when every Store it serves can sell each
   item: each has a tax rate there and a recipe there (the Brand's, or that Store's own), and each
   option has a published recipe change for that recipe. Otherwise "List it" is refused from any
   Store with the Store, dish and option named. A recipe assigned "this store only" counts at that
   Store alone: to use it at every Store, open it under Recipes and assign it to the size again
   without "this store only" (the Store's own assignment stays for that Store). Listing offers
   the menu's never-decided items at the Store it is listed from; at another Store its manager
   shows them under Item availability.

   **Its prices.** On the new Store's Prices page, open the Brand's published price book and
   choose "Use at this Store". At a Brand with several Stores this makes that Brand book the one
   every Store uses, each keeping its own Store prices. It is greyed out while an item on the
   Store's menu has no price in that book (the page lists them). Guests then see the Brand's
   dishes at the Brand prices, and every later Brand listing reaches both Stores. Each Store's
   manager changes that Store's own prices, sold out and hidden items under Item availability (a
   price change confirms the old and the new price and is recorded with who made it). Offline,
   nothing changes: the Store keeps charging the price shown, and the manager confirms again once
   back online.

7. **Its day-end settlement** starts by itself on the Store's own first business day, once that
   day has closed; nothing has to be recorded. Optional: the same command with
   `settlement /app/.local/pilot-v15/stores/demo-2 --database bop_rms_pilot_v15
--migration-env .local/migrate-v14/migrate-v15.env` records that first day (rerun-safe:
   `AlreadyRecorded`); a record that starts later never shortens what is compared.
8. **Renewal:** after renewing the installation itself (next section), renew the TEST Store with
   the same `--until`: `renew /app/.local/pilot-v15/stores/demo-2 --database bop_rms_pilot_v15
--migration-env .local/migrate-v14/migrate-v15.env --until <the same instant> --reason "…"
--approved-by "Owner" --approval "<the approval wording>"` (dry run first with `--dry-run`).
   It moves the Store's synthetic launch gate and its own tax evidence (a new synthetic tax
   version, both audited) and its files' common expiry: the task queue, the entries of its staff
   file (`internal-test-merchant.json`) that end then (any later end is kept and listed), and
   the profile last; the Store's staff and roles in the database have no end. The files are
   checked first: the Store must be served by `stores.json`, and each staff entry must be DEMO
   staff on the installation's staff file or, at a TEST merchant's Store, its single Owner
   `owner-<name>` (also on the installation's staff file); anyone else refuses
   (`identity-not-synthetic`). The dry run prints the gate and tax status plus `rosterChanges`
   and `retainedRosterEntries`.
   **A TEST merchant's Store** (opened with `merchant`, its own Tenant and Brand) renews the same
   way since v15 2026-11-06. The database half first proves, as the services' role, that its
   Brand and Store are both named "… not production", that the Store was opened from nothing,
   and that the merchant opening's own audit records (`BRAND_CREATED`, `STORE_OPENED`, reason
   `MERCHANT_OPENED`, written through the tooling's `DEPLOYMENT` channel, never the Stores page)
   name both under one operation, and that its staff file's `owner-<name>` is the Owner that
   opening placed (its opener, an Active member whose relationship evidence is the opening,
   assigned to the Store). Otherwise it refuses with `merchant-not-labelled-test`,
   `merchant-not-opened-by-test-tooling` or `merchant-owner-not-placed-by-opening`; a Store
   directory that `stores.json` does not serve refuses with `store-not-served`. The files are
   read owner-only and in their exact written form, as the installation's renewal reads its own.
   A dry run reports the gate and the tax as `DryRun`. The read check verifies the Store's
   staff pauses and resumes of online ordering against their audit, as the services do; a
   refusal names its cause (`store-operating-status-unreadable`, `live-gate-not-synthetic`,
   `live-gate-input-invalid`, `live-gate-changed-try-again`) instead of
   `database-check-failed`.

## Platform support staff

Support are not Store staff. They sign in on their own page, pick a Store and read it; every look is
listed for that Store's Owner under Store setup, Platform support, Support access log. They can
change settings only while the Owner allows it there, and never touch money, staff, roles or payment
accounts: they guide the Owner. If support can't be reached, the Owner can do everything alone.

TEST-ONLY person, until the formal sign-in exists (Cognito external gate):

```bash
node --import ./tooling/environment/register-workspace-typescript.mjs \
  tooling/environment/pilot-internal-test-support.mjs add /app/.local/pilot-v15 \
  --database bop_rms_pilot_v15 --migration-env .local/migrate-v14/migrate-v15.env \
  --name "TEST Support Sam" --reason "Internal test"
```

They then sign in at `/internal-test/support`. `end --actor <reference> --reason <why>` ends their
access at once. The wording in the service agreement is an Owner fact and an external gate: the
product shows a line labelled TEST ONLY.

## Exporting and retiring one merchant (WP-2423 item 13 ②)

Decision: [DEC-MERCHANT-DATA-EXPORT-RETIRE](../spec/design/merchant-data-export-retire.md)
(coordinator decision, Owner may overrule). BOP's operator runs these on the host with the
migration credentials, like a backup or a restore. Nothing here deletes an order, payment, refund,
settlement, receipt or audit record.

**What is normal:** `export` prints `"status": "Exported"`, the archive and manifest paths and the
manifest's SHA-256; `retire` without `--apply` prints `"status": "Planned"` and the counts it would
change; with `--apply` it prints `"status": "Retired"`; run again it prints `"AlreadyRetired"`. A
refusal starts `PILOT_MERCHANT_DATA_REFUSED (<reason>)` with what to do first (exit 2); an outage
starts `PILOT_MERCHANT_DATA_UNAVAILABLE` (exit 1) and nothing was changed. A wrong configuration
is a refusal, `PILOT_MERCHANT_DATA_REFUSED (config-invalid)`, naming the `ops.json` field; only a
`(database-error <code>)` line points to the database log.

On v15 the database and the runtime directory are reachable only inside the pilot container, so
run every command below from the main checkout as written, with `PILOT_OFFSITE_DIR` set (compose
refuses without it). Give the runtime as the relative path `.local/pilot-v15`, not
`/app/.local/pilot-v15`: the off-site key settings in `ops.json` need `.local/<name>`, and an
absolute path is refused as `config-invalid` (`backup.directory`). Paths are as the container sees
them: `.local/merchant-exports` is `.local/pilot-runtime/merchant-exports` on the host.

### Export (whenever the merchant asks, and always before retiring)

```bash
PILOT_UID=$(id -u) PILOT_GID=$(id -g) PILOT_RUNTIME_DIRECTORY=.local/pilot-v15 PILOT_OFFSITE_DIR=$HOME/bop-rms-pilot-offsite \
  docker compose -f compose.pilot.yaml run --rm --no-deps -T -e NODE_ENV=development pilot \
  node --import ./tooling/environment/register-workspace-typescript.mjs \
  tooling/environment/pilot-merchant-data.mjs export .local/pilot-v15 --store stores/<name> \
  --database bop_rms_pilot_v15 --migration-env .local/migrate-v14/migrate-v15.env \
  --operator "<who>" --reason "<why>" --out .local/merchant-exports
```

The merchant is the one in `stores/<name>`'s own runtime record (the installation's own merchant is
refused). It writes `<code>-<time>.merchant-export.tar.enc` (encrypted with the off-site backup key,
same format as the backups) and `<code>-<time>.merchant-export.manifest.json` (counts and SHA-256
per table, no personal data), and records `MERCHANT_DATA_EXPORTED` in the merchant's audit. The
archive holds one JSON Lines file per table, `manifest.json` and a Chinese/English `README.txt`. To
hand it over, decrypt it:

```bash
PILOT_UID=$(id -u) PILOT_GID=$(id -g) PILOT_RUNTIME_DIRECTORY=.local/pilot-v15 PILOT_OFFSITE_DIR=$HOME/bop-rms-pilot-offsite \
  docker compose -f compose.pilot.yaml run --rm --no-deps -T -e NODE_ENV=development pilot \
  node tooling/environment/pilot-ops.mjs decrypt-backup .local/pilot-v15 \
  .local/merchant-exports/<name>.merchant-export.tar.enc .local/merchant-exports/<name>.merchant-export.tar
```

and deliver the `.tar` through the channel agreed with the merchant (external gate: the channel and
the merchant's receipt). Keep the manifest: retiring needs it.

### Retire (the merchant leaves BOP)

1. Pause the merchant's new guests on the platform support page and tell the merchant: staff finish
   the open orders, hand over or close every pickup, settle every refund, and do the day end. Wait at
   least 24 hours.
2. Export (above), after the pause started: an export made before it lacks the orders, refunds and
   day end done during the pause and is refused.
3. Dry run, and read the counts:

   ```bash
   PILOT_UID=$(id -u) PILOT_GID=$(id -g) PILOT_RUNTIME_DIRECTORY=.local/pilot-v15 PILOT_OFFSITE_DIR=$HOME/bop-rms-pilot-offsite \
     docker compose -f compose.pilot.yaml run --rm --no-deps -T -e NODE_ENV=development pilot \
     node --import ./tooling/environment/register-workspace-typescript.mjs \
     tooling/environment/pilot-merchant-data.mjs retire .local/pilot-v15 --store stores/<name> \
     --database bop_rms_pilot_v15 --migration-env .local/migrate-v14/migrate-v15.env \
     --operator "<who>" --reason "<why>" \
     --export-manifest .local/merchant-exports/<name>.merchant-export.manifest.json
   ```

4. Retire for real:

   ```bash
   PILOT_UID=$(id -u) PILOT_GID=$(id -g) PILOT_RUNTIME_DIRECTORY=.local/pilot-v15 PILOT_OFFSITE_DIR=$HOME/bop-rms-pilot-offsite \
     docker compose -f compose.pilot.yaml run --rm --no-deps -T -e NODE_ENV=development pilot \
     node --import ./tooling/environment/register-workspace-typescript.mjs \
     tooling/environment/pilot-merchant-data.mjs retire .local/pilot-v15 --store stores/<name> \
     --database bop_rms_pilot_v15 --migration-env .local/migrate-v14/migrate-v15.env \
     --operator "<who>" --reason "<why>" \
     --export-manifest .local/merchant-exports/<name>.merchant-export.manifest.json \
     --apply --confirm <BRAND CODE>
   ```

Refusals: `not-paused`, `paused-too-recently` (says when), `open-tables` (which Store, how many),
`open-orders` (which Store, how many: a pickup accepted and not handed over, cancelled or closed as
not collected, or a paid round staff never accepted), `refunds-in-progress` (which Store, how many: a
refund request no one approved or declined, a card of a split refund not sent yet, one the payment
provider has not answered yet, a refund Payment owes for a cancelled or unfulfillable paid order
that is not confirmed yet, or a round staff cancelled that was paid on the card machine or in cash
and whose refund staff have not recorded; not covered: the card-machine or cash refund owed when
staff cancel only some dishes, or when a card-machine order could not be made),
`export-missing`, `export-mismatch` (use the manifest that export wrote, unchanged),
`export-stale` (that export was made before this pause; export again),
`confirm-mismatch` (says the code), `installation-merchant`, `database-mismatch`; for export also
`config-invalid` (names the `ops.json` field), `offsite-key-missing` and `offsite-key-invalid`.

In one transaction it removes the guests' pickup contacts and receipt emails (evidence
`MERCHANT_RETIRED`), lets every member leave (phone, member sessions and codes deleted, balance
forfeited on the ledger), ends active guest visits, ends every membership and Store place, replaces
staff names with “已删除的员工” (with evidence), clears PINs, revokes tablets and pending
invitations, ends the Stores' tablet sign-ins and the sign-ins staff hold on their own phones or
computers when bound to this merchant (a sign-in bound to another merchant the person also works for
stays; [DEC-MERCHANT-RETIRE-ACCESS](../spec/design/merchant-retire-access.md)), archives every Store
and the Brand (terminal), and
records `MERCHANT_RETIRED` with the counts and the retention date. Orders, payments, refunds,
settlements, receipts, tax, menu, Store records and audit stay until 31 December of the seventh year
after (printed as `retentionUntil`); `export` still reads them, for example for a CRA review.

5. Afterwards: add each of the merchant's Stores to `"retired"` in `stores.json`, keeping them in
   `"stores"` where they are, as in [Retire a Store](#opening-or-retiring-a-store-while-running) (never
   remove the entry: running services refuse that as `restart-required`; leave the directory, backups
   keep covering it). Check each service's log for `PILOT_STORES_RELOAD_ACCEPTED` and
   `PILOT_STORE_STOPPED`. Tell the merchant it is done, and remind them to close their Stripe account themselves;
   refunds or disputes after this are handled in the payment provider's own dashboard, cash ones
   on paper.

If the database or host fails during `retire`, nothing was committed: run it again (dry run first).

## Members and points (WP-2423 DEC-MEMBER-POINTS)

Off until the Owner turns on `Points for guests` in Store features. Rules, members (last four digits
of a phone only) and the issued, used and outstanding report are under `Customers` → `Points`.

**At the table.** Points never hold up ordering or paying. If a guest's code doesn't arrive, the
points system is down or their phone has no signal: take payment as usual and tell them they can
add the order's points from the receipt on the same phone until the time shown there (at most about
24 hours after the visit started). After that, those points can't be added; there is no way for staff
to add them. A guest who used points sees the lower bill; it shows on the staff bill as a reduction
on the dishes. A guest can't undo it. If the table leaves without paying and is written off, the
points go back by themselves within about five minutes.

**Refunds.** Refund as usual. Within about five minutes the same share of the points earned on that
payment is taken back and the same share of points spent on the bill returned. Points already spent
become points owed: new points pay them off first; nobody is asked to pay.

**Split bills.** Points can only be used before the bill is split. To use them after, put it back on
one bill first. Each paid part earns once, for whoever adds it first.

**Text messages.** A Pilot Store uses the SMS channel in `notification.json`; with none configured,
guests are told codes can't be sent and points don't expire. InternalTest writes the newest message
for a number to `<installation>/member-messages-test-only/<last four digits>.json` (0600), whichever
Store sent it, read with
`docker exec`; it refuses to run in a production configuration. The file holds a code: don't copy it
into a ticket or a log.

**Limits.** Per phone 5 codes an hour and 10 a day; per address 30 an hour (a restaurant's guests may
share one) and 60 code checks an hour; a code lasts 10 minutes and ends after 5 wrong tries. At a limit
the guest is told how long to wait.

**Expiry.** After 18 months with no earning or using at any of the Brand's Stores. A text goes 30 days
before, and points only expire once that text is at least 30 days old, so a failed text delays expiry.
It stops while points are off at every Store of the Brand.

**Leaving.** A guest leaves from their member page, at any Store, whatever its switch. Their phone
number is deleted at once. The ledger keeps an anonymous account so the report still adds up. Staff
have no way to see or recover a whole phone number. A guest who asks staff to remove them without their
phone: _Owner input needed; there is no staff path in this version, because staff can't identify them
by more than four digits._

## Opening or retiring a Store while running

Batch 79, [DEC-STORE-HOT-RELOAD](../spec/design/store-hot-reload.md) (coordinator decision, Owner
may overrule). The API entry, the HTTPS entry, the shared Store workers (`store-workers`) and the
supervisor read `stores.json` every 5 seconds. No restart and no update window is needed to open
or retire a Store; the other Stores are never restarted.

**What normal looks like.** Each of those services' logs has, once per change,
`PILOT_STORES_RELOAD_ACCEPTED` with the served Stores and the retired ones, then
`PILOT_STORE_STARTED` (or `PILOT_STORE_STOPPED`) with `stores/<name>`. The supervisor (log and
`supervisor.health.json`) lists `stores/<name>:<service>` as `starting`, then `running`, within a
minute. The operations monitor gives the Store its own board on its next cycle. The first Store
beyond the installation's own also has the supervisor start `store-workers`.

**Open a Store:** write its directory and list it (the directory command of
[Opening a TEST merchant](#opening-a-test-merchant-on-the-internal-test-installation) or
[a TEST second Store](#opening-a-test-second-store-on-the-internal-test-installation) does both,
directory first). A Store is only ever added at the end of `"stores"`. Edit the file only by writing
a copy and renaming it over the old one, never in place:

```bash
cp .local/pilot-runtime/pilot-v15/stores.json .local/pilot-runtime/pilot-v15/stores.json.next
```

Edit `stores.json.next`, then:

```bash
mv .local/pilot-runtime/pilot-v15/stores.json.next .local/pilot-runtime/pilot-v15/stores.json
```

**Retire a Store** (it stops being served; nothing of it is deleted): first pause the merchant or
close the Store in the product so no new guest arrives, let its open tables and orders finish, then
add it to `"retired"`, keeping it in `"stores"` where it is:

```json
{ "schemaVersion": 1, "stores": ["stores/demo-2", "stores/tea"], "retired": ["stores/demo-2"] }
```

Its API, staff side and workers stop; requests already on their way get 60 seconds. Its table and
pickup codes then answer as a Store not served here (`CUSTOMER_STORE_NOT_FOUND`), never another
merchant. Its staff are told the Store is not served here and sign in again to another Store they
work at. Its directory, orders, payments, refunds, settlements, tax and audit records stay as they
are for the retention period; exporting or deleting a merchant's personal data is a separate step.
Taking it out of `"retired"` serves it again in the same place.

**What waits for a restart:** removing an entry from `"stores"` or changing the order (the Stores
after it would change port). Running services refuse that file and keep what they run; at the next
planned update window the restart reads it as usual. Connection pools also keep the size they had at
start: a Store opened while running shares them, within the role's limit, until that restart.

| Log line or supervisor entry                                                                                            | What it means                                                                                                                                   | What to do                                                                                                           |
| ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `PILOT_STORES_RELOAD_REFUSED` `file-invalid`; supervisor `stores.json` `attention_required` (root board only)           | The file is not valid as a whole (half written, not JSON, unknown key, a name not `stores/<name>`). Every running Store keeps running as before | Fix the file (copy and rename as above); it is taken on the next read and the entry clears                           |
| `PILOT_STORES_RELOAD_REFUSED` `file-unreadable`                                                                         | The file cannot be read (permissions, owner)                                                                                                    | Give it back mode `0600` and the services' owner                                                                     |
| `PILOT_STORES_RELOAD_REFUSED` `restart-required`                                                                        | An entry was removed or moved                                                                                                                   | Put the entry back and use `"retired"`, or leave it for the next planned update window                               |
| `PILOT_HTTPS_STORE_UNAVAILABLE`, `PILOT_CUSTOMER_STORE_UNAVAILABLE`, `PILOT_API_STORE_UNAVAILABLE` with `stores/<name>` | That Store could not start (its code says why); it is tried again every minute                                                                  | Fix its directory or configuration; it starts by itself                                                              |
| `PILOT_CONNECTION_BUDGET_EXCEEDED`; supervisor `stores/<name>` `attention_required`                                     | It does not fit the api role's connections and is not started                                                                                   | See [When the budget is exceeded](#restart-time-database-connections-and-memory-per-store); raise the limit, restart |

## Restart time, database connections and memory per Store

Each Store runs seven processes (API and HTTPS entries, five workers) in the pilot container. What
staff and guests see during a restart stays the "We're updating" page.

**How long a restart takes.** Build before 2026-11-02: 2 Stores 37-51 s, 3 Stores about 4 minutes.
Every process transpiled about 1430 files at start (5 s and 420 MB alone), so 17 at once needed
more memory than the VM has. The image now holds those results: one process loads its code in 1-2 s
at about 255 MB, and 17 together in 6 s within 4 GB. Measured on v15 with 3 Stores (2026-11-01,
one restart with the VM otherwise quiet): the pages answered 9 s after the container started, all
17 processes ran after 15 s, and the window took 17 s. The pages can answer a few seconds before
the last worker is up.

**Measure a restart** (read-only; start it before the window, from the host):

```bash
sh tooling/environment/pilot-restart-measure.sh /tmp/restart.tsv 420 https://<customer host>
```

Its printed summary covers every sample, including the old processes before the restart. For the
new processes' peaks, keep only the lines from the container's start time on.

It prints peak connections per role, each process's peak memory, CPU and connections, the worst
memory stall and what `/` answered each second. A 503 after the services report ready is a defect.

**Connections.** Pools are sized at start from the Stores in `stores.json` and the api role's real
limit, within `max_connections` less 20 for the other roles and less 10 for operator commands:

| Stores | Needed by the api role | API entry pool | HTTPS entry pool | Business worker | Other worker |
| ------ | ---------------------- | -------------- | ---------------- | --------------- | ------------ |
| 1      | 33                     | 7              | 5                | 3               | 2            |
| 2      | 56                     | 14             | 10               | 3               | 2            |
| 3      | 79                     | 21             | 15               | 3               | 2            |
| 4      | 74                     | 12             | 12               | 2               | 2            |

Each entry serves every Store from one process and one pool, so a burst at one Store can use all of
it. A request waits up to 5 s for a connection in an entry (2 s in a worker), the same as a statement's
own limit, so a stuck database still fails within seconds.

**When the budget is exceeded** a Store that doesn't fit is not started and its pages aren't served.
The Stores before it in `stores.json` keep running. The logs name it:
`PILOT_CONNECTION_BUDGET_EXCEEDED` with `store` and `roleLimit`, and the supervisor reports
`stores/<name>` as `attention_required`. To admit it, raise the limit and restart:
`ALTER ROLE <api role> CONNECTION LIMIT <n>;` with `<n>` from the table, and raise `max_connections`
first if `<n>` is above `max_connections` less 20. New installations render 80.

**Sizing the VM.** Measured on v15 with 3 Stores before the change: 3.5 GB once settled (about
200 MB a process), 8.4 GB if every process reached its own start-up peak, on a 7.75 GB VM whose
swap was 94 % used. After the change, same Stores: 3.6 GB settled, 4.5 GB if every process reached
its peak (2.9 GB still free at the lowest). Allow 1.5 GB per Store settled, plus 1 GB for PostgreSQL, operations and the
front, and keep at least 2 GB free for image builds and restarts. Anything else on the VM (test
databases, a build) counts: run `tooling/environment` checks with `--maxWorkers=3` beside it.

## Renewing the internal test installation

**InternalTest only, Owner-approved action.** The internal test installation is valid for a fixed
window (v15: until `2026-10-20T02:26:31.598Z`). After it, staff lose every permission (their DEMO
memberships end), the launch gate and the DEMO tax evidence lapse, so the Store cannot take
orders, and the DEMO tables and customer quote stop working. Renewal moves that window forward by
at most 30 days at a time and needs the Owner's explicit approval; record the Owner's own words
with `--approval`. Run it **before** the old expiry: the business worker's Pickup capacity
schedule stops once `binding.validUntil` has passed. Never use it for a Pilot or real Store: it
refuses any file that is not `InternalTest`, carries another database, lacks the DEMO/synthetic
labels, names a real-looking (non-fixture) Store or staff identity, or declares a
non-`SYNTHETIC_*` launch gate requirement, and any database row with the same expiry that is
not labelled synthetic.

What it renews, database first (one transaction, through each owning domain, each change in the
platform audit with the approval wording; it commits only when the product read paths accept the
renewed facts one hour after the old expiry, checked as the services' api role):

- Membership: the DEMO staff memberships and Store assignments (fixture identities only), version
  +1, only `effective_until`.
- Permission: the DEMO roles (`synthetic_…`, `internal_pilot_…`), their assignments and grants,
  version +1, only `effective_until`; the Brand permission policy version advances once. Real
  roles (no end) are untouched.
- Publishing: a new version of the `SYNTHETIC-…` launch gate (append-only), identical except the
  `SYNTHETIC_STORE_READY` requirement's `valid_until`.
- Pricing: a new Published version of the `DEMO_…` tax configuration (append-only), identical
  rules, rates and evidence references; only the registration and professional evidence
  `valid_until` move. Its identity and digest come from the internal pricing policy. If the
  database lacks the Brand tax reference projection for that configuration (v15 does), the
  renewal restores exactly the rows the tax triggers would have written.

The database changes run as a dedicated NOLOGIN NOBYPASSRLS role
`<database>_internal_test_renewal` that the command creates (or re-restricts) with only the
privileges listed in `tooling/environment/pilot-internal-test-renew-database.mjs`.

Then the files (validity only): `internal-test-profile.json` `binding.validUntil` and
`taxConfigurationVersion` (the renewed tax version), the `actors[].validUntil` in
`internal-test-merchant.json` of the DEMO staff and of each TEST merchant's Owner
(`owner-<name>`), `validUntil` in each `internal-test-dining-table*.json`, and
`effectiveUntil` plus `exceptionTaskPolicy.effectiveUntil` in `internal-test-task-queue.json`.
Every value must equal the profile's current expiry (or already equal `--until` after an
interrupted run); nothing else in any file changes. Historical copies (`*.v1-backup.json`,
`*.before-*.json`) stay untouched.

Besides the DEMO fixtures, the staff file may name only the TEST people the InternalTest tooling
added; anyone else refuses everything (`identity-not-synthetic`). A TEST merchant's Owner
(`owner-<name>`, added by `directory --merchant`) is accepted only when `stores.json` serves
`stores/<name>/`, that owner-only directory is an InternalTest Store of the same database with
its own tenant and Brand and exactly this Owner on its staff file, and in the database the same
proof as the Store's own renewal holds (step 8 of opening a TEST Store); its refusals are
`test-owner-merchant-not-labelled-test`, `test-owner-merchant-not-opened-by-test-tooling` and
`test-owner-merchant-owner-not-placed-by-opening`.
Their membership, Store assignment and role assignments have no end (opening a merchant writes
none); the dry run lists them, and one ending at the installation's expiry refuses
(`test-owner-validity-shares-expiry`). TEST platform support staff (`support-<n>`) must be named
"TEST …" with the same end as in the file; they keep their own end and are listed as kept. The
Store directories under `stores/` are not touched: step 5 renews them.

It deliberately leaves alone: the Pickup capacity slots (the business worker's
`pickupCapacitySchedule` loop creates them after deploy; it needs the api INSERT grants on
`rms_fulfillment.capacity_slot` and `capacity_slot_configuration`) and the superseded
`InternalTestBatchCancellation` workflow (the released `UnpaidDineInBatchCancellation` workflow
has no end).

Because the running services still hold the old profile, their quotes refuse the renewed tax
version until they restart: run the renewal inside a planned update window.

1. Get the Owner's approval for the new end date and the reason, in writing (2026-10-18:
   "批准，续到 11 月 14 日（推荐）").
2. Preview, from the repository root on the host, in a one-off pilot container (the way the
   pilot runs: as the runtime owner's uid, with the runtime and migration environment paths the
   container sees under `/app/.local`; the host paths do not work because the environment
   file's password path is relative to the container's `/app`). The dry run performs the
   database part in a transaction and rolls it back, so it shows exactly what would change and
   the before/after checks; nothing is written:

   ```bash
   PILOT_UID=$(id -u) PILOT_GID=$(id -g) PILOT_RUNTIME_DIRECTORY=.local/pilot-v15 \
     PILOT_OFFSITE_DIR=$HOME/bop-rms-pilot-offsite \
     docker compose -f compose.pilot.yaml run --rm --no-deps -T -e NODE_ENV=development pilot \
     node --import ./tooling/environment/register-workspace-typescript.mjs \
     tooling/environment/pilot-internal-test-renew.mjs \
     /app/.local/pilot-v15 --database bop_rms_pilot_v15 \
     --migration-env .local/migrate-v14/migrate-v15.env \
     --until 2026-11-14T02:26:31.598Z \
     --reason "Continue internal testing until 14 November" --approved-by "Owner" \
     --approval "批准，续到 11 月 14 日（推荐）" --dry-run
   ```

   The image must contain the renewal tooling of the deployed revision (an image built before
   the `uid:<n>` operator fallback stops with `unexpected-error ERR_SYSTEM_ERROR`). The
   container has no account name for the host uid, so the record names the operator `uid:<n>`.

   `--migration-env` is the migration environment file of the database (it must name
   `--database`). It lists each database change (row, old → new end, version), the checks one
   hour after the old expiry (before: no staff authority, launch gate and tax refused; after:
   the same staff authority as now, both accepted), then each file, field, old → new value and
   the before/after SHA-256. A refusal prints a fixed code, e.g.
   `PILOT_INTERNAL_TEST_RENEWAL_UNAVAILABLE (internal-test-permission-not-synthetic)`, and
   changes nothing.

3. Start the planned update window: `maintenance start` with `--reason "internal test renewal"`
   (see Planned updates).
4. Run the same command without `--dry-run`. The database part commits first; then it keeps the
   previous files (hard links) and a `renewal.json` record (operator account, approver, approval
   wording, reason, from → to, hashes, the database changes and checks) in a new owner-only
   `internal-test-renewal-<time>/` directory, replaces each file atomically (the profile last)
   and appends one line to `internal-test-renewal-log.jsonl`. If it stops part way, run the same
   command again; the database part reports `AlreadyRenewed` and the remaining files are
   finished.
5. **Every Store in `stores.json`, with the same `--until`, in the order listed (DEMO-Brand Stores
   and TEST merchants alike).** This command does not touch `stores/`, so skipping this clears the
   root's alert and leaves each Store, and its staff sign-in, to stop at the old end:
   `pilot-internal-test-store-open.mjs renew /app/.local/pilot-v15/stores/<name> …`
   ([step 8 of opening a TEST Store](#opening-a-test-second-store-on-the-internal-test-installation)).
   A Pilot installation: `pilot-installation-issue prepare-renewal` → `sign` → `apply` with that
   Store's `--directory` ([Renewing a Pilot installation](#renewing-a-pilot-installation-dec-pilot-installation));
   not yet done for a Store below `stores/`, because none has been issued.
6. `docker compose -f compose.pilot.yaml restart pilot`, wait until the pages load, then
   `maintenance end`. The services read the profile at start.
7. Reload open screens. The internal DEMO Pickup and table entries sign their codes from the
   profile at start, so they follow the new window after the restart; table codes issued from
   Table QR codes keep their own expiry and need no reprint.

To undo the files, copy them back from the `internal-test-renewal-<time>/` directory and
restart; the database changes are history (versions and audit) and are only moved forward by a
later renewal. The record and log line stay as history.

For a real Store none of this applies: staff validity changes through staff administration
(member and role screens), the launch gate through the Publishing review flow, and tax evidence
by publishing a new tax version through the tax publication flow with real registration and
professional review evidence.

## Daily backup and weekly restore drill (WP-2423)

`tooling/environment/pilot-backup.sh` needs only docker on the host and runs while all services
keep serving.

- `backup` takes one consistent online `pg_dump` (custom format) into a private directory (`0700`,
  files `0600`), writes `<file>.manifest.json` with its SHA-256 and the row count of every table
  counted from the dump itself, and keeps the newest `--keep` backups (default 14). With
  `--media <runtime>/media/product-images` it also writes `<file>.media.tar` with every product
  photo file published menus show, and records its SHA-256, file count and how many photos the
  dump references that the folder lacks (`mediaMissing`). A store without photos yet (no folder)
  gets an empty photo archive. Missing referenced photos do not stop the database backup; the
  drill fails with `media missing` instead.
- `drill` verifies the newest (or `--backup`) dump against its manifest, restores it into a new
  database `<db>_drill_<UTC time>` in the same server, requires every table's row count to equal the
  manifest, writes `drill-<UTC time>.json` and drops the drill database (`--keep-drill` keeps it).
  A tampered or incomplete dump stops before any database is created. When the manifest names a
  photo archive, the drill also checks its SHA-256, extracts it into a scratch folder, requires each
  file's SHA-256 to equal its name, the count to match and every photo the dump references to be
  present (`media checksum mismatch`, `media differs`, `media missing`).

```bash
tooling/environment/pilot-backup.sh backup --container <postgres container> --port <port> --database <db> --user <migration role> --password-file <private password file> --dir <private backup dir>
```

```bash
tooling/environment/pilot-backup.sh drill --container <postgres container> --port <port> --database <db> --user <migration role> --password-file <private password file> --dir <private backup dir>
```

Since WP-2423 Q13 the `ops` service schedules `backup` and a restore check (`drill`) daily and
alerts on failure; see "Alerts and scheduled backups (WP-2423 Q13)" below. The commands above remain
for a manual run. The local copy has the same
trust boundary as the database volume; copying backups off the host (required for P4) must use
storage that encrypts at rest with a managed key, and the off-host target is an external P4 input.
The command prints only the file name and table/row/byte counts, never credentials or row contents.

First local run (v15, 2026-10-09): backup 532 tables / 525,651 rows / 37.8 MB in 8 s with services
serving; drill restored it in 49 s and every table matched; a byte-flipped copy was refused with
`checksum mismatch` before any database was created.

## Hosting: customer domain, certificate and managed secrets (WP-2423)

Decision: [pilot hosting integrations](../spec/design/pilot-hosting-integrations.md)
(DEC-PILOT-SECRETS, DEC-PILOT-OFFSITE-S3, DEC-PILOT-MAINTENANCE-PAGE). Everything the hosting
provides is named in `<runtime>/hosting.json` (0600, pilot operator, no secret values). Without the
file the installation is the local internal test entry, exactly as v15 runs today; InternalTest may
not name a public domain or a secrets folder (its DEMO staff login and simulated payments never go
on the internet).

```json
{
  "schemaVersion": 1,
  "environment": "Pilot",
  "customerOrigin": "https://order.<store domain>",
  "secretsDirectory": "/run/secrets/bop-rms",
  "tls": {
    "mode": "front",
    "certificateFile": "/run/tls/fullchain.pem",
    "keyFile": "/run/tls/privkey.pem"
  }
}
```

- `clientAddress` (optional, `"connection"`): set it only when a connection's peer at `front` really
  is the guest, so no port forward or load balancer hides them. `front` then tells the entry each
  guest's address, and scans are limited to 120 per address per Store per 10 minutes as well as 300
  per Store. Without it (v15 today: Docker's port forward shows every guest as one address) only the
  Store's 300 applies. A guest cannot state their own address: the entry replaces the header. A load
  balancer in front of `front` is not supported yet: it needs PROXY protocol from that balancer.
- `customerOrigin`: the address printed on table QR codes and the only Origin/Host the pages and
  API accept. **Changing it means Replace and print for every table code.**
- `secretsDirectory`: the managed secret files; the list, rotation and QR key switch are in
  [key and secret rotation](key-secret-rotation.md#pilot-secret-files-wp-2423-dec-pilot-secrets).
- `tls.mode`: `front` when the hosting gives certificate files (the `front` service presents them
  and reloads renewed files within a minute); `proxy` when a TLS-terminating load balancer or reverse
  proxy in front of port 4443 holds the certificate (it may present the local certificate to that
  proxy).

Mount the hosting's folders read-only with a compose override next to `compose.pilot.yaml`
(`docker compose -f compose.pilot.yaml -f compose.pilot.hosting.yaml …`), for example:

```yaml
services:
  pilot:
    environment: { NODE_ENV: production, BOP_PILOT_ENVIRONMENT: Pilot }
    volumes: ["/etc/bop-rms/secrets:/run/secrets/bop-rms:ro"]
  ops:
    environment: { NODE_ENV: production, BOP_PILOT_ENVIRONMENT: Pilot }
  front:
    environment: { NODE_ENV: production, BOP_PILOT_ENVIRONMENT: Pilot }
    volumes: ["/etc/bop-rms/tls:/run/tls:ro"]
  postgres:
    ports: ["0.0.0.0:443:14443"]
```

Before starting: `node tooling/environment/pilot-secrets.mjs check <runtime>` must print
`PILOT_SECRETS_COMPLETE`. A Pilot start checks the secrets and the certificate first: the supervisor
prints one `PILOT_NOT_READY Secrets: …` / `PILOT_NOT_READY Tls: <reason>` line per problem (file
names and fixed reasons only) and refuses. `Tls` is met only with a public name and a certificate
that phones trust for it (`certificate-not-trusted`, `certificate-wrong-host`, `certificate-expired`,
`certificate-key-mismatch`, `certificate-unreadable`, `proxy-unreachable`, `customer-origin-not-public`
name what to fix). Payment provider, staff login (Cognito) and reviewed currency/tax configuration
remain separate gaps.

The monitor's probes follow `customerOrigin` (Host and, with `front`, the public trust store for
that name) and its certificate-expiry alert reads the hosted certificate. The internal test
certificate expires **2026-11-14T05:15:40Z**; renew it (with the internal test installation, Owner
approval) before then while the store still runs InternalTest.

## Switching a Store to Pilot (DEC-PILOT-RUNTIME-ENVIRONMENT)

Decisions: [Pilot runtime environment](../spec/design/pilot-runtime-environment.md) and
[Pilot installation](../spec/design/pilot-installation.md) (DEC-PILOT-INSTALLATION). A Pilot Store is
a **new installation**: its own database and runtime directory with the real Store's facts. Never
relabel, copy or edit an InternalTest runtime directory (v15) into a Pilot one: every file there is
TEST data, and the installer refuses a directory holding any InternalTest-only file. v15 keeps running
InternalTest unchanged.

**Still blocked:** the start check refuses with `PILOT_CAPABILITY_MISSING:PricingCurrencyMetadata`
until the Store's reviewed currency and tax configuration exists (P5, external). Everything below can
be done before that; the Store cannot take orders until it is resolved.

Every repository command runs from the repository root of the deployed revision, with the pinned Node
and `node --import ./tooling/environment/register-workspace-typescript.mjs` (written `node --import …`
below), as the pilot operator account. Installation commands run as a Pilot process:
`NODE_ENV=production BOP_PILOT_ENVIRONMENT=Pilot`. `<runtime>` is the absolute runtime directory
(`0700`, owned by the pilot operator); `<migration env>` is the database's migration authority file
(inside the repository, password file under `.local`, the role may create roles); `<target>` is
`<environment>:<database>` from that file. Two Platform people are involved: the **operator** runs
the tools, an independent **approver** signs; neither is the Store's Owner. Record each step's printed
result (references, digests, statuses; never secrets) in WP-2423.

### 1. Accounts (Owner, external)

Before anything is installed the Owner has: the Stripe account in live mode (PILOT-PAY-01/02), the AWS
account for Cognito, SES/SNS and the S3 off-site target, the hosting (host, public customer domain,
certificate), and the real Store facts (legal name, address, tax registration). Each has its own
runbook: [Stripe](./pilot-stripe-switch.md), [Cognito](./cognito-store-staff.md),
[notifications](./notification-deliverability.md), [hosting](#hosting-customer-domain-certificate-and-managed-secrets-wp-2423).

### 2. Managed secrets

`node tooling/environment/pilot-secrets.mjs generate <new private folder>` creates every managed value
(including `order-recovery-pepper-v1` and `order-recovery-abuse-key` for one-time order links) and a
table QR key; upload each file to the hosting's secret store
([key and secret rotation](key-secret-rotation.md#pilot-secret-files-wp-2423-dec-pilot-secrets)) and add
the Cognito client secret as `cognito-client-secret`. Delete the local folder.

### 3. Hosting

Create `<runtime>` (`mkdir -m 0700`), write `hosting.json` and the compose override as in
[Hosting](#hosting-customer-domain-certificate-and-managed-secrets-wp-2423), then
`node tooling/environment/pilot-secrets.mjs check <runtime>` must print `PILOT_SECRETS_COMPLETE`. Issue
the local entry certificate the `front` service re-encrypts to (after step 5, it reads the profile):
`node --import … tooling/environment/pilot-provision-tls.mjs issue <runtime> <database>`; it is valid for
30 days, renew it with `renew` in a planned update window.

### 4. Database

1. Start the Pilot database (its own volume and port; never the InternalTest one).
2. Migrations: `pnpm db:migrate -- apply --env-file <migration env> --confirm-target <target>`.
3. Permission catalog: `node --import … tooling/environment/permission-catalog-install.mjs --env-file <migration env> --confirm-target <target> --operator <operator> --approved-by <approver> --approval-evidence <uuid>`.
4. Brand and Store records: the governed Brand/Store opening (B2, external identity and approval).
5. Store roles: `store-role-provisioning.mjs` `keygen` (approver, once; publish the key with purpose
   `STORE_ROLE_PROVISIONING`), `prepare --templates owner,store-manager,area-manager,front-of-house,kitchen,inventory-manager …`,
   `sign`, `apply` (no Owner yet; the first Owner comes in step 7).
6. In the product, the Owner (with the Platform operator for the first sign-in, step 7) publishes
   Store setup with its approved go-live check, the menu, and the stock site **at least one full
   business day before step 5 of this procedure**: the first day-end settlement window is the last
   closed business day, so the installer refuses (`no-closed-business-day`) until one exists.

### 5. Installation files (`pilot-installation-issue`)

1. Approver, once: `node --import … tooling/environment/pilot-installation-issue.mjs keygen --private-key <approver key>`;
   publish the printed key in the trust file with purpose `PILOT_INSTALLATION` (same trust format as
   Store roles: `StoreRoleProvisioningTrustV1`).
2. Owner approves the validity window in writing (at most 92 days; the installation stops serving at
   its end). Operator prepares:

   ```bash
   NODE_ENV=production BOP_PILOT_ENVIRONMENT=Pilot node --import ./tooling/environment/register-workspace-typescript.mjs \
     tooling/environment/pilot-installation-issue.mjs prepare --env-file <migration env> --directory <runtime> \
     --environment <environment uuid> --operator <operator> --tenant <tenant> --brand <brand> --store <store> \
     --valid-until <ISO instant> --api-role <api role> --worker-role <worker role> --database-port <port> \
     --owner-approved-by "<Owner name>" --owner-approval "<Owner's words>" --reason "<why>" --out <plan.json>
   ```

   It reads the facts in a transaction it rolls back and prints the plan digest, the window and each
   file's SHA-256. A refusal prints `PILOT_INSTALLATION_ISSUE_UNAVAILABLE (<reason>)`, e.g.
   `store-roles-not-provisioned`, `store-configuration-not-published`, `launch-gate-synthetic`,
   `menu-ambiguous` (add `--menu <uuid>`), `stock-site-ambiguous` (add `--stock-site <uuid>`).

3. Approver reviews the plan file and signs: `sign --plan <plan.json> --private-key <approver key> --approved-by <approver> --approval-evidence <uuid> --key <key uuid> --valid-hours <1..72> --out <approval.json>`.
4. Operator dry run: `apply --env-file <migration env> --plan <plan.json> --approval <approval.json> --trust <trust.json>`
   prints `DryRun`, the roles it would create and the files; nothing is written.
5. Operator apply: the same command with `--confirm-target <target>`. It creates the services' database
   roles (`LOGIN NOSUPERUSER NOBYPASSRLS`; their passwords only in `<runtime>/api-password` and
   `worker-password`), applies the rendered pilot ACL, records the Platform audit, then writes every
   file (`0600`, the profile last), a `pilot-installation-install-<time>/record.json` and one line in
   `pilot-installation-log.jsonl`. Rerun the same command after an interruption; it reports
   `AlreadyApplied` once complete.

### 6. Workflows (`workflow-release-install`)

For each release, with a fresh operation reference from
`node --import … tooling/environment/workflow-release-install.mjs new-operation` (keep it to replay):

| `--workflow`                      | `--output`                                                |
| --------------------------------- | --------------------------------------------------------- |
| `OrderFulfillmentPickup`          | `<runtime>/internal-test-workflow-Pickup.json`            |
| `OrderFulfillmentDineIn`          | `<runtime>/internal-test-workflow-DineIn.json`            |
| `OrderFulfillmentAdditionalRound` | `<runtime>/internal-test-workflow-AdditionalRelease.json` |
| `UnpaidDineInBatchCancellation`   | `<runtime>/cancellation-workflow-draft-result.json`       |

```bash
node --import ./tooling/environment/register-workspace-typescript.mjs tooling/environment/workflow-release-install.mjs \
  --env-file <migration env> --confirm-target <target> --workflow <release> --runtime-environment Pilot \
  --tenant <tenant> --brand <brand> --store <store> --operator <operator> --approved-by <approver> \
  --approval-evidence <uuid> --operation <operation> --output <file>
```

A directory whose profile names another environment, database or Store is refused
(`WORKFLOW_RELEASE_PROFILE_MISMATCH`) before anything is released.

**What a rerun does.** A Brand holds one Workflow per purpose and order type, because the resolver
refuses two: that merchant's guests could not pay, and since history cannot be edited the only way
out would be a new Brand. So for a Brand installed by this tool, a rerun, a lost binding file and a
second Store of the same Brand all use the same command with a fresh operation. When the Brand
already has the Workflow the tool writes nothing to the database, uses no approval and writes the
binding file only if it is missing. Rerunning with the original `--operation` (after an
interruption) is checked the same way, at the time of the rerun: if the Brand now holds two
families, or its family was withdrawn, expired or moved past the version that operation released,
it refuses (`WORKFLOW_RELEASE_DUPLICATE_FAMILIES` or `WORKFLOW_RELEASE_ALREADY_INSTALLED_DIFFERENT`)
and writes nothing, not even a missing file.

**Stores from before this tool do not rerun order releases.** The internal test Brand (the first
Store, DEMO 2 and DEMO 3 on v15; **test-environment only**) runs on `InternalTestSubmissionInventory`
and `InternalTestAdditionalRelease`, which this tool does not release. A rerun would find nothing
under the release's purpose and start a new family, and at the next restart that Store's worker would
not start on Pickup and DineIn files naming different purposes (`INTERNAL_PAID_SCOPE_MISMATCH`). So
the tool refuses when an order binding in the directory names another purpose. Restore the lost file
instead: from the newest recovery snapshot (`<runtime>/recovery-*/installation/`; the nightly backup
held no runtime files before batch 71; since then `<dump>.runtime.tar.enc` holds them: decrypt it
with `decrypt-backup` and take the one file with `tar -xf <archive> <file>`), or copy the same file from another Store of that Brand and change only
`scope.storeReference` (the Workflow is Brand-wide, and this is what the directory command does),
mode `0600`, then restart as below. If all three order files of such a Store are gone the tool cannot
tell, so restore them the same way and do not rerun. Its cancellation file can be rerun as usual.

**Services read a binding file when they start and keep that copy.** When the tool prints
`"bindingFile":"Written"`, restart in a planned update window (`maintenance start`,
`up -d --force-recreate pilot ops`, wait for `/ready`, `maintenance end`). Until then a correct file on
disk, or an alert that cleared, proves nothing about what the running services use.

| Result                                         | Meaning and what to do                                                                                                                                                                                                                                      |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| status `Applied`                               | Installed for the first time.                                                                                                                                                                                                                               |
| status `AlreadyApplied`                        | The same `--operation` again: an exact replay.                                                                                                                                                                                                              |
| status `AlreadyInstalled`                      | The Brand has it. The binding file is there now. Nothing else changed.                                                                                                                                                                                      |
| status `AlreadyInstalledOlderDefinition`       | The Brand has it, from an earlier version of the repository. The binding file names the version the Store really uses. Moving the Brand to the newer definition: "Changed Workflow definitions" below.                                                      |
| `WORKFLOW_RELEASE_OUTPUT_MISMATCH`             | `--output` is named for another release. Use the table above.                                                                                                                                                                                               |
| `WORKFLOW_RELEASE_BINDING_CONFLICT`            | The file already there names another release, version or Store. Nothing was written. Find out why, then move it aside, rerun and restart as above.                                                                                                          |
| `WORKFLOW_RELEASE_BINDING_UNREADABLE`          | The file already there cannot be read. Nothing was written. Move it aside, rerun and restart as above.                                                                                                                                                      |
| `WORKFLOW_RELEASE_STORE_ON_OTHER_PURPOSE`      | This Store runs on Workflows from before this tool. Nothing was written. Do not rerun order releases there: restore the file as above.                                                                                                                      |
| `WORKFLOW_RELEASE_ALREADY_INSTALLED_DIFFERENT` | The Brand's Workflow is withdrawn, expired, or one this Store cannot bind. See "Changed Workflow definitions" below.                                                                                                                                        |
| `WORKFLOW_RELEASE_DUPLICATE_FAMILIES`          | The Brand already holds two (only from before the 2026-11 guard). The resolver refuses it, the alert below shows. History cannot be edited: open the merchant under a new Brand.                                                                            |
| `WORKFLOW_DEFINITION_UNAVAILABLE <rule>`       | A Workflow rule refused, and the word names which. `Dependency <code>`: what it depended on failed. A SQL code means the database: rerun. `PUBLISHING_...`: the release behind the Brand's Workflow cannot be read or is no longer current: a person looks. |

#### Changed Workflow definitions (`workflow-definition-upgrade`)

A release that changes a transition in `platform-workflows.mjs` (pickup, dine-in, further rounds or
the cancellation of unpaid rounds) ships with this step, in the **same** planned update window as the
restart that brings in the new image ([DEC-WORKFLOW-DEFINITION-UPGRADE](../spec/design/workflow-definition-upgrade.md)).
Without it the Brand stays on its old version: the new cancellation worker accepts only the new
definition, and each Store keeps what its binding files name. It also re-publishes a family that was
withdrawn or has expired (`BrandVersionNotActive`). It writes nothing for a Brand already on the
repository's definitions, so running it for every Brand after such a release is safe.

What it does, per Brand: for each family whose definition differs, it writes the next version of the
**same** family through the Workflow owner and a new Publishing release that supersedes the current
one (approved by `--approved-by`, never the operator; history is only added to), then rewrites the
binding files of every Store of that Brand this installation serves (its own directory and each one in
`stores.json`). Orders are not tied to a version: once the services restart, paid, accepted and
in-kitchen orders and open tables carry on under the new definition. A database part that fails rolls
back whole.

1. Before the window, with a fresh operation (`node --import … tooling/environment/workflow-definition-upgrade.mjs new-operation`,
   keep it), print the plan; nothing is written:

   ```bash
   PILOT_UID=$(id -u) PILOT_GID=$(id -g) PILOT_RUNTIME_DIRECTORY=.local/pilot-v15 \
     docker compose -f compose.pilot.yaml run --rm --no-deps -T -e NODE_ENV=development pilot \
     node --import ./tooling/environment/register-workspace-typescript.mjs \
     tooling/environment/workflow-definition-upgrade.mjs plan /app/.local/pilot-v15 \
     --env-file <migration env> --confirm-target <environment>:<database> --tenant <tenant> \
     --brand <brand> --operator <operator> --approved-by <approver> --approval-evidence <uuid> \
     --operation <operation>
   ```

   It prints each family (`Upgraded` from → to version, `UpToDate`, `NotInstalled`) and each Store's
   files (`Rewrite`, `Unchanged`). Use the image of the **new** release (the definitions come from it).
   An operation is fresh for 15 minutes; take a new one if the window starts later.

2. Owner or manager: pause pickup and phone ordering for the Store(s) in `Hours & ordering` a few
   minutes before the window, and let the kitchen accept or close what is waiting. A pause does not reach
   seated tables: ask tables that pay before each round to pay or cancel what they sent.
3. Start the window (`maintenance start --reason "workflow upgrade"`), stop the pilot service
   (`docker compose -f compose.pilot.yaml stop pilot`; `front` shows the update page), run the same
   command with `apply` instead of `plan`, then `up -d --force-recreate pilot ops`, wait for `/ready`,
   `maintenance end`, and resume ordering. With the service stopped nobody is between the change and
   the restart; without stopping it, a paid pickup order in those minutes waits until the restart.
4. Check: each Store's Home shows no order-rules row 3 minutes after the restart, and one test order
   goes through.

`apply` prints `Applied`, each file `Rewritten`, `restartRequired` and the record directory
`workflow-upgrade-<time>/` (previous files as hard links, `record.json` with who approved, from → to
and before/after SHA-256); one line goes to `workflow-upgrade-log.jsonl`. Interrupted: run the same
command again; it reports `AlreadyApplied` and finishes the files. To put a Store's files back, copy
them from the record directory and restart: only if the database part did not commit, because a file
naming the old version is refused once the new one is in force.

| Refusal (nothing written)                                   | Meaning and what to do                                                                                                                                                                                                                                        |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `WORKFLOW_UPGRADE_ORDERS_IN_FLIGHT {"stores":[…]}`          | That many rounds were taken under the old rules in the last 48 hours and are not yet accepted, closed or cancelled; a guest who has not paid yet could not start payment after the change. Keep ordering paused, accept or close them in `Orders`, run again. |
| `WORKFLOW_UPGRADE_WOULD_STRAND_ORDERS {"release","steps"}`  | The new definition drops a step an order could be waiting on. A developer changes the release; this is never forced.                                                                                                                                          |
| `WORKFLOW_UPGRADE_BINDING_UNAVAILABLE`                      | The services could not bind the new order definition. A developer changes the release.                                                                                                                                                                        |
| `WORKFLOW_UPGRADE_NOT_IN_UPDATE_WINDOW`                     | `apply` only runs while `maintenance start` is in force (15 minutes at most).                                                                                                                                                                                 |
| `WORKFLOW_UPGRADE_OPERATION_NOT_FRESH`                      | Take a new operation and plan again.                                                                                                                                                                                                                          |
| `WORKFLOW_UPGRADE_STORE_ON_OTHER_PURPOSE`                   | A Store of this Brand runs on Workflows from before the release tool (the internal test Stores); its files are not moved.                                                                                                                                     |
| `WORKFLOW_UPGRADE_BINDING_CONFLICT` / `_BINDING_UNREADABLE` | A Store's file names another Store, database or family. A person looks, as for `WORKFLOW_RELEASE_BINDING_CONFLICT`.                                                                                                                                           |
| `WORKFLOW_UPGRADE_PROFILE_MISMATCH` / `_NO_STORE`           | A Store's profile names another database, or this installation serves no Store of the Brand.                                                                                                                                                                  |
| `WORKFLOW_UPGRADE_DUPLICATE_FAMILIES`                       | As `WORKFLOW_RELEASE_DUPLICATE_FAMILIES`: open the merchant under a new Brand.                                                                                                                                                                                |
| `WORKFLOW_DEFINITION_UNAVAILABLE <rule>`                    | The final check (each Store resolves and validates the new version) refused; nothing committed. A person looks.                                                                                                                                               |

**If the step is missed** (the restart happened without it, or it was refused and the window had to
end): the order-rules row appears ("may not reach the kitchen" for pickup); staff follow
[Order Workflow alerts](#order-workflow-alerts-wp-2423-item-9) (pause, paper, card machine), and BOP
support runs the step in the next planned window, which for paid pickup orders means now.

### 7. Staff

`staff-sign-in.json` in Cognito mode (Pilot form: no `staffPin`, no `clientSecretFile`), then the first
Owner: [Cognito store staff](./cognito-store-staff.md) section 6 (`store-staff-sign-in.mjs invite-first-owner`,
the Owner's first sign-in, Platform approval of the Owner role with `store-role-provisioning`
`prepare-assignment`/`sign-assignment`/`apply-assignment`). The Owner invites the other staff in the app.

### 8. Stripe

`payment.json` in live mode with the live key files: [Stripe switch](./pilot-stripe-switch.md) B steps 1–3
(`pilot-stripe-operations.mjs check` reads live keys and a live-mode webhook endpoint).

### 9. Notifications and alerts

`notification.json` ([notifications](./notification-deliverability.md) section 4) and `ops.json` alert
channels ([Alerts](#alerts-and-scheduled-backups-wp-2423-q13)); send a test alert.
Add the merchant's contact to `merchant-contacts.json`, reprint the outage contact sheet and run
`pilot-outage-contacts.mjs check` ([Whole installation down](#whole-installation-down-bop-tells-every-merchant-wp-2423-batch-71)).

### 10. Start and first live checks

1. Start with the compose override of the Hosting section (`NODE_ENV=production`,
   `BOP_PILOT_ENVIRONMENT=Pilot` for `pilot`, `ops` and `front`). The supervisor prints one
   `PILOT_NOT_READY …` line per problem (hosting, `Installation: missing <file>` /
   `invalid <file>` / `internal-test-file-present <file>` / `validity-window-not-in-force`) and refuses
   with `PILOT_CAPABILITY_MISSING:<codes>` while anything is missing; fix what it names and start again.
   Until the tax review exists the only code left is `PricingCurrencyMetadata`.
2. In the Store: print the pickup poster as a QR code of the customer address itself
   (`https://order.<store domain>/` opens pickup ordering; it never needs reprinting when keys rotate),
   create and print every table code on **Table QR codes** ([Table QR codes](#table-qr-codes-wp-2423-q11)),
   and staff sign in at `/operations/sign-in`. Nothing simulated (test payment buttons, DEMO staff list,
   table launcher) exists in a Pilot Store.
3. First live checks (one WP-2423 line each): Stripe B.4 (one real paid pickup order, full refund,
   day-end matches Stripe), Cognito section 8, notification section 5, the Home "Store system" card shows
   "Everything is working" and the next scheduled backup and restore check succeed.

### 11. Launch approval

The Owner approves go-live in writing after the staff UAT business day and the outage rehearsal
(see [Store outage procedure](#store-outage-procedure-wp-2423-q9)); record the words in WP-2423.

**Rollback:** stop the Pilot services; the InternalTest installation is separate and unaffected.
Payments already taken stay in Stripe live and in the Pilot database.

### Renewing a Pilot installation (DEC-PILOT-INSTALLATION)

The installation serves until `binding.validUntil`. From 14 days before it, the Home "Store system"
card and the alert channels show "The store's ordering setup expires soon" (Urgent in the last 3
days). Renew in a planned update window:

1. Owner approves the new end date in writing (at most 92 days from now, later than the current end).
2. Operator: `pilot-installation-issue.mjs prepare-renewal --env-file <migration env> --directory <runtime> --environment <uuid> --operator <operator> --valid-until <ISO> --owner-approved-by "<Owner>" --owner-approval "<Owner's words>" --reason "<why>" --out <renew-plan.json>`.
   It re-reads the Store's published facts; `launch-gate-changed` means the Owner's go-live check
   changed and the installation must be re-issued instead.
3. Approver: `sign` the renewal plan (as in step 5.3).
4. Operator: `apply … --confirm-target <target>` inside `maintenance start`/`maintenance end`, then
   restart the services (they read the profile at start). Only the profile window and the task queue
   windows change; the previous files stay in `pilot-installation-renew-<time>/` with `record.json`
   (Owner's words, approver, from → to) and one log line.

An installation that already expired is renewed the same way (guests could not order meanwhile). The
InternalTest renewal tool refuses a Pilot directory.

## Alerts and scheduled backups (WP-2423 Q13)

Decision: [DEC-PILOT-ALERTS-BACKUP](../spec/design/pilot-alerts-backup.md). The compose service
`ops` (same image as `pilot`, its own container) runs `tooling/environment/pilot-ops.mjs` every
minute. It works while the supervisor, API or database is down, which is when it matters.

What it checks: the API `/ready`, the customer page and the staff app through the same published
ports staff and guests use; the supervisor's report (`supervisor.health.json`, written every 5 s);
stuck order or payment updates (dead-lettered events); open payment reconciliation differences;
day-end settlement days with differences or still missing 6 hours after close; the scheduled
backup, its restore check and its off-site copy; no successful backup in 26 hours; the HTTPS
certificate expiring within 7 days; free space of the pilot data folder, the backup folder, the
database volume and the off-site folder; and whether its own outbound alerts are being delivered.

Each Store in `stores.json` gets the same business checks, its own, every minute, on its own board
(`stores/<name>/ops/alert-board.json`, [correction 2](../spec/design/pilot-alerts-backup.md)). One
Store failing never stops the others: `store_monitor_failed` in `alerts.log`, with `store`, and the
code on the `ops` container's stderr (`PILOT_OPS_STORE_READ_UNAVAILABLE`).

Where alerts appear:

- **Home at the runtime root** (Owner and Store Manager; the same permission as Exceptions): every
  open problem with "Urgent" or "Today", what to do and since when, recently resolved problems, the
  last backup time and whether email or phone alerts are set up. If the monitor stops, it says "The
  alert monitor stopped reporting". This is the installation's board: put BOP's own Store here.
- **Home at a Store below `stores/`**: a merchant, same permission. Only their own Store's problems,
  an outage that stops their guests or staff, and a planned update. Nothing about the monitor,
  backups, disks or alert channels: BOP hears of those. Renewal (ordering setup, certificate) reaches
  them only in its last 24 hours, as [one row](#alert-ordering-ending). If the monitor stops, their
  last problems stay "as of" that time and no row appears about the monitor.
- **Top of every other staff screen, at any Store** (any role: Tables, Kitchen, Orders, Pickup and the
  rest): in ordering's last 24 hours, how long is left and what to do. It reads only that fact.
- **`pilot-ops.mjs status`**: each Store's keys, severities and instants.
- **Log**: `<runtime>/ops/alerts.log` (JSON lines: alert key, severity, delivery result, `store`).
- **Email and phone/message alerts**: only after the Owner provides accounts (external gate). One
  channel state and one hourly cap for the whole installation, with the last 2 of the 6 messages
  kept for the installation's own alerts, so the Stores' routine alerts cannot hold back the message
  that the whole site is down, whose line comes first because text messages keep only the start. A
  Store's own problems name it on their line, and an outage that touches every Store is sent once.
  Before a real merchant runs below `stores/`, a heartbeat or webhook must be on (otherwise nobody
  hears if the monitor stops) and `support.phone` must be set (otherwise "Call BOP support" has
  nothing to call; until then the root board names those Stores).
  When the whole installation is down, BOP tells every merchant by phone from a contact sheet
  printed beforehand: [Whole installation down](#whole-installation-down-bop-tells-every-merchant-wp-2423-batch-71).

Noise control: a failed entry probe must last 2 minutes before it alerts; each problem is sent once,
again only if it gets worse or after a reminder interval (urgent 3 hours, today 24 hours), and
"Resolved" is sent after 2 quiet minutes. Each channel sends at most 6 messages an hour; anything
waiting is merged into the next message. Payment signals (stuck updates, open payment differences)
are read every minute; the day-end settlement scan every minute while it shows a problem and every
5 minutes while every day is settled. A payment or settlement problem staff resolve therefore leaves
the Home within about 3 minutes (the next read plus the 2 quiet minutes); a new day-end settlement
problem appears within about 5 minutes. Alert state is kept in `<runtime>/ops/alert-state.json`,
so a restart does not resend. Going back to an image older than this one (or deploying another
branch without it): first remove `<runtime>/ops/alert-state.json`, `<runtime>/ops/alert-board.json`
and every `stores/<name>/ops`, because an older monitor stops at an alert it does not know and
the Home then hides the card. The monitor that runs writes what it knows again within a minute. Messages contain only fixed text, counts and times: never names,
phone numbers, emails, order details, tokens or passwords.

### Configuration (`<runtime>/ops.json`, 0600, pilot operator)

Without the file the monitor runs with the Home card and log only, and reports "No recent backup"
until backups are configured. Secrets go in separate 0600 files in the runtime directory; the
values below are placeholders.

```json
{
  "schemaVersion": 1,
  "siteLabel": "<short store name for message subjects>",
  "runbookUrl": "https://<where the Owner can open this runbook>",
  "homeUrl": "https://<store host>/app",
  "email": {
    "host": "<smtp host>",
    "port": 587,
    "security": "starttls",
    "username": "<smtp user>",
    "passwordFile": "ops-smtp-password",
    "from": "<sender address>",
    "to": ["<owner address>"]
  },
  "webhooks": [
    { "format": "pushover", "tokenFile": "ops-pushover-token", "userKeyFile": "ops-pushover-user" }
  ],
  "heartbeat": { "urlFile": "ops-heartbeat-url", "everyMinutes": 5 },
  "support": { "phone": "<BOP support, E.164>", "testOnly": false },
  "backup": {
    "role": "<migration admin role>",
    "passwordFile": "migration-admin-password",
    "timeZone": "<the Store's IANA time zone, e.g. America/Toronto>",
    "localTime": "04:30",
    "keep": 14,
    "restoreCheck": true,
    "offsite": {
      "kind": "directory",
      "path": "/offsite",
      "keyFile": "offsite-backup-key",
      "keep": 30
    }
  }
}
```

- `email.security` is `starttls` (port 587) or `tls` (port 465); plaintext SMTP is refused.
- `webhooks[].format`: `json` (`urlFile`; body `{severity, subject, text}`), `slack` (`urlFile`,
  an incoming-webhook URL), `pushover` (`tokenFile`, `userKeyFile`) or `twilio-sms`
  (`accountSid`, `authTokenFile`, `from`, `to`: E.164 numbers). URLs are secrets and live in files.
- `support` is who staff call: rows that say "Ask BOP support" and the ordering notice show it as a
  call link. Without it there is no link, and a root with Stores says so. `testOnly: true` marks a
  number that is not the real one yet; the link says so.
- `heartbeat` is a dead man's switch: an HTTPS URL of an external uptime service (for example a
  healthchecks-style "ping" URL) pinged every few minutes. If the whole host or its internet is
  down, nothing on the host can send an alert; the external service notices the missing pings and
  alerts the Owner. Set the service's grace period to 10 minutes.
- **External gate (Owner)**: the SMTP account, Pushover/Twilio/Slack account, uptime service account
  and the hosted runbook URL. None exist yet; nothing is sent outbound until they are configured.
  Do not commit any of these values or files.

Operator commands (inside the `ops` container, from `/app`):

```bash
docker compose -f compose.pilot.yaml exec ops node tooling/environment/pilot-ops.mjs test-alert "$PILOT_RUNTIME_DIRECTORY"
docker compose -f compose.pilot.yaml exec ops node tooling/environment/pilot-ops.mjs status "$PILOT_RUNTIME_DIRECTORY"
docker compose -f compose.pilot.yaml exec ops node tooling/environment/pilot-ops.mjs backup-now "$PILOT_RUNTIME_DIRECTORY"
```

`test-alert` sends one "test alert" message to every configured channel and prints `Delivered` or
`Failed` with a fixed code per channel. Run it after any channel change and monthly.

### Application and database clocks (2026-11-03)

The database's clock is the one time authority. With `PILOT_CLOCK_FROM_DATABASE=1` (set on `pilot`
in `compose.pilot.yaml`), each service process follows it and measures the difference every minute;
`pilot_clock_aligned` in a service log gives the first difference in milliseconds. Keep it set when
the API moves to another host. `INTERNAL_CLOCK_SKEW_TOO_LARGE` means the difference passed 2 seconds:
a clock is wrong, the process keeps its own, and orders can be refused. Correct the host's time
sync; the process recovers at its next measurement.

### Planned updates (deploys and planned restarts, 2026-10-18)

Recreating the `pilot` container stops the customer page, staff screens and supervisor for a few
minutes. Without a planned-update window that raises "Customer ordering page is not loading"
(urgent) on the Home and on every outbound channel. Every deploy or planned restart therefore
opens a window first and closes it once the pages load:

**One deploy at a time.** Every build uses the same image name, `bop-rms-pilot:local`, so when two
people or sessions deploy together, a restart can run the other one's image (2026-11-03). Before
building, take the lock from the main checkout: `mkdir .local/pilot-v15-deploy.lock`. `mkdir`
refuses if the lock exists, which means someone else is deploying: wait, and do not build. Write
who holds it and the revision into `.local/pilot-v15-deploy.lock/owner`. Release it with
`rm -r .local/pilot-v15-deploy.lock` after the health check, including after a failed deploy or a
rollback. Remove someone else's lock only when it is over an hour old, no build is running
(`pgrep -fl 'docker.* build '` finds nothing) and `status` shows no planned-update window in force.

1. **Build first, while the old version keeps serving** (a build can take over 10 minutes and the
   window is at most 15): `docker compose -f compose.pilot.yaml build pilot`.
   The build shares CPU and memory with the running store, so never build on a busy store host. On
   a store's own host, build outside opening hours, or build on another machine and copy the image
   over (`docker save bop-rms-pilot:local | ssh <store host> docker load`). On 2026-10-29 two
   builds on the internal-test machine starved the running pilot (load 53–63 on 10 cores):
   services missed their health checks and restarted, guests got "Ordering is paused" outside any
   window (once for about 8 minutes), and the monitor on the same host stalled too, so it never
   raised "Customer ordering page is not loading". The image now builds two packages at a time
   (build argument `PILOT_BUILD_CONCURRENCY`, default 2); still check that nothing else heavy is
   running first (`uptime`, `docker stats --no-stream`). After every build, look for pauses
   outside the window: `docker compose -f compose.pilot.yaml logs -t front | grep DOWN`.
2. **Start the window** (uses the freshly built image, so it also works the first time):
   `docker compose -f compose.pilot.yaml run --rm --no-deps ops node tooling/environment/pilot-ops.mjs maintenance start "$PILOT_RUNTIME_DIRECTORY" --reason "deploy <revision>"`.
   Optional `--minutes 1-15` (default 15) and `--by <name>`. Starting again replaces the window.
3. Apply migrations or grants if the change needs them, then recreate, strictly in this order:
   1. the migration;
   2. the pilot ACL (grants) for it, then read the grants back until they match;
   3. only then `docker compose -f compose.pilot.yaml up -d pilot ops`.

   Never recreate or restart `ops` or `pilot` between 1 and 2: both start reading at once, and a
   read of a table whose grant is not in yet is refused. On 2026-12-01 (batch 70) `ops` came up 2 s
   after the migration and before the grant for the new payment-start table, so every Store's first
   `paymentStarts` check failed (permission denied, 6 errors). It was inside the window; outside
   one, every Store would have shown "some checks could not run".

4. **Wait until the API and customer page answer**, then **end the window**:
   `docker compose -f compose.pilot.yaml exec ops node tooling/environment/pilot-ops.mjs maintenance end "$PILOT_RUNTIME_DIRECTORY"`.
   `status` shows the window as `plannedUpdate` (with `inForce`).

During the window the Home "Store system" card shows "System update in progress — ordering may
pause for a few minutes", with when it started and when it ends, and nothing is sent outbound for
the store pages, the supervisor or supervised services. Payment, settlement, backup, certificate and
disk alerts are never held, and a problem raised before the window stays on the Home. The window
ends by itself after at most 15 minutes, so a forgotten `end` cannot hide an outage; a failure that
is still there when the window ends (or is ended) is raised **at once**, because its 2 minutes have
already passed. Do not end the window before the pages load: that raises the urgent alert. Guests
who open the menu during the window meet the existing "couldn't load / try again" messages; staff
taking orders at that moment use the store outage procedure until the pages load. An unplanned
restart (outage recovery) does not open a window: those alerts are real.

**Update page (DEC-PILOT-MAINTENANCE-PAGE, [decision](../spec/design/pilot-hosting-integrations.md)).**
The compose service `front` owns the published HTTPS port and stays up while `pilot` is recreated
(`up -d pilot ops` does not touch it). Whenever the entry cannot be reached, guests and staff get a
plain page instead of a connection reset: "Ordering is paused for a moment" (or, inside a planned
window, "We're updating"), "This page will try again by itself", and "At a table? A staff member can
take your order in the meantime." (staff pages: keep taking orders at the counter or on paper). It
reloads itself every 20 seconds; French browsers get the French text. Pages already open meet their
existing "try again" messages, which now succeed as soon as the entry is back. The monitor still
reports the entry as down (the page answers 503), so real outages alert as before.

First deployment of `front` (once; replaces the `proxy` relay of port 14443, a few seconds without
the HTTPS port):

1. `docker compose -f compose.pilot.yaml build pilot` (the image carries `pilot-front.mjs`).
2. Open a planned window as in step 2 above.
3. `docker compose -f compose.pilot.yaml up -d proxy front`, then `up -d pilot ops` as usual.
4. Check: `docker compose -f compose.pilot.yaml logs front` shows `PILOT_FRONT_LISTENING 0.0.0.0:14443 → 127.0.0.1:4443 (relay)`;
   the customer page and `/app` load at `https://127.0.0.1:4443` with the same certificate as before;
   end the window.

To roll back, restore the previous `compose.pilot.yaml` (proxy relaying 14443) and run
`up -d --remove-orphans proxy`.

### Scheduled backups

Daily at `backup.localTime` in the Store's time zone (after the business day closes; 04:30 by
default), the monitor runs `pilot-backup.sh backup` with the image's PostgreSQL 18.4 client
(`--client local`) including the runtime's product photos (`<runtime>/media/product-images`), then
`drill` (restore into a scratch database `<db>_drill_<time>`, every table's row count compared, the
photo archive restored and checked, scratch database dropped), then the encrypted off-site copy of
the dump, its manifest (with the database server's roles: names, attributes, memberships, never
passwords), its photo archive and the runtime directory archive (`<dump>.runtime.tar.enc`, see
[Whole host lost](#whole-host-lost-dec-pilot-host-loss-restore)), keeping `keep`
local backups and `offsite.keep` off-site copies. A failed dump is retried after 30 minutes, up to 3
tries a Store day. If the host was off at that time, the backup runs at the next start (online, while
serving). Backups live in `<runtime>-backups` (a sibling of the runtime directory).

A failed restore check records a reason in `ops/backup-status.json` (`restoreCheck.reason`) and
`ops/alerts.log`: `restore exit=<pg_restore status> class=<error class> sqlstate=<code>
item=<archive item kind> table=<schema.table>`, or `rows differ table=<schema.table>`. It never
contains data values. pg_restore's full messages are kept beside the backups in
`drill-<time>.restore-errors.txt` (0600, same protection as the dumps) for the operator.

Off-site copies are AES-256-GCM encrypted on this host before they are written, so the target may
be any folder that leaves the host: an external drive, or a folder a cloud sync client uploads.
Mount it with `PILOT_OFFSITE_DIR=<host folder>` (create it first, owned by the pilot user). Compose
refuses to start without it (and without `PILOT_RUNTIME_DIRECTORY`): a silent local default once sent
off-site copies to `.local/pilot-offsite` on the same disk after redeploys (2026-10-17).

**S3 bucket (DEC-PILOT-OFFSITE-S3, [decision](../spec/design/pilot-hosting-integrations.md))**: replace
`offsite` with

```json
"offsite": {
  "kind": "s3",
  "bucket": "<bucket>",
  "region": "<region, e.g. ca-central-1>",
  "prefix": "<store>/",
  "keyFile": "offsite-backup-key",
  "keep": 30,
  "sseKmsKeyId": "<optional KMS key ARN or alias/...>"
}
```

Copies are still AES-256-GCM encrypted on this host; each upload carries its SHA-256 and is then
read back from the bucket and compared before the copy counts as "Copied" (otherwise the off-site
alert). Only names under `prefix` are listed and pruned. Credentials: the host's AWS role by
default (on EC2 set the instance metadata hop limit to 2 so containers can reach it), or name two
0600 runtime files `accessKeyIdFile`/`secretAccessKeyFile` for an access key limited to
`s3:PutObject`, `s3:GetObject`, `s3:ListBucket` and `s3:DeleteObject` on that prefix (plus
`kms:GenerateDataKey`/`kms:Decrypt` on the key when `sseKmsKeyId` is set). An S3-compatible store
adds `"endpoint": "https://…"` (and `"forcePathStyle": true` if it needs it). Recommended bucket
settings: block public access, versioning with a noncurrent-version expiry (e.g. 30 days) so a
pruned or overwritten copy can still be recovered for a while. `PILOT_OFFSITE_DIR` is still required
by compose; point it at an empty folder when the target is a bucket. External gate: the bucket,
role or access key and (optional) KMS key.

Key custody: create the key once with `pilot-ops.mjs generate-offsite-key <runtime>`. **Copy the
key file's content into the Owner's password manager now.** Without it the off-site copies cannot be
read when the host is lost. Restore from an off-site copy:

```bash
node tooling/environment/pilot-ops.mjs decrypt-backup <runtime> <copy>.dump.enc <dir>/<name>.dump
node tooling/environment/pilot-ops.mjs decrypt-backup <runtime> <copy>.dump.manifest.json.enc <dir>/<name>.dump.manifest.json
node tooling/environment/pilot-ops.mjs decrypt-backup <runtime> <copy>.dump.media.tar.enc <dir>/<name>.dump.media.tar
tooling/environment/pilot-backup.sh drill --container <postgres container> --port <port> --database <db> --user <migration role> --password-file <file> --dir <dir> --keep-drill
```

From a bucket (or the configured folder), fetch and decrypt in one step instead:

```bash
node tooling/environment/pilot-ops.mjs list-offsite <runtime>
node tooling/environment/pilot-ops.mjs restore-offsite <runtime> <name>.dump.enc <dir>/<name>.dump
```

(likewise for `.dump.manifest.json.enc` and `.dump.media.tar.enc`, then `drill` as above). On a
replacement host this needs the same `ops.json` offsite block, the off-site key from the Owner's
password manager in the runtime directory, and access to the bucket.

A tampered or wrong-key copy is refused and nothing is written. `--keep-drill` keeps the restored
database for inspection or cut-over (a cut-over is a maintenance step with the Owner's approval).
A cut-over also restores the product photos the drill checked:
`tar -xf <dir>/<name>.dump.media.tar -C <runtime>/media/product-images` (create the folder first).

### Whole host lost (DEC-PILOT-HOST-LOSS-RESTORE)

Decision: [pilot host loss restore](../spec/design/pilot-host-loss-restore.md). Use this when the host
cannot be brought back (disk or machine failed, cloud instance, volume or account gone). If the host
only stopped, use [v15 container recovery](#v15-container-recovery) instead.

**What the off-site copy holds.** Each nightly set is four encrypted files:
`<db>-<UTC time>.dump.enc` (database), `.dump.manifest.json.enc` (checksums, row counts, the server's
roles), `.dump.media.tar.enc` (menu photos) and `.dump.runtime.tar.enc` (the runtime directory:
installation files, bindings, service passwords, QR and table keys, TLS certificate and key,
`stores.json`, every Store's directory, `ops.json`, the off-site key file itself; not logs, pid,
lock, health or temporary files, and not the photos, which are in their own archive). Nothing leaves
the host unencrypted; the runtime archive is never written in plaintext, not even locally. Older
sets without the runtime archive cannot rebuild a host and are skipped.

**Before you ever need it (at setup, then every quarter):**

1. The Owner keeps the off-site key in their password manager (see "Key custody" above). Check that
   copy is the right key: save it to a file on any machine and run
   `node tooling/environment/pilot-host-restore.mjs fingerprint --key-file <file>`. The printed
   `PILOT_OFFSITE_KEY_FINGERPRINT` must equal `offsite.keyFingerprint` in
   `<runtime>/ops/backup-status.json` (written by every off-site copy). Delete the file afterwards.
2. In the same password manager entry: the off-site target (bucket, region, prefix and an access
   key that can list and read it, or where the external drive is kept), the admin role name
   (`backup.role` in `ops.json`; v15: `bop_rms_wp2402_v4_admin`) and the revision deployed (WP-2423's
   latest deploy line).
3. `ops/backup-status.json` `offsite.result` is `Copied` with `runtimeFiles` above zero. A failed
   runtime archive shows as the off-site copy alert.

**Staff meanwhile:** [Store outage procedure](#store-outage-procedure-wp-2423-q9) section 3 (paper and
card machine). Online ordering cannot be paused (the system is gone); put the sign at the door.

**Rebuild (pilot operator).** Commands are for a Linux host with Docker; `<admin role>` is the name
from step 2, `<runtime>` the runtime directory name (e.g. `pilot-v15`).

1. New host: install Docker, clone the repository at the deployed revision and build the image
   (`docker compose -f compose.pilot.yaml build pilot`, as in a deploy). Create the runtime root
   (`mkdir -m 700 -p .local/pilot-runtime`, owned by the pilot user) but **not** `<runtime>` inside it.
2. Fetch the newest set into a folder, e.g. `~/restore-from` (0700): from the external drive copy the
   four files; from a bucket `aws s3 cp s3://<bucket>/<prefix> ~/restore-from --recursive --exclude "*" --include "<db>-<UTC time>.dump*"`.
   Save the Owner's key to `~/offsite-key` (0600).
3. A new database server whose admin role has the old name and a new password:

   ```bash
   openssl rand -hex 32 > ~/new-admin-password && chmod 600 ~/new-admin-password
   docker volume create bop-rms-pilot-data
   docker run -d --name bop-rms-pilot-init -v bop-rms-pilot-data:/var/lib/postgresql \
     -v ~/new-admin-password:/run/admin-password:ro -e POSTGRES_USER=<admin role> \
     -e POSTGRES_PASSWORD_FILE=/run/admin-password -e POSTGRES_INITDB_ARGS="--encoding=UTF8 --locale=C" \
     postgres:18.4-bookworm@sha256:1961f96e6029a02c3812d7cb329a3b03a3ac2bb067058dec17b0f5596aca9296
   docker logs -f bop-rms-pilot-init   # until "database system is ready to accept connections", then Ctrl-C
   docker rm -f bop-rms-pilot-init
   PILOT_DATA_VOLUME=bop-rms-pilot-data PILOT_DB_HEALTH_ROLE=<admin role> PILOT_UID=$(id -u) PILOT_GID=$(id -g) \
     PILOT_RUNTIME_DIRECTORY=.local/<runtime> PILOT_OFFSITE_DIR=<off-site folder> \
     docker compose -f compose.pilot.yaml up -d postgres
   ```

   (The image's entrypoint must be able to read the password file on its first start; if it cannot,
   make the file readable for that start only and back to 0600 afterwards.)

4. Restore runtime directory, roles, database and photos in one step, inside the ops image (same
   PostgreSQL client as the server). For a Pilot Store use `-e NODE_ENV=production -e BOP_PILOT_ENVIRONMENT=Pilot`
   instead of `development`:

   ```bash
   PILOT_DATA_VOLUME=bop-rms-pilot-data PILOT_UID=$(id -u) PILOT_GID=$(id -g) PILOT_RUNTIME_DIRECTORY=.local/<runtime> \
     PILOT_OFFSITE_DIR=<off-site folder> docker compose -f compose.pilot.yaml run --rm --no-deps \
     -e NODE_ENV=development -v ~/restore-from:/restore/from:ro -v ~/offsite-key:/restore/key:ro \
     -v ~/new-admin-password:/restore/admin-password:ro ops \
     node --import ./tooling/environment/register-workspace-typescript.mjs tooling/environment/pilot-host-restore.mjs restore \
     --from /restore/from --key-file /restore/key --target .local/<runtime> --client local --port 55435 \
     --user <admin role> --password-file /restore/admin-password
   ```

   It prints `PILOT_HOST_RESTORE_COPY <set> key=<fingerprint>`, then the runtime files, roles created,
   `PILOT_RESTORE_COMPLETED … tables=… rows=…` (every table's row count equal to the backup), the photos,
   and finally `PILOT_HOST_RESTORED … installations=<n> logins=<2n> start=<InternalTest|Pilot>`: every
   installation loads, each api and worker role signs in with its restored password and is
   NOBYPASSRLS, and the supervisor's start check passes. Refusals name a fixed code:
   `PILOT_OFFSITE_DECRYPT_FAILED` (wrong key or damaged copy; nothing written),
   `PILOT_HOST_RESTORE_NO_COMPLETE_COPY`, `PILOT_HOST_RESTORE_ADMIN_ROLE_DIFFERS` (the server's admin
   role must have the old name), `PILOT_RUNTIME_RESTORE_TARGET_EXISTS`,
   `PILOT_RUNTIME_ARCHIVE_DIFFERS` (a file does not match the archive's checksums),
   `PILOT_HOST_RESTORE_DATABASE_FAILED reason=… table=…` (the new database is dropped again),
   `PILOT_NOT_READY …` lines then `PILOT_HOST_RESTORE_NOT_READY`. `verify --target .local/<runtime>`
   reruns only the last checks. The backup password file named in `ops.json` now holds the new
   admin password.

5. Start everything: the same variables with `docker compose -f compose.pilot.yaml up -d`. Check
   `/ready`, the customer page and `/app` (see the deploy skill's checks) and
   `pilot-ops.mjs status`. Then `pilot-ops.mjs backup-now <runtime>` and confirm the next off-site
   copy (`Copied`, `runtimeFiles`).
6. Address: if the host's public address changed, point the customer domain's DNS at it (keep the
   record's TTL at 5 minutes beforehand). Table QR codes carry the domain, so they keep working; the
   restored TLS certificate and key are reused (`front` mode) or the proxy's certificate is renewed.
   Staff devices use the same address; a device that trusted a local test certificate trusts the
   restored one (same files).
7. The lost hours: orders and payments after the backup's time (its UTC time is in the set name) are
   not in the restored system. Enter them from the paper slips and the card machine batch with the
   paper back-entry steps; card payments made online in that window are in the payment provider's
   dashboard but not in the system: compare them with the slips before anything is refunded or
   charged again. Never charge a guest a second time because a record is missing.

**Honest time estimate.** Measured on two separate throwaway database servers (2026-12-01, batch 71):
the restore command took 4.5 s for a 688-table database and 26 runtime files; on v15's size the
database restore is about 1 minute (49 s measured 2026-10-09 for 37.8 MB / 525,651 rows) and the
runtime archive (about 25 MB without logs) seconds. The rest is operator work: with a spare machine
that already has Docker, about **1–2 hours** from the call to orders on phones again (fetch copies
5–15 min, clone and build 15–30 min, database and restore 5–10 min, start and checks 10 min, DNS up
to its TTL); a new cloud instance adds 1–4 hours; buying a machine means the next business day.
**Data lost**: up to one day (the backup runs once a day, after close). Not yet rehearsed on a real
second machine (image build, DNS, certificate): do that before launch approval.

### What each alert means and what to do

"Urgent" means act now (store service or data at risk); "Today" means fix before the next day.
Staff on the floor follow the [Store outage procedure](#store-outage-procedure-wp-2423-q9) for
anything that stops ordering; the pilot operator fixes the cause.

| Alert (Home title)                                                                       | Means                                                                                                                                                                                                                                                                            | Staff / Owner                                                                                                                                                                                                                                                                                                                | Pilot operator                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| <a id="alert-store-system-down"></a>Store system is not responding                       | API `/ready` failing for 2+ minutes                                                                                                                                                                                                                                              | Outage procedure: pause online ordering if possible, paper orders, card machine only                                                                                                                                                                                                                                         | `docker compose ps`; `docker compose logs pilot`; restart `pilot`; check the database container                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| <a id="alert-customer-entry-down"></a>Customer ordering page is not loading              | The customer HTTPS page fails for 2+ minutes                                                                                                                                                                                                                                     | If staff screens work: pause online ordering in `Hours & ordering`; tell seated guests to order at the counter                                                                                                                                                                                                               | Customer service log; certificate; restart `pilot`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| <a id="alert-merchant-entry-down"></a>Staff screens are not loading                      | The staff app `/app` fails for 2+ minutes                                                                                                                                                                                                                                        | Outage procedure                                                                                                                                                                                                                                                                                                             | As above                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| <a id="alert-supervisor-silent"></a>Background services are not being watched            | No supervisor report for 2+ minutes (not during maintenance)                                                                                                                                                                                                                     | Watch Orders and Kitchen for orders that stop moving                                                                                                                                                                                                                                                                         | `docker compose logs pilot`; restart `pilot`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| <a id="alert-service-attention"></a>A background service needs a person                  | The supervisor gave up restarting a service, or a workload keeps failing (named). On a Store's own board only after about 5 minutes (a flag that clears by itself is no alarm); when only clean-up chores fail it is the row below instead                                       | Check Orders and Exceptions for waiting work                                                                                                                                                                                                                                                                                 | Read that service's log in the runtime directory (`<service>.log`, `workload_cycle_failed` lines); fix, then restart                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| <a id="alert-service-chores"></a>A clean-up task keeps failing                           | Only a Store's clean-up chores (customer contact deletion, old card payment message deletion) keep failing, for about 5 minutes. BOP only: not on the merchant's Home; the root names the Store                                                                                  | Nothing at the Store                                                                                                                                                                                                                                                                                                         | Read that service's log (`workload_cycle_failed` lines); fix and restart the same day: contacts are kept past their deletion date meanwhile                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| <a id="alert-service-not-running"></a>Some background jobs are not running               | A Store's job is not running: never started, start failed or stopped (from the shared process's `store-workers.liveness.json` and current health, not configuration). After 1 minute; urgent if order processing or the kitchen board                                            | Keep serving. Orders: watch for stuck orders, no second payment. Kitchen board: read new orders from Orders, call them out. Tables/points: check each table before closing; points arrive later. Payment checks, settlement: nothing now                                                                                     | In that Store's `store-workers` output find `STORE_WORKLOAD_START_UNAVAILABLE` or `STORE_WORKLOAD_FAILED` for the named service and its code; fix the cause (configuration, scope, database), then restart `store-workers`. The row clears 2 minutes after the job runs                                                                                                                                                                                                                                                                                                                                                                                                        |
| <a id="alert-payment-updates"></a>Order or payment updates are stuck                     | Events failed after automatic retries (dead letters)                                                                                                                                                                                                                             | Never take a second payment from a guest who says they paid; check Exceptions                                                                                                                                                                                                                                                | `dead-letter-operations.mjs list`; fix the cause; retry per "Interrupted maintenance diagnosis"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| <a id="alert-updates-retrying"></a>Some order updates are being retried                  | An order, kitchen or payment update has failed 4 times or kept failing for 10+ minutes and is still being retried (urgent after 30 minutes); clears 2 minutes after it is processed                                                                                              | Hand ready orders over in person (order number plus name or phone, Pickup "Hand over"); compare the kitchen board with Orders; never take a second payment                                                                                                                                                                   | Read `business-worker.log` (and the other worker logs) in the runtime directory for the failing update's safe code; fix the cause while retries continue; once fixed, [retry now](#retrying-waiting-updates-now-wp-2423) (`consumer-retry-operations.mjs retry-now`, `--dry-run` first); if it becomes "Order or payment updates are stuck", follow that row                                                                                                                                                                                                                                                                                                                   |
| <a id="alert-receipts-template"></a>Receipts are not being issued                        | The receipt template the Store's published settings name cannot be proven as published (or those settings cannot be read) for 2+ minutes; paid orders get no receipt until it is fixed (urgent); clears 2 minutes after a receipt could be issued again                          | Tell guests who ask that the receipt will appear on their order page; take payment and hand over orders as usual. Owner: Store setup step 5, choose a published receipt template, then send, approve and publish at step 8                                                                                                   | Read `business-worker.log` for `DIGITAL_RECEIPT_TEMPLATE_UNAVAILABLE`; check that the template named by the published Store configuration has a current Publishing release; once fixed, retry any receipt updates that were dead-lettered                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| <a id="alert-pricing-tax-configuration"></a>Orders cannot be priced                      | The tax configuration the Store's published settings name is not the one the pilot files carry test evidence for (or those settings cannot be read) for 2+ minutes; no new order is priced online or at the counter (urgent)                                                     | Take new orders on paper and payment on the card machine, enter them once it clears. Owner: Store setup step 8, "Use the live Store's settings" for tax, then send, approve and publish                                                                                                                                      | Read `api.log`/`customer.log` for `INTERNAL_QUOTE_TAX_CONFIGURATION_UNAVAILABLE` (code: mismatch or unreadable); compare the published configuration's tax reference with the pricing policy's                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| <a id="alert-orders-workflow"></a>Orders cannot go through (titles below)                | The Workflow resolver refuses an order binding the Store holds, or the binding names another version than the one that resolves, for 2+ minutes. Each title: [Order Workflow alerts](#order-workflow-alerts-wp-2423-item-9)                                                      | Usually: pause that service in `Hours & ordering` until closing, tell seated tables to order with staff, paper slips and the card machine, never a second payment from a guest who paid. Stay on paper until BOP support says it is fixed. Per title: below                                                                  | Start the maintenance window now: paid pickup orders refund themselves. `alerts.log` `refused` names each binding and rule; what each rule needs is in [Order Workflow alerts](#order-workflow-alerts-wp-2423-item-9)                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| <a id="alert-orders-unpaid-rounds"></a>Unpaid rounds are not being cancelled             | The resolver refuses the cancellation Workflow, or its binding names another family or other transitions, for 2+ minutes (urgent). Cancelling unpaid rounds fails everywhere: [details](#order-workflow-alerts-wp-2423-item-9)                                                   | Tables that pay before each round: seat the next party at another table and keep a note of the tables with an unpaid round; trying again does not help. Tables that pay at the end carry on and close once they pay. Call BOP support. Close the noted tables once they say it is fixed                                      | `alerts.log` `refused` on `alert_raised`; the rules and fixes are in [Order Workflow alerts](#order-workflow-alerts-wp-2423-item-9), where `ExpectedVersionChanged` means the file's family or transitions differ from what resolves. After the restart, try `Guests left` on one of the noted tables before telling the merchant                                                                                                                                                                                                                                                                                                                                              |
| <a id="alert-orders-held-stock"></a>Orders from earlier days are still holding stock     | An Order of an earlier business day still has ingredients set aside (accepted but never made or handed over, or ended without its stock being returned), so items made from them can show sold out to guests (warning); clears 2 minutes after none is left                      | Open Orders: these orders are listed first with today's. Make and hand over one the guest still wants, or cancel it (the guest is refunded, the ingredients return). For a finished order choose "Release held ingredients"; one the kitchen started: mark it done on the kitchen board. Review this before closing each day | Nothing to run: staff resolve it in Orders (every release is audited). If it persists after staff acted, read `api.log` for `ENDED_ORDER_STOCK_*` / `ORDER_CANCELLATION_*` refusals                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| <a id="alert-pickup-capacity-horizon"></a>Pickup times are running out                   | Pickup times (laid 14 days ahead from the published hours) reach under 24 hours ahead (warning) or under 1 hour or none (urgent: no pickup order online or at the counter); clears 2 minutes after 24 hours again                                                                | Warning: nothing changes for guests. Urgent: take pickup orders on paper (items, name, time) and payment on the card machine, enter them once it clears; dine-in is not affected                                                                                                                                             | `business-worker.log`: `pickup_capacity_schedule_applied` and the cycle failure code (`PICKUP_CAPACITY_POLICY_UNAVAILABLE`, `PICKUP_CAPACITY_CONFIGURATION_ENDED`: publish Store hours without either); the next run fills from now                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| <a id="alert-payment-starts-failing"></a>Guests' phone payments are not starting         | Guests' phone payments failed to start 3 times within 10 minutes (urgent: 6) since the last one that started: the payment provider is not answering or refuses this Store (a declined card does not count); clears 2 minutes after one starts, or an hour after the last failure | Take payment on the card machine or in cash (tables from `Tables`); guests who pay before ordering order with staff; if it goes on, pause pickup in `Hours & ordering`. Never a second payment from a guest whose phone says paid. Call BOP support                                                                          | Check the Provider's status page and the Store's Provider keys; `rms_payment.dining_table_online_payment_start_failure` and Failure observations hold when and the normalized answer only. Nothing to clear by hand                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| <a id="alert-reconciliation-differences"></a>Payment differences need checking           | Open differences between store records and the payment provider, for one payment or a business day's totals (urgent after 24 hours)                                                                                                                                              | Store Manager: `Exceptions` for each difference; for a day's totals, `Settlement` for that day, which explains it and what to do                                                                                                                                                                                             | Only if a difference is a system fault                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| <a id="alert-settlement-exceptions"></a>Day-end settlement has open problems             | A closed day has a difference, or no settlement 6 hours after close                                                                                                                                                                                                              | Store Manager: `Settlement` for that day                                                                                                                                                                                                                                                                                     | If days are missing: `daily-settlement-worker.log` `daily_settlement_day_failed` lines name the day and safe code; that day is retried on its own (1 minute, doubling to 30) while later days settle; fix the cause, no restart needed                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| <a id="alert-settlement-not-run"></a>Day-end check with the payment provider has not run | A closed business day has no day-end settlement run 6 hours after it ended (`settlement.not_run`). Merchant Home (Owner, Store Manager) with a Settlement button, the Store's own BOP message, and the root board's "Some Stores need BOP support" naming the Store              | Nothing to change in the store: online payments are taken as usual; card-machine and cash takings are recorded apart and are not part of this check. Settlement shows the day as "Not compared with the payment provider yet"                                                                                                | Check `supervisor.health.json` for `stores/<name>:daily-settlement-worker` (or the installation's own) and its `daily-settlement-worker.log` (`daily_settlement_day_failed`: day and safe code; `DAILY_SETTLEMENT_COVERAGE_BEFORE_STORE_RECORDS`: a recorded `daily-settlement-coverage.json` starts before the Store's records, remove that record after checking it). Once the worker runs it settles every missed day in order by itself; the row clears about 3 minutes after the last day settles. A Pilot Store needs its issued coverage record: without it the worker fails closed and this row stays. `settlement.not_covered` (no coverage file) is no longer raised |
| <a id="alert-stores-unchecked"></a>Some Stores are not being checked                     | Root board only, and BOP hears when it starts and ends. A Store's board is over 5 minutes old, so its money checks are not running                                                                                                                                               | Nothing in store                                                                                                                                                                                                                                                                                                             | `pilot-ops.mjs status`; `ops/alerts.log` lines with that `store` (`store_check_failed` names the check, `stage: timeout` a read over 45 s); `PILOT_OPS_STORE_READ_UNAVAILABLE` on the `ops` container gives the code                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| <a id="alert-stores-attention"></a>Some Stores need BOP support                          | Root board only, no message: each Store has said its part on its own line. Names Stores with checks not running, work needing a person, no settlement, setup ending in 14 days, or no support number                                                                             | Nothing in store                                                                                                                                                                                                                                                                                                             | Status and logs as above. Ending soon: [renew each Store](#renewing-the-internal-test-installation), step 5. No number: `support` in `ops.json`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| <a id="alert-backup-failed"></a>Last night's backup failed                               | The dump failed; retries follow (3 a day)                                                                                                                                                                                                                                        | Nothing in store; service is unaffected                                                                                                                                                                                                                                                                                      | `ops/alerts.log` reason; free space; database reachable; `backup-now`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| <a id="alert-backup-stale"></a>No recent backup                                          | No successful backup for 26 hours, or none configured yet                                                                                                                                                                                                                        | Owner: ask for a backup today                                                                                                                                                                                                                                                                                                | Configure `backup` in `ops.json`, or find why the schedule did not run; `backup-now`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| <a id="alert-backup-restore-check"></a>The newest backup could not be restored           | The scratch restore, row comparison or photo check failed (`media missing`: photos the menu uses are not in the photo folder)                                                                                                                                                    | Nothing in store                                                                                                                                                                                                                                                                                                             | Keep older backups; run `drill` by hand on the newest and on the previous one; take a new backup                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| <a id="alert-backup-offsite"></a>Off-site backup copy failed                             | The encrypted copy could not be written (drive missing, full, key missing)                                                                                                                                                                                                       | Owner: reconnect the drive or check the sync folder                                                                                                                                                                                                                                                                          | Check the `/offsite` mount, free space and the key file                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| <a id="alert-certificate-expiring"></a>Secure connection certificate expires soon        | Within 7 days ("Urgent" within 2 days or expired)                                                                                                                                                                                                                                | Plan the renewal before it expires                                                                                                                                                                                                                                                                                           | `pilot-provision-tls.mjs renew` (see its README), restart, re-trust on staff devices                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| <a id="alert-installation-validity"></a>The store's ordering setup expires soon          | The installation's validity window (`binding.validUntil`) ends within 14 days ("Urgent" within 3 days or ended)                                                                                                                                                                  | Owner: approve a new end date in writing                                                                                                                                                                                                                                                                                     | Pilot: `pilot-installation-issue prepare-renewal` → `sign` → `apply` in a planned update window ([Renewing a Pilot installation](#renewing-a-pilot-installation-dec-pilot-installation)); InternalTest: [Renewing the internal test installation](#renewing-the-internal-test-installation). Then every Store (step 5)                                                                                                                                                                                                                                                                                                                                                         |
| <a id="alert-ordering-ending"></a>Ordering at this Store is about to stop                | A Store is within 24 hours of its ordering setup or the certificate ending: BOP has not renewed. Past the end: "has stopped". A row on a merchant's Home, and at the top of every other staff screen at any Store. BOP has the two alerts above                                  | Call BOP support, or tell the manager. If it stops: own POS or paper, payment on the card machine                                                                                                                                                                                                                            | Renew as in the two rows above, then every Store in `stores.json` with the same `--until` ([step 5](#renewing-the-internal-test-installation); Pilot: `--directory` of that Store). Clears 2 minutes after                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| <a id="alert-disk-low"></a>Disk space is running low                                     | Under 15% or 5 GB free ("Urgent" under 5% or 1 GB) on a named folder or the database disk                                                                                                                                                                                        | Nothing in store until it is full                                                                                                                                                                                                                                                                                            | Remove old logs and old local backups beyond `keep`; `docker system df` for the database volume; add storage                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| <a id="alert-monitor-source"></a>Some checks could not run                               | A source could not be read for 5+ minutes (for example the database for payment checks)                                                                                                                                                                                          | Treat the named checks as unknown                                                                                                                                                                                                                                                                                            | `ops/alerts.log`; database and runtime directory permissions; the store's order rules: [Order Workflow alerts](#order-workflow-alerts-wp-2423-item-9)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| <a id="alert-channel-delivery"></a>Alert messages are not being delivered                | An email or phone channel has failed for 30+ minutes                                                                                                                                                                                                                             | Owner: watch the Home card; check the account                                                                                                                                                                                                                                                                                | `ops/alerts.log` code; fix the account file; `test-alert`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

The first five alerts (store system, customer page, staff screens, supervisor, background service)
wait during a [planned update](#planned-updates-deploys-and-planned-restarts-2026-10-18) window and
are raised at once if the problem is still there when it ends.

"Some order updates are being retried" after its cause is fixed and deployed: updates already
waiting keep their backoff (one step can be 15–30 minutes), so without action the alert can stay up
for about 30 minutes while they go through one by one (v15 2026-10-18: 10:00 to 10:24). Staff keep
handing orders over as the row says; the pilot operator brings the waiting updates forward as below.
Never edit retry or outbox rows by hand to speed them up.

#### A paid order did not reach the kitchen (WP-2423 M04)

Staff accept a paid order and the payment worker sends it to the kitchen within seconds. Until
then Orders and Tables say "Sending to the kitchen…" (正在发送到后厨…), and the guest's page says
"Received by the store" (门店已接单), never "sent to the kitchen". A minute after acceptance a round
still not there reads "Not in the kitchen yet" (还没进后厨) and Home lists "Paid orders that need
you" (需要你处理的已付订单). A paid pickup past its acceptance time whose automatic refund did not go
through reads "The automatic refund didn't go through" (自动退款没有完成) and is counted the same way.

- Staff: make the round from the dishes listed with it on Orders (or the table's panel on Tables)
  and tell the manager; never ask the guest to pay again. If its ticket arrives later, mark it done
  on the kitchen board instead of making it twice. For the pickup, press "Refuse and refund"
  (拒单并退款): the guest gets the full amount back. The kitchen search names such an order
  "accepted but hasn't reached the kitchen yet", not "not accepted yet".
- A table moved after a round was paid keeps that round: staff accept it at the new table as usual
  and the kitchen ticket names the new table. A guest who was still paying when the table moved is
  charged and sent normally, and a round sent before the move and not paid yet is paid from the
  same phone at the new table, for the same amount (table-move-payment, 2026-11-06). A guest who
  was sending a round at the moment of the move is told "Your table was changed … you haven't
  been charged" and checks out again on the same phone; nothing was sent or charged for the first
  try. This holds for a guest who was already on the payment page, and at a pay-later table
  (table-move-send, 2026-11-06): if a guest says payment didn't start right after you moved them,
  nothing was charged; ask them to tap `Back to checkout` (返回结账) on the same phone. Other guests
  at the new table can check out straight away. If the move lands in the second between a round
  being placed and its payment starting (WP-2423 item 17, first-round-table-move, 2026-11-30), the
  phone says the table was changed and nothing was charged, and offers to put the dishes back
  (先不付，把菜放回购物车): the round is cancelled unpaid (recorded, nothing charged), its dishes go
  back into the table's cart and the guest checks out again at the new table. If the guest leaves
  it, `Orders` shows that round as not paid and it is cancelled automatically when its time to pay
  ends; a manager can cancel it sooner as usual. A
  payment confirm that lands while a move is being recorded asks the phone to try again by itself;
  it is never told the payment is not theirs.
- Pilot operator: the business worker's health is `paymentWait` `attention_required` while any paid
  wait keeps failing; `business-worker.log` has one `INTERNAL_PAYMENT_WAIT_FAILED` line per attempt
  with its safe `code`, `failures` and `stuckWaits` (a count, never which order). The failing order
  is retried on its own every 5 s, doubling to 30 s, while every other paid order of the Store
  carries on. Fix the cause; no restart is needed.
- Pilot operator: `dining-exception-worker:memberPoints` attention (Table service follow-ups,
  member points after refunds and expiry; `stores/<name>:dining-exception-worker` with
  `attention: ["memberPoints"]` for a Store after the first) means member points at that Store
  are not following refunds or expiring. Guests still order, pay and earn, and earned points show
  and can be spent; only taking points back after a refund, returning points spent on a refunded
  bill, and expiry wait. Its health file is `dining-exception-member-points.health.json`.
  `store-workers.log` (or `dining-exception-worker.log` for the installation's own Store) has one
  `MEMBER_POINTS_SWEEP_UNAVAILABLE` line per failed sweep with its `code`, `rule` and `store`:
  - `code` `TENANT_DATABASE_ACQUIRE_FAILED` (database or network down): retried every minute by
    itself, raised once it lasts two minutes. Nothing to do once the database is back.
  - `rule` `OnlineCapturesDisagree` (health code `MEMBER_POINTS_LEDGER_MISMATCH`, raised at once,
    retried every five minutes) at a Store opened by `directory` before 2026-11-06: its
    dining-exception worker names the installation Store's Provider account. Run
    `NODE_ENV=development node tooling/environment/pilot-internal-test-store-open.mjs worker-account <runtime>/stores/<name>`
    (prints `Aligned` or `AlreadyAligned`; refuses if the Store's own files disagree), then restart
    in an update window. Another rule, or this one at a Store already aligned, means the payment
    records disagree: keep the line and raise it; do not enter points by hand.
    Once fixed, the next sweep catches up by itself with every refund since its last success (at
    most two weeks back; a restart looks back two weeks). Nothing is entered by hand. The same holds
    after a network, database or host outage.

#### Retrying waiting updates now (WP-2423)

Once the cause is fixed and deployed, the pilot operator runs `consumer-retry-operations.mjs` in the
pilot image (the env file is the migration connection file, never printed):

```bash
node --import ./tooling/environment/register-workspace-typescript.mjs tooling/environment/consumer-retry-operations.mjs list --env-file <migration env>
node --import ./tooling/environment/register-workspace-typescript.mjs tooling/environment/consumer-retry-operations.mjs retry-now --env-file <migration env> --confirm-target <environment>:<database> --operator <uuid> --consumer <name> --dry-run
```

`list` shows the waiting and in-progress updates (consumer, event type, attempts, next try,
deadline; never the update's content). `retry-now` (`--consumer <name>` or `--all`) moves only
updates waiting out a backoff to now, so the background worker takes them on its next pass; an
update being processed, finished or dead-lettered is left alone, and the update's content, attempt
count and deadline never change. `--dry-run` lists what would move and writes nothing; run it first,
then the same command without `--dry-run`. Each update moved is recorded in
`platform_eventing.consumer_retry_expedite_action` with the operator, permission, purpose and
reason. The alert clears 2 minutes after the updates are processed; if an update fails again it
returns to its normal backoff.

If the runtime root's Home says "The alert monitor is not running" or "stopped reporting": nothing
above is being checked, at any Store (a merchant's Home says only when it last checked). The pilot
operator runs `docker compose -f compose.pilot.yaml up -d ops` and reads `docker compose logs ops`.

#### Order Workflow alerts (WP-2423 item 9)

The monitor asks the owner's Workflow resolver about each binding file of the Store once a minute
(read only, as the API role). Services hold the binding they loaded when they started, so a row can
clear before a fix has reached them: staff stay on paper until BOP support says it is fixed, not
until the row clears. So a cleared row is never sent or shown as "Resolved": the owner's message
and Home say "Order rules check passes again: stay on paper until BOP support says it is fixed" (or,
for unpaid rounds, "keep the noted tables until BOP support says it is fixed"). BOP support tells
the merchant once the restart in the planned window is done.

What each title means:

- **New orders, Pickup orders or Table orders cannot go through** (urgent): the resolver refuses,
  so no new order or phone payment of that type.
- **Paid orders, Paid pickup orders or Paid table orders may not reach the kitchen** (urgent; where
  pickup is at stake the title adds "and may be refunded automatically"): a binding names another
  version than the one that resolves. Guests still order and pay, because submission and payment
  follow the current version; acceptance and paid release refuse what they paid for, because they
  follow the binding. At a table that pays at the end nobody pays per round: its rounds are refused
  when sent. When one order type stops while guests can still pay for another, the row reads this
  way and asks to pause all services.
- **Paid further rounds may not reach the kitchen** (urgent): only the additional round Workflow;
  first rounds and tables that pay at the end go on.
- **Pickup cannot be turned on yet** or **Dine-in cannot be turned on yet** (warning): an order type
  the Store's published configuration does not offer, so nobody is affected until it is turned on.
- A Store offering one order type hears nothing about the other.

**Paid pickup orders do not wait.** While the Pickup binding is refused or names another version
nobody can accept them, and the acceptance deadline asks no Workflow, so about 30 minutes after
payment each is closed and refunded, including one paid just before the refusal began. Staff screens
are online, so the outage hold does not apply (DEC-OUTAGE-ACCEPTANCE-HOLD). A table's paid round has
no deadline and waits. Staff write each such card-machine payment on the incident sheet straight
away and enter it as a `Counter order` only after BOP support says it is fixed: until then the Counter
order is refused too.

**Staff / Owner.** Cannot go through and may not reach the kitchen: the manager pauses that service
in `Hours & ordering` until closing (a pause ends by itself at its time, with no warning; it can be
resumed early), so new guests are told to order with staff, and tells seated tables to order with
staff, because a pause does not reach them. New orders on paper slips, payment on the card machine;
a table that pays at the end still pays at the end
([section 3a](#3a-tables-that-pay-at-the-end-pay-later-during-an-outage)). A guest who paid: never a
second payment; a kitchen slip with the order number. A paid pickup order nobody can accept refunds
itself at the time `Orders` shows, even if the guest has the food: if it has, follow recovery
[step 6](#5-recovery-when-screens-load-again): with the guest's agreement take payment on the card
machine and write it on the incident sheet now, otherwise write it there as a loss. Enter it as a
`Counter order` recorded after an outage only once BOP support says it is fixed, because a Counter
pickup order goes through the same refused Workflow. The same for a guest who comes to collect after
that. When BOP support says it is fixed: enter the paper orders
(recovery steps 4 and 5), refunded pickup orders included, except slips whose order is still open:
accept that order and mark it ready, do not make it again, and do not enter it. A refunded order
cannot be accepted, so its card-machine payment is entered as the `Counter order` above, never
skipped. Further rounds: the same for tables that pay before each
round, no pause; tables that pay at the end carry on. Cannot be turned on yet: nothing in the store;
do not turn it on.

**Pilot operator.** Do not wait for closing: paid pickup orders are refunding themselves, and the
store is already on paper, so start the maintenance window now. `alerts.log` names it on
`alert_raised`: `refused` gives each binding and rule.

- `TwoBrandVersions`: two families; history cannot be edited, so open the merchant under a new
  Brand.
- `NoBrandVersion`: the Store holds a binding and the Brand has no such Workflow; move the file
  aside, rerun `workflow-release-install` for that release, then restart.
- `BrandVersionNotActive`: withdrawn or expired; run
  [Changed Workflow definitions](#changed-workflow-definitions-workflow-definition-upgrade) in a
  planned window now.
- `ExpectedVersionChanged`: the file names another version than the one that resolves; find out why
  first. If paid orders stopped reaching the kitchen, move the file aside, rerun
  (`AlreadyInstalled`), restart in a planned window, and only then tell the merchant to leave paper.
  If paid orders are still moving, only the file changed and the services hold the right one: put
  the right file back and tell the merchant, because the next restart would load the wrong one.

Either way the row can clear within about 3 minutes of the file changing: services hold what they
loaded at start, so a clear before the restart proves nothing.

**Unpaid rounds are not being cancelled.** A manager's cancel, `Guests left` and the automatic
cancellation all pass the cancellation Workflow: retrying keeps failing (`Guests left` says it
couldn't confirm, as if the connection had dropped), and `Orders` keeps saying "being cancelled
automatically". The rounds stay open and hold their ingredients, so dishes can show as sold out to
other guests. Only tables that pay before each round: a round at a table that pays at the end goes
to the kitchen unpaid and is never such a round, so that table closes once it pays; there only a
round waiting for staff cannot be cancelled (`Send to kitchen` still works). A table keeps the way
it was opened, so the row is worded by table, not by the Store's setting.

**Some checks could not run**, naming the check of the store's order rules: a Workflow binding file
(`internal-test-workflow-Pickup.json`, `-DineIn`, `-AdditionalRelease`,
`cancellation-workflow-draft-result.json`, owner-only `0600`) is missing or does not load, or the
read failed. Running services still hold their copy, and that Store does not come back at its next
restart until this is fixed: see "What a rerun does" in
[Workflows](#6-workflows-workflow-release-install).
