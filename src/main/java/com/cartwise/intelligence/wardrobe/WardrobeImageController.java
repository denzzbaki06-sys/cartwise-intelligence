package com.cartwise.intelligence.wardrobe;

import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class WardrobeImageController {

    private final WardrobeService wardrobeService;

    public WardrobeImageController(WardrobeService wardrobeService) {
        this.wardrobeService = wardrobeService;
    }

    @GetMapping({"/uploads/wardrobe/{filename}", "/api/wardrobe/images/{filename}"})
    public ResponseEntity<Resource> getImage(Authentication authentication, @PathVariable String filename) {
        var image = wardrobeService.getImage(authentication.getName(), filename);
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .contentType(image.contentType())
                .header("X-Content-Type-Options", "nosniff")
                .body(image.resource());
    }
}
