package com.cartwise.intelligence.wardrobe;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.file.Files;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.assertThrows;

class WardrobeImageStorageServiceTest {

    @TempDir
    Path temporaryDirectory;

    @Test
    void shouldStoreValidPngWithGeneratedFilename() throws Exception {
        WardrobeImageStorageService storageService =
                new WardrobeImageStorageService(temporaryDirectory.toString());
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "untrusted-name.png",
                "image/png",
                new byte[]{1, 2, 3}
        );

        String imageUrl = storageService.store(file);

        assertTrue(imageUrl.matches("/uploads/wardrobe/[a-f0-9-]+\\.png"));
        assertTrue(Files.exists(
                temporaryDirectory.resolve(
                        imageUrl.substring("/uploads/wardrobe/".length())
                )
        ));
    }

    @Test
    void shouldRejectUnsupportedImageContentType() {
        WardrobeImageStorageService storageService =
                new WardrobeImageStorageService(temporaryDirectory.toString());
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "not-an-image.pdf",
                "application/pdf",
                new byte[]{1, 2, 3}
        );

        ImageUploadException exception = assertThrows(
                ImageUploadException.class,
                () -> storageService.store(file)
        );

        assertEquals(HttpStatus.UNSUPPORTED_MEDIA_TYPE, exception.getStatus());
    }
}
