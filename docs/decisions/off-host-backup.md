# Where the off-host backup copy goes

Decision record for F-026-T03. Opened 2026-12-14 after F-026-T01 (#141): the hub now keeps a daily copy on the Pi's SD card, which a dead card takes with it. **Decided 2026-12-14.**

## Options

1. **Another machine on the network, over a file share.** No account, no cost; works only while that machine is on.
2. **A cloud bucket.** Survives the house; needs an account, a key kept out of Git and a monthly cost.
3. **NERV's off-host mechanism (nerv:F-062).** One place for every project's copies; waits on that record.

## Decision

Owner, 2026-12-14, in chat, asked where the off-host backup copies go: "iCloud Drive".

- **Folder:** `~/Library/Mobile Documents/com~apple~CloudDocs/NERV-backups/grover/` on the Mac. Every repository uses the same pattern, `NERV-backups/<repo>/` (Blueprints and FPVBuddy too).
- **How it gets there:** the Pi has no iCloud Drive, so a launchd job on the Mac fetches the newest daily copy from the hub over the tailnet and keeps the newest 7 (F-026-T04). The Mac must be awake and on the tailnet; launchd runs a missed job when the Mac wakes.
- **Encrypted:** yes, before the copy leaves the Pi, with a public key; the private key stays in the owner's password manager, never on the Pi, in iCloud or in Git. Reason: the database names strains, breeders and plants and holds agent token hashes, and Apple holds the keys to iCloud Drive unless Advanced Data Protection is on.
- **Owner's part:** F-026-T06 (turn on iCloud Drive, save the key, load the job), copy-paste commands with expected results; then the restore drill, F-026-T05.
- **Owner answers, 2026-12-14:** the Mac reaches the Pi over SSH or Tailscale: "yes"; a personal iCloud account on this work Mac: "i will try".
