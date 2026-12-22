# Security scanning

`.github/workflows/security.yml` runs on every pull request, weekly (Mondays
08:00 UTC) and on demand.

| Check | When | What fails it |
|---|---|---|
| Dependency review | PRs | A new dependency with a high or critical advisory, or a licence outside the allowlist. Findings are annotated on the PR and summarised in a comment. |
| Secret scan (TruffleHog) | PRs, weekly | A verified, still-live credential in the scanned commits. |
| `npm audit` | PRs, weekly | A high or critical advisory in a production dependency. |
| Licence allowlist | PRs, weekly | A production dependency whose licence is not in `ALLOWED_LICENSES`. |

The weekly run writes the audit and licence results to the run's job summary;
that is the weekly report. Dependabot (`.github/dependabot.yml`) opens update
PRs for npm packages and GitHub Actions every Monday.

## Allowed licences

MIT, ISC, Apache-2.0, BSD-2-Clause, BSD-3-Clause, 0BSD, BlueOak-1.0.0, CC0-1.0,
CC-BY-4.0, Python-2.0, Unlicense. Anything else needs maintainer approval in the
PR that introduces it, and is then added to both lists in `security.yml`.

## Suppressing a false positive

Every suppression needs a line in the table below with a reason and a review date.

- **Advisory:** add the GHSA id to `allow-ghsas` in `security.yml`.
- **Secret:** the scan only fails on verified secrets, so a hit is a live
  credential. Rotate it first; never suppress a real secret. A test fixture
  that verifies must be replaced with a non-working value.
- **Licence:** add the package's licence to the allowlist with the approval link.

| Suppression | Reason | Added | Review by |
|---|---|---|---|
| _none yet_ | | | |

## Response expectations

- **Leaked secret:** rotate within 24 hours, then remove it from history.
- **Critical or high advisory:** a fix or documented suppression within 7 days.
- **Moderate or low:** handled through the normal Dependabot cycle.

Report a vulnerability privately through GitHub's "Report a vulnerability"
button on the repository's Security tab, not in a public issue.

## Backup and recovery

MindVault supports two kinds of wallet:
- **Connected wallet**: uses WalletConnect with an external wallet app (for example LOBSTR). The secret key stays in the external wallet.
- **Local wallet**: created or imported in MindVault. The secret key is stored in the device secure storage.

### Back up a local wallet before wiping

The app does not show or export a local wallet's secret key after it is created or imported. Before you use **Wipe wallet & sign out** or uninstall the app:

1. If you imported the wallet, keep the original secret key you used. That key is your backup.
2. If you created the wallet inside MindVault, there is no in-app way to display its secret key in this version. Do not wipe or uninstall the app unless you accept losing access to that wallet.
3. Store your secret key offline, for example on paper or in a password manager. Anyone who has it can spend the funds.

**Important**: The app cannot recover a lost secret key. If you lose it, you lose access to the funds.

### Restore a wallet on a new device

1. Install MindVault on the new device.
2. Open **Settings → Manage Wallet**.
3. In the **Receive** card, tap **Import wallet**.
4. Paste your backed-up secret key and tap **Import wallet**.
5. The wallet opens with the same address.

For a connected wallet, reconnect it with WalletConnect from the new device. See [WALLETCONNECT.md](WALLETCONNECT.md) for WalletConnect setup.

### Wipe a wallet

1. Open **Settings → Manage Wallet**.
2. In the **Wipe wallet** card, tap **Wipe wallet & sign out**.
3. Type `WIPE` to confirm, then tap **Erase wallet and sign out**.

This deletes the local wallet keys, the publisher API key and WalletConnect sessions from this device. It cannot be undone.
