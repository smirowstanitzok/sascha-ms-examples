// consumers/shipping/handle-order-placed.ts
// Consumer “shipping”: reads only the fields listed in its own contract.
export interface ShippingView {
  orderId: string;
  giftWrap: boolean;
  items: { isbn: string; quantity: number }[];
  shippingAddress: { name: string; street: string; postalCode: string; city: string; country: string };
}

export interface ParcelLabel {
  orderId: string;
  recipient: string[];
  bookCount: number;
  note?: string;
}

export function toParcelLabel(detail: ShippingView): ParcelLabel {
  const { name, street, postalCode, city, country } = detail.shippingAddress;
  return {
    orderId: detail.orderId,
    recipient: [name, street, `${postalCode} ${city}`, country],
    bookCount: detail.items.reduce((sum, item) => sum + item.quantity, 0),
    note: detail.giftWrap ? "Gift wrap this parcel" : undefined,
  };
}

// Lambda handler for the EventBridge rule on detail-type "OrderPlaced".
export async function handler(event: { detail: ShippingView }): Promise<ParcelLabel> {
  return toParcelLabel(event.detail);
}
