package com.cartwise.intelligence.social;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

import static org.junit.jupiter.api.Assertions.*;

class SocialFeatureGateTest {
    private final ApplicationContextRunner runner = new ApplicationContextRunner()
            .withUserConfiguration(SocialController.class, SocialSafetyController.class, SocialService.class,
                    SocialRepository.class, SocialSafetyRepository.class);

    @Test
    void defaultDisabledEvenWithoutDatabaseComponents() {
        runner.run(context -> {
            assertTrue(context.getBeansOfType(SocialController.class).isEmpty());
            assertTrue(context.getBeansOfType(SocialService.class).isEmpty());
            assertTrue(context.getBeansOfType(SocialRepository.class).isEmpty());
            assertTrue(context.getBeansOfType(SocialSafetyController.class).isEmpty());
            assertTrue(context.getBeansOfType(SocialSafetyRepository.class).isEmpty());
        });
    }

    @Test
    void prodProfileCannotExposeUnreleasedSocialApiEvenWithFlagTrue() {
        runner.withInitializer(context -> context.getEnvironment().setActiveProfiles("prod"))
                .withPropertyValues("app.social.enabled=true")
                .run(context -> {
                    assertTrue(context.getBeansOfType(SocialController.class).isEmpty());
                    assertTrue(context.getBeansOfType(SocialService.class).isEmpty());
                    assertTrue(context.getBeansOfType(SocialRepository.class).isEmpty());
                    assertTrue(context.getBeansOfType(SocialSafetyController.class).isEmpty());
                    assertTrue(context.getBeansOfType(SocialSafetyRepository.class).isEmpty());
                });
    }
}
