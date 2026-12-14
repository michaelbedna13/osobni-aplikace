import { describe, expect, it } from "vitest";
import { widgetSource } from "./widget";

describe("widget pro Scriptable", () => {
  it("doplní soukromou adresu a adresu appky, žádná zástupná slova nezůstanou", () => {
    const src = widgetSource("https://x.supabase.co/functions/v1/untrois-kalendar?t=abc", "https://a.github.io/osobni-aplikace/");
    expect(src).toContain('const FEED = "https://x.supabase.co/functions/v1/untrois-kalendar?t=abc&f=json";');
    expect(src).toContain('const APP = "https://a.github.io/osobni-aplikace/";');
    expect(src).not.toContain("__UNTROIS");
  });

  it("je to platný JavaScript (Scriptable ho spouští s await na nejvyšší úrovni)", () => {
    const src = widgetSource("https://x/f?t=1", "https://a/");
    const AsyncFunction = Object.getPrototypeOf(async () => undefined).constructor;
    expect(() => new AsyncFunction(src)).not.toThrow();
  });
});
