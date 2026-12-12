export function parseRetailCents(value: unknown): number | null;
export function retailOrderScope(customer: { id: string; enabled: boolean; workspaceEnabled: boolean; distributorId: string; currency: string } | null,
  price: { distributorId: string; currency: string; cents: number; variantActive: boolean } | null, qty: number):
  { distributorId: string; customerId: string; currency: string; unitCents: number; qty: number } | null;
