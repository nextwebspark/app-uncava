package app.lightmove.api.project.constant;

/** Whether a company's people may be sourced. It never says anything about pitching to the company. */
public enum OffLimitsMode {
    NONE,

    /** While any position is live with the company, and no longer. */
    WHILE_LIVE,

    /** Through a named day. */
    UNTIL
}
