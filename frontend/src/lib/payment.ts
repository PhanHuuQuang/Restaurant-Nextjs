export const CASH_ON_DELIVERY_LABEL = "Cash on Delivery (COD)";

export function getPaymentMethodLabel(method: string): string {
  switch (method) {
    case "CASH":
      return CASH_ON_DELIVERY_LABEL;
    case "CARD":
      return "Credit / Debit Card";
    case "WALLET":
      return "E-Wallet";
    default:
      return method;
  }
}
