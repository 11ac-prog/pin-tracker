-- One-time data fix. Adding a free (gifted) Ralph on 2026-11-25 re-averaged the
-- price over every Ralph ever bought, including ones already sold, so the 3
-- Ralphs now owned were priced at $8.22 each ($24.67) instead of what the 2
-- previously owned really cost ($19.73) spread over 3 = $6.5773 each.
-- Guarded so it only runs on exactly that wrong state and never twice.
UPDATE "Pin"
SET "pricePaid" = 19.732 / 3
WHERE "id" = 'cmv7h1erd000206ic85epu7h7'
  AND "status" = 'OWNED'
  AND "quantity" = 3
  AND "pricePaid" BETWEEN 8.2 AND 8.25;
