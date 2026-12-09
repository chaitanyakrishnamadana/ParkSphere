package com.parksmart;

import com.parksmart.dto.*;
import com.parksmart.model.User;
import com.parksmart.repository.*;
import com.parksmart.service.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
class ParksmartIntegrationTests {

    @Autowired private JdbcTemplate jdbcTemplate;
    @Autowired private AuthService authService;
    @Autowired private SlotService slotService;
    @Autowired private BookingService bookingService;
    @Autowired private ReviewService reviewService;
    @Autowired private NotificationService notificationService;
    @Autowired private AdminService adminService;

    @Autowired private UserRepository userRepository;
    @Autowired private ParkingSlotRepository slotRepository;
    @Autowired private BookingRepository bookingRepository;
    @Autowired private ReviewRepository reviewRepository;
    @Autowired private NotificationRepository notificationRepository;
    @Autowired private FavouriteRepository favouriteRepository;
    @Autowired private MessageRepository messageRepository;

    private AuthResponse.UserObj ownerUser;
    private AuthResponse.UserObj driver1;
    private AuthResponse.UserObj driver2;

    @BeforeEach
    void cleanAndSeed() {
        messageRepository.deleteAll();
        notificationRepository.deleteAll();
        reviewRepository.deleteAll();
        favouriteRepository.deleteAll();
        bookingRepository.deleteAll();
        slotRepository.deleteAll();
        userRepository.deleteAll();

        RegisterRequest ownerReq = new RegisterRequest();
        ownerReq.setName("Owner One");
        ownerReq.setEmail("owner@test.com");
        ownerReq.setPassword("pass1234");
        ownerReq.setPhone("9999999991");
        ownerReq.setRole("OWNER");
        ownerUser = authService.register(ownerReq).getUser();

        RegisterRequest d1Req = new RegisterRequest();
        d1Req.setName("Driver One");
        d1Req.setEmail("driver1@test.com");
        d1Req.setPassword("pass1234");
        d1Req.setPhone("9999999992");
        d1Req.setRole("DRIVER");
        driver1 = authService.register(d1Req).getUser();

        RegisterRequest d2Req = new RegisterRequest();
        d2Req.setName("Driver Two");
        d2Req.setEmail("driver2@test.com");
        d2Req.setPassword("pass1234");
        d2Req.setPhone("9999999993");
        d2Req.setRole("DRIVER");
        driver2 = authService.register(d2Req).getUser();
    }

    @Test
    void databaseConnectivityAndAuthLoginWork() {
        Integer one = jdbcTemplate.queryForObject("SELECT 1", Integer.class);
        assertThat(one).isEqualTo(1);

        AuthRequest loginReq = new AuthRequest();
        loginReq.setEmail("driver1@test.com");
        loginReq.setPassword("pass1234");
        AuthResponse auth = authService.login(loginReq);
        assertThat(auth.getToken()).isNotBlank();
        assertThat(auth.getUser().getEmail()).isEqualTo("driver1@test.com");
        assertThat(auth.getUser().getRole()).isEqualTo("DRIVER");
    }

    @Test
    void parkingCrudAndBlockedDatesWork() {
        SlotRequest createReq = new SlotRequest();
        createReq.setName("Central Garage");
        createReq.setAddress("100 Main St");
        createReq.setParkingType("COVERED");
        createReq.setPricePerHour(BigDecimal.valueOf(80));
        createReq.setTotalSpots(4);
        createReq.setAmenities(List.of("CCTV", "EV Charging"));
        createReq.setCoordinates(List.of(77.5946, 12.9716));

        SlotResponse created = slotService.createSlot(createReq, ownerUser.getId());
        assertThat(created.getId()).isNotBlank();
        assertThat(created.getAvailableSpots()).isEqualTo(4);
        assertThat(created.getAmenities()).containsExactlyInAnyOrder("CCTV", "EV Charging");

        SlotRequest updateReq = new SlotRequest();
        updateReq.setPricePerHour(BigDecimal.valueOf(95));
        updateReq.setTotalSpots(6);
        SlotResponse updated = slotService.updateSlot(created.getId(), updateReq, ownerUser.getId());
        assertThat(updated.getPricePerHour()).isEqualByComparingTo("95.00");
        assertThat(updated.getTotalSpots()).isEqualTo(6);
        assertThat(updated.getAvailableSpots()).isEqualTo(6);

        SlotResponse blocked = slotService.addBlockedPeriod(
                created.getId(), "2027-01-10", "2027-01-12", "Maintenance", ownerUser.getId());
        assertThat(blocked.getBlockedDates()).hasSize(1);

        slotService.deleteSlot(created.getId(), ownerUser.getId());
        assertThat(slotService.getOwnerSlots(ownerUser.getId())).isEmpty();
    }

    @Test
    void bookingCreationOverlapValidationCancellationAndNotificationsWork() {
        SlotRequest slotReq = new SlotRequest();
        slotReq.setName("Single Bay Lot");
        slotReq.setAddress("42 Market Rd");
        slotReq.setPricePerHour(BigDecimal.valueOf(100));
        slotReq.setTotalSpots(1);
        SlotResponse slot = slotService.createSlot(slotReq, ownerUser.getId());

        Instant t1 = Instant.now().plus(2, ChronoUnit.HOURS).truncatedTo(ChronoUnit.SECONDS);
        Instant t2 = t1.plus(2, ChronoUnit.HOURS);

        BookingRequest b1 = new BookingRequest();
        b1.setSlotId(slot.getId());
        b1.setStartTime(t1);
        b1.setEndTime(t2);
        b1.setHours(2);
        // Untrusted totalAmount should be ignored in favor of server-side calculation
        b1.setTotalAmount(BigDecimal.ONE);

        BookingResponse created = bookingService.createBooking(b1, driver1.getId());
        assertThat(created.getStatus()).isEqualTo("PENDING");
        assertThat(created.getTotalAmount()).isGreaterThan(BigDecimal.valueOf(50));

        // Overlapping booking on 1-spot lot must be rejected
        BookingRequest overlapping = new BookingRequest();
        overlapping.setSlotId(slot.getId());
        overlapping.setStartTime(t1.plus(30, ChronoUnit.MINUTES));
        overlapping.setEndTime(t2.plus(30, ChronoUnit.MINUTES));
        assertThatThrownBy(() -> bookingService.createBooking(overlapping, driver2.getId()))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("No spots available");

        // Non-overlapping window on same slot succeeds
        BookingRequest nonOverlapping = new BookingRequest();
        nonOverlapping.setSlotId(slot.getId());
        nonOverlapping.setStartTime(t2.plus(1, ChronoUnit.HOURS));
        nonOverlapping.setEndTime(t2.plus(3, ChronoUnit.HOURS));
        BookingResponse b2 = bookingService.createBooking(nonOverlapping, driver2.getId());
        assertThat(b2.getId()).isNotBlank();

        // Cancellation restores spot and allows rebooking that window
        BookingResponse cancelled = bookingService.cancelBooking(created.getId(), driver1.getId());
        assertThat(cancelled.getStatus()).isEqualTo("CANCELLED");

        BookingResponse rebooked = bookingService.createBooking(overlapping, driver2.getId());
        assertThat(rebooked.getId()).isNotBlank();

        // Owner & Driver notifications created
        assertThat(notificationService.getUserNotifications(driver1.getId())).isNotEmpty();
        assertThat(notificationService.getUserNotifications(ownerUser.getId())).isNotEmpty();
    }

    @Test
    void concurrentBookingRequestsPreventDoubleBookingWithPessimisticLocking() throws Exception {
        SlotRequest slotReq = new SlotRequest();
        slotReq.setName("Concurrency Bay");
        slotReq.setAddress("10 Tech Ave");
        slotReq.setPricePerHour(BigDecimal.valueOf(100));
        slotReq.setTotalSpots(1);
        SlotResponse slot = slotService.createSlot(slotReq, ownerUser.getId());

        Instant start = Instant.now().plus(5, ChronoUnit.HOURS).truncatedTo(ChronoUnit.SECONDS);
        Instant end = start.plus(2, ChronoUnit.HOURS);

        int threads = 5;
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch ready = new CountDownLatch(threads);
        CountDownLatch go = new CountDownLatch(1);
        AtomicInteger successCount = new AtomicInteger(0);
        AtomicInteger failureCount = new AtomicInteger(0);
        List<Future<?>> futures = new ArrayList<>();

        for (int i = 0; i < threads; i++) {
            final String dId = (i % 2 == 0) ? driver1.getId() : driver2.getId();
            futures.add(pool.submit(() -> {
                ready.countDown();
                go.await();
                try {
                    BookingRequest req = new BookingRequest();
                    req.setSlotId(slot.getId());
                    req.setStartTime(start);
                    req.setEndTime(end);
                    req.setHours(2);
                    bookingService.createBooking(req, dId);
                    successCount.incrementAndGet();
                } catch (Exception e) {
                    failureCount.incrementAndGet();
                }
                return null;
            }));
        }

        ready.await(5, TimeUnit.SECONDS);
        go.countDown();
        for (Future<?> f : futures) {
            f.get(15, TimeUnit.SECONDS);
        }
        pool.shutdown();

        assertThat(successCount.get()).isEqualTo(1);
        assertThat(failureCount.get()).isEqualTo(threads - 1);
        assertThat(bookingRepository.findBySlot_IdOrderByCreatedAtDesc(UUID.fromString(slot.getId()))).hasSize(1);
    }

    @Test
    void reviewsOwnerQueriesAndAdminOverviewWork() {
        SlotRequest slotReq = new SlotRequest();
        slotReq.setName("Admin Test Plaza");
        slotReq.setAddress("77 Ring Rd");
        slotReq.setPricePerHour(BigDecimal.valueOf(75));
        slotReq.setTotalSpots(3);
        SlotResponse slot = slotService.createSlot(slotReq, ownerUser.getId());

        ReviewRequest revReq = new ReviewRequest();
        revReq.setRating(5);
        revReq.setComment("Great security and lighting");
        ReviewResponse rev = reviewService.addReview(slot.getId(), driver1.getId(), revReq);
        assertThat(rev.getRating()).isEqualTo(5);
        assertThat(slotService.getSlotById(slot.getId()).getRating()).isEqualByComparingTo("5.0");

        BookingRequest bReq = new BookingRequest();
        bReq.setSlotId(slot.getId());
        bReq.setStartTime(Instant.now().plus(1, ChronoUnit.DAYS));
        bReq.setEndTime(Instant.now().plus(1, ChronoUnit.DAYS).plus(2, ChronoUnit.HOURS));
        BookingResponse booking = bookingService.createBooking(bReq, driver1.getId());

        bookingService.updateBookingStatus(booking.getId(), "CONFIRMED", ownerUser.getId());
        assertThat(bookingService.getOwnerBookings(ownerUser.getId())).hasSize(1);

        Map<String, Object> overview = adminService.getPlatformOverview();
        assertThat(((Number) overview.get("totalUsers")).longValue()).isEqualTo(3L);
        assertThat(((Number) overview.get("totalOwners")).longValue()).isEqualTo(1L);
        assertThat(((Number) overview.get("totalSpaces")).longValue()).isEqualTo(1L);
        assertThat(((Number) overview.get("totalBookings")).longValue()).isEqualTo(1L);
        assertThat((BigDecimal) overview.get("totalRevenue")).isGreaterThan(BigDecimal.ZERO);

        AuthResponse.UserObj suspended = adminService.toggleUserStatus(driver2.getId());
        assertThat(suspended.getActive()).isFalse();
    }
}
