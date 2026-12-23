-- meetings:read and meetings:write on the public API and MCP (docs/architecture/api-mcp-write-access-plan.md,
-- increment 18): an executive's meetings, and booking, moving and cancelling a call from the caller's own calendar.
-- A key's alone: OAuth clients keep V217's list.
ALTER TABLE app_lm_api_key DROP CONSTRAINT app_lm_api_key_scopes_chk;
ALTER TABLE app_lm_api_key ADD CONSTRAINT app_lm_api_key_scopes_chk CHECK (
    jsonb_typeof(scopes) = 'array'
    AND jsonb_array_length(scopes) > 0
    AND scopes <@ '["projects:read", "companies:read", "candidates:read", "candidates.contacts:read",
                     "candidates.compensation:read", "candidates.demographics:read", "projects:write",
                     "candidates:write", "companies:write", "tasks:read", "tasks:write", "documents:read",
                     "documents:write", "notes:read", "notes:write", "people:read", "people:write",
                     "meetings:read", "meetings:write", "mcp:use"]'::jsonb);
