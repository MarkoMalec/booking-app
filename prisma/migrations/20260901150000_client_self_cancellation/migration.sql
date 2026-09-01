-- Client self-cancellation from the booking link.
--
-- Until now `CANCELLED_CLIENT` was only ever a label staff picked by hand after
-- the client phoned; there was no way for the client to act. These two columns
-- are the policy behind letting them: whether the link offers cancelling at
-- all, and how close to the start it stops offering it. Defaults are permissive
-- (on, 24 h) because a salon that does not want it can turn it off, whereas one
-- that does should not have to discover a setting first.
ALTER TABLE "LocationSettings"
  ADD COLUMN "clientCancellationEnabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "clientCancellationCutoffMinutes" INTEGER NOT NULL DEFAULT 1440;
