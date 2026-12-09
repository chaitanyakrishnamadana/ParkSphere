package com.parksmart.service;

import com.parksmart.dto.SlotRequest;
import com.parksmart.dto.SlotResponse;
import com.parksmart.model.BlockedPeriod;
import com.parksmart.model.ParkingSlot;
import com.parksmart.model.User;
import com.parksmart.repository.BlockedPeriodRepository;
import com.parksmart.repository.ParkingSlotRepository;
import com.parksmart.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;

@Service
@RequiredArgsConstructor
public class SlotService {

    private static final long LOCK_DURATION_MS = 5 * 60 * 1000L;

    private final ParkingSlotRepository slotRepository;
    private final BlockedPeriodRepository blockedPeriodRepository;
    private final UserRepository userRepository;

    @Transactional
    public SlotResponse createSlot(SlotRequest req, String ownerId) {
        User owner = userRepository.findById(UUID.fromString(ownerId))
                .orElseThrow(() -> new IllegalArgumentException("Owner user not found"));

        int totalSpots = req.getTotalSpots() != null && req.getTotalSpots() >= 1 ? req.getTotalSpots() : 1;
        int availableSpots = req.getAvailableSpots() != null ? Math.min(totalSpots, req.getAvailableSpots()) : totalSpots;
        List<Double> coords = extractCoordinates(req);

        ParkingSlot slot = ParkingSlot.builder()
                .owner(owner)
                .name(req.getName())
                .description(req.getDescription() != null ? req.getDescription() : "")
                .address(req.getAddress())
                .parkingType(req.getParkingType() != null && !req.getParkingType().isBlank() ? req.getParkingType() : "COVERED")
                .pricePerHour(req.getPricePerHour() != null ? req.getPricePerHour() : BigDecimal.valueOf(50))
                .totalSpots(totalSpots)
                .availableSpots(availableSpots)
                .amenities(req.getAmenities() != null ? new LinkedHashSet<>(req.getAmenities()) : new LinkedHashSet<>())
                .images(req.getImages() != null ? new ArrayList<>(req.getImages()) : new ArrayList<>())
                .openTime(req.getAvailability() != null ? req.getAvailability().getStartTime() : (req.getStartTime() != null ? req.getStartTime() : "00:00"))
                .closeTime(req.getAvailability() != null ? req.getAvailability().getEndTime() : (req.getEndTime() != null ? req.getEndTime() : "23:59"))
                .latitude(coords != null && coords.size() == 2 ? coords.get(1) : null)
                .longitude(coords != null && coords.size() == 2 ? coords.get(0) : null)
                .isAvailable(true)
                .isActive(req.getIsActive() != null ? req.getIsActive() : true)
                .locked(false)
                .rating(BigDecimal.ZERO)
                .reviewCount(0)
                .bookingCount(0)
                .build();

        ParkingSlot saved = slotRepository.save(slot);
        return toResponse(saved);
    }

    @Transactional
    public List<SlotResponse> getAllSlots() {
        List<ParkingSlot> slots = slotRepository.findAllByOrderByCreatedAtDesc();
        expireOldLocks(slots);
        return slots.stream().map(this::toResponse).toList();
    }

    @Transactional
    public List<SlotResponse> getOwnerSlots(String ownerId) {
        List<ParkingSlot> slots = slotRepository.findByOwner_IdOrderByCreatedAtDesc(UUID.fromString(ownerId));
        expireOldLocks(slots);
        return slots.stream().map(this::toResponse).toList();
    }

    @Transactional
    public SlotResponse getSlotById(String id) {
        ParkingSlot slot = slotRepository.findById(UUID.fromString(id))
                .orElseThrow(() -> new IllegalArgumentException("Slot not found"));
        expireLockIfNeeded(slot);
        return toResponse(slot);
    }

    @Transactional
    public SlotResponse updateSlot(String id, SlotRequest updates, String requesterId) {
        ParkingSlot existing = slotRepository.findByIdForUpdate(UUID.fromString(id))
                .orElseThrow(() -> new IllegalArgumentException("Slot not found"));
        verifyOwnerOrAdmin(existing, requesterId);

        if (updates.getName() != null) existing.setName(updates.getName());
        if (updates.getDescription() != null) existing.setDescription(updates.getDescription());
        if (updates.getAddress() != null) existing.setAddress(updates.getAddress());
        if (updates.getParkingType() != null) existing.setParkingType(updates.getParkingType());
        if (updates.getPricePerHour() != null) existing.setPricePerHour(updates.getPricePerHour());

        if (updates.getTotalSpots() != null && updates.getTotalSpots() >= 1) {
            int diff = updates.getTotalSpots() - existing.getTotalSpots();
            existing.setTotalSpots(updates.getTotalSpots());
            int newAvailable = Math.max(0, Math.min(updates.getTotalSpots(), existing.getAvailableSpots() + diff));
            existing.setAvailableSpots(newAvailable);
        }
        if (updates.getAvailableSpots() != null) {
            existing.setAvailableSpots(Math.max(0, Math.min(existing.getTotalSpots(), updates.getAvailableSpots())));
        }
        if (updates.getAmenities() != null) {
            existing.setAmenities(new LinkedHashSet<>(updates.getAmenities()));
        }
        if (updates.getImages() != null) {
            existing.setImages(new ArrayList<>(updates.getImages()));
        }
        if (updates.getAvailability() != null) {
            if (updates.getAvailability().getStartTime() != null) existing.setOpenTime(updates.getAvailability().getStartTime());
            if (updates.getAvailability().getEndTime() != null) existing.setCloseTime(updates.getAvailability().getEndTime());
        } else {
            if (updates.getStartTime() != null) existing.setOpenTime(updates.getStartTime());
            if (updates.getEndTime() != null) existing.setCloseTime(updates.getEndTime());
        }

        List<Double> coords = extractCoordinates(updates);
        if (coords != null && coords.size() == 2) {
            existing.setLongitude(coords.get(0));
            existing.setLatitude(coords.get(1));
        }

        if (updates.getIsActive() != null) existing.setIsActive(updates.getIsActive());
        if (updates.getIsAvailable() != null) existing.setIsAvailable(updates.getIsAvailable());

        return toResponse(slotRepository.save(existing));
    }

    @Transactional
    public SlotResponse addBlockedPeriod(String id, String startDate, String endDate, String reason, String requesterId) {
        ParkingSlot slot = slotRepository.findByIdForUpdate(UUID.fromString(id))
                .orElseThrow(() -> new IllegalArgumentException("Slot not found"));
        verifyOwnerOrAdmin(slot, requesterId);

        BlockedPeriod period = BlockedPeriod.builder()
                .slot(slot)
                .startDate(startDate)
                .endDate(endDate)
                .reason(reason != null && !reason.isBlank() ? reason : "Blocked by owner")
                .build();
        slot.getBlockedDates().add(period);
        slotRepository.save(slot);
        return toResponse(slot);
    }

    @Transactional
    public SlotResponse removeBlockedPeriod(String id, String blockId, String requesterId) {
        ParkingSlot slot = slotRepository.findByIdForUpdate(UUID.fromString(id))
                .orElseThrow(() -> new IllegalArgumentException("Slot not found"));
        verifyOwnerOrAdmin(slot, requesterId);

        UUID blockUuid = UUID.fromString(blockId);
        slot.getBlockedDates().removeIf(b -> blockUuid.equals(b.getId()));
        blockedPeriodRepository.deleteById(blockUuid);
        return toResponse(slotRepository.save(slot));
    }

    @Transactional
    public void deleteSlot(String id, String requesterId) {
        ParkingSlot slot = slotRepository.findById(UUID.fromString(id))
                .orElseThrow(() -> new IllegalArgumentException("Slot not found"));
        verifyOwnerOrAdmin(slot, requesterId);
        slotRepository.delete(slot);
    }

    @Transactional
    public SlotResponse lockSlot(String id, String userId) {
        ParkingSlot slot = slotRepository.findByIdForUpdate(UUID.fromString(id))
                .orElseThrow(() -> new IllegalArgumentException("Slot not found"));
        long now = System.currentTimeMillis();
        UUID userUuid = userId != null ? UUID.fromString(userId) : null;

        if (Boolean.TRUE.equals(slot.getLocked()) && slot.getLockExpiry() != null && now < slot.getLockExpiry()) {
            if (userUuid != null && !userUuid.equals(slot.getLockedBy())) {
                throw new IllegalArgumentException("Slot is temporarily reserved by another user. Please try again shortly.");
            }
        }
        slot.setLocked(true);
        slot.setLockExpiry(now + LOCK_DURATION_MS);
        slot.setLockedBy(userUuid);
        return toResponse(slotRepository.save(slot));
    }

    @Transactional
    public SlotResponse unlockSlot(String id, String userId) {
        ParkingSlot slot = slotRepository.findByIdForUpdate(UUID.fromString(id))
                .orElseThrow(() -> new IllegalArgumentException("Slot not found"));
        UUID userUuid = userId != null ? UUID.fromString(userId) : null;
        if (userUuid == null || slot.getLockedBy() == null || userUuid.equals(slot.getLockedBy()) || isAdmin(userId)) {
            slot.setLocked(false);
            slot.setLockExpiry(null);
            slot.setLockedBy(null);
            return toResponse(slotRepository.save(slot));
        }
        return toResponse(slot);
    }

    public Map<String, Object> getSmartPriceInfo(String location) {
        int hour = LocalDateTime.now().getHour();
        double multiplier = 1.0;
        String demandLevel = "NORMAL";
        if (hour >= 8 && hour <= 10) {
            multiplier = 1.25;
            demandLevel = "HIGH";
        } else if (hour >= 17 && hour <= 21) {
            multiplier = 1.40;
            demandLevel = "PEAK";
        } else if (hour >= 12 && hour <= 14) {
            multiplier = 1.15;
            demandLevel = "MODERATE";
        } else if (hour >= 0 && hour <= 5) {
            multiplier = 0.75;
            demandLevel = "LOW";
        }
        double suggestedPrice = Math.round(60.0 * multiplier);
        return Map.of(
                "suggestedPrice", suggestedPrice,
                "demandLevel", demandLevel,
                "multiplier", multiplier
        );
    }

    private List<Double> extractCoordinates(SlotRequest req) {
        if (req.getLocation() != null && req.getLocation().getCoordinates() != null && req.getLocation().getCoordinates().size() == 2) {
            return req.getLocation().getCoordinates();
        }
        if (req.getCoordinates() != null && req.getCoordinates().size() == 2) {
            return req.getCoordinates();
        }
        return null;
    }

    private void expireOldLocks(List<ParkingSlot> slots) {
        long now = System.currentTimeMillis();
        List<ParkingSlot> toSave = new ArrayList<>();
        for (ParkingSlot s : slots) {
            if (Boolean.TRUE.equals(s.getLocked()) && s.getLockExpiry() != null && now > s.getLockExpiry()) {
                s.setLocked(false);
                s.setLockExpiry(null);
                s.setLockedBy(null);
                toSave.add(s);
            }
        }
        if (!toSave.isEmpty()) {
            slotRepository.saveAll(toSave);
        }
    }

    private void expireLockIfNeeded(ParkingSlot s) {
        if (Boolean.TRUE.equals(s.getLocked()) && s.getLockExpiry() != null && System.currentTimeMillis() > s.getLockExpiry()) {
            s.setLocked(false);
            s.setLockExpiry(null);
            s.setLockedBy(null);
            slotRepository.save(s);
        }
    }

    private void verifyOwnerOrAdmin(ParkingSlot slot, String userId) {
        if (slot.getOwner() != null && slot.getOwner().getId().toString().equals(userId)) {
            return;
        }
        if (isAdmin(userId)) {
            return;
        }
        throw new IllegalArgumentException("Not authorized to modify this parking space");
    }

    private boolean isAdmin(String userId) {
        if (userId == null) return false;
        return userRepository.findById(UUID.fromString(userId))
                .map(u -> "ADMIN".equals(u.getRole()))
                .orElse(false);
    }

    public SlotResponse toResponse(ParkingSlot slot) {
        List<Double> coords = (slot.getLongitude() != null && slot.getLatitude() != null)
                ? List.of(slot.getLongitude(), slot.getLatitude())
                : null;

        User owner = slot.getOwner();
        SlotResponse.OwnerSummary ownerSummary = owner != null
                ? SlotResponse.OwnerSummary.builder()
                    .id(owner.getId().toString())
                    .name(owner.getName())
                    .email(owner.getEmail())
                    .phone(owner.getPhone())
                    .build()
                : null;

        List<SlotResponse.BlockedPeriodDto> blockedDtos = slot.getBlockedDates() != null
                ? slot.getBlockedDates().stream()
                    .map(b -> SlotResponse.BlockedPeriodDto.builder()
                            .id(b.getId().toString())
                            .startDate(b.getStartDate())
                            .endDate(b.getEndDate())
                            .reason(b.getReason())
                            .build())
                    .toList()
                : List.of();

        return SlotResponse.builder()
                .id(slot.getId().toString())
                .owner(owner != null ? owner.getId().toString() : null)
                .ownerDetails(ownerSummary)
                .name(slot.getName())
                .description(slot.getDescription())
                .address(slot.getAddress())
                .parkingType(slot.getParkingType())
                .pricePerHour(slot.getPricePerHour())
                .totalSpots(slot.getTotalSpots())
                .availableSpots(slot.getAvailableSpots())
                .amenities(slot.getAmenities() != null ? new ArrayList<>(slot.getAmenities()) : List.of())
                .images(slot.getImages() != null ? new ArrayList<>(slot.getImages()) : List.of())
                .availability(SlotResponse.Availability.builder()
                        .startTime(slot.getOpenTime() != null ? slot.getOpenTime() : "00:00")
                        .endTime(slot.getCloseTime() != null ? slot.getCloseTime() : "23:59")
                        .build())
                .location(coords != null ? SlotResponse.Location.builder().type("Point").coordinates(coords).build() : null)
                .coordinates(coords)
                .isAvailable(slot.getIsAvailable())
                .isActive(slot.getIsActive())
                .locked(slot.getLocked())
                .lockExpiry(slot.getLockExpiry())
                .lockedBy(slot.getLockedBy() != null ? slot.getLockedBy().toString() : null)
                .rating(slot.getRating())
                .reviewCount(slot.getReviewCount())
                .bookingCount(slot.getBookingCount())
                .blockedDates(blockedDtos)
                .createdAt(slot.getCreatedAt())
                .updatedAt(slot.getUpdatedAt())
                .build();
    }
}
