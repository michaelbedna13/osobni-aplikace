import { describe, expect, it } from "vitest";
import { widgetSource } from "./widget";

describe("widget pro Scriptable", () => {
  it("doplní soukromou adresu a adresu appky, žádná zástupná slova nezůstanou", () => {
    const src = widgetSource("https://x.supabase.co/functions/v1/untrois-kalendar?t=abc", "https://a.github.io/osobni-aplikace/");
    expect(src).toContain('const FEED = "https://x.supabase.co/functions/v1/untrois-kalendar?t=abc&f=json";');
    expect(src).toContain('const APP = "https://a.github.io/osobni-aplikace/";');
    expect(src).not.toContain("__UNTROIS");
  });

  it("zavaděč i vzhled jsou platný JavaScript (Scriptable je spouští s await na nejvyšší úrovni)", async () => {
    const AsyncFunction = Object.getPrototypeOf(async () => undefined).constructor;
    expect(() => new AsyncFunction(widgetSource("https://x/f?t=1", "https://a/"))).not.toThrow();
    const { default: look } = await import("../../../widgets/scriptable/untrois-kalendar.js?raw");
    expect(look).toContain("module.exports");
    expect(look).not.toContain("__UNTROIS");
    expect(() => new AsyncFunction(look)).not.toThrow();
  });
});
