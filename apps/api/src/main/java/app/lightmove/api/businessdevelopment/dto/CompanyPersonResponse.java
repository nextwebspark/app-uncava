package app.lightmove.api.businessdevelopment.dto;

import app.lightmove.api.businessdevelopment.constant.DecisionRole;
import java.util.UUID;

/** Someone at a company. {@code placedByUs}: the agency put them there. The contact values stay on their own record. */
public record CompanyPersonResponse(UUID companyId, UUID personId, String fullName, String title,
                                    DecisionRole decisionRole, boolean placedByUs, LastContactResponse lastContact,
                                    boolean hasEmail, boolean hasPhone, boolean doNotContact) {}
