package com.cartwise.intelligence.wardrobe;

import com.cartwise.intelligence.exception.ResourceNotFoundException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
public class WardrobeImageStorageService {

    private static final long MAX_FILE_SIZE = 5 * 1024 * 1024;
    private static final String PREFIX = "/uploads/wardrobe/";
    private static final Pattern FILENAME = Pattern.compile(
            "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.(jpg|png|webp)"
    );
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
            throw new ImageUploadException("An image file is required", HttpStatus.BAD_REQUEST);
        }

        if (file.getSize() > MAX_FILE_SIZE) {
            throw new ImageUploadException("Image file must not exceed 5 MB", HttpStatus.PAYLOAD_TOO_LARGE);
        }

        String contentType = file.getContentType();
        String extension = contentType == null ? null : EXTENSIONS.get(contentType);
        if (extension == null) {
            throw new ImageUploadException(
                    "Only JPEG, PNG and WEBP images are supported", HttpStatus.UNSUPPORTED_MEDIA_TYPE
            );
        }

        try (InputStream input = file.getInputStream()) {
            if (!hasImageSignature(input.readNBytes(12), contentType)) {
                throw new ImageUploadException(
                        "Image content does not match the declared image type", HttpStatus.UNSUPPORTED_MEDIA_TYPE
                );
            }
        } catch (IOException exception) {
            throw new ImageUploadException("Image could not be read", HttpStatus.BAD_REQUEST, exception);
        }

        String filename = UUID.randomUUID() + extension;
        Path destination = storageDirectory.resolve(filename);
        try {
            file.transferTo(destination);
        } catch (IOException exception) {
            throw new ImageUploadException("Image upload failed", HttpStatus.INTERNAL_SERVER_ERROR, exception);
        }

        return imageUrlFor(filename);
    }

    public static String imageUrlFor(String filename) {
        if (filename == null || !FILENAME.matcher(filename).matches()) {
            throw notFound();
        }
        return PREFIX + filename;
    }

    // The caller must establish the current user's ownership before invoking load.
    StoredImage load(String filename) {
        imageUrlFor(filename);
        Path path = storageDirectory.resolve(filename).normalize();
        if (!path.startsWith(storageDirectory) || !Files.isRegularFile(path, LinkOption.NOFOLLOW_LINKS)) {
            throw notFound();
        }

        String contentType = filename.endsWith(".jpg") ? "image/jpeg"
                : filename.endsWith(".png") ? "image/png" : "image/webp";
        try {
            if (Files.size(path) > MAX_FILE_SIZE) throw notFound();
            try (InputStream input = Files.newInputStream(path, LinkOption.NOFOLLOW_LINKS)) {
                if (!hasImageSignature(input.readNBytes(12), contentType)) throw notFound();
            }
        } catch (IOException exception) {
            throw notFound();
        }
        return new StoredImage(new FileSystemResource(path), MediaType.parseMediaType(contentType));
    }

    private static boolean hasImageSignature(byte[] bytes, String contentType) {
        return switch (contentType) {
            case "image/jpeg" -> matches(bytes, 0, 0xff, 0xd8, 0xff);
            case "image/png" -> matches(bytes, 0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
            case "image/webp" -> matches(bytes, 0, 0x52, 0x49, 0x46, 0x46)
                    && matches(bytes, 8, 0x57, 0x45, 0x42, 0x50);
            default -> false;
        };
    }

    private static boolean matches(byte[] bytes, int offset, int... expected) {
        if (bytes.length < offset + expected.length) return false;
        for (int i = 0; i < expected.length; i++) {
            if ((bytes[offset + i] & 0xff) != expected[i]) return false;
        }
        return true;
    }

    private static ResourceNotFoundException notFound() {
        return new ResourceNotFoundException("Wardrobe image not found");
    }

    public record StoredImage(Resource resource, MediaType contentType) {}
}
