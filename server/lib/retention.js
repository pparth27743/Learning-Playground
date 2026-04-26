const MAX_DELIVERY_ATTEMPTS = 500;
const MAX_RECEIVED_EVENTS = 500;
const MAX_PROCESSED_EVENT_IDS = 1000;
const MAX_DLQ_ITEMS = 200;
const MAX_SSO_SESSIONS = 200;
const MAX_AUTH_CODES = 300;
const MAX_ACCESS_TOKENS = 500;
const MAX_SAML_PENDING_REQUESTS = 300;
const MAX_SAML_ASSERTIONS = 300;

function pushBounded(array, item, maxItems) {
  array.push(item);
  while (array.length > maxItems) {
    array.shift();
  }
}

function addSetBounded(set, value, maxItems) {
  set.add(value);
  while (set.size > maxItems) {
    const first = set.values().next().value;
    set.delete(first);
  }
}

function setObjectBounded(target, key, value, maxItems) {
  target[key] = value;
  while (Object.keys(target).length > maxItems) {
    const oldestKey = Object.keys(target)[0];
    delete target[oldestKey];
  }
}

function sweepExpiredObject(target, isExpired) {
  for (const [key, entry] of Object.entries(target)) {
    if (isExpired(entry, key)) {
      delete target[key];
    }
  }
}

module.exports = {
  MAX_DELIVERY_ATTEMPTS,
  MAX_RECEIVED_EVENTS,
  MAX_PROCESSED_EVENT_IDS,
  MAX_DLQ_ITEMS,
  MAX_SSO_SESSIONS,
  MAX_AUTH_CODES,
  MAX_ACCESS_TOKENS,
  MAX_SAML_PENDING_REQUESTS,
  MAX_SAML_ASSERTIONS,
  pushBounded,
  addSetBounded,
  setObjectBounded,
  sweepExpiredObject
};
