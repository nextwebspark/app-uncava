package app.lightmove.api.dataimport.model;

import app.lightmove.api.dataimport.constant.ImportTargetField;
import org.springframework.modulith.NamedInterface;

/** {@code certain} means a synonym-table spelling, not a fuzzy hit — which decides whether the model is asked. */
@NamedInterface(name = "api", propagate = false)
public record HeaderMatch(ImportTargetField field, boolean certain) {

    public static HeaderMatch certain(ImportTargetField field) {
        return new HeaderMatch(field, true);
    }

    public static HeaderMatch likely(ImportTargetField field) {
        return new HeaderMatch(field, false);
    }
}
