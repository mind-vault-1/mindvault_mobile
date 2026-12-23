import * as WebBrowser from "expo-web-browser";
import Constants from "expo-constants";
import { Linking } from "react-native";

import { getNetwork, getNetworkConfig, NETWORKS, type StellarNetworkId } from "../config/network";

function normalizeNetwork(input?: string): string | null {
  const value = input?.trim().toLowerCase();
  return value && value.length > 0 ? value : null;
}

function explorerSegmentFromNetwork(input?: string): string | null {
  const network = normalizeNetwork(input);
  if (!network) return null;
  if (network.includes("future")) return "futurenet";
  if (network.includes("test")) return "testnet";
  if (network.includes("public") || network.includes("main") || network === "pubnet") return "public";
  return null;
}

function explorerSegmentFromPassphrase(passphrase?: string): string {
  const value = normalizeNetwork(passphrase);
  for (const config of Object.values(NETWORKS)) {
    if (value && normalizeNetwork(config.passphrase) === value) return config.explorerSegment;
  }
  return getNetworkConfig().explorerSegment;
}

function resolveExplorerNetworkSegment(opts: {
  network?: string;
  networkPassphrase?: string;
}): string {
  return (
    explorerSegmentFromNetwork(opts.network) ??
    explorerSegmentFromNetwork(getNetwork() as string) ??
    explorerSegmentFromPassphrase(opts.networkPassphrase)
  );
}

export function stellarExpertTxUrl(opts: {
  txHash: string;
  network?: string | StellarNetworkId;
  networkPassphrase?: string;
  explorerUrl?: string;
}): string {
  const segment = resolveExplorerNetworkSegment(opts);
  return buildStellarExpertUrl(opts.explorerUrl, segment, "tx", opts.txHash);
}

export function stellarExpertAccountUrl(opts: {
  accountId: string;
  network?: string | StellarNetworkId;
  networkPassphrase?: string;
  explorerUrl?: string;
}): string {
  const segment = resolveExplorerNetworkSegment(opts);
  return buildStellarExpertUrl(opts.explorerUrl, segment, "account", opts.accountId);
}

function buildStellarExpertUrl(
  configuredUrl: string | undefined,
  segment: string,
  kind: "tx" | "account",
  id: string
): string {
  const stellarExpertUrl = Constants.expoConfig?.extra?.stellarExpertUrl;
  const explorerUrl = Constants.expoConfig?.extra?.explorerUrl;
  const customUrl =
    configuredUrl?.trim() ||
    (typeof stellarExpertUrl === "string" ? stellarExpertUrl.trim() : "") ||
    (typeof explorerUrl === "string" ? explorerUrl.trim() : "");
  const baseUrl = (customUrl || "https://stellar.expert").replace(/\/+$/, "");
  return `${baseUrl}/explorer/${segment}/${kind}/${encodeURIComponent(id)}`;
}

/**
 * Opens a URL in the in-app browser (Safari View Controller / Chrome Custom Tab)
 * so explorer and external content do not take the user out of the app.
 * Only http(s) URLs use the in-app browser; anything else, and any failure to
 * launch it, falls back to the system handler via `Linking`.
 */
export async function openExternalUrl(url: string): Promise<void> {
  if (/^https?:\/\//i.test(url)) {
    try {
      const result = await WebBrowser.openBrowserAsync(url);
      if (result.type === "opened") return;
    } catch {
      // Fall through to the system handler below.
    }
  }

  const canOpen = await Linking.canOpenURL(url);
  if (!canOpen) throw new Error("Cannot open URL");
  await Linking.openURL(url);
}
