// Sample data for a made-up online shop that sells coffee. Nothing here is real.
// The customer in every example is Ada. She is logged in, so the assistant may read her orders.

export type Order = {
  id: string;
  placedOn: string;
  status: 'processing' | 'shipped' | 'delivered';
  shippedOn?: string;
  trackingId?: string;
  deliveredOn?: string;
  items: string[];
  total: string;
};

export const orders: Order[] = [
  {
    id: 'A-0981',
    placedOn: '2026-10-02',
    status: 'delivered',
    deliveredOn: '2026-10-06',
    items: ['2 x filter coffee beans, 500 g', '1 x paper filters, pack of 100'],
    total: '30.30 EUR',
  },
  {
    id: 'A-1042',
    placedOn: '2026-11-14',
    status: 'shipped',
    shippedOn: '2026-11-17',
    trackingId: 'TRK-58213',
    items: ['1 x hand grinder', '1 x espresso beans, 1 kg', '1 x paper filters, pack of 100'],
    total: '88.40 EUR',
  },
  {
    id: 'A-1077',
    placedOn: '2026-11-19',
    status: 'processing',
    items: ['2 x espresso beans, 250 g', '1 x paper filters, pack of 100'],
    total: '22.30 EUR',
  },
];

// What the carrier knows about a parcel, looked up by tracking id.
export type Shipment = { trackingId: string; lastScan: string; expectedDelivery: string };

export const shipments: Shipment[] = [
  { trackingId: 'TRK-58213', lastScan: 'regional sorting centre', expectedDelivery: '2026-11-21' },
];

export const policies = [
  'Cancellation: an order can be cancelled free of charge while its status is "processing". Once it has shipped it cannot be cancelled.',
  'Returns: a delivered order can be returned within 30 days of delivery for a full refund.',
  'Shipping: delivery takes 3 to 5 working days after an order has shipped.',
];

export const findOrder = (id: string) => orders.find((order) => order.id === id);

export const findShipment = (trackingId: string) =>
  shipments.find((shipment) => shipment.trackingId === trackingId);
