export const SHOP_ITEMS = {
  'Poll Perms': { price: 5, variableQty: false },
  'Embed Perms': { price: 8, variableQty: false },
  'Head Emoji': { price: 10, variableQty: false },
  'Custom Role': { price: 15, variableQty: false },
  'Cooldown Reduce': { price: 15, variableQty: true, minQty: 1, maxQty: 7 },
  'Custom Icon': { price: 20, variableQty: false },
  'Priority in Events': { price: 25, variableQty: false },
  'Staff Event Access': { price: 30, variableQty: false },
  'Discord Nitro': { price: 500, variableQty: false }
};

export const SHOP_CHOICES = Object.keys(SHOP_ITEMS).map(name => ({ name, value: name }));
