package app.lightmove.api.migration.constant;

/** Why a firm's export was thrown away, as the audit trail says it. */
public enum DiscardReason {
    REPLACED,
    MIGRATION_DELETED,
    /** Nobody sent another part of it, nor finished it. */
    ABANDONED
}
