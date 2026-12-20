import {
  darkColors,
  getColors,
  getNavigationTheme,
  lightColors,
  resolveColorScheme,
  shared,
  spacing,
  typography,
  type ThemeColors,
} from "./index";

const REQUIRED_COLOR_TOKENS: (keyof ThemeColors)[] = [
  "background",
  "surface",
  "text",
  "textMuted",
  "textSubtle",
  "border",
  "primary",
  "primaryMuted",
  "onPrimary",
  "success",
  "successBg",
  "warning",
  "warningBg",
  "danger",
  "dangerBg",
  "onDanger",
  "onDangerBg",
  "neutralBg",
  "cameraBackdrop",
  "onCamera",
  "dangerOverlay",
  "scrim",
];

describe("theme tokens", () => {
  it("defines every required colour token in light and dark palettes", () => {
    for (const palette of [lightColors, darkColors]) {
      for (const token of REQUIRED_COLOR_TOKENS) {
        expect(typeof palette[token]).toBe("string");
        expect(palette[token].length).toBeGreaterThan(0);
      }
    }
  });

  it("keeps the spacing scale and shared style keys", () => {
    expect(spacing).toEqual({ xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 });
    expect(Object.keys(shared).sort()).toEqual(
      [
        "badge",
        "badgeText",
        "button",
        "buttonText",
        "card",
        "primaryButton",
        "primaryButtonText",
        "screen",
      ].sort(),
    );
    expect(Object.keys(typography).sort()).toEqual(
      ["body", "caption", "cardTitle", "heading", "price", "subtitle", "title"].sort(),
    );
  });
});

describe("getNavigationTheme", () => {
  it("maps light colours into the navigation theme", () => {
    const theme = getNavigationTheme(lightColors, "light");

    expect(theme.dark).toBe(false);
    expect(theme.colors.background).toBe(lightColors.background);
    expect(theme.colors.card).toBe(lightColors.surface);
    expect(theme.colors.text).toBe(lightColors.text);
    expect(theme.colors.primary).toBe(lightColors.primary);
    expect(theme.colors.border).toBe(lightColors.border);
    expect(theme.colors.notification).toBe(lightColors.danger);
  });

  it("maps dark colours into the navigation theme", () => {
    const theme = getNavigationTheme(darkColors, "dark");

    expect(theme.dark).toBe(true);
    expect(theme.colors.background).toBe(darkColors.background);
    expect(theme.colors.card).toBe(darkColors.surface);
    expect(theme.colors.text).toBe(darkColors.text);
    expect(theme.colors.primary).toBe(darkColors.primary);
    expect(theme.colors.border).toBe(darkColors.border);
    expect(theme.colors.notification).toBe(darkColors.danger);
  });

  it("reuses the cached navigation theme for the same palette and scheme", () => {
    expect(getNavigationTheme(lightColors, "light")).toBe(
      getNavigationTheme(lightColors, "light"),
    );
    expect(getNavigationTheme(darkColors, "dark")).toBe(
      getNavigationTheme(darkColors, "dark"),
    );
    expect(getNavigationTheme(lightColors, "dark")).not.toBe(
      getNavigationTheme(darkColors, "dark"),
    );
  });
});

describe("colour scheme helpers", () => {
  it("resolves light, dark and system modes", () => {
    expect(getColors("light", "dark")).toBe(lightColors);
    expect(getColors("dark", "light")).toBe(darkColors);
    expect(getColors("system", "dark")).toBe(darkColors);
    expect(getColors("system", "light")).toBe(lightColors);
    expect(getColors("system", null)).toBe(lightColors);

    expect(resolveColorScheme("light", "dark")).toBe("light");
    expect(resolveColorScheme("dark", "light")).toBe("dark");
    expect(resolveColorScheme("system", "dark")).toBe("dark");
    expect(resolveColorScheme("system", "light")).toBe("light");
    expect(resolveColorScheme("system", null)).toBe("light");
  });
});
