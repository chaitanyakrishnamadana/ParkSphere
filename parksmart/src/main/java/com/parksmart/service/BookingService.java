package com.parksmart.service;

import com.parksmart.dto.BookingRequest;
import com.parksmart.dto.BookingResponse;
import com.parksmart.model.BlockedPeriod;
import com.parksmart.model.Booking;
import com.parksmart.model.ParkingSlot;
import com.parksmart.model.User;
import com.parksmart.repository.BookingRepository;
import com.parksmart.repository.ParkingSlotRepository;
import com.parksmart.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class BookingService {

    private final BookingRepository bookingRepository;
    private final ParkingSlotRepository slotRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;

    @Transactional
    public BookingResponse createBooking(BookingRequest req, String driverId) {
        String rawSlotId = req.getSlotId() != null ? req.getSlotId() : req.getSlot();
        if (rawSlotId == null || rawSlotId.isBlank()) {
            throw new IllegalArgumentException("Parking slot ID is required");
        }

        UUID slotUuid = UUID.fromString(rawSlotId);
        UUID driverUuid = UUID.fromString(driverId);

        // Acquire pessimistic write lock on the parking slot row to serialize concurrent reservations
        ParkingSlot slot = slotRepository.findByIdForUpdate(slotUuid)
                .orElseThrow(() -> new IllegalArgumentException("Parking slot not found"));

        User driver = userRepository.findById(driverUuid)
                .orElseThrow(() -> new IllegalArgumentException("Driver user not found"));

        if (Boolean.FALSE.equals(slot.getIsActive())) {
            throw new IllegalArgumentException("This parking location is currently inactive");
        }

        Instant startTime = req.getStartTime() != null ? req.getStartTime() : Instant.now();
        int requestedHours = req.getHours() != null && req.getHours() > 0 ? req.getHours() : 1;
        Instant endTime = req.getEndTime() != null
                ? req.getEndTime()
                : startTime.plus(Duration.ofHours(requestedHours));

        if (!endTime.isAfter(startTime)) {
            throw new IllegalArgumentException("Booking end time must be after start time");
        }

        long computedHours = Math.max(1L, (long) Math.ceil(Duration.between(startTime, endTime).toMinutes() / 60.0));

        // Validate against owner-blocked date ranges
        if (slot.getBlockedDates() != null && !slot.getBlockedDates().isEmpty()) {
            LocalDate bookingStartDate = startTime.atZone(ZoneOffset.UTC).toLocalDate();
            LocalDate bookingEndDate = endTime.atZone(ZoneOffset.UTC).toLocalDate();
            for (BlockedPeriod bp : slot.getBlockedDates()) {
                if (bp.getStartDate() != null && bp.getEndDate() != null) {
                    LocalDate blockStart = LocalDate.parse(bp.getStartDate().substring(0, 10));
                    LocalDate blockEnd = LocalDate.parse(bp.getEndDate().substring(0, 10));
                    if (!bookingEndDate.isBefore(blockStart) && !bookingStartDate.isAfter(blockEnd)) {
                        throw new IllegalArgumentException(
                                "Parking space is blocked during the selected dates: "
                                        + (bp.getReason() != null ? bp.getReason() : "Owner unavailable")
                        );
                    }
                }
            }
        }

        // Time-interval overlap check against active bookings under pessimistic slot lock
        long overlappingCount = bookingRepository.countOverlappingActiveBookings(slotUuid, startTime, endTime);
        int totalSpots = slot.getTotalSpots() != null ? slot.getTotalSpots() : 1;
        if (overlappingCount >= totalSpots) {
            throw new IllegalArgumentException("No spots available for the selected time window");
        }

        // Server-side price calculation (BigDecimal)
        BigDecimal hourlyRate = computeSmartHourlyRate(slot, startTime);
        BigDecimal serverTotalAmount = hourlyRate.multiply(BigDecimal.valueOf(computedHours)).setScale(2, RoundingMode.HALF_UP);

        String invoiceNumber = String.format(
                "INV-%d-%s",
                LocalDate.now().getYear(),
                UUID.randomUUID().toString().substring(0, 6).toUpperCase()
        );

        Booking booking = Booking.builder()
                .slot(slot)
                .driver(driver)
                .startTime(startTime)
                .endTime(endTime)
                .hours((int) computedHours)
                .totalAmount(serverTotalAmount)
                .invoiceNumber(invoiceNumber)
                .vehicleNumber(req.getVehicleNumber() != null ? req.getVehicleNumber() : driver.getVehicleNumber())
                .paymentMethod(req.getPaymentMethod() != null ? req.getPaymentMethod() : "CARD")
                .notes(req.getNotes())
                .status("PENDING")
                .build();

        Booking saved = bookingRepository.save(booking);

        // Update slot capacity & release checkout hold lock
        int nextAvailable = Math.max(0, totalSpots - (int) overlappingCount - 1);
        slot.setAvailableSpots(nextAvailable);
        slot.setBookingCount((slot.getBookingCount() != null ? slot.getBookingCount() : 0) + 1);
        slot.setLocked(false);
        slot.setLockExpiry(null);
        slot.setLockedBy(null);
        slotRepository.save(slot);

        // Persistent notifications
        notificationService.createNotification(
                driver,
                "Reservation Placed",
                "Your booking (" + invoiceNumber + ") at " + slot.getName() + " is pending confirmation.",
                "BOOKING",
                "/my-bookings"
        );
        if (slot.getOwner() != null) {
            notificationService.createNotification(
                    slot.getOwner(),
                    "New Booking Request",
                    "New reservation (" + invoiceNumber + ") for " + slot.getName() + " awaits your review.",
                    "BOOKING",
                    "/dashboard"
            );
        }

        return mapToResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<BookingResponse> getMyBookings(String driverId) {
        return bookingRepository.findByDriver_IdOrderByCreatedAtDesc(UUID.fromString(driverId))
                .stream()
                .map(this::mapToResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<BookingResponse> getOwnerBookings(String ownerId) {
        List<ParkingSlot> ownerSlots = slotRepository.findByOwner_IdOrderByCreatedAtDesc(UUID.fromString(ownerId));
        if (ownerSlots.isEmpty()) {
            return List.of();
        }
        List<UUID> slotIds = ownerSlots.stream().map(ParkingSlot::getId).toList();
        return bookingRepository.findBySlot_IdInOrderByCreatedAtDesc(slotIds)
                .stream()
                .map(this::mapToResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<BookingResponse> getSlotBookings(String slotId) {
        return bookingRepository.findBySlot_IdOrderByCreatedAtDesc(UUID.fromString(slotId))
                .stream()
                .map(this::mapToResponse)
                .toList();
    }

    @Transactional
    public BookingResponse updateBookingStatus(String bookingId, String status, String requesterId) {
        Booking booking = bookingRepository.findById(UUID.fromString(bookingId))
                .orElseThrow(() -> new IllegalArgumentException("Booking not found"));

        ParkingSlot slot = slotRepository.findByIdForUpdate(booking.getSlot().getId())
                .orElseThrow(() -> new IllegalArgumentException("Parking slot not found"));

        boolean isOwner = slot.getOwner() != null && slot.getOwner().getId().toString().equals(requesterId);
        boolean isAdmin = requesterId != null && userRepository.findById(UUID.fromString(requesterId))
                .map(u -> "ADMIN".equals(u.getRole())).orElse(false);

        if (!isOwner && !isAdmin) {
            throw new IllegalArgumentException("Not authorized to update this booking");
        }

        String previousStatus = booking.getStatus();
        String nextStatus = status != null ? status.toUpperCase() : "CONFIRMED";
        booking.setStatus(nextStatus);
        Booking saved = bookingRepository.save(booking);

        if (("PENDING".equals(previousStatus) || "CONFIRMED".equals(previousStatus))
                && ("REJECTED".equals(nextStatus) || "CANCELLED".equals(nextStatus))) {
            int total = slot.getTotalSpots() != null ? slot.getTotalSpots() : 1;
            int avail = slot.getAvailableSpots() != null ? slot.getAvailableSpots() : 0;
            slot.setAvailableSpots(Math.min(total, avail + 1));
            slotRepository.save(slot);
        }

        notificationService.createNotification(
                booking.getDriver(),
                "Booking " + nextStatus.charAt(0) + nextStatus.substring(1).toLowerCase(),
                "Your reservation at " + slot.getName() + " has been updated to " + nextStatus + ".",
                "BOOKING",
                "/my-bookings"
        );

        return mapToResponse(saved);
    }

    @Transactional
    public BookingResponse cancelBooking(String bookingId, String driverId) {
        Booking booking = bookingRepository.findById(UUID.fromString(bookingId))
                .orElseThrow(() -> new IllegalArgumentException("Booking not found"));

        if (!booking.getDriver().getId().toString().equals(driverId)) {
            throw new IllegalArgumentException("Not authorized to cancel this booking");
        }

        String previousStatus = booking.getStatus();
        if ("CANCELLED".equals(previousStatus)) {
            return mapToResponse(booking);
        }

        booking.setStatus("CANCELLED");
        Booking saved = bookingRepository.save(booking);

        ParkingSlot slot = slotRepository.findByIdForUpdate(booking.getSlot().getId()).orElse(null);
        if (slot != null && ("PENDING".equals(previousStatus) || "CONFIRMED".equals(previousStatus))) {
            int total = slot.getTotalSpots() != null ? slot.getTotalSpots() : 1;
            int avail = slot.getAvailableSpots() != null ? slot.getAvailableSpots() : 0;
            slot.setAvailableSpots(Math.min(total, avail + 1));
            slotRepository.save(slot);

            if (slot.getOwner() != null) {
                notificationService.createNotification(
                        slot.getOwner(),
                        "Booking Cancelled",
                        "A driver cancelled reservation "
                                + (booking.getInvoiceNumber() != null ? booking.getInvoiceNumber() : booking.getId())
                                + " at " + slot.getName() + ".",
                        "ALERT",
                        "/dashboard"
                );
            }
        }

        return mapToResponse(saved);
    }

    public String getBookingQR(String bookingId) {
        return "PARKSPHERE_PASS:" + bookingId;
    }

    public BigDecimal computeSmartHourlyRate(ParkingSlot slot, Instant startTime) {
        BigDecimal base = slot.getPricePerHour() != null ? slot.getPricePerHour() : BigDecimal.valueOf(50);
        int hour = startTime.atZone(ZoneOffset.UTC).getHour();
        double multiplier = 1.0;
        if (hour >= 8 && hour <= 10) multiplier += 0.25;
        else if (hour >= 17 && hour <= 21) multiplier += 0.40;
        else if (hour >= 12 && hour <= 14) multiplier += 0.15;
        else if (hour >= 0 && hour <= 5) multiplier -= 0.25;

        int bookings = slot.getBookingCount() != null ? slot.getBookingCount() : 0;
        double demandScore = Math.min(bookings / 60.0, 1.0);
        multiplier += demandScore * 0.15;

        BigDecimal computed = base.multiply(BigDecimal.valueOf(multiplier)).setScale(0, RoundingMode.HALF_UP);
        return computed.max(BigDecimal.TEN);
    }

    public BookingResponse mapToResponse(Booking booking) {
        ParkingSlot slot = booking.getSlot();
        User driver = booking.getDriver();

        BookingResponse.SlotSummary slotSummary = slot != null
                ? BookingResponse.SlotSummary.builder()
                    .id(slot.getId().toString())
                    .name(slot.getName())
                    .address(slot.getAddress())
                    .pricePerHour(slot.getPricePerHour())
                    .parkingType(slot.getParkingType())
                    .owner(slot.getOwner() != null ? slot.getOwner().getId().toString() : null)
                    .build()
                : null;

        BookingResponse.DriverSummary driverSummary = driver != null
                ? BookingResponse.DriverSummary.builder()
                    .id(driver.getId().toString())
                    .name(driver.getName())
                    .email(driver.getEmail())
                    .phone(driver.getPhone())
                    .vehicleNumber(driver.getVehicleNumber())
                    .build()
                : null;

        return BookingResponse.builder()
                .id(booking.getId().toString())
                .slotId(slot != null ? slot.getId().toString() : null)
                .slot(slotSummary)
                .driverId(driver != null ? driver.getId().toString() : null)
                .driver(driverSummary)
                .startTime(booking.getStartTime())
                .endTime(booking.getEndTime())
                .hours(booking.getHours() != null ? booking.getHours() : 1)
                .totalAmount(booking.getTotalAmount())
                .status(booking.getStatus())
                .invoiceNumber(booking.getInvoiceNumber())
                .vehicleNumber(booking.getVehicleNumber())
                .paymentMethod(booking.getPaymentMethod())
                .notes(booking.getNotes())
                .createdAt(booking.getCreatedAt())
                .build();
    }
}
