let nextId = 1;

function normalizeEvents(events) {
  if (!events) {
    return [];
  }
  if (Array.isArray(events)) {
    return events.map((event) => String(event).trim()).filter(Boolean);
  }
  if (typeof events === "string") {
    return events
      .split(",")
      .map((event) => event.trim())
      .filter(Boolean);
  }
  return [];
}

function listSubscriptions(store) {
  return store.subscriptions;
}

function addSubscription(store, data) {
  const events = normalizeEvents(data.events);
  if (!data.url) {
    throw new Error("url_required");
  }
  const subscription = {
    id: nextId++,
    url: data.url,
    events,
    secret: data.secret || store.config.defaultSenderSecret,
    createdAt: new Date().toISOString()
  };
  store.subscriptions.push(subscription);
  return subscription;
}

function removeSubscription(store, id) {
  const index = store.subscriptions.findIndex((item) => item.id === id);
  if (index === -1) {
    return null;
  }
  const [removed] = store.subscriptions.splice(index, 1);
  return removed;
}

function getTargetsForEvent(store, eventType) {
  return store.subscriptions
    .filter((subscription) => {
      if (!subscription.events.length) {
        return true;
      }
      return subscription.events.includes(eventType);
    })
    .map((subscription) => ({
      url: subscription.url,
      secret: subscription.secret,
      subscriptionId: subscription.id
    }));
}

module.exports = {
  listSubscriptions,
  addSubscription,
  removeSubscription,
  getTargetsForEvent,
  normalizeEvents
};
