import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";

import {
  deleteStoredApiKey,
  fetchPublisherResources,
  getApiBaseUrl,
  getStoredApiKey,
  storeApiKey,
} from "../api/resources";
import type { Resource } from "../types";
import type { RootStackParamList } from "../navigation";
import { spacing } from "../theme";
import { useAppTheme } from "../theme/ThemeProvider";
import { ResourceCard } from "../components/ResourceCard";
import { SkeletonCard } from "../components/SkeletonCard";
import { TransferOwnershipModal } from "../components/TransferOwnershipModal";
import { PublisherSettings } from "../components/PublisherSettings";
import { logError } from "../utils/errorLogger";

type PublisherResourcesNavigation = NativeStackNavigationProp<
  RootStackParamList,
  "PublisherResources"
>;

export function PublisherResourcesScreen() {
  const { colors, colorScheme, shared, typography } = useAppTheme();
  const navigation = useNavigation<PublisherResourcesNavigation>();

  const goToPublicCatalog = useCallback(() => {
    navigation.popToTop();
  }, [navigation]);

  const [apiKey, setApiKey] = useState("");
  const [storedApiKey, setStoredApiKey] = useState<string | null>(null);
  const [resources, setResources] = useState<Resource[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [checkingStoredKey, setCheckingStoredKey] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  /** Issue #66: the resource currently open in the TransferOwnershipModal, or null */
  const [transferResource, setTransferResource] = useState<Resource | null>(null);
  const [showSettings, setShowSettings] = useState(false);

  const styles = useMemo(() => {
    return StyleSheet.create({
      container: {
        flex: 1,
        padding: spacing.lg,
      },
      authSection: {
        gap: spacing.md,
        marginTop: spacing.lg,
      },
      formGroup: {
        gap: spacing.sm,
      },
      label: {
        fontSize: 14,
        fontWeight: "600",
        color: colors.text,
      },
      input: {
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
        borderRadius: 12,
        paddingHorizontal: 14,
        paddingVertical: 12,
        fontSize: 15,
        color: colors.text,
      },
      errorBanner: {
        borderRadius: 12,
        borderWidth: 1,
        borderColor: "#fecaca",
        backgroundColor: "#fef2f2",
        padding: spacing.md,
        gap: spacing.sm,
      },
      errorText: {
        color: colors.danger,
        fontSize: 14,
      },
      disabledButton: {
        opacity: 0.6,
      },
      secondaryButton: {
        borderRadius: 10,
        paddingHorizontal: 12,
        paddingVertical: 8,
        backgroundColor: colors.neutralBg,
        alignItems: "center",
      },
      secondaryButtonText: {
        fontSize: 12,
        fontWeight: "600",
        color: colors.text,
      },
      apiHint: {
        fontSize: 11,
        color: colors.textSubtle,
        textAlign: "center",
        marginTop: spacing.sm,
      },
      helpCard: {
        marginTop: spacing.md,
        padding: spacing.md,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
        gap: spacing.xs,
      },
      helpHeaderRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
      },
      helpTitle: {
        fontSize: 13,
        fontWeight: "600",
        color: colors.text,
        flex: 1,
      },
      helpToggleButton: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 6,
        backgroundColor: colors.primaryMuted,
      },
      helpToggleText: {
        fontSize: 12,
        fontWeight: "600",
        color: colors.primary,
      },
      helpBody: {
        fontSize: 13,
        color: colors.textMuted,
        lineHeight: 18,
      },
      helpDetails: {
        marginTop: spacing.xs,
        paddingTop: spacing.xs,
        borderTopWidth: 1,
        borderTopColor: colors.border,
        gap: 4,
      },
      helpStep: {
        fontSize: 12,
        color: colors.textSubtle,
        lineHeight: 16,
      },
      listContent: {
        padding: spacing.lg,
        paddingBottom: spacing.xxl,
        gap: spacing.md,
      },
      header: {
        gap: spacing.md,
        marginBottom: spacing.lg,
      },
      titleRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "flex-start",
      },
      backButton: {
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 6,
        backgroundColor: colors.primaryMuted,
      },
      backButtonText: {
        fontSize: 12,
        fontWeight: "600",
        color: colors.primary,
      },
      searchInput: {
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
        borderRadius: 12,
        paddingHorizontal: 14,
        paddingVertical: 12,
        fontSize: 15,
        color: colors.text,
      },
      retryButton: {
        alignSelf: "flex-start",
        paddingHorizontal: 12,
        paddingVertical: 6,
        backgroundColor: colors.dangerBg,
        borderRadius: 8,
      },
      retryText: {
        fontSize: 12,
        fontWeight: "600",
        color: colors.danger,
      },
      loadingRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
      },
      skeletons: {
        gap: 12,
      },
      logoutButton: {
        borderRadius: 10,
        paddingHorizontal: 12,
        paddingVertical: 8,
        backgroundColor: colors.dangerBg,
        alignItems: "center",
      },
      logoutButtonText: {
        fontSize: 12,
        fontWeight: "600",
        color: colors.danger,
      },
      separator: {
        height: 0,
      },
      emptyState: {
        gap: spacing.sm,
        paddingVertical: spacing.xl,
        alignItems: "center",
      },
      emptyTitle: {
        fontSize: 16,
        fontWeight: "600",
        color: colors.text,
      },
      emptyBody: {
        fontSize: 14,
        color: colors.textMuted,
        textAlign: "center",
        paddingHorizontal: spacing.md,
      },
      toast: {
        position: "absolute",
        bottom: spacing.xl,
        left: spacing.md,
        right: spacing.md,
        backgroundColor: colors.text,
        borderRadius: 12,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
      },
      toastText: {
        color: colors.surface,
        fontSize: 14,
        fontWeight: "500",
      },
    });
  }, [colors, shared, typography]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadResources = useCallback(
    async (key: string, isRefresh = false, searchTerm?: string) => {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const data = await fetchPublisherResources(key, searchTerm || undefined);
        setResources(data);
        return true;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to fetch publisher resources";
        setError(message);
        return false;
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    const loadStoredKey = async () => {
      try {
        const stored = await getStoredApiKey();
        if (stored) {
          setStoredApiKey(stored);
          const loaded = await loadResources(stored);
          if (loaded) {
            setAuthenticated(true);
          }
        }
      } catch (err) {
        logError("publisherResources.loadStoredApiKey", err);
      } finally {
        setCheckingStoredKey(false);
      }
    };

    void loadStoredKey();
  }, [loadResources]);

  const handleSaveApiKey = async () => {
    if (!apiKey.trim()) {
      setError("Please enter an API key");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const testData = await fetchPublisherResources(apiKey.trim());
      await storeApiKey(apiKey.trim());
      setStoredApiKey(apiKey.trim());
      setAuthenticated(true);
      setResources(testData);
      setApiKey("");
      setToast("API key saved successfully");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to authenticate";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleApiKeyChange = (value: string) => {
    setApiKey(value);
    setError(null);
  };

  const handleLogout = async () => {
    try {
      await deleteStoredApiKey();
      setStoredApiKey(null);
      setAuthenticated(false);
      setResources([]);
      setSearch("");
      setError(null);
      setToast("Logged out successfully");
    } catch (err) {
      setError("Failed to logout");
    }
  };

  const handleRefresh = async () => {
    if (storedApiKey) {
      await loadResources(storedApiKey, true, search);
    }
  };

  /**
   * Issue #65: When a price edit succeeds, update the resource in local state
   * immediately so the displayed price does not remain stale. The next pull-to-
   * refresh will re-fetch the authoritative value from the server.
   */
  const handlePriceUpdated = useCallback((resourceId: string, newPrice: string) => {
    setResources((prev) =>
      prev.map((r) => (r.id === resourceId ? { ...r, price: newPrice } : r))
    );
    setToast("Price updated successfully");
  }, []);

  /**
   * Issue #66: Open the TransferOwnershipModal for the given resource.
   */
  const handleOpenTransfer = useCallback((resource: Resource) => {
    setTransferResource(resource);
  }, []);

  /**
   * Issue #66: Called when ownership transfer completes successfully.
   * Removes the resource from the local list (the publisher no longer owns it)
   * and shows a confirmation toast. All state updaters are pure — the
   * transferred resource is read from the closure, not from inside an
   * updater function.
   */
  const handleTransferSuccess = useCallback(
    (_txHash: string | null) => {
      const transferredId = transferResource?.id;
      if (transferredId) {
        setResources((prev) => prev.filter((r) => r.id !== transferredId));
      }
      setTransferResource(null);
      setToast("Ownership transferred successfully");
    },
    [transferResource]
  );

  const handleApiKeyChanged = useCallback(async () => {
    setShowSettings(false);
    if (storedApiKey) {
      await loadResources(storedApiKey, true);
    }
  }, [storedApiKey, loadResources]);

  const filteredResources = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return resources;
    return resources.filter((resource) =>
      [
        resource.title,
        resource.publisherName,
        resource.walletAddress,
        resource.resourceType,
        resource.accessUrl,
      ].some((value) => value?.toLowerCase().includes(query))
    );
  }, [resources, search]);

  const renderStoredKeyLoading = () => (
    <SafeAreaView style={shared.screen} edges={["top", "left", "right"]}>
      <StatusBar style={colorScheme === "dark" ? "light" : "dark"} />
      <View style={[styles.container, styles.emptyState]}>
        <ActivityIndicator color={colors.primary} size="large" />
        <Text style={styles.emptyBody}>Checking saved API key…</Text>
      </View>
    </SafeAreaView>
  );

  const renderAuthForm = () => (
    <SafeAreaView style={shared.screen} edges={["top", "left", "right"]}>
      <StatusBar style={colorScheme === "dark" ? "light" : "dark"} />
      <View style={styles.container}>
        <View style={styles.authSection}>
          <Text style={typography.title}>Publisher Resources</Text>
          <Text style={typography.subtitle}>Enter your API key to view your resources</Text>

          <View style={styles.formGroup}>
            <Text style={styles.label}>API Key</Text>
            <TextInput
              value={apiKey}
              onChangeText={handleApiKeyChange}
              placeholder="Enter your API key…"
              placeholderTextColor={colors.textSubtle}
              secureTextEntry
              style={styles.input}
              autoCapitalize="none"
              autoCorrect={false}
              editable={!loading}
            />
          </View>

          {error ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <Pressable
            onPress={handleSaveApiKey}
            disabled={loading || !apiKey.trim()}
            style={[shared.button, shared.primaryButton, loading && styles.disabledButton]}
          >
            <Text style={[shared.buttonText, shared.primaryButtonText]}>
              {loading ? "Authenticating…" : "Authenticate"}
            </Text>
          </Pressable>

          <Pressable onPress={goToPublicCatalog} style={styles.secondaryButton}>
            <Text style={styles.secondaryButtonText}>Back to Public Catalog</Text>
          </Pressable>

          <View style={styles.helpCard}>
            <View style={styles.helpHeaderRow}>
              <Text style={styles.helpTitle}>🔑 Where do API keys come from?</Text>
              <Pressable
                onPress={() => setShowHelp((prev) => !prev)}
                style={styles.helpToggleButton}
              >
                <Text style={styles.helpToggleText}>
                  {showHelp ? "Hide Guide" : "Setup Guide"}
                </Text>
              </Pressable>
            </View>
            <Text style={styles.helpBody}>
              Publisher API keys are generated by your MindVault API server administrator or configured in server environment variables.
            </Text>
            {showHelp ? (
              <View style={styles.helpDetails}>
                <Text style={styles.helpStep}>
                  1. Ensure your MindVault server is running and reachable.
                </Text>
                <Text style={styles.helpStep}>
                  2. Obtain an API key configured in `PUBLISHER_API_KEYS` on your server.
                </Text>
                <Text style={styles.helpStep}>
                  3. Enter the key above and tap Authenticate to access your resources.
                </Text>
              </View>
            ) : null}
          </View>

          <Text style={styles.apiHint}>API: {getApiBaseUrl()}</Text>
        </View>
      </View>

      {toast ? (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      ) : null}
    </SafeAreaView>
  );

  const renderResourcesList = () => (
    <SafeAreaView style={shared.screen} edges={["top", "left", "right"]}>
      <StatusBar style={colorScheme === "dark" ? "light" : "dark"} />
      <FlatList
        data={loading ? null : filteredResources}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <View>
                <Text style={typography.title}>My Resources</Text>
                <Text style={typography.subtitle}>Your published resources</Text>
              </View>
              <View style={{ flexDirection: "row", gap: spacing.sm }}>
                <Pressable onPress={() => setShowSettings(true)} style={styles.backButton}>
                  <Text style={styles.backButtonText}>⚙️ Settings</Text>
                </Pressable>
                <Pressable onPress={goToPublicCatalog} style={styles.backButton}>
                  <Text style={styles.backButtonText}>← Public</Text>
                </Pressable>
              </View>
            </View>

            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search your resources…"
              placeholderTextColor={colors.textSubtle}
              style={styles.searchInput}
              autoCapitalize="none"
              autoCorrect={false}
              clearButtonMode="while-editing"
            />

            {error ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorText}>{error}</Text>
                <Pressable onPress={handleRefresh} style={styles.retryButton}>
                  <Text style={styles.retryText}>Retry</Text>
                </Pressable>
              </View>
            ) : null}

            {loading ? (
              <View style={styles.skeletons}>
                {Array.from({ length: 4 }).map((_, i) => (
                  <SkeletonCard key={i} />
                ))}
              </View>
            ) : null}

            <Pressable onPress={handleLogout} style={styles.logoutButton}>
              <Text style={styles.logoutButtonText}>Logout</Text>
            </Pressable>
          </View>
        }
        renderItem={({ item }) => (
          <ResourceCard
            resource={item}
            onCopyUrl={setToast}
            editablePrice={true}
            onPriceUpdated={handlePriceUpdated}
            onTransferOwnership={handleOpenTransfer}
          />
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={() =>
          !loading ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>
                {resources.length > 0 ? "No matches" : "No resources"}
              </Text>
              <Text style={styles.emptyBody}>
                {resources.length > 0
                  ? "Try a different search term."
                  : "You haven't published any resources yet."}
              </Text>
            </View>
          ) : null
        }
      />

      {toast ? (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      ) : null}

      {transferResource ? (
        <TransferOwnershipModal
          resource={transferResource}
          visible={true}
          onClose={() => setTransferResource(null)}
          onSuccess={handleTransferSuccess}
        />
      ) : null}

      <PublisherSettings
        visible={showSettings}
        onClose={() => setShowSettings(false)}
        onApiKeySet={handleApiKeyChanged}
      />
    </SafeAreaView>
  );

  if (checkingStoredKey) return renderStoredKeyLoading();

  return authenticated ? renderResourcesList() : renderAuthForm();
}

// Styles are now generated dynamically in the component using useMemo to capture theme colors.
