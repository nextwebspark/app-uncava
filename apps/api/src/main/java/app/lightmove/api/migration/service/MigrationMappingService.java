package app.lightmove.api.migration.service;

import app.lightmove.api.core.audit.constant.PlatformEventType;
import app.lightmove.api.core.audit.service.AuditService;
import app.lightmove.api.core.error.constant.ErrorCode;
import app.lightmove.api.core.error.model.ApiException;
import app.lightmove.api.migration.constant.BundleState;
import app.lightmove.api.migration.constant.MappingKind;
import app.lightmove.api.migration.dto.DecideMappingRequest;
import app.lightmove.api.migration.dto.MappingAnswerResponse;
import app.lightmove.api.migration.dto.MigrationMappingResponse;
import app.lightmove.api.migration.model.FirmCatalogue;
import app.lightmove.api.migration.model.HeldMappings;
import app.lightmove.api.migration.model.Migration;
import app.lightmove.api.migration.model.MigrationMapping;
import app.lightmove.api.migration.model.StagedSource;
import app.lightmove.api.migration.model.StagedUser;
import app.lightmove.api.migration.repository.MigrationMappingRepository;
import jakarta.servlet.http.HttpServletRequest;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

/**
 * The Map step (docs/migration-console.md): every source status, user, tag and person field a checked bundle staged,
 * proposed an answer from the firm's own catalogue, then the operator's. A source user's address is read from staging
 * to match a member and to show beside them, and is never written anywhere.
 */
@Service
@RequiredArgsConstructor
public class MigrationMappingService {

    private final MigrationService migrations;
    private final MigrationMappingRepository mappings;
    private final StagedSourceReader staging;
    private final FirmMappingCatalogue catalogue;
    private final MappingProposals proposals;
    private final AuditService audit;

    public MigrationMappingResponse view(UUID migrationId) {
        Migration migration = requireChecked(migrationId);
        FirmCatalogue firm = catalogue.of(migration.firmWorkspaceId());
        StagedSource source = staging.everythingIn(migration);
        HeldMappings held = new HeldMappings(mappings.findAll(migrationId));
        mappings.propose(migrationId, proposals.of(source, firm).stream().filter(held::isChangedBy).toList());
        return MappingResponseAssembler.responseOf(source, firm, new HeldMappings(mappings.findAll(migrationId)));
    }

    /**
     * Keeps one choice and answers that row alone: an export holds hundreds of thousands of records, and the console
     * saves on every select.
     *
     * @throws ApiException {@code MIGRATION_MAPPING_INVALID} for a source value the bundle lacks or a choice the firm does not offer
     */
    public MappingAnswerResponse decide(UUID operatorId, UUID migrationId, DecideMappingRequest request,
                                        HttpServletRequest httpRequest) {
        Migration migration = requireChecked(migrationId);
        FirmCatalogue firm = catalogue.of(migration.firmWorkspaceId());
        String detail = StringUtils.hasText(request.targetDetail()) ? request.targetDetail().strip() : null;
        if (!MappingRules.isOffered(request.kind(), request.target(), detail, firm)
                || !staging.holds(migration, request.kind(), request.sourceKey())) {
            throw ApiException.of(ErrorCode.MIGRATION_MAPPING_INVALID);
        }
        mappings.decide(migrationId, request.kind(), request.sourceKey(), request.target(), detail, operatorId);
        audit.event(PlatformEventType.MIGRATION_MAPPING_CHANGED)
                .actor(operatorId)
                .target("migration", migrationId)
                .detail("kind", request.kind().name())
                .detail("sourceKey", request.sourceKey())
                .detail("target", request.target())
                .detailIfPresent("targetDetail", detail)
                .from(httpRequest)
                .record();
        MigrationMapping kept = mappings.find(migrationId, request.kind(), request.sourceKey())
                .orElseThrow(() -> ApiException.of(ErrorCode.NOT_FOUND));
        String sourceEmail = request.kind() != MappingKind.USER ? null
                : staging.user(migration, request.sourceKey()).map(StagedUser::email).orElse(null);
        return MappingResponseAssembler.answerOf(kept, sourceEmail, firm);
    }

    private Migration requireChecked(UUID migrationId) {
        Migration migration = migrations.require(migrationId);
        if (migration.bundleState() != BundleState.PASSED) {
            throw ApiException.of(ErrorCode.MIGRATION_NOT_CHECKED);
        }
        return migration;
    }
}
