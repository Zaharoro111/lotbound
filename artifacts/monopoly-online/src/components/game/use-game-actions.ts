import { useQueryClient } from "@tanstack/react-query";
import { getGetRoomStateQueryKey, useJoinRoom, useStartRoom, useRollDice, usePayJailRelease, useChooseEventCard, usePayLandingCharge, useDeclareBankruptcy, useBuyProperty, useDeclineProperty, usePlaceCasinoBet, usePlaceAuctionBid, useResolveAuction, useBuildHouse, useUpdateRoomEconomy, useToggleMortgage, useTakeBankLoan, useRepayBankLoan, useCreateTradeOffer, useRespondTradeOffer, useEndTurn, useSendChatMessage, useDeleteChatMessage, type GameState } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { errMsg } from "@/components/shell";

export function useActions(roomId: number) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const key = getGetRoomStateQueryKey(roomId);
  const opts = {
    mutation: {
      onSuccess: (data: unknown) => {
        if (data && typeof data === "object" && "board" in data) qc.setQueryData(key, data as GameState);
        else qc.invalidateQueries({ queryKey: key });
      },
      onError: (e: unknown) => toast({ title: errMsg(e), variant: "destructive" }),
    },
  };
  return {
    join: useJoinRoom(opts),
    start: useStartRoom(opts),
    roll: useRollDice(opts),
    payJail: usePayJailRelease(opts),
    chooseCard: useChooseEventCard(opts),
    pay: usePayLandingCharge(opts),
    bankruptcy: useDeclareBankruptcy(opts),
    buy: useBuyProperty(opts),
    decline: useDeclineProperty(opts),
    casinoBet: usePlaceCasinoBet(opts),
    bid: usePlaceAuctionBid(opts),
    resolve: useResolveAuction(opts),
    build: useBuildHouse(opts),
    updateEconomy: useUpdateRoomEconomy(opts),
    mortgage: useToggleMortgage(opts),
    loan: useTakeBankLoan(opts),
    repay: useRepayBankLoan(opts),
    trade: useCreateTradeOffer(opts),
    respond: useRespondTradeOffer(opts),
    end: useEndTurn(opts),
    chat: useSendChatMessage(opts),
    del: useDeleteChatMessage(opts),
  };
}
