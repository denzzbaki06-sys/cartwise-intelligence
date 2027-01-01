package com.cartwise.intelligence.wardrobe;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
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
                pngBytes()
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
    void shouldRejectImageWithMismatchedContent() {
        WardrobeImageStorageService storageService =
                new WardrobeImageStorageService(temporaryDirectory.toString());
        var fake = new MockMultipartFile("file", "look.png", "image/png", new byte[]{1, 2, 3});
        assertEquals(HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                assertThrows(ImageUploadException.class, () -> storageService.store(fake)).getStatus());
    }

    @Test
    void shouldRejectNullContentType() {
        WardrobeImageStorageService storageService =
                new WardrobeImageStorageService(temporaryDirectory.toString());
        var fake = new MockMultipartFile("file", "look.png", null, new byte[]{1, 2, 3});
        assertEquals(HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                assertThrows(ImageUploadException.class, () -> storageService.store(fake)).getStatus());
    }

    static byte[] pngBytes() throws Exception {
        var output = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(1, 1, BufferedImage.TYPE_INT_RGB), "png", output);
        return output.toByteArray();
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
