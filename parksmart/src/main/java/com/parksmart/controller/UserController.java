package com.parksmart.controller;

import com.parksmart.model.Favourite;
import com.parksmart.model.ParkingSlot;
import com.parksmart.model.User;
import com.parksmart.repository.FavouriteRepository;
import com.parksmart.repository.ParkingSlotRepository;
import com.parksmart.repository.UserRepository;
import com.parksmart.service.AuthService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@RestController
@RequestMapping("/api/users/me")
@RequiredArgsConstructor
public class UserController {

    private final UserRepository userRepository;
    private final FavouriteRepository favouriteRepository;
    private final ParkingSlotRepository slotRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthService authService;

    @GetMapping
    @Transactional(readOnly = true)
    public ResponseEntity<?> getProfile(Principal principal) {
        User user = userRepository.findById(UUID.fromString(principal.getName()))
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        return ResponseEntity.ok(authService.toUserObj(user));
    }

    @PutMapping
    @Transactional
    public ResponseEntity<?> updateProfile(@RequestBody Map<String, Object> body, Principal principal) {
        User user = userRepository.findById(UUID.fromString(principal.getName()))
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        if (body.containsKey("name") && body.get("name") != null) {
            user.setName(body.get("name").toString());
        }
        if (body.containsKey("phone")) {
            user.setPhone(body.get("phone") != null ? body.get("phone").toString() : null);
        }
        if (body.containsKey("vehicleNumber")) {
            user.setVehicleNumber(body.get("vehicleNumber") != null ? body.get("vehicleNumber").toString() : null);
        }
        if (body.containsKey("vehicleType")) {
            user.setVehicleType(body.get("vehicleType") != null ? body.get("vehicleType").toString() : null);
        }
        if (body.containsKey("notificationsEnabled") && body.get("notificationsEnabled") instanceof Boolean) {
            user.setNotificationsEnabled((Boolean) body.get("notificationsEnabled"));
        }

        userRepository.save(user);
        return ResponseEntity.ok(authService.toUserObj(user));
    }

    @PutMapping("/password")
    @Transactional
    public ResponseEntity<?> updatePassword(@RequestBody Map<String, String> body, Principal principal) {
        User user = userRepository.findById(UUID.fromString(principal.getName()))
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        String currentPassword = body.get("currentPassword");
        String newPassword = body.get("newPassword");

        if (currentPassword == null || !passwordEncoder.matches(currentPassword, user.getPassword())) {
            throw new IllegalArgumentException("Current password is incorrect");
        }
        if (newPassword == null || newPassword.length() < 6) {
            throw new IllegalArgumentException("New password must be at least 6 characters");
        }

        user.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(user);
        return ResponseEntity.ok(Map.of("msg", "Password updated successfully"));
    }

    @PostMapping("/favorites/{slotId}")
    @Transactional
    public ResponseEntity<?> toggleFavorite(@PathVariable String slotId, Principal principal) {
        UUID userUuid = UUID.fromString(principal.getName());
        UUID slotUuid = UUID.fromString(slotId);

        User user = userRepository.findById(userUuid)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        ParkingSlot slot = slotRepository.findById(slotUuid)
                .orElseThrow(() -> new IllegalArgumentException("Parking slot not found"));

        Optional<Favourite> existing = favouriteRepository.findByUser_IdAndSlot_Id(userUuid, slotUuid);
        if (existing.isPresent()) {
            favouriteRepository.delete(existing.get());
        } else {
            favouriteRepository.save(Favourite.builder().user(user).slot(slot).build());
        }

        return ResponseEntity.ok(authService.toUserObj(user));
    }
}
