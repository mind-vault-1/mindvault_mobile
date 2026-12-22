import { parseResourceId } from "../resourceLinks";

describe("parseResourceId", () => {
  it.each<[string, string]>([
    ["mindvault://resources/abc", "abc"],
    ["https://mindvault.app/resources/abc", "abc"],
    ["http://localhost:3000/resources/hello%20world", "hello world"],
  ])("parses %s", (url, expected) => {
    expect(parseResourceId(url)).toBe(expected);
  });

  it.each<string>([
    "",
    "mindvault://resources/",
    "mindvault://other/abc",
    "https://mindvault.app/not-resources/abc",
    "https://mindvault.app/resources/a/b",
    "not-a-url",
  ])("rejects %s", (url) => {
    expect(parseResourceId(url)).toBeNull();
  });
});

describe("parseResourceId – encoded IDs", () => {
  it("decodes a percent-encoded resource id from an https URL", () => {
    expect(parseResourceId("https://mindvault.app/resources/my%20resource%2Fpath")).toBe(
      "my resource/path"
    );
  });

  it("decodes a percent-encoded resource id from a mindvault deep link", () => {
    expect(parseResourceId("mindvault://resources/abc%40def")).toBe("abc@def");
  });

  it("decodes a unicode-escaped id correctly", () => {
    expect(parseResourceId("https://mindvault.app/resources/caf%C3%A9")).toBe("café");
  });
});

describe("parseResourceId – trailing slashes and query strings", () => {
  it("accepts an https URL with a trailing slash after the id (trailing slash is equivalent)", () => {
    expect(parseResourceId("https://mindvault.app/resources/abc/")).toBe("abc");
  });

  it("ignores query string parameters and returns just the id", () => {
    expect(parseResourceId("https://mindvault.app/resources/abc?ref=share")).toBe("abc");
  });

  it("ignores a URL fragment and returns just the id", () => {
    expect(parseResourceId("https://mindvault.app/resources/abc#section")).toBe("abc");
  });

  it("ignores query params on a mindvault deep link", () => {
    expect(parseResourceId("mindvault://resources/xyz?campaign=email")).toBe("xyz");
  });
});

describe("parseResourceId – scheme rejection", () => {
  it("rejects an ftp URL", () => {
    expect(parseResourceId("ftp://mindvault.app/resources/abc")).toBeNull();
  });

  it("rejects a custom-scheme URL that is not mindvault", () => {
    expect(parseResourceId("otherscheme://resources/abc")).toBeNull();
  });

  it("rejects a bare resource path with no scheme", () => {
    expect(parseResourceId("/resources/abc")).toBeNull();
  });
});

describe("parseResourceId – empty and invalid ids", () => {
  it("rejects an https URL whose id segment is empty", () => {
    expect(parseResourceId("https://mindvault.app/resources/")).toBeNull();
  });

  it("rejects a mindvault URL whose id segment is empty", () => {
    expect(parseResourceId("mindvault://resources/")).toBeNull();
  });

  it("rejects a URL with no path at all", () => {
    expect(parseResourceId("https://mindvault.app")).toBeNull();
  });

  it("rejects a null-ish empty string", () => {
    expect(parseResourceId("")).toBeNull();
  });
});

describe("parseResourceId – both accepted schemes", () => {
  it("accepts the mindvault custom scheme", () => {
    expect(parseResourceId("mindvault://resources/book-123")).toBe("book-123");
  });

  it("accepts https", () => {
    expect(parseResourceId("https://app.mindvault.io/resources/book-456")).toBe("book-456");
  });

  it("accepts http (e.g. localhost in development)", () => {
    expect(parseResourceId("http://localhost:8080/resources/dev-id")).toBe("dev-id");
  });
});
