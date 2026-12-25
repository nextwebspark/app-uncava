import { toBrowsableUrl } from "./url";

/** `https://www.harbour.ae/about` as `harbour.ae`, the server's `WebsiteDomain`; null for no usable address. */
export function websiteDomain(website: string | null | undefined): string | null {
  const url = toBrowsableUrl(website);
  return url ? new URL(url).hostname.toLowerCase().replace(/^www\./, "") : null;
}
