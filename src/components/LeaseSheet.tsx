import React, { useEffect, useMemo, useRef, useState } from "react";
import { Keypair } from "@stellar/stellar-sdk";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { useAppTheme } from "../theme/ThemeProvider";
import type { ThemeColors } from "../theme";
import { SignTransactionSheet } from "./SignTransactionSheet";
import { spacing } from "../theme";
import { signTransactionXdr, DEFAULT_NETWORK_PASSPHRASE } from "../api/resources";
import {
  buyLease,
  fetchLeaseStatus,
  quoteLease,
  type LeaseTier,
  type LeaseQuote,
  type LeaseStatus,
  leaseTierLabel,
  leaseTierSeconds,
} from "../api/leases";
import { useNetworkStatus } from "../hooks/useNetworkStatus";
import { enqueueMutation } from "../services/mutationQueue";
import { saveReceipt } from "../services/receipts";
import { getPublicKey } from "../services/wallet";
import type { Resource } from "../types";

interface LeaseSheetProps {
  visible: boolean;
  resource: Resource;
  price: string;
  onClose: () => void;
  onLeasePurchased: (result: { tier: LeaseTier; txHash: string }) => void;
}

type Phase = "select" | "quoting" | "confirm" | "signing" | "queued" | "result" | "error";

const TIERS: LeaseTier[] = [0, 1, 2];
const ACTIVE_RENEWAL_UNAVAILABLE =
  "Payment for an active lease renewal is unavailable here. You can still renew after expiry.";

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.45)",
      justifyContent: "flex-end",
    },
    sheet: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      maxHeight: "85%",
      paddingBottom: spacing.xxl,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      padding: spacing.lg,
      borderBottomWidth: 1,
      borderColor: colors.border,
    },
    closeBtn: {
      minWidth: 44,
      minHeight: 44,
      alignItems: "center",
      justifyContent: "center",
    },
    closeBtnText: {
      fontSize: 16,
      color: colors.textMuted,
    },
    title: { flex: 1, flexShrink: 1 },
    body: {
      padding: spacing.lg,
      gap: spacing.md,
    },
    options: { flexGrow: 0 },
    centered: {
      alignItems: "center",
      paddingVertical: spacing.xxl,
    },
    actionBtn: {
      width: "100%",
      alignItems: "center",
      paddingVertical: 14,
    },
    tierOption: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      padding: spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      backgroundColor: colors.surface,
    },
    tierOptionSelected: {
      borderColor: colors.primary,
      backgroundColor: colors.primaryMuted,
    },
    tierInfo: {
      flex: 1,
    },
    tierLabel: {
      fontSize: 16,
      fontWeight: "600",
      color: colors.text,
    },
    tierDuration: {
      fontSize: 12,
      color: colors.textSubtle,
    },
    selectedIndicator: {
      width: 24,
      height: 24,
      borderRadius: 12,
      borderWidth: 2,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
    },
    checkmark: {
      width: 12,
      height: 12,
      borderRadius: 6,
      backgroundColor: "#ffffff",
    },
    creatorRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      paddingVertical: spacing.xs,
    },
    creatorLabel: {
      fontSize: 13,
      color: colors.textMuted,
    },
    creatorAddress: {
      fontSize: 13,
      fontWeight: "500",
      color: colors.text,
      fontFamily: "monospace",
    },
    hint: {
      fontSize: 12,
      color: colors.textSubtle,
      textAlign: "center",
    },
    errorText: {
      color: colors.danger,
      textAlign: "center",
    },
    resultContent: {
      gap: spacing.md,
      alignItems: "center",
    },
    resultTitle: {
      fontSize: 18,
      fontWeight: "700",
      color: colors.success,
    },
    resultDetail: {
      fontSize: 14,
      color: colors.textMuted,
      textAlign: "center",
    },
    txHashRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      padding: spacing.sm,
      backgroundColor: colors.neutralBg,
      borderRadius: 8,
    },
    txHashLabel: {
      fontSize: 12,
      color: colors.textMuted,
    },
    txHashValue: {
      fontSize: 12,
      fontFamily: "monospace",
      color: colors.text,
    },
  });
}

function shortenAddress(address: string): string {
  if (address.length <= 12) return address;
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function LeaseSheet({
  visible,
  resource,
  price,
  onClose,
  onLeasePurchased,
}: LeaseSheetProps) {
  const { colors, shared, typography } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [phase, setPhase] = useState<Phase>("select");
  const [currentLease, setCurrentLease] = useState<{ status: LeaseStatus; holder: string } | null>();
  const currentTier = currentLease?.status.tier;
  const hasActiveLease = currentLease?.status.state === "Active";
  const canRenew =
    currentLease &&
    (hasActiveLease || currentLease.status.state === "Expired") &&
    currentTier !== undefined &&
    TIERS.includes(currentTier);
  const [renewalHolder, setRenewalHolder] = useState<string | null>(null);
  const [selectedTier, setSelectedTier] = useState<LeaseTier | null>(null);
  const [quote, setQuote] = useState<LeaseQuote | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<{ tier: LeaseTier; txHash: string } | null>(null);
  const { isOffline } = useNetworkStatus();

  const flow = useRef(0);
  const busy = useRef(false);

  useEffect(() => {
    flow.current += 1;
    busy.current = false;
    setPhase("select");
    setSelectedTier(null);
    setRenewalHolder(null);
    setQuote(null);
    setErrorMsg(null);
    setResult(null);
    return () => { flow.current += 1; };
  }, [visible, resource.id]);

  useEffect(() => {
    setCurrentLease(undefined);
    if (!visible) return;

    let cancelled = false;
    void getPublicKey()
      .then(async (holder) => {
        if (cancelled || !holder) return null;
        return { status: await fetchLeaseStatus(resource.id, holder), holder };
      })
      .catch(() => null)
      .then((lease) => {
        if (!cancelled) setCurrentLease(lease);
      });

    return () => { cancelled = true; };
  }, [visible, resource.id]);

  function isActive(run: number) {
    return visible && flow.current === run;
  }

  function close() {
    flow.current += 1;
    busy.current = false;
    setPhase("select");
    onClose();
  }

  function showError(err: unknown, run: number) {
    if (!isActive(run)) return;
    busy.current = false;
    setErrorMsg(err instanceof Error ? err.message : "Unable to purchase lease. Please try again.");
    setPhase("error");
  }

  async function enqueueLease(tier: LeaseTier) {
    const run = ++flow.current;
    busy.current = true;
    try {
      await enqueueMutation({
        kind: "lease",
        payload: { resourceId: resource.id, tier, title: resource.title },
        idempotencyKey: `lease:${resource.id}:${tier}`,
      });
      if (!isActive(run)) return;
      // Queued offline — no spinner, just the Queued state.
      setPhase("queued");
    } catch (err) {
      showError(err, run);
    } finally {
      if (isActive(run)) busy.current = false;
    }
  }

  async function handleTierSelect(tier: LeaseTier, holder: string | null = null) {
    if (busy.current || (hasActiveLease && !holder)) return;
    setSelectedTier(tier);
    setRenewalHolder(holder);
    setQuote(null);
    setErrorMsg(null);

    if (isOffline && !hasActiveLease) {
      await enqueueLease(tier);
      return;
    }

    setPhase("quoting");
    const run = ++flow.current;
    busy.current = true;

    try {
      const q = await quoteLease(resource.id, tier);
      if (!isActive(run)) return;
      if (q.resourceId !== resource.id || q.tier !== tier) {
        throw new Error("The quote did not match the selected lease. Please try again.");
      }
      setQuote(q);
      setPhase("confirm");
    } catch (err) {
      showError(err, run);
    } finally {
      if (isActive(run)) busy.current = false;
    }
  }

  async function handleConfirm() {
    if (currentLease === undefined || hasActiveLease || selectedTier === null || !quote || busy.current) return;
    if (isOffline) {
      await enqueueLease(selectedTier);
      return;
    }
    flow.current += 1;
    busy.current = true;
    setErrorMsg(null);
    setPhase("signing");
  }

  const signingRun = flow.current;

  if (!visible) return null;

  return (
    <>
      <Modal
        visible={visible && phase !== "signing"}
        animationType="slide"
        transparent
        onRequestClose={close}
        accessibilityViewIsModal
      >
        <View style={styles.overlay}>
          <View style={styles.sheet}>
            <View style={styles.header}>
              <Text style={[typography.cardTitle, styles.title]} numberOfLines={2}>
                Rent {resource.title}
              </Text>
              <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Close" style={styles.closeBtn}>
                <Text style={styles.closeBtnText}>✕</Text>
              </Pressable>
            </View>

            {phase === "select" && (
              <ScrollView style={styles.options} contentContainerStyle={styles.body}>
                {!hasActiveLease && (
                  <Text style={typography.body}>
                    Choose a lease duration. Prices are set by the creator and may differ from the
                    one-time purchase price of{" "}
                    <Text style={{ fontWeight: "700", color: colors.primary }}>{price} USDC</Text>.
                  </Text>
                )}
                <Text style={styles.hint}>Leases are recorded on-chain. USDC is paid to the creator.</Text>

                {canRenew && (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => handleTierSelect(currentTier, currentLease.holder)}
                    style={[shared.button, shared.primaryButton, styles.actionBtn]}
                  >
                    <Text style={[shared.buttonText, shared.primaryButtonText]}>Renew</Text>
                  </Pressable>
                )}

                {hasActiveLease && !canRenew && (
                  <Text style={styles.hint}>{ACTIVE_RENEWAL_UNAVAILABLE}</Text>
                )}

                {!hasActiveLease && TIERS.map((tier) => (
                  <Pressable
                    key={tier}
                    onPress={() => handleTierSelect(tier)}
                    accessibilityRole="button"
                    accessibilityLabel={`Select ${leaseTierLabel(tier)} lease`}
                    style={[
                      styles.tierOption,
                      selectedTier === tier && styles.tierOptionSelected,
                    ]}
                  >
                    <View style={styles.tierInfo}>
                      <Text style={styles.tierLabel}>{leaseTierLabel(tier)}</Text>
                      <Text style={styles.tierDuration}>
                        {leaseTierSeconds(tier) / 3600} hour{leaseTierSeconds(tier) > 3600 ? "s" : ""}
                      </Text>
                    </View>
                    <View style={styles.selectedIndicator}>
                      {selectedTier === tier && <View style={styles.checkmark} />}
                    </View>
                  </Pressable>
                ))}
              </ScrollView>
            )}

            {phase === "quoting" && (
              <View style={[styles.body, styles.centered]}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={typography.body} accessibilityRole="progressbar" accessibilityLiveRegion="polite">
                  Fetching lease quote…
                </Text>
              </View>
            )}

            {phase === "confirm" && quote && (
              <View style={styles.body}>
                <Text style={typography.body}>
                  {renewalHolder ? "Renew" : "Rent"}{" "}
                  <Text style={{ fontWeight: "700" }}>{leaseTierLabel(quote.tier)}</Text> access for
                </Text>
                <Text style={{ fontSize: 24, fontWeight: "700", color: colors.primary, textAlign: "center" }}>
                  {(Number(quote.price) / 10_000_000).toFixed(2)} USDC
                </Text>
                <View style={styles.creatorRow}>
                  <Text style={styles.creatorLabel}>Creator:</Text>
                  <Text style={styles.creatorAddress}>{shortenAddress(quote.creator)}</Text>
                </View>
                {hasActiveLease ? (
                  <Text style={styles.hint}>{ACTIVE_RENEWAL_UNAVAILABLE}</Text>
                ) : currentLease === undefined ? (
                  <Text style={styles.hint} accessibilityLiveRegion="polite">Checking current lease…</Text>
                ) : (
                  <>
                    <Text style={styles.hint}>
                      You will sign a USDC transfer to the creator, then record the lease on-chain.
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      onPress={handleConfirm}
                      style={[shared.button, shared.primaryButton, styles.actionBtn]}
                    >
                      <Text style={[shared.buttonText, shared.primaryButtonText]}>Confirm & Pay</Text>
                    </Pressable>
                  </>
                )}
              </View>
            )}

            {phase === "queued" && (
              <View style={styles.body}>
                <Text style={typography.body} accessibilityLiveRegion="polite">
                  Queued
                </Text>
                <Text style={styles.hint}>
                  This lease is saved on this device and will be processed when you're back
                  online.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={close}
                  style={[shared.button, shared.primaryButton, styles.actionBtn]}
                >
                  <Text style={[shared.buttonText, shared.primaryButtonText]}>Done</Text>
                </Pressable>
              </View>
            )}

            {phase === "error" && (
              <View style={styles.body}>
                <Text accessibilityRole="alert" style={[typography.body, styles.errorText]}>
                  {errorMsg}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    if (quote) setPhase("confirm");
                    else setPhase("select");
                  }}
                  style={[shared.button, shared.primaryButton, styles.actionBtn]}
                >
                  <Text style={[shared.buttonText, shared.primaryButtonText]}>Try Again</Text>
                </Pressable>
              </View>
            )}

            {result && phase === "result" && (
              <View style={[styles.body, styles.centered, styles.resultContent]}>
                <Text style={styles.resultTitle}>
                  {renewalHolder ? "Lease Renewal Submitted" : "Lease Purchased"}
                </Text>
                <Text style={styles.resultDetail}>
                  Your <Text style={{ fontWeight: "700" }}>{leaseTierLabel(result.tier)}</Text> lease is{" "}
                  <Text style={{ fontWeight: "600", color: colors.warning }}>Pending</Text> settlement.
                </Text>
                <View style={styles.txHashRow}>
                  <Text style={styles.txHashLabel}>Tx:</Text>
                  <Text style={styles.txHashValue} numberOfLines={1} ellipsizeMode="middle">
                    {result.txHash}
                  </Text>
                </View>
                <Text style={styles.hint}>
                  The lease will become Active once a settler confirms the payment. You can view the
                  transaction on Stellar Expert.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={close}
                  style={[shared.button, shared.primaryButton, styles.actionBtn]}
                >
                  <Text style={[shared.buttonText, shared.primaryButtonText]}>Done</Text>
                </Pressable>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {visible && phase === "signing" && quote ? (
        <SignTransactionSheet
          visible
          unsignedXdr=""
          networkPassphrase={DEFAULT_NETWORK_PASSPHRASE}
          action={renewalHolder ? "renew this lease" : "lease this resource"}
          sign={async (secret) => {
            if (!isActive(signingRun)) throw new Error("Lease purchase cancelled.");
            try {
              if (renewalHolder) {
                if (Keypair.fromSecret(secret.trim()).publicKey() !== renewalHolder) {
                  throw new Error("Use the wallet key for the current lease to renew it.");
                }
                const status = await fetchLeaseStatus(resource.id, renewalHolder);
                if (!isActive(signingRun)) throw new Error("Lease purchase cancelled.");
                if (status.state !== "Expired" || status.tier !== quote.tier) {
                  setCurrentLease({ status, holder: renewalHolder });
                  throw new Error(status.state === "Active"
                    ? ACTIVE_RENEWAL_UNAVAILABLE
                    : "The lease status changed or could not be verified. Reopen the sheet and try again.");
                }
              }
              const purchaseResult = await buyLease(
                resource.id,
                quote.tier,
                secret,
                async (xdr, passphrase) => signTransactionXdr(xdr, secret, passphrase)
              );
              if (!isActive(signingRun)) throw new Error("Lease purchase cancelled.");
              
              // Save receipt for the lease purchase
              await saveReceipt({
                resourceId: resource.id,
                title: `Lease: ${leaseTierLabel(purchaseResult.tier)}`,
                amount: quote.price,
                asset: "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
                network: DEFAULT_NETWORK_PASSPHRASE.includes("Test") ? "testnet" : "mainnet",
                txHash: purchaseResult.txHash,
                payer: "",
                paidAt: new Date().toISOString(),
              });
              
              setResult({ tier: purchaseResult.tier, txHash: purchaseResult.txHash });
              setPhase("result");
              onLeasePurchased({ tier: purchaseResult.tier, txHash: purchaseResult.txHash });
              return "";
            } catch (err) {
              showError(err, signingRun);
              throw err;
            }
          }}
          onCancel={close}
          onSigned={() => {}}
        />
      ) : null}
    </>
  );
}