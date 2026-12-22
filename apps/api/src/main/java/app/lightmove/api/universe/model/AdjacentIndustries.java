package app.lightmove.api.universe.model;

import java.util.List;
import org.springframework.modulith.NamedInterface;

/** The industries whose people move well into {@code industry}, spelled as the universe spells them. */
@NamedInterface(name = "api", propagate = false)
public record AdjacentIndustries(String industry, List<String> adjacent) {}
