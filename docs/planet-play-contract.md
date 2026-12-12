# Planet play integration contract

The authoritative instance is `planet_item`, scoped to one couple space. `position = null` means the item is in the shared bag; a non-null position means it is on the planet. Carrying and top-view editing do not remove or move this confirmed row until `planet_edit` succeeds. The item version and the owner's expiring reservation token are required for that commit. A release or expired reservation leaves the confirmed row unchanged. The client caches only confirmed snapshots for offline viewing; it never queues offline edits.

## Farm and shop

Coordinates are a three-element unit vector in planet space; yaw is an integer degree value in 45-degree steps. Surface distance is `3.2 * acos(clamp(dot(a, b), -1, 1))` in logical world units, and objects and plots need `radiusA + radiusB + 0.12` clearance. Catalog radii are currently conservative placeholder values, matching the placeholder models; the catalog integration must replace them with measured model footprints in both `planet_catalog` and the mobile catalog together.

Farm mutations must run in one database transaction. Lock the matching active `couple_space` row `FOR UPDATE`, call the service-only `planet_surface_available(space_id, position, radius, except_item, except_plot)`, then insert or remove the corresponding `planet_surface_plot` row together with the farm plot. Object commits take that same lock and check the same table. The plot radius defined by the farm design is 0.62. Farm writes should send a `planet` space notification so active clients reload the surface. Plot and object capacity limits are independent. On the client, a plot preview can reuse `validateSurfacePlacement` and `surfaceDistance` from `apps/mobile/src/features/planet/playContract.ts` with both object and plot footprints; the server check stays authoritative.

A successful purchase must call service-only `planet_acquire_item(space_id, asset_id, purchase_request_id)` inside the same transaction as its balance change. Retries with the same request ID and asset return the same instance; reusing an ID for another asset fails. The function inserts directly into the bag, with no arbitrary slot limit. The caller must authenticate the buyer, validate the price and debit the balance before the transaction commits. No client can call this grant directly.

## Arumi and presence

`ArumiActionContext` carries the cosmetic `idle`, `walk`, `carry`, `sit` or `happy` action. The emotes implementation can consume this context without modifying ownership or farm state. Presence uses a private `planet:<space UUID>` Supabase Realtime presence channel, restricted by membership policies; metadata includes the unit-vector position, facing, world-space orientation quaternion, action and carried instance ID. It is ephemeral and must not be used as authority for item ownership or rewards. A disappearing channel clears the remote avatar; the latest position is interpolated on the sphere.

`planet_interact` verifies a placed item and its supported action, assigns a leased seat where applicable, toggles shared state where applicable, and records a bounded shared trace. `planet_leave_seat` releases the caller's seat. A `planet` broadcast is only a hint to refetch confirmed state; clients do not apply it as a write.
