package com.parksmart.service;

import com.parksmart.dto.AuthRequest;
import com.parksmart.dto.AuthResponse;
import com.parksmart.dto.RegisterRequest;
import com.parksmart.model.User;
import com.parksmart.repository.FavouriteRepository;
import com.parksmart.repository.UserRepository;
import com.parksmart.security.JwtUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final FavouriteRepository favouriteRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        if (request.getEmail() == null || request.getEmail().isBlank()) {
            throw new IllegalArgumentException("Email is required");
        }
        if (request.getPassword() == null || request.getPassword().length() < 4) {
            throw new IllegalArgumentException("Password is required");
        }
        if (userRepository.existsByEmailIgnoreCase(request.getEmail().trim())) {
            throw new IllegalArgumentException("User already exists");
        }

        String role = request.getRole() != null ? request.getRole().toUpperCase() : "DRIVER";
        if (!role.equals("DRIVER") && !role.equals("OWNER")) {
            role = "DRIVER";
        }

        User user = User.builder()
                .name(request.getName() != null ? request.getName().trim() : "ParkSphere User")
                .email(request.getEmail().trim().toLowerCase())
                .password(passwordEncoder.encode(request.getPassword()))
                .phone(request.getPhone())
                .role(role)
                .active(true)
                .notificationsEnabled(true)
                .build();

        User saved = userRepository.save(user);
        String token = jwtUtil.generateToken(saved.getId().toString());
        return AuthResponse.builder()
                .token(token)
                .user(toUserObj(saved, List.of()))
                .build();
    }

    @Transactional(readOnly = true)
    public AuthResponse login(AuthRequest request) {
        User user = userRepository.findByEmailIgnoreCase(request.getEmail().trim())
                .orElseThrow(() -> new IllegalArgumentException("Invalid Credentials"));

        if (Boolean.FALSE.equals(user.getActive())) {
            throw new IllegalArgumentException("Account is suspended. Please contact support.");
        }

        if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            throw new IllegalArgumentException("Invalid Credentials");
        }

        List<String> favs = favouriteRepository.findSlotIdsByUserId(user.getId())
                .stream()
                .map(UUID::toString)
                .toList();

        String token = jwtUtil.generateToken(user.getId().toString());
        return AuthResponse.builder()
                .token(token)
                .user(toUserObj(user, favs))
                .build();
    }

    public AuthResponse.UserObj toUserObj(User user) {
        List<String> favs = favouriteRepository.findSlotIdsByUserId(user.getId())
                .stream()
                .map(UUID::toString)
                .toList();
        return toUserObj(user, favs);
    }

    public static AuthResponse.UserObj toUserObj(User user, List<String> favoriteSlots) {
        return AuthResponse.UserObj.builder()
                .id(user.getId().toString())
                .name(user.getName())
                .email(user.getEmail())
                .phone(user.getPhone())
                .role(user.getRole())
                .active(user.getActive() != null ? user.getActive() : true)
                .vehicleNumber(user.getVehicleNumber())
                .vehicleType(user.getVehicleType())
                .favoriteSlots(favoriteSlots != null ? favoriteSlots : List.of())
                .notificationsEnabled(user.getNotificationsEnabled() != null ? user.getNotificationsEnabled() : true)
                .createdAt(user.getCreatedAt())
                .build();
    }
}
