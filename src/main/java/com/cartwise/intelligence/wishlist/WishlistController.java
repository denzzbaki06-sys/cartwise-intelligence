package com.cartwise.intelligence.wishlist;

import com.cartwise.intelligence.wishlist.dto.WishlistItemRequest;
import com.cartwise.intelligence.wishlist.dto.WishlistItemResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/wishlist")
public class WishlistController {

    private final WishlistService wishlistService;

    public WishlistController(
            WishlistService wishlistService
    ) {
        this.wishlistService = wishlistService;
    }

    @PostMapping
    public ResponseEntity<WishlistItemResponse> create(
            Authentication authentication,
            @Valid @RequestBody WishlistItemRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(
                        wishlistService.create(
                                authentication.getName(),
                                request
                        )
                );
    }

    @GetMapping
    public ResponseEntity<List<WishlistItemResponse>> getAll(
            Authentication authentication
    ) {
        return ResponseEntity.ok(
                wishlistService.getAll(
                        authentication.getName()
                )
        );
    }
}