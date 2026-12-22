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

MindVault supports two types of wallets:
- **Connected wallet**: Uses WalletConnect to connect to an external wallet app (e.g., LOBSTR). Your secret key stays in the external wallet.
- **Local wallet**: Created or imported directly in MindVault. The secret key is stored locally on your device.

### How to back up a local wallet

Before wiping or uninstalling the app, you must back up your local wallet's secret key:

1. Go to the **Receive** section of the Wallet screen
2. Tap **Import wallet** (or create a new wallet first if needed)
3. Enter your secret key to import it
4. **Write down or copy** the secret key and store it securely

**Important**: The app cannot recover a lost secret key. If you lose it, you lose access to the funds.

### How to restore a wallet on a new device

To restore a local wallet on a new device:

1. Install MindVault on the new device
2. Go to the **Receive** section
3. Tap **Import wallet**
4. Enter your backed-up secret key
5. Your wallet will be restored with the same address

For a connected wallet, simply reconnect using WalletConnect from the new device.

### How to wipe a wallet

To permanently remove a local wallet, API key, and WalletConnect sessions from your device:

1. Go to the **Wipe wallet** section on the Wallet screen
2. Type **WIPE** in the confirmation field
3. Tap **Erase everything**

This will securely delete all stored secrets from this device. This action cannot be undone.
