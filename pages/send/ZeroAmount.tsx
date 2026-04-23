import { router, useLocalSearchParams } from "expo-router";
import React from "react";
import { View } from "react-native";
import { DualCurrencyInput } from "~/components/DualCurrencyInput";
import Loading from "~/components/Loading";
import { Receiver } from "~/components/Receiver";
import Screen from "~/components/Screen";
import { Button } from "~/components/ui/button";
import { Text } from "~/components/ui/text";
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
  const contactName = React.useMemo(() => {
    if (!receiver) {
      return undefined;
    }
    return addressBookEntries.find(
      (entry) => entry.lightningAddress === receiver,
    )?.name;
  }, [addressBookEntries, receiver]);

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
        {receiver && (
          <View className="pt-4">
            <Receiver lightningAddress={receiver} title={contactName} />
          </View>
        )}
        <DualCurrencyInput
          amount={amount}
          setAmount={setAmount}
          description={comment}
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
