# Where the off-host backup copy goes

Decision record for F-026-T03. Opened 2026-12-14 after F-026-T01 (#141): the hub now keeps a daily copy on the Pi's SD card, which a dead card takes with it. **Waiting on the owner.**

## Options

1. **Another machine on the network, over a file share.** No account, no cost; works only while that machine is on.
2. **A cloud bucket.** Survives the house; needs an account, a key kept out of Git and a monthly cost.
3. **NERV's off-host mechanism (nerv:F-062).** One place for every project's copies; waits on that record.

## Tell the agent

Paste in a Grover session: `F-026-T03: option <1, 2 or 3>` (the agent records it with the date on F-026 and plans F-026-T04).
