package com.cartwise.intelligence.wardrobe;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.UUID;

@Service
public class WardrobeImageStorageService {

    private static final long MAX_FILE_SIZE = 5 * 1024 * 1024;

    private static final Map<String, String> EXTENSIONS = Map.of(
            "image/jpeg", ".jpg",
            "image/png", ".png",
            "image/webp", ".webp"
    );

    private final Path storageDirectory;

    public WardrobeImageStorageService(
            @Value("${app.upload.wardrobe-dir:uploads/wardrobe}") String storageDirectory
    ) {
        try {
            this.storageDirectory = Path.of(storageDirectory)
                    .toAbsolutePath()
                    .normalize();
            Files.createDirectories(this.storageDirectory);
        } catch (IOException exception) {
            throw new ImageUploadException(
                    "Wardrobe image storage could not be initialized",
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    exception
            );
        }
    }

    public String store(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ImageUploadException(
                    "An image file is required",
                    HttpStatus.BAD_REQUEST
            );
        }

        if (file.getSize() > MAX_FILE_SIZE) {
            throw new ImageUploadException(
                    "Image file must not exceed 5 MB",
                    HttpStatus.PAYLOAD_TOO_LARGE
            );
        }

        String contentType = file.getContentType();
        String extension = EXTENSIONS.get(contentType);

        if (extension == null) {
            throw new ImageUploadException(
                    "Only JPEG, PNG and WEBP images are supported",
                    HttpStatus.UNSUPPORTED_MEDIA_TYPE
            );
        }

        String filename = UUID.randomUUID() + extension;
        Path destination = storageDirectory.resolve(filename).normalize();

        if (!destination.startsWith(storageDirectory)) {
            throw new ImageUploadException(
                    "Invalid image destination",
                    HttpStatus.BAD_REQUEST
            );
        }

        try {
            file.transferTo(destination);
        } catch (IOException exception) {
            throw new ImageUploadException(
                    "Image upload failed",
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    exception
            );
        }

        return "/uploads/wardrobe/" + filename;
    }
}
