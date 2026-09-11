package com.cartwise.intelligence.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.nio.file.Path;

@Configuration
public class WardrobeImageResourceConfig implements WebMvcConfigurer {

    private final String storageLocation;

    public WardrobeImageResourceConfig(
            @Value("${app.upload.wardrobe-dir:uploads/wardrobe}") String storageDirectory
    ) {
        this.storageLocation = Path.of(storageDirectory)
                .toAbsolutePath()
                .normalize()
                .toUri()
                .toString() + "/";
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/uploads/wardrobe/**")
                .addResourceLocations(storageLocation);
    }
}
