package app.lightmove.api.universe.model;

import java.util.List;
import org.springframework.modulith.NamedInterface;

/** What a company name turned out to mean: one company, several to choose between, or none found. */
@NamedInterface(name = "api", propagate = false)
public record CompanyCandidates(Match matches, List<CompanyProfile> candidates) {

    public enum Match { ONE, SEVERAL, NONE }

    public static CompanyCandidates of(List<CompanyProfile> candidates) {
        Match matches = switch (candidates.size()) {
            case 0 -> Match.NONE;
            case 1 -> Match.ONE;
            default -> Match.SEVERAL;
        };
        return new CompanyCandidates(matches, candidates);
    }
}
