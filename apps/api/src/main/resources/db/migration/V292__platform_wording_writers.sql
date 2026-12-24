-- Platform wording is published by a second super admin: whoever publishes a release approves it and wrote none of it.
-- published_by names the approver; this names who wrote each text the release changed. No foreign key to the release:
-- harden.sql gives that table to postgres, and the application's role may not reference it.
CREATE TABLE app_lm_platform_wording_release_writer (
    version    integer      NOT NULL,
    key        varchar(160) NOT NULL,
    written_by uuid         REFERENCES app_lm_user (id) ON DELETE SET NULL,
    PRIMARY KEY (version, key)
);

-- V287's function, with the writers held to the same terms: only an erased account's reference may be emptied. Read
-- through to_jsonb: NEW.written_by would fail on the other two tables, which have no such column.
CREATE OR REPLACE FUNCTION app_lm_platform_wording_is_append_only() RETURNS trigger AS $$
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF TG_TABLE_NAME = 'app_lm_platform_wording_release'
           AND (to_jsonb(NEW) - 'published_by') = (to_jsonb(OLD) - 'published_by') THEN
            RETURN NEW;
        END IF;
        IF TG_TABLE_NAME = 'app_lm_platform_wording_label_move'
           AND (to_jsonb(NEW) - 'moved_by') = (to_jsonb(OLD) - 'moved_by') THEN
            RETURN NEW;
        END IF;
        IF TG_TABLE_NAME = 'app_lm_platform_wording_release_writer'
           AND to_jsonb(NEW) -> 'written_by' = 'null'::jsonb
           AND (to_jsonb(NEW) - 'written_by') = (to_jsonb(OLD) - 'written_by') THEN
            RETURN NEW;
        END IF;
    END IF;
    RAISE EXCEPTION '% is append-only (attempted %)', TG_TABLE_NAME, TG_OP
        USING ERRCODE = 'insufficient_privilege';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER app_lm_platform_wording_release_writer_append_only
    BEFORE UPDATE OR DELETE ON app_lm_platform_wording_release_writer
    FOR EACH ROW EXECUTE FUNCTION app_lm_platform_wording_is_append_only();

COMMENT ON TABLE app_lm_platform_wording_release_writer IS
    'Who wrote each text a wording release changed; the release''s published_by approved it. Append-only.';

UPDATE app_lm_action
SET description = 'Approve another super admin''s drafts as a wording release, or put an earlier release back'
WHERE scope = 'PLATFORM' AND name = 'WORDING_PUBLISH';
