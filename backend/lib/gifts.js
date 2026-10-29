// Gift guests that come with a contract.
// Each contract says how many it can bring (giftsAllowed, set on the contract form).
// Older contracts without that number keep the old rule: 3.
const OLD_DEFAULT = 3;

const giftsAllowedOf = (c) => (c && c.giftsAllowed != null && c.giftsAllowed !== '' ? Number(c.giftsAllowed) || 0 : OLD_DEFAULT);

module.exports = { OLD_DEFAULT, giftsAllowedOf };
