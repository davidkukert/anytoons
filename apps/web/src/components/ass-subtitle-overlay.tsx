"use client";

import React, { useEffect, useMemo, useState } from "react";
import type { SubtitleStylePreferences } from "@anytoons/shared";

interface AssStyleDef {
  name: string;
  fontName: string;
  fontSize: number;
  primaryColor: string;
  outlineColor: string;
  bold: boolean;
  italic: boolean;
  outline: number;
  alignment: number;
  marginV: number;
}

interface AssSegment {
  text: string;
  color?: string;
  bold?: boolean;
  italic?: boolean;
  fontSizeScale?: number;
}

interface AssDialogueEvent {
  start: number;
  end: number;
  styleName: string;
  alignmentOverride?: number;
  pos?: { x: number; y: number };
  segments: AssSegment[];
}

interface ParsedAssScript {
  playResX: number;
  playResY: number;
  styles: Map<string, AssStyleDef>;
  events: AssDialogueEvent[];
}

function parseAssTime(value: string): number {
  const parts = value.trim().split(":");
  if (parts.length !== 3) return 0;
  const h = Number(parts[0]) || 0;
  const m = Number(parts[1]) || 0;
  const s = Number(parts[2]) || 0;
  return h * 3600 + m * 60 + s;
}

function assColorToCss(raw: string | undefined, fallback: string): string {
  if (!raw) return fallback;
  const cleaned = raw.replace(/^&H/i, "").replace(/&$/, "").trim();
  // ASS uses AABBGGRR or BBGGRR
  const hex = cleaned.length === 8 ? cleaned.slice(2) : cleaned.padStart(6, "0");
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) return fallback;
  const bb = hex.slice(0, 2);
  const gg = hex.slice(2, 4);
  const rr = hex.slice(4, 6);
  return `#${rr}${gg}${bb}`;
}

function parseOverrideText(rawText: string, baseStyle: AssStyleDef) {
  let alignmentOverride: number | undefined;
  let pos: { x: number; y: number } | undefined;

  let currentColor = baseStyle.primaryColor;
  let currentBold = baseStyle.bold;
  let currentItalic = baseStyle.italic;
  let currentScale = 1;

  const segments: AssSegment[] = [];
  const tokenRegex = /(\{[^}]*\})|([^{]+)/g;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(rawText)) !== null) {
    if (match[1]) {
      const tags = match[1].slice(1, -1);
      const anMatch = tags.match(/\\an([1-9])/);
      if (anMatch) alignmentOverride = Number(anMatch[1]);

      const posMatch = tags.match(/\\pos\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*\)/);
      if (posMatch) {
        pos = { x: Number(posMatch[1]), y: Number(posMatch[2]) };
      }

      const bMatch = tags.match(/\\b([01])/);
      if (bMatch) currentBold = bMatch[1] === "1";

      const iMatch = tags.match(/\\i([01])/);
      if (iMatch) currentItalic = iMatch[1] === "1";

      const cMatch = tags.match(/\\(?:1?c)(&H[0-9a-fA-F]+&?)/);
      if (cMatch) {
        currentColor = assColorToCss(cMatch[1], baseStyle.primaryColor);
      }

      const fsMatch = tags.match(/\\fs([0-9.]+)/);
      if (fsMatch && baseStyle.fontSize > 0) {
        currentScale = Math.max(0.5, Math.min(2.5, Number(fsMatch[1]) / baseStyle.fontSize));
      }
    } else if (match[2]) {
      const text = match[2].replace(/\\N/g, "\n").replace(/\\n/g, "\n").replace(/\\h/g, " ");
      if (text) {
        segments.push({
          text,
          color: currentColor,
          bold: currentBold,
          italic: currentItalic,
          fontSizeScale: currentScale,
        });
      }
    }
  }

  return { alignmentOverride, pos, segments };
}

function parseAssScript(content: string): ParsedAssScript {
  let playResX = 1280;
  let playResY = 720;
  const styles = new Map<string, AssStyleDef>();
  const events: AssDialogueEvent[] = [];

  const defaultStyle: AssStyleDef = {
    name: "Default",
    fontName: "Arial",
    fontSize: 40,
    primaryColor: "#ffffff",
    outlineColor: "#09090d",
    bold: true,
    italic: false,
    outline: 2.5,
    alignment: 2,
    marginV: 28,
  };
  styles.set("Default", defaultStyle);

  let section = "";
  let styleFields: string[] = [];
  let eventFields: string[] = [];

  const lines = content.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith(";")) continue;

    if (line.startsWith("[") && line.endsWith("]")) {
      section = line.slice(1, -1).toLowerCase();
      continue;
    }

    if (section === "script info") {
      if (line.toLowerCase().startsWith("playresx:")) {
        playResX = Number(line.split(":")[1]?.trim()) || 1280;
      } else if (line.toLowerCase().startsWith("playresy:")) {
        playResY = Number(line.split(":")[1]?.trim()) || 720;
      }
    } else if (section === "v4+ styles" || section === "v4 styles") {
      if (line.startsWith("Format:")) {
        styleFields = line
          .slice(7)
          .split(",")
          .map((s) => s.trim().toLowerCase());
      } else if (line.startsWith("Style:")) {
        const vals = line
          .slice(6)
          .split(",")
          .map((s) => s.trim());
        const get = (field: string) => {
          const idx = styleFields.indexOf(field);
          return idx >= 0 ? vals[idx] : undefined;
        };
        const name = get("name") || "Default";
        styles.set(name, {
          name,
          fontName: get("fontname") || "Arial",
          fontSize: Number(get("fontsize")) || 40,
          primaryColor: assColorToCss(get("primarycolour"), "#ffffff"),
          outlineColor: assColorToCss(get("outlinecolour"), "#09090d"),
          bold: get("bold") === "-1" || get("bold") === "1",
          italic: get("italic") === "-1" || get("italic") === "1",
          outline: Number(get("outline")) || 2,
          alignment: Number(get("alignment")) || 2,
          marginV: Number(get("marginv")) || 28,
        });
      }
    } else if (section === "events") {
      if (line.startsWith("Format:")) {
        eventFields = line
          .slice(7)
          .split(",")
          .map((s) => s.trim().toLowerCase());
      } else if (line.startsWith("Dialogue:")) {
        const payload = line.slice(9).trim();
        const textIndex =
          eventFields.length > 0 ? eventFields.indexOf("text") : 9;
        const limit = textIndex >= 0 ? textIndex : 9;

        const parts: string[] = [];
        let cursor = 0;
        for (let i = 0; i < limit; i++) {
          const comma = payload.indexOf(",", cursor);
          if (comma === -1) break;
          parts.push(payload.slice(cursor, comma).trim());
          cursor = comma + 1;
        }
        parts.push(payload.slice(cursor));

        const get = (field: string, fallbackIdx: number) => {
          const idx = eventFields.indexOf(field);
          return parts[idx >= 0 ? idx : fallbackIdx] ?? "";
        };

        const start = parseAssTime(get("start", 1));
        const end = parseAssTime(get("end", 2));
        const styleName = get("style", 3) || "Default";
        const rawText = parts[limit] ?? "";
        const style = styles.get(styleName) ?? defaultStyle;
        const parsed = parseOverrideText(rawText, style);

        if (parsed.segments.length > 0 && end > start) {
          events.push({
            start,
            end,
            styleName,
            alignmentOverride: parsed.alignmentOverride,
            pos: parsed.pos,
            segments: parsed.segments,
          });
        }
      }
    }
  }

  return { playResX, playResY, styles, events };
}

interface AssSubtitleOverlayProps {
  url: string;
  currentTime: number;
  stylePrefs: SubtitleStylePreferences;
}

export function AssSubtitleOverlay({
  url,
  currentTime,
  stylePrefs,
}: AssSubtitleOverlayProps) {
  const [script, setScript] = useState<ParsedAssScript | null>(null);

  useEffect(() => {
    let active = true;
    fetch(url)
      .then((res) => (res.ok ? res.text() : ""))
      .then((text) => {
        if (active && text) {
          setScript(parseAssScript(text));
        }
      })
      .catch(() => {
        if (active) setScript(null);
      });
    return () => {
      active = false;
    };
  }, [url]);

  const activeEvents = useMemo(() => {
    if (!script) return [];
    return script.events.filter(
      (ev) => currentTime >= ev.start && currentTime <= ev.end
    );
  }, [script, currentTime]);

  if (!script || activeEvents.length === 0) return null;

  const userScale =
    stylePrefs.fontSize === "sm"
      ? 0.85
      : stylePrefs.fontSize === "lg"
      ? 1.2
      : stylePrefs.fontSize === "xl"
      ? 1.4
      : 1;

  const topEvents: AssDialogueEvent[] = [];
  const middleEvents: AssDialogueEvent[] = [];
  const bottomEvents: AssDialogueEvent[] = [];
  const positionedEvents: AssDialogueEvent[] = [];

  for (const ev of activeEvents) {
    if (ev.pos) {
      positionedEvents.push(ev);
      continue;
    }
    const style = script.styles.get(ev.styleName) ?? script.styles.get("Default")!;
    const align = ev.alignmentOverride ?? style.alignment;
    if (align >= 7) topEvents.push(ev);
    else if (align >= 4) middleEvents.push(ev);
    else bottomEvents.push(ev);
  }

  const renderEventLine = (ev: AssDialogueEvent, idx: number) => {
    const style = script.styles.get(ev.styleName) ?? script.styles.get("Default")!;
    const align = ev.alignmentOverride ?? style.alignment;
    const textAlign: React.CSSProperties["textAlign"] =
      align === 1 || align === 4 || align === 7
        ? "left"
        : align === 3 || align === 6 || align === 9
        ? "right"
        : "center";

    const basePx = Math.max(14, Math.min(34, (style.fontSize / script.playResY) * 440)) * userScale;

    return (
      <div
        key={`${ev.start}-${idx}`}
        style={{
          textAlign,
          fontFamily: `${style.fontName}, system-ui, sans-serif`,
          fontSize: `${basePx}px`,
          lineHeight: 1.3,
          textShadow: `0 0 4px ${style.outlineColor}, 0 2px 6px rgba(0,0,0,0.95), 1px 1px 0 ${style.outlineColor}, -1px -1px 0 ${style.outlineColor}`,
        }}
        className="max-w-[90%] whitespace-pre-wrap px-3 py-0.5"
      >
        {ev.segments.map((seg, sIdx) => (
          <span
            key={sIdx}
            style={{
              color: seg.color || style.primaryColor,
              fontWeight: seg.bold ? 800 : 500,
              fontStyle: seg.italic ? "italic" : "normal",
              fontSize: seg.fontSizeScale ? `${seg.fontSizeScale}em` : undefined,
            }}
          >
            {seg.text}
          </span>
        ))}
      </div>
    );
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden select-none">
      {/* Top aligned (an7, an8, an9) */}
      {topEvents.length > 0 && (
        <div className="absolute inset-x-0 top-5 flex flex-col items-center gap-1">
          {topEvents.map(renderEventLine)}
        </div>
      )}

      {/* Middle aligned (an4, an5, an6) */}
      {middleEvents.length > 0 && (
        <div className="absolute inset-x-0 top-1/2 flex -translate-y-1/2 flex-col items-center gap-1">
          {middleEvents.map(renderEventLine)}
        </div>
      )}

      {/* Bottom aligned (an1, an2, an3) */}
      {bottomEvents.length > 0 && (
        <div
          className="absolute inset-x-0 flex flex-col items-center gap-1"
          style={{ bottom: `${Math.max(48, stylePrefs.bottomOffset * 4 + 28)}px` }}
        >
          {bottomEvents.map(renderEventLine)}
        </div>
      )}

      {/* Absolute \pos(x,y) events */}
      {positionedEvents.map((ev, idx) => {
        const leftPct = ((ev.pos!.x / script.playResX) * 100).toFixed(2);
        const topPct = ((ev.pos!.y / script.playResY) * 100).toFixed(2);
        return (
          <div
            key={`pos-${idx}`}
            style={{
              position: "absolute",
              left: `${leftPct}%`,
              top: `${topPct}%`,
              transform: "translate(-50%, -50%)",
            }}
          >
            {renderEventLine(ev, idx)}
          </div>
        );
      })}
    </div>
  );
}
