package app.lightmove.api.businessdevelopment.service;

import app.lightmove.api.core.error.constant.ErrorCode;
import app.lightmove.api.core.error.model.ApiException;
import app.lightmove.api.core.security.model.AuthPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

/**
 * Business development is an agency's: to an in-house workspace every route of it is a 404. Over the whole path, so a
 * route added later cannot forget to ask.
 */
@Component
@RequiredArgsConstructor
public class AgencyOnlyInterceptor implements HandlerInterceptor {

    private final AgencyWorkspaces agencies;

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        Authentication caller = SecurityContextHolder.getContext().getAuthentication();
        if (caller != null && caller.getPrincipal() instanceof AuthPrincipal principal
                && agencies.isAgency(principal.requireWorkspaceId())) {
            return true;
        }
        throw ApiException.of(ErrorCode.NOT_FOUND);
    }
}
