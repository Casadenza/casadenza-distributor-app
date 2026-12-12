export function parseRetailCents(value) {
  if (typeof value !== "string" || !/^(?:0|[1-9]\d{0,5})(?:\.\d{1,2})?$/.test(value)) return null;
  const [whole, decimal = ""] = value.split(".");
  const cents = Number(whole) * 100 + Number(decimal.padEnd(2, "0"));
  return cents > 0 ? cents : null;
}

export function retailOrderScope(customer, price, qty) {
  if (!customer?.enabled || !customer.workspaceEnabled ||
      !price || customer.distributorId !== price.distributorId ||
      customer.currency !== price.currency || !price.variantActive ||
      !Number.isInteger(price.cents) || price.cents <= 0 || price.cents > 99999999 ||
      !Number.isInteger(qty) || qty < 1 || qty > 10000) return null;
  return { distributorId: customer.distributorId, customerId: customer.id,
    currency: price.currency, unitCents: price.cents, qty };
}
