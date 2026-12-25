package app.lightmove.api.businessdevelopment.dto;

import app.lightmove.api.businessdevelopment.constant.DecisionRole;
import jakarta.validation.constraints.NotNull;

public record ChangeDecisionRoleRequest(@NotNull(message = "Choose their part in the decision")
                                        DecisionRole decisionRole) {}
