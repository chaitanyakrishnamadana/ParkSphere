package com.parksmart.controller;

import com.parksmart.repository.UserRepository;
import com.parksmart.service.AdminService;
import com.parksmart.service.SlotService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class AdminController {

    private final AdminService adminService;
    private final UserRepository userRepository;
    private final SlotService slotService;

    private boolean isAdmin(String userId) {
        if (userId == null) return false;
        return userRepository.findById(UUID.fromString(userId))
                .map(u -> "ADMIN".equals(u.getRole()))
                .orElse(false);
    }

    @GetMapping({"/users", "/users/"})
    public ResponseEntity<?> getAllUsers(Principal principal) {
        if (!isAdmin(principal.getName())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("msg", "Access denied"));
        }
        return ResponseEntity.ok(adminService.getAllUsers());
    }

    @PutMapping("/users/{id}/status")
    public ResponseEntity<?> toggleUserStatus(@PathVariable String id, Principal principal) {
        if (!isAdmin(principal.getName())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("msg", "Access denied"));
        }
        return ResponseEntity.ok(adminService.toggleUserStatus(id));
    }

    @DeleteMapping({"/users/{id}", "/admin/users/{id}"})
    public ResponseEntity<?> deleteUser(@PathVariable String id, Principal principal) {
        if (!isAdmin(principal.getName())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("msg", "Access denied"));
        }
        adminService.deleteUser(id);
        return ResponseEntity.ok(Map.of("msg", "User removed"));
    }

    @DeleteMapping("/admin/slots/{id}")
    public ResponseEntity<?> deleteSlotAsAdmin(@PathVariable String id, Principal principal) {
        if (!isAdmin(principal.getName())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("msg", "Access denied"));
        }
        slotService.deleteSlot(id, principal.getName());
        return ResponseEntity.ok(Map.of("msg", "Parking space removed"));
    }

    @GetMapping("/admin/overview")
    public ResponseEntity<?> getAdminOverview(Principal principal) {
        if (!isAdmin(principal.getName())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("msg", "Access denied"));
        }
        return ResponseEntity.ok(adminService.getPlatformOverview());
    }

    @GetMapping("/admin/bookings")
    public ResponseEntity<?> getAllBookings(Principal principal) {
        if (!isAdmin(principal.getName())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("msg", "Access denied"));
        }
        return ResponseEntity.ok(adminService.getAllBookings());
    }
}
