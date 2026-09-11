package com.cartwise.intelligence.security.token;

import com.cartwise.intelligence.exception.InvalidCredentialsException;
import com.cartwise.intelligence.user.User;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDateTime;
import java.util.HexFormat;

@Service
public class RefreshTokenService {

    private final RefreshTokenRepository refreshTokenRepository;
    private final long refreshExpirationTime;

    public RefreshTokenService(
            RefreshTokenRepository refreshTokenRepository,
            @Value("${jwt.refresh-expiration}") long refreshExpirationTime
    ) {
        this.refreshTokenRepository = refreshTokenRepository;
        this.refreshExpirationTime = refreshExpirationTime;
    }

    @Transactional
    public void saveToken(
            String rawToken,
            User user
    ) {
        String tokenHash = hashToken(rawToken);

        LocalDateTime expiresAt =
                LocalDateTime.now()
                        .plusSeconds(refreshExpirationTime / 1000);

        RefreshToken refreshToken = new RefreshToken(
                tokenHash,
                user,
                expiresAt
        );

        refreshTokenRepository.save(refreshToken);
    }

    @Transactional
    public User validateAndRotate(String rawToken) {

        String tokenHash = hashToken(rawToken);

        RefreshToken storedToken =
                refreshTokenRepository
                        .findByTokenHash(tokenHash)
                        .orElseThrow(() ->
                                new InvalidCredentialsException(
                                        "Invalid refresh token"
                                )
                        );

        if (storedToken.isRevoked()) {
            throw new InvalidCredentialsException(
                    "Refresh token has been revoked"
            );
        }

        if (storedToken.getExpiresAt()
                .isBefore(LocalDateTime.now())) {

            throw new InvalidCredentialsException(
                    "Refresh token has expired"
            );
        }

        storedToken.revoke();

        return storedToken.getUser();
    }

    @Transactional
    public void revokeToken(String rawToken) {

        String tokenHash = hashToken(rawToken);

        RefreshToken storedToken =
                refreshTokenRepository
                        .findByTokenHash(tokenHash)
                        .orElseThrow(() ->
                                new InvalidCredentialsException(
                                        "Invalid refresh token"
                                )
                        );

        if (storedToken.isRevoked()) {
            throw new InvalidCredentialsException(
                    "Refresh token has already been revoked"
            );
        }

        storedToken.revoke();
    }

    public String hashToken(String token) {
        try {
            MessageDigest digest =
                    MessageDigest.getInstance("SHA-256");

            byte[] hash =
                    digest.digest(
                            token.getBytes(StandardCharsets.UTF_8)
                    );

            return HexFormat.of().formatHex(hash);

        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException(
                    "SHA-256 algorithm is not available",
                    exception
            );
        }
    }
}