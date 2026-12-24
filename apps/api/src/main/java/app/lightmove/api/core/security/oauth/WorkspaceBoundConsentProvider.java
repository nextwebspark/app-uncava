package app.lightmove.api.core.security.oauth;

import app.lightmove.api.core.capability.CapabilitySurface;
import app.lightmove.api.core.capability.ExternalWritePolicy;
import app.lightmove.api.core.security.apikey.ApiKeyScope;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AuthenticationProvider;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.core.endpoint.OAuth2ParameterNames;
import org.springframework.security.oauth2.server.authorization.OAuth2Authorization;
import org.springframework.security.oauth2.server.authorization.OAuth2AuthorizationService;
import org.springframework.security.oauth2.server.authorization.OAuth2TokenType;
import org.springframework.security.oauth2.server.authorization.authentication.OAuth2AuthorizationConsentAuthenticationToken;

/**
 * Hands the framework's consent provider only the changes the grant's workspace takes, whatever the screen sent. That
 * provider grants the scopes it is handed, and its customizer runs after they are fixed, too late to narrow them.
 */
@RequiredArgsConstructor
class WorkspaceBoundConsentProvider implements AuthenticationProvider {

    private static final OAuth2TokenType STATE = new OAuth2TokenType(OAuth2ParameterNames.STATE);
    private static final Set<String> CHANGES = ApiKeyScope.oauthScopes().stream()
            .filter(ApiKeyScope::isWrite)
            .map(ApiKeyScope::value)
            .collect(Collectors.toUnmodifiableSet());

    private final AuthenticationProvider framework;
    private final OAuth2AuthorizationService authorizations;
    private final ExternalWritePolicy writePolicy;
    private final boolean writesOffered;

    @Override
    public Authentication authenticate(Authentication authentication) {
        OAuth2AuthorizationConsentAuthenticationToken consent =
                (OAuth2AuthorizationConsentAuthenticationToken) authentication;
        boolean asksForChanges = consent.getScopes().stream().anyMatch(CHANGES::contains);
        return framework.authenticate(asksForChanges && !changesAllowed(consent) ? withoutChanges(consent) : consent);
    }

    @Override
    public boolean supports(Class<?> authentication) {
        return framework.supports(authentication);
    }

    /** Undecidable is a no: a consent naming no request the framework refuses anyway, with or without its changes. */
    private boolean changesAllowed(OAuth2AuthorizationConsentAuthenticationToken consent) {
        if (!writesOffered || consent.getState() == null) {
            return false;
        }
        OAuth2Authorization authorization = authorizations.findByToken(consent.getState(), STATE);
        Optional<UUID> workspaceId = authorization == null ? Optional.empty()
                : HashingAuthorizationService.workspaceOf(authorization);
        return workspaceId.map(workspace -> writePolicy.allowsWrites(workspace, CapabilitySurface.MCP)).orElse(false);
    }

    private static OAuth2AuthorizationConsentAuthenticationToken withoutChanges(
            OAuth2AuthorizationConsentAuthenticationToken consent) {
        Set<String> reads = consent.getScopes().stream()
                .filter(scope -> !CHANGES.contains(scope))
                .collect(Collectors.toSet());
        OAuth2AuthorizationConsentAuthenticationToken narrowed = new OAuth2AuthorizationConsentAuthenticationToken(
                consent.getAuthorizationUri(), consent.getClientId(), (Authentication) consent.getPrincipal(),
                consent.getState(), reads, consent.getAdditionalParameters());
        narrowed.setDetails(consent.getDetails());
        return narrowed;
    }
}
