import { describe, expect, test } from "bun:test";
import { selectRenditions } from "./transcoder";

describe("@anytoons/worker transcoder renditions", () => {
  test("generates 1080p, 720p and 480p for Full HD source", () => {
    const specs = selectRenditions(1080);
    expect(specs.map((s) => s.name)).toEqual(["1080p", "720p", "480p"]);
  });

  test("does not upscale 720p video to 1080p", () => {
    const specs = selectRenditions(720);
    expect(specs.map((s) => s.name)).toEqual(["720p", "480p"]);
  });

  test("keeps native even height for low-resolution sources", () => {
    const specs = selectRenditions(360);
    expect(specs).toHaveLength(1);
    expect(specs[0].height).toBe(360);
    expect(specs[0].name).toBe("360p");
  });
});
