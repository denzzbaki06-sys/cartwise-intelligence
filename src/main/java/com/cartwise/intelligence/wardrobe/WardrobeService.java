package com.cartwise.intelligence.wardrobe;

import com.cartwise.intelligence.exception.ResourceNotFoundException;
import com.cartwise.intelligence.product.ProductCategory;
import com.cartwise.intelligence.user.User;
import com.cartwise.intelligence.user.UserRepository;
import com.cartwise.intelligence.wardrobe.dto.WardrobeItemRequest;
import com.cartwise.intelligence.wardrobe.dto.WardrobeItemResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

@Service
public class WardrobeService {

    private final WardrobeItemRepository wardrobeItemRepository;
    private final UserRepository userRepository;
    private final WardrobeImageStorageService imageStorageService;

    public WardrobeService(
            WardrobeItemRepository wardrobeItemRepository,
            UserRepository userRepository,
            WardrobeImageStorageService imageStorageService
    ) {
        this.wardrobeItemRepository = wardrobeItemRepository;
        this.userRepository = userRepository;
        this.imageStorageService = imageStorageService;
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
                request.imageUrl()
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
    public WardrobeItemResponse markAsWorn(
            String email,
            Long itemId
    ) {
        User user = findUser(email);

        WardrobeItem item = wardrobeItemRepository
                .findByIdAndUserId(itemId, user.getId())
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

        item.updateImageUrl(imageStorageService.store(file));

        return toResponse(item);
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

        return currency.toUpperCase();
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
