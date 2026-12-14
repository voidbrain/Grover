# Web Push: the first 🧊 Blocks package, or a copy in Grover

Decision for the owner (F-008-T08, 2026-12-14). F-008-T07 sends Grover's notices as Web Push by porting 𖣂 NERV's `src/push.ts` (VAPID signing and aes128gcm with `node:crypto`, no dependency), as the owner chose. Owner: "evaluate if blocks, shared code" and "bricks is for shared UI parts, blocks would be for shared logic". 🧱 Bricks is not the home: this is server code, and Bricks holds UI only.

## What each project needs

| Part | 𖣂 NERV (`src/push.ts`, `src/store-push.ts`) | Grover (F-008-T07) | Shared? |
|---|---|---|---|
| Protocol: VAPID keys, JWT header, subject check, RFC 8291 encryption, the POST and its result (`expired` on 404/410, the service's reason) | `generateVapidKeys`, `buildVapidHeader`, `validateVapidSubject`, `encryptPayload`, `sendWebPush` (about 150 lines) | The same, line for line | Yes |
| Subscriptions | SQLite `push_subscriptions` with paired-device ids, replaced per device (B-170, B-183) | Its own hub table; no device pairing | No |
| Key storage | SQLite `push_vapid`, made on first use | The hub's data folder, made on first start | No (both call `generateVapidKeys`) |
| Payload | Reminder and brief notifications with a tap receipt that keeps them off Telegram | One notification per `nerv_notices` row | No |
| Retries | None per send; a failed push falls back to Telegram and the failure tracker | None per send; the next notice or the client banner | No |

Only the protocol is shared. It is also where the real bugs were: NERV's B-134 (Apple refused the `.local` VAPID subject with 403 BadJwtToken). A copy in Grover would not get the next such fix.

## The criterion

🚦 Coordinator docs/DOMAINS.md, "The blocks criterion": code imported by two or more projects goes to a blocks package. With F-008-T07, NERV and Grover both run the protocol code, imported, not reached through MCP. The same page says a project "never writes a private copy" of domain logic another project already has. The criterion is met: recommendation **A**.

## A (recommended): `@voidbrain/web-push`, the first 🧊 Blocks package

- **Repository**: `voidbrain/blocks`, npm workspaces, one package per domain (DOMAINS.md); this is `packages/web-push`. Creating the repository, adding the harness and setting npm trusted publishing for the `@voidbrain` scope are owner steps, as for 🧱 Bricks.
- **Holds**: the protocol row above, moved from NERV with its tests. Not payloads, storage, retries or NERV's default subject: those stay in each project.
- **API**:
  - `generateVapidKeys(): { publicKey, privateKey }`
  - `validateVapidSubject(value: unknown): string`
  - `buildVapidHeader(endpoint, keys, subject, expSeconds?): string`
  - `encryptPayload(payload, p256dh: Buffer, auth: Buffer): Buffer`
  - `sendWebPush(subscription: { endpoint, p256dh, auth }, payload, vapid: { publicKey, privateKey, subject }, fetchFn?): Promise<{ ok, status, expired, reason? }>`

  The one change from NERV's code: `subject` is required (NERV passes its own default).
- **Build**: Node refuses to strip types under `node_modules`, so the package ships compiled JavaScript and `.d.ts` files, built by `tsc` at publish.
- **Versioning**: semver from 0.1.0, published on public npm with provenance on a `web-push@x.y.z` tag. Consumers pin an exact version (as Grover pins `@voidbrain/bricks`) and take updates as Dependabot PRs.
- **How each depends on it**: Grover's hub adds `@voidbrain/web-push` (F-008-T07 then holds only storage, payload and the Setup control). NERV replaces the protocol half of `src/push.ts` with the import and keeps its payloads and `StorePush`, in a NERV step.
- **CI**: Node 24 on every PR: format, lint, typecheck, tests (VAPID header signature check, an RFC 8291 encrypt and decrypt round trip, subject cases including B-134's, `sendWebPush` with a fake fetch for 201, 410 and a 403 with a reason), a pack check that the built files are in the tarball; publish runs on the tag only.
- **Cost**: one new repository with the harness, a release flow, and one NERV migration step; F-008-T07 waits for the first release.

## B: a copy in Grover with an equality test

F-008-T07 copies the protocol functions into the hub with the NERV commit they came from; a test fails when the copy and NERV's file at that commit differ. Cheaper today (no repository, no release), but it is the private copy DOMAINS.md rules out, the test only sees drift when someone bumps the pinned commit, and a fix like B-134 has to be made twice.

## What happens next

Answer in F-008-T09 with A or B.

- **A**: the owner creates `voidbrain/blocks` and the npm trusted publisher; the agent then opens the package record in Blocks, the migration step in 𖣂 NERV and the shared-domains row in 🚦 Coordinator DOMAINS.md, and F-008-T07 imports the package.
- **B**: F-008-T07 ports the copy with its equality test and the NERV commit.
