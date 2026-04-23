import { Invoice } from "@getalby/lightning-tools/bolt11";
import { Link, router, useLocalSearchParams, useNavigation } from "expo-router";
import React from "react";
import { Platform, Pressable, View } from "react-native";
import Alert from "~/components/Alert";
import { AlertCircleIcon, ZapIcon } from "~/components/Icons";
import Loading from "~/components/Loading";
import { LongTextBottomSheet } from "~/components/LongTextBottomSheet";
import { Receiver } from "~/components/Receiver";
import Screen from "~/components/Screen";
import { Button } from "~/components/ui/button";
import { Text } from "~/components/ui/text";
import { WalletSwitcher } from "~/components/WalletSwitcher";
import { useGetFiatAmount } from "~/hooks/useGetFiatAmount";
import { useOfferInfo } from "~/hooks/useOfferInfo";
import { useTransactions } from "~/hooks/useTransactions";
import { ALBY_LIGHTNING_ADDRESS, BOLT12_OFFER_REGEX } from "~/lib/constants";
import { errorToast } from "~/lib/errorToast";
import { useAppStore } from "~/lib/state/appStore";
import { cn } from "~/lib/utils";

export function ConfirmPayment() {
  const { data: transactions } = useTransactions();
  const { invoice, comment, successAction, amount, receiver } =
    useLocalSearchParams() as {
      invoice: string;
      comment: string;
      successAction: string;
      amount?: string;
      receiver?: string;
    };
  const getFiatAmount = useGetFiatAmount();
  const [isLoading, setLoading] = React.useState(false);
  const wallets = useAppStore((store) => store.wallets);
  const selectedWalletId = useAppStore((store) => store.selectedWalletId);
  const bitcoinDisplayFormat = useAppStore(
    (store) => store.bitcoinDisplayFormat,
  );
  const isOffer = BOLT12_OFFER_REGEX.test(invoice);
  const decodedInvoice = isOffer ? null : new Invoice({ pr: invoice });
  const amountToPaySats = amount ? +amount : (decodedInvoice?.satoshi ?? 0);
  const addressBookEntries = useAppStore((store) => store.addressBookEntries);
  const offerInfo = useOfferInfo(isOffer ? invoice : undefined);
  const contactName = React.useMemo(() => {
    return (
      (receiver &&
        addressBookEntries.find((e) => e.lightningAddress === receiver)
          ?.name) ||
      addressBookEntries.find((e) => e.lightningAddress === invoice)?.name ||
      (isOffer &&
        addressBookEntries.find((e) => e.bolt12Offer === invoice)?.name) ||
      undefined
    );
  }, [addressBookEntries, receiver, invoice, isOffer]);

  const navigation = useNavigation();

  async function pay() {
    setLoading(true);
    try {
      const nwcClient = useAppStore.getState().nwcClient;
      if (!nwcClient) {
        throw new Error("NWC client not connected");
      }
      const response = await nwcClient.payInvoice({
        invoice,
        amount: amount ? amountToPaySats * 1000 : undefined,
        metadata: {
          ...(comment && { comment }),
          ...(receiver && {
            recipient_data: { identifier: receiver },
          }),
        },
      });

      console.info("payInvoice Response", response);

      if (receiver === ALBY_LIGHTNING_ADDRESS) {
        useAppStore.getState().updateLastAlbyPayment();
      }

      if (!navigation.isFocused()) {
        return;
      }

      router.dismissAll();
      router.replace({
        pathname: "/send/success",
        params: {
          amount: amountToPaySats,
          successAction,
        },
      });
    } catch (error) {
      console.error(error);
      errorToast(error, "Failed to make payment");
    }
    setLoading(false);
  }

  const displayCharacterCount = React.useMemo(
    () =>
      new Intl.NumberFormat().format(Math.ceil(amountToPaySats)).length +
      (bitcoinDisplayFormat === "bip177" ? 1 : 4),
    [amountToPaySats, bitcoinDisplayFormat],
  );

  return (
    <>
      <Screen title="Confirm Payment" />
      <View className="flex-1 justify-around items-center p-6">
        <View className="flex flex-col gap-2">
          <Text
            className={cn(
              Platform.select({
                ios: "ios:text-base ios:sm:text-lg",
                android: "android:text-base",
              }),
              "text-center text-muted-foreground font-medium2",
            )}
          >
            Send
          </Text>
          <View className="flex flex-row items-center justify-center gap-2">
            {bitcoinDisplayFormat === "bip177" && (
              <Text
                className={cn(
                  Platform.select({
                    ios: cn(
                      displayCharacterCount > 11
                        ? "ios:text-4xl"
                        : "ios:text-5xl",
                      displayCharacterCount <= 14 &&
                        displayCharacterCount >= 11 &&
                        "ios:sm:text-5xl",
                    ),
                    android: cn(
                      displayCharacterCount > 11
                        ? "android:text-3xl"
                        : "android:text-[42px]",
                      displayCharacterCount <= 14 &&
                        displayCharacterCount >= 11 &&
                        "sm:android:text-[42px]",
                    ),
                  }),
                  "text-secondary-foreground !leading-[1.5] font-bold2",
                )}
              >
                ₿
              </Text>
            )}
            <Text
              className={cn(
                Platform.select({
                  ios: cn(
                    displayCharacterCount > 11
                      ? "ios:text-4xl"
                      : "ios:text-5xl",
                    displayCharacterCount <= 14 &&
                      displayCharacterCount >= 11 &&
                      "ios:sm:text-5xl",
                  ),
                  android: cn(
                    displayCharacterCount > 11
                      ? "android:text-3xl"
                      : "android:text-[42px]",
                    displayCharacterCount <= 14 &&
                      displayCharacterCount >= 11 &&
                      "sm:android:text-[42px]",
                  ),
                }),
                "!leading-[1.5] font-bold2",
              )}
            >
              {new Intl.NumberFormat().format(Math.ceil(amountToPaySats))}
              {bitcoinDisplayFormat === "sats" && (
                <Text
                  className={cn(
                    Platform.select({
                      ios: cn(
                        displayCharacterCount > 11
                          ? "ios:text-4xl"
                          : "ios:text-5xl",
                        displayCharacterCount <= 14 &&
                          displayCharacterCount >= 11 &&
                          "ios:sm:text-5xl",
                      ),
                      android: cn(
                        displayCharacterCount > 11
                          ? "android:text-3xl"
                          : "android:text-[42px]",
                        displayCharacterCount <= 14 &&
                          displayCharacterCount >= 11 &&
                          "sm:android:text-[42px]",
                      ),
                    }),
                    "text-secondary-foreground font-semibold2",
                  )}
                >
                  {" "}
                  sats
                </Text>
              )}
            </Text>
          </View>
          {getFiatAmount && (
            <Text className="text-center text-secondary-foreground ios:text-3xl android:text-2xl font-semibold2">
              {getFiatAmount(amountToPaySats)}
            </Text>
          )}
        </View>
        {receiver ? (
          <Receiver lightningAddress={receiver} title={contactName} />
        ) : (
          (contactName || offerInfo?.issuer) && (
            <View className="flex flex-col gap-1 items-center">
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
        {decodedInvoice?.description ? (
          <LongTextBottomSheet
            title="Description"
            content={decodedInvoice.description}
          />
        ) : offerInfo?.description ? (
          <LongTextBottomSheet
            title="Description"
            content={offerInfo.description}
          />
        ) : (
          comment && <LongTextBottomSheet title="Comment" content={comment} />
        )}
      </View>
      <View className="p-6">
        <WalletSwitcher selectedWalletId={selectedWalletId} wallets={wallets} />
        {transactions?.transactions.some(
          (transaction) => transaction.state === "pending",
        ) && (
          <Link href="/transactions" asChild>
            <Pressable>
              <Alert
                type="info"
                title="One or more pending payments"
                description="Please check your transaction list before paying to ensure you do not make a payment twice."
                icon={AlertCircleIcon}
              />
            </Pressable>
          </Link>
        )}
        <Button
          size="lg"
          onPress={pay}
          className="flex flex-row gap-2"
          disabled={isLoading}
        >
          {isLoading ? (
            <Loading className="text-primary-foreground" />
          ) : (
            <ZapIcon className="text-primary-foreground" />
          )}
          <Text>Pay</Text>
        </Button>
      </View>
    </>
  );
}
