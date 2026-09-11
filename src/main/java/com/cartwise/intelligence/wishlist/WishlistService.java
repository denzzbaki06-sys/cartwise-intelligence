package com.cartwise.intelligence.wishlist;

import com.cartwise.intelligence.exception.ResourceNotFoundException;
import com.cartwise.intelligence.user.User;
import com.cartwise.intelligence.user.UserRepository;
import com.cartwise.intelligence.wishlist.dto.WishlistItemRequest;
import com.cartwise.intelligence.wishlist.dto.WishlistItemResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class WishlistService {

    private final WishlistItemRepository repository;
    private final UserRepository userRepository;

    public WishlistService(
            WishlistItemRepository repository,
            UserRepository userRepository
    ) {
        this.repository = repository;
        this.userRepository = userRepository;
    }

    @Transactional
    public WishlistItemResponse create(
            String email,
            WishlistItemRequest request
    ) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() ->
                        new ResourceNotFoundException("User not found")
                );

        WishlistItem item = new WishlistItem(
                user,
                request.name(),
                request.brand(),
                request.category(),
                request.color(),
                request.targetPrice(),
                request.currentPrice(),
                request.currency().toUpperCase(),
                request.productUrl()
        );

        return toResponse(repository.save(item));
    }

    @Transactional(readOnly = true)
    public List<WishlistItemResponse> getAll(String email) {

        User user = userRepository.findByEmail(email)
                .orElseThrow(() ->
                        new ResourceNotFoundException("User not found")
                );

        return repository.findAllByUserId(user.getId())
                .stream()
                .map(this::toResponse)
                .toList();
    }

    private WishlistItemResponse toResponse(
            WishlistItem item
    ) {

        boolean targetReached =
                item.getTargetPrice() != null
                        && item.getCurrentPrice() != null
                        && item.getCurrentPrice()
                        .compareTo(item.getTargetPrice()) <= 0;

        return new WishlistItemResponse(
                item.getId(),
                item.getName(),
                item.getBrand(),
                item.getCategory(),
                item.getColor(),
                item.getTargetPrice(),
                item.getCurrentPrice(),
                item.getCurrency(),
                targetReached,
                item.getProductUrl(),
                item.getCreatedAt()
        );
    }
}