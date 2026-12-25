package app.lightmove.api.project.model;

import app.lightmove.api.common.constant.NoteFormat;
import app.lightmove.api.common.location.service.Countries;
import app.lightmove.api.common.persona.model.HiringPersona;
import app.lightmove.api.common.persona.model.PersonaSeed;
import app.lightmove.api.core.persistence.model.BaseEntity;
import app.lightmove.api.project.constant.CompanyRelationship;
import app.lightmove.api.project.constant.OffLimitsMode;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.springframework.modulith.NamedInterface;

/**
 * The hiring entity a mandate is run for, with a write-time company snapshot. The
 * {@code (companySource, companySourceId)} pair is provenance, never re-resolved: older rows hold
 * brightdata ids nothing can resolve, and re-matching by name would repoint a client silently.
 */
@Entity
@Table(name = "app_lm_client")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@NamedInterface(name = "api", propagate = false)
public class Client extends BaseEntity {

    /** Recorded per row so an older vintage stays recognisable as one. */
    public static final String UNIVERSE_SOURCE = "apollo";

    @Column(name = "workspace_id", nullable = false)
    private UUID workspaceId;

    @Setter
    @Column(nullable = false, length = 160)
    private String name;

    @Setter
    @Column(length = 96)
    private String sector;

    @Setter
    @Column(name = "hq_country", length = 64)
    private String hqCountry;

    /** Snapshotted on a DB pick; the Companies page may correct it. */
    @Column(name = "hq_city")
    private String hqCity;

    @Column(name = "logo_url")
    private String logoUrl;

    @Setter
    @Column(length = 160)
    private String domain;

    /** Free text, and why {@link #offLimits()} holds — distinct from Strategy's off-limits company list. */
    @Setter
    @Column(name = "off_limits_note")
    private String offLimitsNote;

    @Column(name = "notes")
    private String notes;

    @Enumerated(EnumType.STRING)
    @Column(name = "notes_format", nullable = false, length = 16)
    private NoteFormat notesFormat = NoteFormat.PLAIN;

    /** Null for a custom record. */
    @Column(name = "company_source")
    private String companySource;

    @Column(name = "company_source_id")
    private String companySourceId;

    /** A client's or business unit's persona, for the assistant to tailor research to (V85). */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "persona", nullable = false)
    private HiringPersona persona = HiringPersona.empty();

    /** V293: where the agency stands with the company. A position opened makes it an active client. */
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private CompanyRelationship relationship = CompanyRelationship.PROSPECT;

    @Column(name = "relationship_set_at", nullable = false)
    private Instant relationshipSetAt = Instant.now();

    /** Who keeps the relationship. It changes nobody's access. */
    @Column(name = "owner_user_id")
    private UUID ownerUserId;

    @Column(name = "client_since")
    private LocalDate clientSince;

    /** Companies of the workspace sharing it, whatever its case, are one group. */
    @Column(name = "group_name", length = 160)
    private String groupName;

    @Enumerated(EnumType.STRING)
    @Column(name = "off_limits_mode", nullable = false, length = 16)
    private OffLimitsMode offLimitsMode = OffLimitsMode.NONE;

    @Column(name = "off_limits_until")
    private LocalDate offLimitsUntil;

    @Column(name = "off_limits_covers_group", nullable = false)
    private boolean offLimitsCoversGroup;

    @Column(name = "created_by", nullable = false)
    private UUID createdBy;

    @Column(name = "archived_at")
    private Instant archivedAt;

    @Column(name = "archived_by")
    private UUID archivedBy;

    /** The source pair is recorded so provenance survives an editable rename. */
    public static Client fromUniverse(UUID workspaceId, String apolloAccountId, String name,
                                      String sector, String hqCountry, String hqCity, String domain,
                                      String logoUrl, UUID createdBy) {
        Client client = base(workspaceId, name, sector, hqCountry, domain, createdBy);
        client.companySource = UNIVERSE_SOURCE;
        client.companySourceId = apolloAccountId;
        client.hqCity = Countries.cityOf(hqCity);
        client.logoUrl = logoUrl;
        client.persona = HiringPersona.seededFrom(new PersonaSeed(apolloAccountId, sector, client.hqCountry));
        return client;
    }

    public static Client custom(UUID workspaceId, String name, String sector, String hqCountry,
                                String domain, UUID createdBy) {
        return base(workspaceId, name, sector, hqCountry, domain, createdBy);
    }

    private static Client base(UUID workspaceId, String name, String sector, String hqCountry,
                               String domain, UUID createdBy) {
        Client client = new Client();
        client.workspaceId = workspaceId;
        client.name = name.trim();
        client.sector = sector;
        client.hqCountry = Countries.nameOf(hqCountry);
        client.domain = domain;
        client.createdBy = createdBy;
        client.ownerUserId = createdBy;
        return client;
    }

    /** A null field is left as it is and a blank one cleared; provenance is untouched. Notes carry their format. */
    public void applyDetails(String name, String sector, String hqCountry, String domain,
                             String offLimitsNote, String notes, NoteFormat notesFormat) {
        this.name = name.trim();
        this.sector = patched(sector, this.sector);
        this.hqCountry = hqCountry == null ? this.hqCountry : Countries.nameOf(hqCountry);
        this.domain = patched(domain, this.domain);
        this.offLimitsNote = patched(offLimitsNote, this.offLimitsNote);
        if (notes != null) {
            this.notes = patched(notes, this.notes);
            this.notesFormat = notesFormat;
        }
    }

    /** The Companies page's edit: the company's own facts, a null one left as it is. */
    public void describe(CompanyBasics basics) {
        this.name = basics.name().trim();
        this.sector = patched(basics.sector(), this.sector);
        this.hqCity = basics.hqCity() == null ? this.hqCity : Countries.cityOf(basics.hqCity());
        if (companySource == null) {
            this.hqCountry = basics.hqCountry() == null ? this.hqCountry : Countries.nameOf(basics.hqCountry());
            this.domain = patched(basics.domain(), this.domain);
        }
    }

    public void describePersona(HiringPersona persona) {
        this.persona = persona == null ? HiringPersona.empty() : persona;
    }

    public void stand(CompanyRelationship relationship, LocalDate clientSince, Instant at) {
        if (this.relationship != relationship) {
            this.relationship = relationship;
            this.relationshipSetAt = at;
        }
        this.clientSince = clientSince;
    }

    public void ownedBy(UUID ownerUserId) {
        this.ownerUserId = ownerUserId;
    }

    public void joinGroup(String groupName) {
        this.groupName = groupName == null || groupName.isBlank() ? null : groupName.trim();
    }

    public OffLimitsTerm offLimits() {
        return new OffLimitsTerm(offLimitsMode, offLimitsUntil, offLimitsCoversGroup);
    }

    public void putOffLimits(OffLimitsTerm term) {
        this.offLimitsMode = term.mode();
        this.offLimitsUntil = term.until();
        this.offLimitsCoversGroup = term.coversGroup();
    }

    /** A position with the company makes it an active client, off-limits for sourcing at least while the search runs. */
    public void takeOnPosition(LocalDate today, Instant at) {
        stand(CompanyRelationship.ACTIVE_CLIENT, clientSince == null ? today : clientSince, at);
        if (offLimitsMode == OffLimitsMode.NONE) {
            putOffLimits(OffLimitsTerm.whileLive(offLimitsCoversGroup));
        }
    }

    public boolean isArchived() {
        return archivedAt != null;
    }

    /** Whether anything changed: archiving an archived record is a no-op, and records nothing. */
    public boolean archive(UUID by, Instant at) {
        if (isArchived()) {
            return false;
        }
        this.archivedAt = at;
        this.archivedBy = by;
        return true;
    }

    public boolean restore() {
        if (!isArchived()) {
            return false;
        }
        this.archivedAt = null;
        this.archivedBy = null;
        return true;
    }

    /** The source id when the record was picked from the universe; null for one typed in by hand. */
    public String universeAccountId() {
        return UNIVERSE_SOURCE.equals(companySource) ? companySourceId : null;
    }

    private static String patched(String incoming, String current) {
        if (incoming == null) return current;
        return incoming.isBlank() ? null : incoming.trim();
    }
}
