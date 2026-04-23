import React from "react";
import { BOLT12_OFFER_REGEX } from "~/lib/constants";
import { useAppStore } from "~/lib/state/appStore";

export type OfferInfo = {
  offer: string;
  issuer?: string;
  description?: string;
  amount?: number;
};

/**
 * Fetch BOLT12 offer metadata from the connected NWC wallet service via
 * get_offer_info (NIP-47 #1952). Returns null until the fetch completes or
 * if the input isn't an offer string. Silently returns null on error —
 * wallet services that don't implement get_offer_info should not break the
 * payment UI.
 */
export function useOfferInfo(input: string | undefined): OfferInfo | null {
  const nwcClient = useAppStore((store) => store.nwcClient);
  const [info, setInfo] = React.useState<OfferInfo | null>(null);

  React.useEffect(() => {
    if (!input || !BOLT12_OFFER_REGEX.test(input) || !nwcClient) {
      setInfo(null);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        // Escape hatch: executeNip47Request is a public method on NWCClient.
        // Typed payOffer / getOfferInfo wrappers don't exist in @getalby/sdk
        // yet; when they land, swap over.
        const result = (await (
          nwcClient as unknown as {
            executeNip47Request: (
              method: string,
              params: Record<string, unknown>,
              validator: (r: unknown) => boolean,
            ) => Promise<{
              offer?: string;
              issuer?: string;
              description?: string;
              amount?: number;
            }>;
          }
        ).executeNip47Request(
          "get_offer_info",
          { offer: input },
          (r) => !!r,
        )) as {
          issuer?: string;
          description?: string;
          amount?: number;
        };

        if (cancelled) {
          return;
        }
        setInfo({
          offer: input,
          issuer: result.issuer,
          description: result.description,
          amount: result.amount,
        });
      } catch (e) {
        console.info("get_offer_info not available or failed", e);
        if (!cancelled) {
          setInfo(null);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [input, nwcClient]);

  return info;
}
