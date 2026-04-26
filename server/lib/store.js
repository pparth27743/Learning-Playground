const store = {
  config: {
    receiverSecret: "supersecret",
    defaultSenderSecret: "supersecret",
    requireSignature: true
  },
  subscriptions: [],
  receivedEvents: [],
  deliveryAttempts: [],
  processedEventIds: new Set(),
  dlq: [] // Dead Letter Queue
};

module.exports = {
  store
};
