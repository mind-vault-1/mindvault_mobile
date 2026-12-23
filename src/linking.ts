import type { LinkingOptions } from "@react-navigation/native";

import { getApiBaseUrl } from "./api/resources";
import type { RootStackParamList } from "./navigation";
import { parseResourceId } from "./utils/resourceLinks";
import { logError } from "./utils/errorLogger";
import { parseReferralPath, recordReferral, startReferralTracking } from "./services/referrals";

export const MINDVAULT_SCHEME = "mindvault://";

function parseCollectionId(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }

  let segments: string[];
  if (parsed.protocol === "mindvault:") {
    if (parsed.hostname !== "collections") return null;
    segments = parsed.pathname.split("/").filter(Boolean);
  } else if (parsed.protocol === "http:" || parsed.protocol === "https:") {
    segments = parsed.pathname.split("/").filter(Boolean);
    if (segments[0] !== "collections") return null;
    segments = segments.slice(1);
  } else {
    return null;
  }

  if (segments.length !== 1) return null;
  try {
    const id = decodeURIComponent(segments[0]).trim();
    return id || null;
  } catch {
    return null;
  }
}

/**
 * Builds the navigation linking config for both the `mindvault://` custom
 * scheme (declared in app.json) and the currently configured API host, so
 * `https://<api-host>/resources/:id` links route too.
 *
 * A custom `getStateFromPath` reuses `parseResourceId` — the same parser the
 * QR scanner uses — so deep links and scanned links accept exactly the same
 * URL shapes.
 */
export function createLinkingOptions(
  apiBaseUrl: string = getApiBaseUrl()
): LinkingOptions<RootStackParamList> {
  const apiPrefix = apiBaseUrl.trim().replace(/\/+$/, "");
  // The linking config is built once at app start, so purchases are watched from launch.
  startReferralTracking();

  return {
    prefixes: [MINDVAULT_SCHEME, apiPrefix],
    getStateFromPath: (path) => {
      const normalized = path.replace(/^\/+/, "");
      // `ref/<CODE>` records the referrer, then opens the catalog. Checked first
      // so it can never shadow a `resources/<id>` link.
      const referralCode = parseReferralPath(normalized);
      if (referralCode) {
        recordReferral(referralCode).catch((err) => logError("linking.referral", err));
        return { routes: [{ name: "Catalog" as const }] };
      }
      // Rebuild a full URL so the shared parser can handle it. Relative
      // paths (stripped from `mindvault://…` by React Navigation) belong
      // to the custom scheme; anything else is treated as an API-host path.
      const url = normalized.startsWith("resources/")
        ? `${MINDVAULT_SCHEME}${normalized}`
        : `${apiPrefix}/${normalized}`;

      const resourceId = parseResourceId(url);
      if (resourceId) {
        return {
          routes: [
            { name: "Catalog" as const },
            { name: "ResourceDetail" as const, params: { resourceId } },
          ],
        };
      }

      let collectionUrl: string;
      if (/^https?:\/\//i.test(normalized)) {
        try {
          const candidate = new URL(normalized);
          const api = new URL(apiPrefix);
          if (candidate.origin !== api.origin) return undefined;
        } catch {
          return undefined;
        }
        collectionUrl = normalized;
      } else if (normalized.startsWith("collections/")) {
        collectionUrl = `${MINDVAULT_SCHEME}${normalized}`;
        if (!/^mindvault:\/\/collections\//.test(collectionUrl)) return undefined;
        if (parseCollectionId(collectionUrl)) {
          collectionUrl = `${MINDVAULT_SCHEME}${normalized}`;
        } else {
          collectionUrl = `${apiPrefix}/${normalized}`;
        }
      } else {
        collectionUrl = `${apiPrefix}/${normalized}`;
      }

      const collectionId = parseCollectionId(collectionUrl);
      if (!collectionId) return undefined;
      return {
        routes: [
          { name: "Catalog" as const },
          { name: "Collection" as const, params: { collectionId } },
        ],
      };
    },
  };
}
