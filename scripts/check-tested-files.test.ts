import {
  findUntestedFiles,
  formatReport,
  hasMatchingTest,
  isSourceFile,
  isTestFile,
  isTypeOnlyFile,
  parseArgs,
} from "./check-tested-files";

describe("isTestFile", () => {
  it.each([
    "src/api/publishers.test.ts",
    "src/components/ResourceCard.test.tsx",
    "src/screens/ScannerScreen.interactions.test.tsx",
    "src/api/foo.spec.ts",
    "src/api/__tests__/foo.ts",
    "src/__mocks__/storage.ts",
    "src/test-utils/index.tsx",
  ])("treats %s as a test file", (file) => {
    expect(isTestFile(file)).toBe(true);
  });

  it.each(["src/api/publishers.ts", "src/components/ResourceCard.tsx", "src/types.ts"])(
    "does not treat %s as a test file",
    (file) => {
      expect(isTestFile(file)).toBe(false);
    }
  );
});

describe("isTypeOnlyFile", () => {
  it.each([
    "src/types.ts",
    "src/types/index.ts",
    "src/api/foo.d.ts",
    "src/config/types.tsx",
    "src/api/foo.types.ts",
  ])("treats %s as a type-only file", (file) => {
    expect(isTypeOnlyFile(file)).toBe(true);
  });

  it.each(["src/services/storage.ts", "src/api/publishers.test.ts"])(
    "does not treat %s as a type-only file",
    (file) => {
      expect(isTypeOnlyFile(file)).toBe(false);
    }
  );
});

describe("isSourceFile", () => {
  it("accepts normal source files and skips tests, type-only files and other files", () => {
    expect(isSourceFile("src/services/wallet.ts")).toBe(true);
    expect(isSourceFile("src/components/ResourceCard.tsx")).toBe(true);
    expect(isSourceFile("src/services/wallet.test.ts")).toBe(false);
    expect(isSourceFile("src/types.ts")).toBe(false);
    expect(isSourceFile("src/api/__contract__/openapi.snapshot.json")).toBe(false);
  });
});

describe("hasMatchingTest", () => {
  const source = "src/services/wallet.ts";

  it("matches a test beside the source file", () => {
    expect(hasMatchingTest(source, ["src/services/wallet.test.ts"])).toBe(true);
    expect(hasMatchingTest(source, ["src/services/wallet.test.tsx"])).toBe(true);
    expect(hasMatchingTest(source, ["src/services/wallet.spec.ts"])).toBe(true);
  });

  it("matches extra test files with the same base name", () => {
    expect(hasMatchingTest(source, ["src/services/wallet.extra.test.ts"])).toBe(true);
  });

  it("matches a test in a sibling __tests__ directory", () => {
    expect(hasMatchingTest(source, ["src/services/__tests__/wallet.test.ts"])).toBe(true);
  });

  it("does not match tests for another file or in a nested directory", () => {
    expect(hasMatchingTest(source, ["src/services/storage.test.ts"])).toBe(false);
    expect(hasMatchingTest(source, ["src/api/__contract__/wallet.test.ts"])).toBe(false);
    expect(hasMatchingTest("src/api/publishers.ts", ["src/api/__contract__/publishers.test.ts"])).toBe(
      false
    );
  });
});

describe("findUntestedFiles", () => {
  it("returns only source files without a matching test, sorted", () => {
    const files = [
      "src/services/wallet.ts",
      "src/services/storage.ts",
      "src/services/storage.test.ts",
      "src/components/AgentStatusCard.tsx",
      "src/components/EditPriceSheet.tsx",
      "src/components/EmptyState.tsx",
      "src/components/EmptyState.test.tsx",
      "src/types.ts",
      "src/test-utils/index.tsx",
      "src/api/__tests__/publishers.test.ts",
      "src/api/publishers.ts",
    ];

    expect(findUntestedFiles(files)).toEqual([
      "src/components/AgentStatusCard.tsx",
      "src/components/EditPriceSheet.tsx",
      "src/services/wallet.ts",
    ]);
  });

  it("returns an empty list when every source file has a test", () => {
    expect(
      findUntestedFiles([
        "src/services/wallet.ts",
        "src/services/wallet.test.ts",
        "src/types.ts",
      ])
    ).toEqual([]);
  });
});

describe("formatReport", () => {
  it("lists each untested file with a count", () => {
    const report = formatReport([
      "src/components/AgentStatusCard.tsx",
      "src/components/EditPriceSheet.tsx",
    ]);

    expect(report).toContain("Source files without a matching test:");
    expect(report).toContain("  - src/components/AgentStatusCard.tsx");
    expect(report).toContain("  - src/components/EditPriceSheet.tsx");
    expect(report).toContain("2 source files with no matching test.");
  });

  it("uses a singular count for one file and notes strict mode", () => {
    const report = formatReport(["src/services/wallet.ts"], true);

    expect(report).toContain("1 source file with no matching test.");
    expect(report).toContain("Strict mode");
  });

  it("reports success when nothing is missing", () => {
    expect(formatReport([])).toBe("All source files have a matching test.\n");
  });
});

describe("parseArgs", () => {
  it("defaults to scanning src in non-strict mode", () => {
    expect(parseArgs([])).toEqual({ root: "src", strict: false });
  });

  it("parses --strict and --root", () => {
    expect(parseArgs(["--strict"])).toEqual({ root: "src", strict: true });
    expect(parseArgs(["--root", "app"])).toEqual({ root: "app", strict: false });
    expect(parseArgs(["--root=app", "--strict"])).toEqual({ root: "app", strict: true });
  });

  it("rejects missing root values and unknown arguments", () => {
    expect(() => parseArgs(["--root"])).toThrow("--root requires a directory");
    expect(() => parseArgs(["--root", "--strict"])).toThrow("--root requires a directory");
    expect(() => parseArgs(["--root="])).toThrow("--root requires a directory");
    expect(() => parseArgs(["--unknown"])).toThrow("Unknown argument: --unknown");
  });
});
