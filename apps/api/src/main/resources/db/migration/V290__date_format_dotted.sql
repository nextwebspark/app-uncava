-- The dotted day-first date, 04.12.2026, as German and much of Europe write it (docs/languages.md).
ALTER TABLE app_lm_workspace
    DROP CONSTRAINT app_lm_workspace_date_format_chk,
    ADD CONSTRAINT app_lm_workspace_date_format_chk
        CHECK (date_format IN ('DD_MMM_YYYY', 'MMM_D_YYYY', 'DD_MM_YYYY', 'DD_MM_YYYY_DOT', 'MM_DD_YYYY', 'YYYY_MM_DD'));

ALTER TABLE app_lm_user
    DROP CONSTRAINT app_lm_user_date_format_chk,
    ADD CONSTRAINT app_lm_user_date_format_chk
        CHECK (date_format IN ('DD_MMM_YYYY', 'MMM_D_YYYY', 'DD_MM_YYYY', 'DD_MM_YYYY_DOT', 'MM_DD_YYYY', 'YYYY_MM_DD'));
