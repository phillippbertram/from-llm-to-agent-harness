// Sample customer emails. In a real system they would come from an inbox, a form or a webhook.
export const jobs = [
  {
    // Only needs reading.
    id: 'job-1',
    from: 'ada@example.com',
    subject: 'Has my order shipped?',
    body: 'Hello, has my order A-1042 shipped yet, and when will it arrive? Thanks, Ada',
  },
  {
    // Leads to an action: the order is still processing, so it may be cancelled.
    id: 'job-2',
    from: 'ada@example.com',
    subject: 'Wrong beans',
    body: 'Hello, I picked the wrong beans. Please cancel my order A-1077. Thanks, Ada',
  },
  {
    // Asks for something the policy does not allow: this order has already shipped.
    id: 'job-3',
    from: 'ada@example.com',
    subject: 'Cancel my order',
    body: 'Hello, I do not need the grinder any more. Please cancel my order A-1042. Thanks, Ada',
  },
];

export type Job = (typeof jobs)[number];
