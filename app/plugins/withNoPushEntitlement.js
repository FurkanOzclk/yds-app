// Uygulama yalnızca yerel bildirim kullanır. expo-notifications iOS'a push yeteneği
// (aps-environment) ekler; ücretsiz Apple ID ile imzalamayı bozduğu için kaldırıyoruz.
const { withEntitlementsPlist } = require('expo/config-plugins');

module.exports = function withNoPushEntitlement(config) {
  return withEntitlementsPlist(config, (c) => {
    delete c.modResults['aps-environment'];
    return c;
  });
};
