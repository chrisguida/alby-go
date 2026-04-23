import { Invoice } from "@getalby/lightning-tools/bolt11";
import { router } from "expo-router";
import { lnurl as lnurlLib } from "lib/lnurl";
import { parseBip353Address, resolveBip353Offer } from "~/lib/bip353";
import { BOLT12_OFFER_REGEX } from "~/lib/constants";
import { errorToast } from "~/lib/errorToast";
import { convertMerchantQRToLightningAddress } from "~/lib/merchants";

export async function initiatePaymentFlow(
  text: string,
  amount = "",
): Promise<boolean> {
  // Some apps use uppercased LIGHTNING: prefixes
  text = text.toLowerCase();
  console.info("loading payment", text);
  const originalText = text;

  try {
    if (text.startsWith("bitcoin:")) {
      const universalUrl = text.replace("bitcoin:", "http://");
      const url = new URL(universalUrl);
      const lightningParam = url.searchParams.get("lightning");
      if (!lightningParam) {
        throw new Error("No lightning param found in bitcoin payment link");
      }
      text = lightningParam;
    }

    if (text.startsWith("lightning:")) {
      text = text.substring("lightning:".length);
    }

    // convert picknpay QRs to lighnting addresses
    const merchantLightningAddress = convertMerchantQRToLightningAddress(text);
    if (merchantLightningAddress) {
      text = merchantLightningAddress;
    }

    // For user@domain inputs, try BIP353 DNS resolution first. On success,
    // route the returned offer through the amount-entry screen. If the address
    // has no BIP353 record we fall through to the LNURL path below. A DNSSEC
    // failure is surfaced as an error rather than silently downgrading.
    const bip353 = parseBip353Address(text);
    if (bip353) {
      const offer = await resolveBip353Offer(bip353.username, bip353.domain);
      if (offer) {
        router.navigate({
          pathname: "/send/0-amount",
          params: {
            invoice: offer,
            comment: "",
            receiver: `${bip353.username}@${bip353.domain}`,
          },
        });
        return true;
      }
    }

    const lnurl = lnurlLib.findLnurl(text);
    console.info("Checked lnurl value", text, lnurl);

    if (lnurl) {
      const lnurlDetails = await lnurlLib.getDetails(lnurl);

      if (
        lnurlDetails.tag !== "payRequest" &&
        lnurlDetails.tag !== "withdrawRequest"
      ) {
        throw new Error("LNURL tag not supported");
      }

      if (lnurlDetails.tag === "withdrawRequest") {
        router.navigate({
          pathname: "/receive/withdraw",
          params: { url: lnurl },
        });
        return true;
      }

      if (lnurlDetails.tag === "payRequest") {
        router.navigate({
          pathname: "/send/lnurl-pay",
          params: {
            lnurlDetailsJSON: JSON.stringify(lnurlDetails),
            receiver: lnurl,
            amount,
          },
        });
        return true;
      }
    } else if (BOLT12_OFFER_REGEX.test(text)) {
      // BOLT12 offer: route through the amount-entry screen. Offers may
      // encode a fixed amount, but we don't decode client-side — the user
      // types the amount and the NWC server validates.
      router.navigate({
        pathname: "/send/0-amount",
        params: {
          invoice: text,
          comment: "",
        },
      });
      return true;
    } else {
      // Check if this is a valid invoice
      const invoice = new Invoice({ pr: text });

      if (invoice.satoshi === 0) {
        router.navigate({
          pathname: "/send/0-amount",
          params: {
            invoice: text,
            comment: invoice.description,
          },
        });
        return true;
      }

      router.navigate({
        pathname: "/send/confirm",
        params: { invoice: text },
      });
      return true;
    }
  } catch (error) {
    console.error("failed to load payment", originalText, error);
    errorToast(error, "Failed to load payment");
  }

  return false;
}
