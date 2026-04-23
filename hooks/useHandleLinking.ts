import * as Linking from "expo-linking";
import { useEffect, useRef } from "react";
import { handleLink } from "~/lib/link";
import { useAppStore } from "~/lib/state/appStore";
import { useSession } from "./useSession";

export function useHandleLinking() {
  const { hasSession } = useSession();
  const isOnboarded = useAppStore((store) => store.isOnboarded);
  const wallets = useAppStore((store) => store.wallets);
  const url = Linking.useLinkingURL();
  // Linking.useLinkingURL() holds onto the last URL forever, so the effect
  // would re-fire (and re-navigate) every time any other dep changed. Track
  // the URL we've already handled and skip re-dispatch.
  const lastHandledUrl = useRef<string | null>(null);

  useEffect(() => {
    // Do not process any deep links until the user is onboarded and authenticated.
    // This prevents redirect loops between the deep link and /unlock, /onboarding.
    // Wallet-add / wallet-auth schemes are exempt from the wallets.length check so
    // that a fresh install can bootstrap its first wallet via a deep link.
    const isWalletBootstrapLink =
      !!url &&
      (url.startsWith("nostr+walletconnect:") ||
        url.startsWith("nostr+walletauth:") ||
        url.startsWith("nostr+walletauth+alby:") ||
        url.startsWith("nostrnwc:") ||
        url.startsWith("nostrnwc+alby:"));

    if (
      !hasSession ||
      !isOnboarded ||
      (!wallets.length && !isWalletBootstrapLink)
    ) {
      return;
    }

    if (!url || lastHandledUrl.current === url) {
      return;
    }
    lastHandledUrl.current = url;

    (async () => {
      await handleLink(url);
    })();
  }, [url, hasSession, isOnboarded, wallets.length]);
}
