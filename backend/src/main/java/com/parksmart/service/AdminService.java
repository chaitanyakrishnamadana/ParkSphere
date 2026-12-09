package com.parksmart.service;

import com.parksmart.dto.AuthResponse;
import com.parksmart.dto.BookingResponse;
import com.parksmart.model.ParkingSlot;
import com.parksmart.model.User;
import com.parksmart.repository.BookingRepository;
import com.parksmart.repository.ParkingSlotRepository;
import com.parksmart.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AdminService {

    private final UserRepository userRepository;
    private final ParkingSlotRepository slotRepository;
    private final BookingRepository bookingRepository;
    private final BookingService bookingService;
    private final AuthService authService;

    @Transactional(readOnly = true)
    public List<AuthResponse.UserObj> getAllUsers() {
        return userRepository.findAll().stream()
                .map(authService::toUserObj)
                .toList();
    }

    @Transactional
    public AuthResponse.UserObj toggleUserStatus(String id) {
        User user = userRepository.findById(UUID.fromString(id))
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        if ("ADMIN".equals(user.getRole())) {
            throw new IllegalArgumentException("Cannot suspend an administrator account");
        }
        boolean current = user.getActive() != null ? user.getActive() : true;
        user.setActive(!current);
        return authService.toUserObj(userRepository.save(user));
    }

    @Transactional
    public void deleteUser(String id) {
        userRepository.deleteById(UUID.fromString(id));
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getPlatformOverview() {
        long totalUsers = userRepository.count();
        long totalOwners = userRepository.countByRole("OWNER");
        long totalDrivers = userRepository.countByRole("DRIVER");
        List<ParkingSlot> slots = slotRepository.findAll();
        long activeListings = slots.stream().filter(s -> !Boolean.FALSE.equals(s.getIsActive())).count();
        long totalBookings = bookingRepository.count();
        BigDecimal totalRevenue = bookingRepository.sumConfirmedAndCompletedRevenue();

        Map<String, Object> stats = new HashMap<>();
        stats.put("totalUsers", totalUsers);
        stats.put("totalOwners", totalOwners);
        stats.put("totalDrivers", totalDrivers);
        stats.put("totalSpaces", slots.size());
        stats.put("activeSpaces", activeListings);
        stats.put("totalBookings", totalBookings);
        stats.put("totalRevenue", totalRevenue != null ? totalRevenue : BigDecimal.ZERO);
        return stats;
    }

    @Transactional(readOnly = true)
    public List<BookingResponse> getAllBookings() {
        return bookingRepository.findAllByOrderByCreatedAtDesc()
                .stream()
                .map(bookingService::mapToResponse)
                .toList();
    }
}
