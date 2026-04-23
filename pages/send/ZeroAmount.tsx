import { router, useLocalSearchParams } from "expo-router";
import React from "react";
import { View } from "react-native";
import { DualCurrencyInput } from "~/components/DualCurrencyInput";
import Loading from "~/components/Loading";
import { Receiver } from "~/components/Receiver";
import Screen from "~/components/Screen";
import { Button } from "~/components/ui/button";
import { Text } from "~/components/ui/text";
import { useOfferInfo } from "~/hooks/useOfferInfo";
import { BOLT12_OFFER_REGEX } from "~/lib/constants";
import { useAppStore } from "~/lib/state/appStore";

export function ZeroAmount() {
  const { invoice, comment, receiver } = useLocalSearchParams() as {
    invoice: string;
    comment: string;
    receiver?: string;
  };
  const [isLoading, setLoading] = React.useState(false);
  const [amount, setAmount] = React.useState("");
  const addressBookEntries = useAppStore((store) => store.addressBookEntries);
  const isOffer = BOLT12_OFFER_REGEX.test(invoice);
  const offerInfo = useOfferInfo(isOffer ? invoice : undefined);

  // Contacts can match on any of their addresses / offers. Look up by
  // receiver first (BIP353 / LN address) then by invoice (raw offer paste).
  const contactName = React.useMemo(() => {
    const match = (id: string | undefined) =>
      id
        ? addressBookEntries.find(
            (e) => e.addresses.includes(id) || e.offers.includes(id),
          )
        : undefined;
    return (match(receiver) ?? match(invoice))?.name;
  }, [addressBookEntries, receiver, invoice]);

  const displayDescription = offerInfo?.description || comment;

  async function submit() {
    setLoading(true);
    router.push({
      pathname: "/send/confirm",
      params: {
        invoice,
        amount,
        ...(receiver && { receiver }),
      },
    });
    setLoading(false);
  }

  return (
    <>
      <Screen title="Send" />
      <View className="flex flex-1 flex-col">
        {receiver ? (
          <View className="pt-4">
            <Receiver lightningAddress={receiver} title={contactName} />
          </View>
        ) : (
          (contactName || offerInfo?.issuer) && (
            <View className="pt-4 flex flex-col gap-1 items-center">
              <Text className="text-center text-muted-foreground font-medium2">
                Paying
              </Text>
              <Text className="text-center ios:text-xl android:text-xl font-semibold2">
                {contactName || offerInfo?.issuer}
              </Text>
              {contactName && offerInfo?.issuer && (
                <Text className="text-center text-secondary-foreground">
                  {offerInfo.issuer}
                </Text>
              )}
            </View>
          )
        )}
        <DualCurrencyInput
          amount={amount}
          setAmount={setAmount}
          description={displayDescription}
          min={1}
          isDescriptionReadOnly
        />
        <View className="p-6">
          <Button
            size="lg"
            className="flex flex-row gap-2"
            onPress={submit}
            disabled={!+amount || isLoading}
          >
            {isLoading && <Loading className="text-primary-foreground" />}
            <Text>Next</Text>
          </Button>
        </View>
      </View>
    </>
  );
}
