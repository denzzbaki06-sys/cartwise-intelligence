package com.cartwise.intelligence.user;

import com.cartwise.intelligence.exception.EmailAlreadyExistsException;
import com.cartwise.intelligence.exception.InvalidCredentialsException;
import com.cartwise.intelligence.exception.ResourceNotFoundException;
import com.cartwise.intelligence.security.JwtService;
import com.cartwise.intelligence.security.token.RefreshTokenService;
import com.cartwise.intelligence.user.dto.AuthResponse;
import com.cartwise.intelligence.user.dto.LoginRequest;
import com.cartwise.intelligence.user.dto.RegisterRequest;
import com.cartwise.intelligence.user.dto.UserResponse;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final RefreshTokenService refreshTokenService;

    public UserService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            RefreshTokenService refreshTokenService
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.refreshTokenService = refreshTokenService;
    }

    @Transactional
    public UserResponse register(RegisterRequest request) {

        if (userRepository.existsByEmail(request.email())) {
            throw new EmailAlreadyExistsException(
                    "Email is already in use"
            );
        }

        String hashedPassword =
                passwordEncoder.encode(request.password());

        User user = new User(
                request.firstName(),
                request.lastName(),
                request.email(),
                hashedPassword,
                Role.CUSTOMER
        );

        User savedUser =
                userRepository.save(user);

        return toUserResponse(savedUser);
    }

    @Transactional
    public AuthResponse login(LoginRequest request) {

        User user = userRepository.findByEmail(request.email())
                .orElseThrow(() ->
                        new InvalidCredentialsException(
                                "Invalid email or password"
                        )
                );

        if (!passwordEncoder.matches(
                request.password(),
                user.getPassword()
        )) {
            throw new InvalidCredentialsException(
                    "Invalid email or password"
            );
        }

        String accessToken =
                jwtService.generateToken(user);

        String refreshToken =
                jwtService.generateRefreshToken(user);

        refreshTokenService.saveToken(
                refreshToken,
                user
        );

        return new AuthResponse(
                accessToken,
                refreshToken,
                "Bearer",
                toUserResponse(user)
        );
    }

    @Transactional
    public AuthResponse refreshToken(String refreshToken) {

        if (!jwtService.isTokenValid(refreshToken)
                || !jwtService.isRefreshToken(refreshToken)) {

            throw new InvalidCredentialsException(
                    "Invalid refresh token"
            );
        }

        User user =
                refreshTokenService.validateAndRotate(
                        refreshToken
                );

        String newAccessToken =
                jwtService.generateToken(user);

        String newRefreshToken =
                jwtService.generateRefreshToken(user);

        refreshTokenService.saveToken(
                newRefreshToken,
                user
        );

        return new AuthResponse(
                newAccessToken,
                newRefreshToken,
                "Bearer",
                toUserResponse(user)
        );
    }

    @Transactional
    public void logout(String refreshToken) {

        if (!jwtService.isTokenValid(refreshToken)
                || !jwtService.isRefreshToken(refreshToken)) {

            throw new InvalidCredentialsException(
                    "Invalid refresh token"
            );
        }

        refreshTokenService.revokeToken(refreshToken);
    }

    private UserResponse toUserResponse(User user) {

        return new UserResponse(
                user.getId(),
                user.getFirstName(),
                user.getLastName(),
                user.getEmail(),
                user.getRole(),
                user.getCreatedAt(),
                user.getUpdatedAt()
        );
    }
}