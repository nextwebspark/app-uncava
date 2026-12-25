package app.lightmove.api.businessdevelopment.config;

import app.lightmove.api.businessdevelopment.service.AgencyOnlyInterceptor;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** Puts every business development route behind {@link AgencyOnlyInterceptor}. */
@Configuration
@RequiredArgsConstructor
public class BusinessDevelopmentConfig implements WebMvcConfigurer {

    private final AgencyOnlyInterceptor agencyOnly;

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(agencyOnly).addPathPatterns("/api/v1/business-development/**");
    }
}
