import type { Copy } from "@/i18n";

/**
 * The Rust side reports errors in English. Map the common ones to one short
 * sentence in the current language so the alert detail is readable. The raw
 * text stays in the tooltip for anyone who needs it.
 */
export function describeError(raw: string | undefined, t: Copy): string | undefined {
  if (!raw) return undefined;
  const text = raw.replace(/^Error:\s*/i, "").trim();

  if (/manifest checksum does not match/i.test(text)) return t.errManifestChecksum;
  if (/manifest has no sha256 digest/i.test(text)) return t.errManifestDigest;
  if (/manifest/i.test(text)) return t.errManifest;
  if (/install not found/i.test(text)) return t.errInstallMissing;
  if (/FiveM file not found/i.test(text)) return t.errPlay;
  if (/folder not found/i.test(text)) return t.errFolderMissing;
  if (/no logs found/i.test(text)) return t.errNoLog;
  if (/network error/i.test(text)) return t.errNetwork;

  const osCode = text.match(/\(os error (\d+)\)/i);
  if (osCode) return t.errOs.replace("{n}", osCode[1]);

  return t.errSystem;
}
