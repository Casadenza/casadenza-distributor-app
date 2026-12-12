# Distributor Customer Workspace

This extends the existing CasaDenza Next.js app. It is not a replacement portal.
No production switch, migration or invitation should be run from local testing.

## Roles and two separate sales

- CasaDenza admin: existing wholesale admin, distributor terms and access. The new
  Distributors action controls whether a distributor may operate a customer workspace.
  Verify the executed agreement and territory before enabling a distributor.
- Distributor: existing wholesale account, orders, prices, training, marketing and
  packing tools remain unchanged. Customer Workspace contains its own customer
  logins, resale price list per product variant, announcements and order requests.
- Customer: dedicated sign-in for the distributor's own customers. Reads only that
  distributor's published resale prices and announcements, and the signed-in
  customer's requests. No wholesale pricing, points, terms, or other tenants' data.

A customer submits a request to the distributor. The server validates its own
retail price and stores the price at submission. The distributor can accept or
decline. The confirmation is visible in the customer portal. This is separate
from CasaDenza's existing wholesale order, so nothing automatically bills, orders
stock, subtracts points, or emails another party. Never reuse a customer resale
total in a CasaDenza wholesale invoice. No retail file or payment is shared here.

## Staging

1. Use a separate Postgres database and separate staging deployment. Prisma
   migration is additive; existing distributors are disabled by default.
2. Set CUSTOMER_WORKSPACES_ENABLED=true in staging only. Admin enables a
   synthetic or designated distributor after checking their agreement.
3. Distributor creates a customer and privately shares its workspace URL, login
   email and one-time 48-hour setup code. The customer chooses their password.
   No automatic invite email in this version. Suspension deletes customer sessions.
4. Set a per-sheet resale price on an active product variant in its account
   currency, publish a notice, then submit and accept a customer request. Test also
   as another distributor and a second customer in the same distributor.
5. Before production: managed rate limiting at the host, invite reissue and account
   recovery process, staging access/tenant regression tests, and publish approval.
   Existing Next build runs migrations in production; do not merge to the live
   branch just to run this pilot. Disable the feature flag to remove retail access
   without deleting any rows. Deployments remain off until separately approved.

## Boundaries of this first implementation

Customer-facing announcements are portal-only; no cross-tenant broadcasting, no
scheduled publication or sending. Distributor publishes one price per variant,
shared by its own customers. Order requests are single-product. Bulk requests,
customer-specific price tiers, PO uploads, projected freight, billing, payments,
and shipment documents are not enabled in this retail layer.

Next integration: give the distributor a deliberate Convert to Wholesale Draft
action using the same SKU/size, without copying their customer price or automatically
revealing the end buyer. Add a scoped link back to the retail request. Forward
only distributor-approved status and documents downstream, never CasaDenza's
wholesale invoice, internal freight cost or supplier notes. Keep signed agreement
activation separate from the customer invitation loop.
