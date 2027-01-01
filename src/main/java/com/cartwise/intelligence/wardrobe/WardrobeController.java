package com.cartwise.intelligence.wardrobe;

import com.cartwise.intelligence.product.ProductCategory;
import com.cartwise.intelligence.wardrobe.dto.WardrobeItemRequest;
import com.cartwise.intelligence.wardrobe.dto.WardrobeMetadataRequest;
import com.cartwise.intelligence.wardrobe.dto.WardrobeItemResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/wardrobe")
public class WardrobeController {

    private final WardrobeService wardrobeService;

    public WardrobeController(
            WardrobeService wardrobeService
    ) {
        this.wardrobeService = wardrobeService;
    }

    @PostMapping
    public ResponseEntity<WardrobeItemResponse> create(
            Authentication authentication,
            @Valid @RequestBody WardrobeItemRequest request
    ) {
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(
                        wardrobeService.create(
                                authentication.getName(),
                                request
                        )
                );
    }

    @GetMapping
    public ResponseEntity<List<WardrobeItemResponse>> getAll(
            Authentication authentication,
            @RequestParam(required = false) ProductCategory category,
            @RequestParam(required = false) Season season
    ) {
        return ResponseEntity.ok(
                wardrobeService.getAll(
                        authentication.getName(),
                        category,
                        season
                )
        );
    }

    @PutMapping("/{id}")
    public ResponseEntity<WardrobeItemResponse> updateMetadata(
            Authentication authentication,
            @PathVariable Long id,
            @Valid @RequestBody WardrobeMetadataRequest request
    ) {
        return ResponseEntity.ok(wardrobeService.updateMetadata(authentication.getName(), id, request));
    }

    @PostMapping("/{id}/wear")
    public ResponseEntity<WardrobeItemResponse> markAsWorn(
            Authentication authentication,
            @PathVariable Long id
    ) {
        return ResponseEntity.ok(
                wardrobeService.markAsWorn(
                        authentication.getName(),
                        id
                )
        );
    }

    @PostMapping(path = "/{id}/image", consumes = "multipart/form-data")
    public ResponseEntity<WardrobeItemResponse> uploadImage(
            Authentication authentication,
            @PathVariable Long id,
            @RequestPart("file") MultipartFile file
    ) {
        return ResponseEntity.ok(
                wardrobeService.uploadImage(authentication.getName(), id, file)
        );
    }
}
