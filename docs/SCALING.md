# Scaling StayOS horizontally

Goal: handle more load by **adding machines**, never by buying a bigger one.

## Which database

**Stay on MongoDB (Atlas).** It is the only mainstream database here that shards natively, so growth means adding shards instead of a bigger server. The code is built on it (Mongoose, transactions, aggregation pipelines), so changing databases would be a rewrite.

| Stage | Atlas tier | Cost | Scaling model | Move up when |
|---|---|---|---|---|
| Demo / first customers | **M0** | Free (512 MB, shared) | Single shared cluster, no backups | You need backups or hit connection or storage limits |
| First paying owners | **Flex** or **M10** | Low monthly cost | 3-node replica set, automatic failover, backups | CPU or RAM stay high, or reports slow down |
| Growth | **M20–M30**, auto-scale on | Paid | Replica set; reports read from secondaries | One replica set is no longer enough |
| Large | **M30+ sharded cluster** | Paid | Add shards; no bigger machine needed | Use the shard keys below |

There is no free database that scales horizontally. M0 is the best free start; plan to move to a paid replica set before real customers rely on the data (M0 has no backups; use `mongodump` until you move).

## What the data model already guarantees

1. **Every high-volume record carries `property`** (the tenant). All list queries filter by it, so each request touches one property's data.
2. **Every unique index starts with `property`**, so the collections can be sharded without changing them. For example receipt numbers are unique per property, not globally.
3. **No cross-property joins** on the request path. Cross-property work (daily jobs, platform admin) is scheduled or paginated.
4. **No unbounded arrays** on hot documents. Payments, charges, stays and complaints are separate documents.
5. **Indexes are lean.** Redundant single-field indexes were removed because each costs write speed and memory; compound indexes cover those lookups.
6. **Old data ages out:** notifications (365 days), refresh tokens, sign-in codes, rate-limit counters and job locks use TTL indexes. Financial records and the audit log are kept.

## What makes the app tier horizontal

| Concern | How it is handled |
|---|---|
| Sessions | Stateless JWT access token plus hashed refresh tokens in the database. Any instance can serve any request. |
| Rate limits | Stored in MongoDB (`ratelimits`), so limits hold across all instances. |
| Daily jobs | `ENABLE_CRON=true` can be set on every instance. `claimRun` lets exactly one instance run each job per day. |
| Heavy reports | Aggregations use `readPreference: secondaryPreferred`, so replicas serve them and the primary keeps taking writes. |
| Connections | `MONGO_MAX_POOL` (default 20) per instance; serverless uses 5. Add instances instead of raising it. |
| Duplicate payments | Razorpay payments are idempotent per property, so retries and webhooks are safe on any instance. |

Run as many API instances as you like behind a load balancer. On Vercel this is automatic.

## Shard keys (when you reach a sharded cluster)

Shard these on `{ property: 1, _id: 1 }`: `payments`, `rentcharges`, `stays`, `residents`, `complaints`, `expenses`, `refunds`, `advances`, `beds`, `rooms`, `auditlogs`.

Shard `notifications` on `{ user: 1, _id: 1 }` (its unique key is now per user).

Leave these unsharded (small, and they hold global unique keys): `users` (email), `properties` (code), `subscriptions`, `counters`, `refreshtokens`, `leaverequests` (approval link), `loginotps`, `ratelimits`, `joblocks`.

```js
sh.enableSharding("stayos")
sh.shardCollection("stayos.payments", { property: 1, _id: 1 })
// repeat for each collection above
```

## Operations checklist

- After deploying a version that changes indexes, run **`npm run db:sync-indexes`** in `server` once. It builds the new indexes and drops the old ones (for example the old global unique `receiptNumber`). It also drops indexes you created by hand, so add those to the models first.
- Turn on Atlas **auto-scaling** and the **Performance Advisor**; add an index only when it suggests one a real query needs.
- Alert on slow queries and on connection count.
- Archive old `auditlogs` to cheaper storage once they are older than your retention period.
- Keep Razorpay webhooks pointed at the load balancer, not one instance.
