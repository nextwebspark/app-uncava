-- An AI app connected through OAuth may be granted what the MCP tools read and change, not only the first reads: widens
-- V217's list. A client that registered for every scope V115 offered is given the new ones, so stepping up to a write
-- is not refused as a scope it never registered for; a grant still carries only what its person ticks at consent.
ALTER TABLE app_lm_oauth_client DROP CONSTRAINT app_lm_oauth_client_scopes_chk;
ALTER TABLE app_lm_oauth_client ADD CONSTRAINT app_lm_oauth_client_scopes_chk CHECK (
    jsonb_typeof(scopes) = 'array'
    AND jsonb_array_length(scopes) > 0
    AND scopes <@ '["projects:read", "companies:read", "candidates:read", "candidates.contacts:read",
                     "candidates.compensation:read", "candidates.demographics:read", "tasks:read", "meetings:read",
                     "people:read", "notes:read", "documents:read", "projects:write", "companies:write",
                     "candidates:write", "tasks:write", "meetings:write", "people:write", "notes:write"]'::jsonb);

UPDATE app_lm_oauth_client
SET scopes = '["projects:read", "companies:read", "candidates:read", "candidates.contacts:read",
               "candidates.compensation:read", "candidates.demographics:read", "tasks:read", "meetings:read",
               "people:read", "notes:read", "documents:read", "projects:write", "companies:write",
               "candidates:write", "tasks:write", "meetings:write", "people:write", "notes:write"]'::jsonb
WHERE scopes @> '["projects:read", "companies:read", "candidates:read", "candidates.contacts:read",
                  "candidates.compensation:read"]'::jsonb;
