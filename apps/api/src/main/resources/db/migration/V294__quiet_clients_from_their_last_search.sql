-- V293 stamped relationship_set_at with the day it ran, as if somebody had chosen every status that day, so the sweep
-- that makes a quiet client a past one (QuietClientSweep) would have passed over them all for a year. Nobody has chosen
-- one yet: only their positions say how long a client has been quiet.
UPDATE app_lm_client SET relationship_set_at = created_at WHERE relationship = 'ACTIVE_CLIENT';
