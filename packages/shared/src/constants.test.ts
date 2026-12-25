import { describe, expect, test } from "bun:test";
import {
  DEFAULT_SUBTITLE_STYLE,
  formatDuration,
  KIDS_ALLOWED_AGE_RATINGS,
  slugify,
  WATCHLIST_STATUSES,
  WEEKDAYS,
} from "./constants";

describe("@anytoons/shared utilities", () => {
  test("formatDuration handles seconds, minutes and hours", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(65)).toBe("1:05");
    expect(formatDuration(1440)).toBe("24:00");
    expect(formatDuration(3661)).toBe("1:01:01");
    expect(formatDuration(-10)).toBe("0:00");
  });

  test("slugify normalizes Portuguese accents and special characters", () => {
    expect(slugify("Frieren e a Jornada para o Além")).toBe(
      "frieren-e-a-jornada-para-o-alem"
    );
    expect(slugify("Soul Land (Douluo Dalu)!")).toBe("soul-land-douluo-dalu");
    expect(slugify("  Ação & Ficção Científica  ")).toBe(
      "acao-ficcao-cientifica"
    );
  });

  test("domain constants have expected shapes", () => {
    expect(KIDS_ALLOWED_AGE_RATINGS).toEqual(["L", "10", "12"]);
    expect(WATCHLIST_STATUSES).toHaveLength(5);
    expect(WEEKDAYS).toHaveLength(7);
    expect(DEFAULT_SUBTITLE_STYLE.fontSize).toBe("md");
  });
});
