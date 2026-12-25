package app.lightmove.api.businessdevelopment.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

/** The whole of a company's group: the other companies in it. No name takes the company out of any group. */
public record LinkGroupRequest(
        @Size(max = 160, message = "That group name is too long")
        String groupName,

        @NotNull
        @Size(max = 100, message = "A group holds 100 companies at most")
        List<@NotNull UUID> companyIds
) {}
