// Resolve BIP353-style payment addresses (user@domain with DNS TXT records).
// Matches Phoenix wallet's approach: DoH to Google, trust the resolver's AD bit
// for DNSSEC validation, verify the returned record name matches the queried path.
// See https://github.com/bitcoin/bips/blob/master/bip-0353.mediawiki.

export const BIP353_ADDRESS_REGEX =
  /^₿?([a-z0-9._+-]+)@([a-z0-9.-]+\.[a-z]{2,})$/i;

type DoHResponse = {
  Status: number;
  AD?: boolean;
  Answer?: { name: string; data: string; type: number }[];
};

async function fetchTxtRecord(query: string): Promise<DoHResponse> {
  const url = `https://dns.google/resolve?name=${encodeURIComponent(query)}&type=TXT`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`DoH request failed: ${response.status}`);
  }
  return response.json();
}

function parseBip21OfferParam(uri: string): string | null {
  const cleaned = uri.trim().replace(/^"|"$/g, "");
  if (!cleaned.toLowerCase().startsWith("bitcoin:")) {
    return null;
  }

  const q = cleaned.indexOf("?");
  if (q === -1) {
    return null;
  }

  const params = new URLSearchParams(cleaned.substring(q + 1));
  return params.get("lno");
}

/**
 * Parse "user@domain" (optionally ₿-prefixed) into its parts. Returns null if
 * the input doesn't look like a BIP353 / lightning address.
 */
export function parseBip353Address(
  text: string,
): { username: string; domain: string } | null {
  const m = text.trim().toLowerCase().match(BIP353_ADDRESS_REGEX);
  if (!m) {
    return null;
  }
  return { username: m[1], domain: m[2] };
}

/**
 * Resolve a BIP353 user@domain to a BOLT12 offer string via DoH TXT lookup.
 *
 * Returns null for: DoH network failure, NXDOMAIN / non-NOERROR status, no
 * matching TXT record, or a TXT record that doesn't contain a bitcoin: URI
 * with an lno parameter. In these cases the caller should fall through to
 * LNURL resolution.
 *
 * Throws when the resolver cannot confirm DNSSEC (AD flag absent): BIP353
 * requires authenticated responses, and silently falling back to LNURL in
 * that case would hide a real security failure.
 */
export async function resolveBip353Offer(
  username: string,
  domain: string,
): Promise<string | null> {
  const dnsPath = `${username}.user._bitcoin-payment.${domain}.`;

  let response: DoHResponse;
  try {
    response = await fetchTxtRecord(dnsPath);
  } catch (e) {
    console.info("BIP353 DoH fetch failed", e);
    return null;
  }

  if (response.Status !== 0) {
    return null;
  }

  const answer = response.Answer;
  if (!answer || answer.length === 0) {
    return null;
  }

  if (response.AD !== true) {
    throw new Error(
      `BIP353 DNSSEC check failed for ${username}@${domain} (resolver AD flag not set)`,
    );
  }

  const matching = answer.find((r) => r.name === dnsPath);
  if (!matching) {
    return null;
  }

  return parseBip21OfferParam(matching.data);
}
