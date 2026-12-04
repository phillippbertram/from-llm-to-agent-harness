// Sample data for a made-up online shop that sells coffee. Nothing here is real.
// The shop has a second customer now. Ada and Grace share one order table, as customers of a
// real shop do, and every order says whose it is.

export type Customer = { id: string; name: string };

export const customers: Customer[] = [
  { id: 'ada', name: 'Ada' },
  { id: 'grace', name: 'Grace' },
];

export type Order = {
  id: string;
  customerId: string;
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
    customerId: 'ada',
    placedOn: '2026-10-02',
    status: 'delivered',
    deliveredOn: '2026-10-06',
    items: ['2 x filter coffee beans, 500 g', '1 x paper filters, pack of 100'],
    total: '30.30 EUR',
  },
  {
    id: 'A-1042',
    customerId: 'ada',
    placedOn: '2026-11-14',
    status: 'shipped',
    shippedOn: '2026-11-17',
    trackingId: 'TRK-58213',
    items: ['1 x hand grinder', '1 x espresso beans, 1 kg', '1 x paper filters, pack of 100'],
    total: '88.40 EUR',
  },
  {
    id: 'A-1050',
    customerId: 'grace',
    placedOn: '2026-11-18',
    status: 'processing',
    items: ['1 x pour-over kettle', '1 x filter coffee beans, 500 g'],
    total: '49.90 EUR',
  },
  {
    id: 'A-1077',
    customerId: 'ada',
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

// The orders of one customer, in the order they were placed.
export const ordersOf = (customerId: string) =>
  orders.filter((order) => order.customerId === customerId);

export const findShipment = (trackingId: string) =>
  shipments.find((shipment) => shipment.trackingId === trackingId);
