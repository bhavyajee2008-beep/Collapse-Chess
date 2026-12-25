# Collapse Chess Security Spec

## Data Invariants
1. A `/games/{gameId}` document must have a valid short ID (`^[a-zA-Z0-9_-]{4,24}$`).
2. `creatorId` must equal `request.auth.uid` on creation and is immutable forever.
3. Each seat (`whiteId`, `blackId`) can be claimed once (transitioning from `''` to `request.auth.uid`) while `status == 'waiting'`.
4. Once `whiteId` or `blackId` is non-empty, it is immutable.
5. Only the seated player whose turn it is (`ply % 2 == 0` for White, `ply % 2 == 1` for Black) can submit a move while `status == 'active'`.
6. Each move must increment `ply` strictly by 1.
7. `variant` (`'collapse'` or `'standard'`, defaulting to `'collapse'`) is immutable once created. In `'collapse'` mode, `collapsed` stays `false` until `ply == 20` and can never revert to `false`; in `'standard'` mode, `collapsed` must remain `false`.
8. Once `status == 'finished'`, no move, resign, draw, or timeout updates are allowed. Only rematch linkage (`rematchId` once when empty) and seated presence updates are allowed.
9. All timestamps (`createdAt`, `updatedAt`, `lastMoveAt`, `whiteLastSeen`, `blackLastSeen`) are enforced as `request.time`.
10. Visitors establish a silent Firebase Anonymous Auth (or Google Auth) session and can `get` a game by its 10-character share link ID, but cannot modify any field unless seated.
11. `list` queries are strictly restricted to games where `request.auth.uid` is the creator or a seated player.
12. Clock updates cannot exceed `existing + incrementMs` per move, and timeout claims can only zero the clock of the side currently to move (`ply % 2`).

## Dirty Dozen Adversarial Payloads
1. **Shadow Field Injection on Create**: Adding `isAdmin: true` or `rating: 3000` -> denied by `hasOnly`.
2. **Identity Spoofing on Create**: Setting `creatorId` to another user's UID -> denied.
3. **Double Seat Claim**: Third user trying to overwrite non-empty `blackId` -> denied.
4. **Move Out of Turn**: Black submitting a move when `ply == 0` (even) -> denied.
5. **Ply Skip**: Submitting a move with `ply: 20` from `ply: 0` -> denied (`incoming().ply == existing().ply + 1`).
6. **Un-collapsing Board**: Setting `collapsed: false` when `existing().collapsed == true` -> denied.
7. **Post-Finish Move**: Updating `fen` or `winner` after `status == 'finished'` -> denied.
8. **Spectator Resignation**: Unseated user trying to set `status: 'finished'` -> denied.
9. **Client Timestamp Forgery**: Passing a fake past `lastMoveAt` to steal clock time -> denied (`== request.time`).
10. **Oversized String Poisoning**: Passing 50KB `whiteName` or `fen` -> denied by `.size()`.
11. **Unbounded Array Poisoning**: Passing `moves` with > 500 elements or non-string first item -> denied.
12. **Blanket List Scraping**: Listing `/games` without scoping to user's UID -> denied by `allow list`.
