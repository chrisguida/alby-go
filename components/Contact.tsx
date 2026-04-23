import { darken, lighten } from "colorizr";
import pastellify from "pastellify";
import { TouchableOpacity, View } from "react-native";
import { TrashLineIcon } from "~/components/Icons";
import { Text } from "~/components/ui/text";
import { initiatePaymentFlow } from "~/lib/initiatePaymentFlow";
import { useColorScheme } from "~/lib/useColorScheme";

function formatOfferPreview(offer: string): string {
  if (offer.length <= 20) {
    return offer;
  }
  return `${offer.slice(0, 6)}…${offer.slice(-10)}`;
}

export default function Contact({
  lnAddress,
  name,
  onDelete,
  payIdentifier,
  offer,
}: {
  lnAddress: string;
  name?: string;
  onDelete?: () => void;
  // What to actually pay when tapped. Defaults to lnAddress. For offer-only
  // contacts, pass the lno1... string here; lnAddress can be a shorter display
  // form (e.g. a truncated offer or the issuer name).
  payIdentifier?: string;
  // Primary BOLT12 offer stored on this contact, if any. Rendered as a small
  // truncated preview so users can eyeball whether a given lno1... string
  // they're about to paste matches the one saved here.
  offer?: string;
}) {
  const { isDarkColorScheme } = useColorScheme();

  const baseColor = pastellify(lnAddress || "contact", { toCSS: true });
  const lightColor = lighten(baseColor, 10);
  const darkColor = darken(baseColor, 30);

  return (
    <TouchableOpacity
      className="flex flex-row items-center gap-4 px-6 py-3"
      onPress={async () => {
        await initiatePaymentFlow(payIdentifier ?? lnAddress);
      }}
    >
      <View
        className="h-10 w-10 flex items-center justify-center rounded-full"
        style={{
          backgroundColor: isDarkColorScheme ? darkColor : lightColor,
        }}
      >
        <Text
          className="ios:text-2xl android:text-xl font-semibold2"
          style={{
            color: isDarkColorScheme ? lightColor : darkColor,
          }}
        >
          {name?.[0]?.toUpperCase() || lnAddress[0]?.toUpperCase() || "SN"}
        </Text>
      </View>
      <View className="flex flex-1 flex-col min-w-0">
        <Text
          className="ios:text-lg android:text-base font-semibold2"
          numberOfLines={1}
        >
          {name || lnAddress}
        </Text>
        <Text className="text-secondary-foreground" numberOfLines={1}>
          {lnAddress}
        </Text>
        {offer && offer !== lnAddress && (
          <Text className="text-muted-foreground text-xs" numberOfLines={1}>
            ₿ {formatOfferPreview(offer)}
          </Text>
        )}
      </View>
      {onDelete && (
        <TouchableOpacity className="py-2 px-4 -mr-2" onPress={onDelete}>
          <TrashLineIcon
            width={18}
            height={18}
            className="text-muted-foreground"
          />
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );
}
