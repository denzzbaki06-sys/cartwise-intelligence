package com.cartwise.intelligence.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.core.env.Environment;

/** Refuse to start the production profile with development settings. */
@Configuration
@Profile("prod")
public class ProductionConfiguration {

    public ProductionConfiguration(Environment environment) {
        ReleaseSettings.validateProduction(
                environment.getProperty("jwt.secret"),
                environment.getProperty("spring.datasource.url"),
                environment.getProperty("spring.datasource.username"),
                environment.getProperty("spring.datasource.password"),
                environment.getProperty("app.upload.wardrobe-dir"),
                environment.getProperty("app.cors.allowed-origins")
        );
    }
}
