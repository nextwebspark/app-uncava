package app.lightmove.api.migration.service;

import app.lightmove.api.migration.constant.FieldTarget;
import app.lightmove.api.migration.constant.MappingKind;
import app.lightmove.api.migration.constant.TagTarget;
import app.lightmove.api.migration.constant.UserTarget;
import app.lightmove.api.migration.model.FirmCatalogue;
import app.lightmove.api.migration.model.FirmMember;
import app.lightmove.api.migration.model.FirmStatus;
import app.lightmove.api.migration.model.MigrationMapping;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** What the firm takes as an answer, and which answers the dry run waits on. */
final class MappingRules {

    private MappingRules() {
    }

    static boolean isOffered(MappingKind kind, String target, @Nullable String detail, FirmCatalogue firm) {
        return switch (kind) {
            case STATUS -> firm.status(target)
                    .filter(status -> detail == null || status.offers(detail))
                    .isPresent();
            case USER -> switch (enumOf(UserTarget.class, target)) {
                case MEMBER -> memberNamed(detail, firm).isPresent();
                case FORMER_COLLEAGUE, UNNAMED -> detail == null;
                case null -> false;
            };
            case TAG -> switch (enumOf(TagTarget.class, target)) {
                case EXISTING -> detail != null && firm.tagLabelled(detail).isPresent();
                case NEW, SKIP -> detail == null;
                case null -> false;
            };
            case FIELD -> enumOf(FieldTarget.class, target) != null && detail == null;
        };
    }

    /** An unanswered status, a status still waiting for its reason, or an answer the firm no longer offers. */
    static boolean isLeft(MigrationMapping answer, FirmCatalogue firm) {
        if (answer.target() == null) {
            return answer.kind() == MappingKind.STATUS || answer.kind() == MappingKind.USER;
        }
        if (!isOffered(answer.kind(), answer.target(), answer.targetDetail(), firm)) {
            return true;
        }
        return answer.kind() == MappingKind.STATUS && answer.targetDetail() == null
                && firm.status(answer.target()).map(FirmStatus::offersReasons).orElseThrow();
    }

    /** Whether the member a source user is answered with holds the address the source gave them. */
    static boolean isMatchedByEmail(MigrationMapping answer, @Nullable String sourceEmail, FirmCatalogue firm) {
        return sourceEmail != null && UserTarget.MEMBER.name().equals(answer.target())
                && memberNamed(answer.targetDetail(), firm)
                        .filter(member -> member.email().equalsIgnoreCase(sourceEmail.strip()))
                        .isPresent();
    }

    private static Optional<FirmMember> memberNamed(@Nullable String userId, FirmCatalogue firm) {
        if (userId == null) {
            return Optional.empty();
        }
        try {
            return firm.member(UUID.fromString(userId));
        } catch (IllegalArgumentException notAnId) {
            return Optional.empty();
        }
    }

    private static <E extends Enum<E>> @Nullable E enumOf(Class<E> type, String name) {
        try {
            return Enum.valueOf(type, name);
        } catch (IllegalArgumentException unknown) {
            return null;
        }
    }
}
