-- Companies (docs/business-development.md): what an agency knows about a company beyond its name. The client record
-- carries it, so a prospect, a client and a past client are one row. Private to the workspace; the company's own facts
-- stay in the universe.
ALTER TABLE app_lm_client
    ADD COLUMN relationship             varchar(16)  NOT NULL DEFAULT 'PROSPECT'
        CONSTRAINT app_lm_client_relationship_chk CHECK (relationship IN ('PROSPECT', 'ACTIVE_CLIENT', 'PAST_CLIENT')),
    ADD COLUMN relationship_set_at      timestamptz  NOT NULL DEFAULT now(),
    ADD COLUMN owner_user_id            uuid         REFERENCES app_lm_user (id) ON DELETE SET NULL,
    ADD COLUMN client_since             date,
    -- Companies of one workspace sharing it, whatever its case, are one group.
    ADD COLUMN group_name               varchar(160),
    -- Sourcing only: nobody is kept from pitching to the company. off_limits_note is why.
    ADD COLUMN off_limits_mode          varchar(16)  NOT NULL DEFAULT 'NONE'
        CONSTRAINT app_lm_client_off_limits_mode_chk CHECK (off_limits_mode IN ('NONE', 'WHILE_LIVE', 'UNTIL')),
    ADD COLUMN off_limits_until         date,
    ADD COLUMN off_limits_covers_group  boolean      NOT NULL DEFAULT false,
    ADD CONSTRAINT app_lm_client_off_limits_until_chk CHECK ((off_limits_mode = 'UNTIL') = (off_limits_until IS NOT NULL));

CREATE INDEX app_lm_client_owner_idx ON app_lm_client (owner_user_id) WHERE owner_user_id IS NOT NULL;
CREATE INDEX app_lm_client_group_idx ON app_lm_client (workspace_id, lower(group_name)) WHERE group_name IS NOT NULL;

-- A record with a live position, or one closed within a year, is an active client; one with older work a past client.
UPDATE app_lm_client client
SET relationship = CASE WHEN work.live OR work.latest_end >= now() - interval '12 months'
                        THEN 'ACTIVE_CLIENT' ELSE 'PAST_CLIENT' END,
    client_since = work.first_opened,
    off_limits_mode = 'WHILE_LIVE'
FROM (SELECT client_id,
             bool_or(archived_at IS NULL AND stage NOT IN ('DELIVERED', 'CLOSED')) AS live,
             max(coalesce(archived_at, updated_at)) AS latest_end,
             min(created_at)::date AS first_opened
      FROM app_lm_project GROUP BY client_id) work
WHERE work.client_id = client.id;

UPDATE app_lm_client client
SET owner_user_id = client.created_by
WHERE EXISTS (SELECT 1 FROM app_lm_workspace_member member
              WHERE member.workspace_id = client.workspace_id AND member.user_id = client.created_by
                AND member.status = 'ACTIVE');

-- Someone added on a company's page. No position's door, so the mapping's and the contact ledger's lists stay as they are.
ALTER TABLE app_lm_person
    DROP CONSTRAINT app_lm_person_source_chk,
    ADD CONSTRAINT app_lm_person_source_chk
        CHECK (source IN ('MANUAL', 'CSV', 'EXTENSION', 'AI_SOURCED', 'PEOPLE_SEARCH', 'COMPANY_CONTACT'));

-- Someone who works at the company and has a part in what it buys. The human is the workspace's one person record, so
-- a decision-maker who is also a candidate is never two people.
CREATE TABLE app_lm_company_person (
    id             uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id   uuid        NOT NULL REFERENCES app_lm_workspace (id) ON DELETE CASCADE,
    client_id      uuid        NOT NULL REFERENCES app_lm_client (id) ON DELETE CASCADE,
    person_id      uuid        NOT NULL REFERENCES app_lm_person (id) ON DELETE CASCADE,
    decision_role  varchar(16) NOT NULL
        CONSTRAINT app_lm_company_person_role_chk
            CHECK (decision_role IN ('DECISION_MAKER', 'CHAMPION', 'INFLUENCER', 'OTHER')),
    created_by     uuid        NOT NULL,
    created_at     timestamptz NOT NULL DEFAULT now(),
    updated_at     timestamptz NOT NULL DEFAULT now(),
    version        bigint      NOT NULL DEFAULT 0,
    CONSTRAINT app_lm_company_person_uk UNIQUE (client_id, person_id)
);

CREATE INDEX app_lm_company_person_workspace_idx ON app_lm_company_person (workspace_id);
CREATE INDEX app_lm_company_person_person_idx ON app_lm_company_person (person_id);

COMMENT ON TABLE app_lm_company_person IS
    'A person at a company the agency works with or pitches to. Staff-only tenant data: every read filters by workspace_id.';

CREATE TRIGGER app_lm_company_person_touch BEFORE UPDATE ON app_lm_company_person
    FOR EACH ROW EXECUTE FUNCTION app_lm_touch_updated_at();

ALTER TABLE app_lm_company_person ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_lm_company_person FORCE ROW LEVEL SECURITY;
CREATE POLICY app_lm_tenant ON app_lm_company_person
    USING (app_lm_tenant_visible(workspace_id))
    WITH CHECK (app_lm_tenant_visible(workspace_id));

-- Someone the agency placed at a company. A candidate marked Placed files one (project_id says where); an earlier one is
-- typed in. An erased person leaves the row with no name on it: the role and dates are the company's history.
CREATE TABLE app_lm_placement (
    id                 uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id       uuid         NOT NULL REFERENCES app_lm_workspace (id) ON DELETE CASCADE,
    client_id          uuid         NOT NULL REFERENCES app_lm_client (id) ON DELETE CASCADE,
    person_id          uuid         REFERENCES app_lm_person (id) ON DELETE SET NULL,
    project_id         uuid         REFERENCES app_lm_project (id) ON DELETE SET NULL,
    role_title         varchar(160) NOT NULL,
    start_date         date         NOT NULL,
    guarantee_months   smallint     NOT NULL DEFAULT 12
        CONSTRAINT app_lm_placement_guarantee_chk CHECK (guarantee_months BETWEEN 0 AND 60),
    -- Whether the company's off-limits date is this placement's, to move with its start date and go if it falls through.
    sets_off_limits    boolean      NOT NULL DEFAULT false,
    created_by         uuid         NOT NULL,
    created_at         timestamptz  NOT NULL DEFAULT now(),
    updated_at         timestamptz  NOT NULL DEFAULT now(),
    version            bigint       NOT NULL DEFAULT 0
);

CREATE INDEX app_lm_placement_client_idx ON app_lm_placement (workspace_id, client_id);
CREATE INDEX app_lm_placement_person_idx ON app_lm_placement (person_id) WHERE person_id IS NOT NULL;
-- One placement of one person on one position: marking them Placed twice files it once.
CREATE UNIQUE INDEX app_lm_placement_position_uk ON app_lm_placement (project_id, person_id)
    WHERE project_id IS NOT NULL AND person_id IS NOT NULL;

COMMENT ON TABLE app_lm_placement IS
    'Someone the agency placed at a company. Staff-only tenant data: every read filters by workspace_id.';

CREATE TRIGGER app_lm_placement_touch BEFORE UPDATE ON app_lm_placement
    FOR EACH ROW EXECUTE FUNCTION app_lm_touch_updated_at();

ALTER TABLE app_lm_placement ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_lm_placement FORCE ROW LEVEL SECURITY;
CREATE POLICY app_lm_tenant ON app_lm_placement
    USING (app_lm_tenant_visible(workspace_id))
    WITH CHECK (app_lm_tenant_visible(workspace_id));

-- Agencies' candidates already at Placed. The day they were marked stands for a start date nobody recorded.
INSERT INTO app_lm_placement (workspace_id, client_id, person_id, project_id, role_title, start_date, created_by)
SELECT project.workspace_id, project.client_id, candidate.person_id, project.id, project.position_title,
       coalesce(candidate.status_changed_at, candidate.updated_at)::date, project.created_by
FROM app_lm_project_candidate candidate
JOIN app_lm_workspace_candidate_status status ON status.id = candidate.status_id AND status.key = 'placed'
JOIN app_lm_project project ON project.id = candidate.project_id
JOIN app_lm_workspace workspace ON workspace.id = project.workspace_id AND workspace.mode = 'AGENCY'
WHERE candidate.person_id IS NOT NULL;

-- A placement lists the person it placed among the company's people; removed, it takes them off again, unless a
-- colleague has since said what part they play there.
ALTER TABLE app_lm_company_person
    ADD COLUMN listed_by_placement_id uuid REFERENCES app_lm_placement (id) ON DELETE CASCADE;

INSERT INTO app_lm_company_person (workspace_id, client_id, person_id, decision_role, listed_by_placement_id, created_by)
SELECT DISTINCT ON (client_id, person_id) workspace_id, client_id, person_id, 'OTHER', id, created_by
FROM app_lm_placement
ORDER BY client_id, person_id, start_date DESC;
