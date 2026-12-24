package app.lightmove.api.migration.model;

import app.lightmove.api.migration.constant.BundleState;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * A migration's bundle as a row lock reads it: where it is, how large, and which upload it belongs to. In
 * {@link BundleState#NONE} an upload id names one already thrown away whose stored parts are still to be deleted.
 */
public record HeldBundle(BundleState state, @Nullable UUID uploadId, @Nullable Long sizeBytes) {

    public boolean isUploading(UUID upload) {
        return state == BundleState.UPLOADING && upload.equals(uploadId);
    }
}
