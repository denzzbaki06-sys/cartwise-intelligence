package com.cartwise.intelligence.wardrobe;

import com.cartwise.intelligence.exception.ResourceNotFoundException;
import com.cartwise.intelligence.user.User;
import com.cartwise.intelligence.user.UserRepository;
import com.cartwise.intelligence.wardrobe.dto.WardrobeItemResponse;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.access.AccessDeniedException;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class WardrobeImageUploadServiceTest {

    @Mock
    private WardrobeItemRepository wardrobeItemRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private WardrobeImageStorageService imageStorageService;

    @Mock
    private WardrobeImageOwnershipRepository imageOwnershipRepository;

    @InjectMocks
    private WardrobeService wardrobeService;

    @Test
    void shouldStoreValidImageForOwnedWardrobeItem() {
        User authenticatedUser = authenticatedUser();
        when(authenticatedUser.getId()).thenReturn(1L);
        WardrobeItem item = ownedItem(1L);
        MockMultipartFile file = new MockMultipartFile(
                "file", "look.png", "image/png", new byte[]{1}
        );

        when(wardrobeItemRepository.findById(12L)).thenReturn(Optional.of(item));
        when(imageStorageService.store(file))
                .thenReturn("/uploads/wardrobe/generated.png");
        when(item.getImageUrl()).thenReturn("/uploads/wardrobe/generated.png");

        WardrobeItemResponse response = wardrobeService.uploadImage(
                "deniz@test.com", 12L, file
        );

        verify(item).updateImageUrl("/uploads/wardrobe/generated.png");
        verify(imageOwnershipRepository).register("/uploads/wardrobe/generated.png", 1L);
        assertEquals("/uploads/wardrobe/generated.png", response.imageUrl());
    }

    @Test
    void shouldRejectAnotherUsersWardrobeItem() {
        User authenticatedUser = authenticatedUser();
        when(authenticatedUser.getId()).thenReturn(1L);
        WardrobeItem item = ownedItem(2L);
        MockMultipartFile file = new MockMultipartFile(
                "file", "look.png", "image/png", new byte[]{1}
        );

        when(wardrobeItemRepository.findById(12L)).thenReturn(Optional.of(item));

        assertThrows(
                AccessDeniedException.class,
                () -> wardrobeService.uploadImage("deniz@test.com", 12L, file)
        );
        verify(imageStorageService, never()).store(file);
    }

    @Test
    void shouldReportMissingWardrobeItem() {
        authenticatedUser();
        MockMultipartFile file = new MockMultipartFile(
                "file", "look.png", "image/png", new byte[]{1}
        );

        when(wardrobeItemRepository.findById(99L)).thenReturn(Optional.empty());

        assertThrows(
                ResourceNotFoundException.class,
                () -> wardrobeService.uploadImage("deniz@test.com", 99L, file)
        );
    }

    private WardrobeItem ownedItem(Long ownerId) {
        User owner = mock(User.class);
        WardrobeItem item = mock(WardrobeItem.class);
        when(owner.getId()).thenReturn(ownerId);
        when(item.getUser()).thenReturn(owner);
        return item;
    }

    private User authenticatedUser() {
        User user = mock(User.class);
        when(userRepository.findByEmail("deniz@test.com"))
                .thenReturn(Optional.of(user));
        return user;
    }
}
