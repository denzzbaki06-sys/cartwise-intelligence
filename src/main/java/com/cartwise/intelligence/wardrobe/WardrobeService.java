package com.cartwise.intelligence.wardrobe;

import com.cartwise.intelligence.exception.ResourceNotFoundException;
import com.cartwise.intelligence.product.ProductCategory;
import com.cartwise.intelligence.user.User;
import com.cartwise.intelligence.user.UserRepository;
import com.cartwise.intelligence.wardrobe.dto.WardrobeItemRequest;
import com.cartwise.intelligence.wardrobe.dto.WardrobeMetadataRequest;
import com.cartwise.intelligence.wardrobe.dto.WardrobeItemResponse;
import org.springframework.stereotype.Service;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URI;
import java.util.List;
import java.util.Locale;

@Service
public class WardrobeService {

    private final WardrobeItemRepository wardrobeItemRepository;
    private final UserRepository userRepository;
    private final WardrobeImageStorageService imageStorageService;
    private final WardrobeImageOwnershipRepository imageOwnershipRepository;

    public WardrobeService(
            WardrobeItemRepository wardrobeItemRepository,
            UserRepository userRepository,
            WardrobeImageStorageService imageStorageService,
            WardrobeImageOwnershipRepository imageOwnershipRepository
    ) {
        this.wardrobeItemRepository = wardrobeItemRepository;
        this.userRepository = userRepository;
        this.imageStorageService = imageStorageService;
        this.imageOwnershipRepository = imageOwnershipRepository;
    }

    @Transactional
    public WardrobeItemResponse create(
            String email,
            WardrobeItemRequest request
    ) {
        User user = findUser(email);

        WardrobeItem item = new WardrobeItem(
                user,
                request.name(),
                request.brand(),
                request.category(),
                request.color(),
                request.size(),
                request.season(),
                request.purchasePrice(),
                normalizeCurrency(request.currency()),
                request.purchaseDate(),
                externalImageUrl(request.imageUrl())
        );

        return toResponse(
                wardrobeItemRepository.save(item)
        );
    }

    @Transactional(readOnly = true)
    public List<WardrobeItemResponse> getAll(
            String email,
            ProductCategory category,
            Season season
    ) {
        User user = findUser(email);

        List<WardrobeItem> items;

        if (category != null) {
            items = wardrobeItemRepository
                    .findAllByUserIdAndCategory(
                            user.getId(),
                            category
                    );
        } else if (season != null) {
            items = wardrobeItemRepository
                    .findAllByUserIdAndSeason(
                            user.getId(),
                            season
                    );
        } else {
            items = wardrobeItemRepository
                    .findAllByUserId(user.getId());
        }

        return items.stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public WardrobeItemResponse updateMetadata(String email, Long itemId, WardrobeMetadataRequest request) {
        User user = findUser(email);
        WardrobeItem item = wardrobeItemRepository.findOwnedForMutation(itemId, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Wardrobe item not found"));
        item.updateMetadata(
                request.name().strip(), optionalText(request.brand()), request.category(),
                optionalText(request.color()), optionalText(request.size()), request.season(),
                request.purchasePrice(), normalizeCurrency(request.currency()), request.purchaseDate()
        );
        return toResponse(item);
    }

    private String optionalText(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }

    @Transactional
    public WardrobeItemResponse markAsWorn(
            String email,
            Long itemId
    ) {
        User user = findUser(email);

        WardrobeItem item = wardrobeItemRepository
                .findOwnedForMutation(itemId, user.getId())
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "Wardrobe item not found"
                        )
                );

        item.markAsWorn();

        return toResponse(item);
    }

    @Transactional
    public WardrobeItemResponse uploadImage(
            String email,
            Long itemId,
            MultipartFile file
    ) {
        User user = findUser(email);

        WardrobeItem item = wardrobeItemRepository.findById(itemId)
                .orElseThrow(() -> new ResourceNotFoundException("Wardrobe item not found"));

        if (!item.getUser().getId().equals(user.getId())) {
            throw new AccessDeniedException("You cannot upload an image for this wardrobe item");
        }

        String imageUrl = imageStorageService.store(file);
        imageOwnershipRepository.register(imageUrl, user.getId());
        item.updateImageUrl(imageUrl);

        return toResponse(item);
    }

    @Transactional(readOnly = true)
    public WardrobeImageStorageService.StoredImage getImage(String email, String filename) {
        User user = findUser(email);
        String imageUrl = WardrobeImageStorageService.imageUrlFor(filename);

        // Existing uploads are linked by their canonical relative URL. Deny
        // ambiguous legacy references rather than exposing another user's photo.
        if (!imageOwnershipRepository.belongsTo(imageUrl, user.getId())
                || !wardrobeItemRepository.existsByImageUrlAndUserId(imageUrl, user.getId())
                || wardrobeItemRepository.existsByImageUrlAndUserIdNot(imageUrl, user.getId())) {
            throw new ResourceNotFoundException("Wardrobe image not found");
        }
        return imageStorageService.load(filename);
    }

    private String externalImageUrl(String value) {
        if (value == null || value.isBlank()) return null;
        try {
            URI uri = URI.create(value);
            if (uri.getHost() != null && uri.getUserInfo() == null
                    && ("https".equalsIgnoreCase(uri.getScheme()) || "http".equalsIgnoreCase(uri.getScheme()))) {
                return value;
            }
        } catch (IllegalArgumentException ignored) {
            // Use the same validation response for malformed and local references.
        }
        throw new ImageUploadException(
                "Use image upload for private photos, or provide an HTTP(S) image URL",
                HttpStatus.BAD_REQUEST
        );
    }

    private User findUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "User not found"
                        )
                );
    }

    private String normalizeCurrency(String currency) {
        if (currency == null || currency.isBlank()) {
            return null;
        }

        return currency.toUpperCase(Locale.ROOT);
    }

    private BigDecimal calculateCostPerWear(
            WardrobeItem item
    ) {
        if (item.getPurchasePrice() == null
                || item.getWearCount() == null
                || item.getWearCount() == 0) {
            return null;
        }

        return item.getPurchasePrice()
                .divide(
                        BigDecimal.valueOf(item.getWearCount()),
                        2,
                        RoundingMode.HALF_UP
                );
    }

    private WardrobeItemResponse toResponse(
            WardrobeItem item
    ) {
        return new WardrobeItemResponse(
                item.getId(),
                item.getName(),
                item.getBrand(),
                item.getCategory(),
                item.getColor(),
                item.getSize(),
                item.getSeason(),
                item.getPurchasePrice(),
                item.getCurrency(),
                item.getPurchaseDate(),
                item.getWearCount(),
                item.getLastWornAt(),
                calculateCostPerWear(item),
                item.getImageUrl(),
                item.getCreatedAt(),
                item.getUpdatedAt()
        );
    }
}
