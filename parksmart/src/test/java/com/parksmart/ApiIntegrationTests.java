package com.parksmart;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.parksmart.model.User;
import com.parksmart.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
class ApiIntegrationTests {

    @Autowired private WebApplicationContext context;
    @Autowired private PasswordEncoder passwordEncoder;

    @Autowired private UserRepository userRepository;
    @Autowired private ParkingSlotRepository slotRepository;
    @Autowired private BookingRepository bookingRepository;
    @Autowired private ReviewRepository reviewRepository;
    @Autowired private NotificationRepository notificationRepository;
    @Autowired private FavouriteRepository favouriteRepository;
    @Autowired private MessageRepository messageRepository;

    private MockMvc mockMvc;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @BeforeEach
    void setup() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(SecurityMockMvcConfigurers.springSecurity())
                .build();

        messageRepository.deleteAll();
        notificationRepository.deleteAll();
        reviewRepository.deleteAll();
        favouriteRepository.deleteAll();
        bookingRepository.deleteAll();
        slotRepository.deleteAll();
        userRepository.deleteAll();
    }

    @Test
    void fullHttpEndToEndFlowWorksWithPostgres() throws Exception {
        // 1. Register owner & driver
        MvcResult ownerReg = mockMvc.perform(post("/api/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"name":"Owner HTTP","email":"owner.http@test.com","password":"secret123","phone":"1111111111","role":"OWNER"}
                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.user._id").isNotEmpty())
                .andReturn();

        String ownerToken = objectMapper.readTree(ownerReg.getResponse().getContentAsString()).get("token").asText();

        MvcResult driverReg = mockMvc.perform(post("/api/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"name":"Driver HTTP","email":"driver.http@test.com","password":"secret123","phone":"2222222222","role":"DRIVER"}
                """))
                .andExpect(status().isOk())
                .andReturn();

        String driverToken = objectMapper.readTree(driverReg.getResponse().getContentAsString()).get("token").asText();

        // Seed an admin user directly
        userRepository.save(User.builder()
                .name("Admin HTTP")
                .email("admin.http@test.com")
                .password(passwordEncoder.encode("admin1234"))
                .role("ADMIN")
                .active(true)
                .notificationsEnabled(true)
                .build());

        MvcResult adminLogin = mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"email":"admin.http@test.com","password":"admin1234"}
                """))
                .andExpect(status().isOk())
                .andReturn();
        String adminToken = objectMapper.readTree(adminLogin.getResponse().getContentAsString()).get("token").asText();

        // 2. Owner creates parking space
        MvcResult slotRes = mockMvc.perform(post("/api/slots")
                .header("x-auth-token", ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "name": "HTTP Plaza Parking",
                      "address": "101 MG Road",
                      "parkingType": "COVERED",
                      "pricePerHour": 100,
                      "totalSpots": 2,
                      "amenities": ["CCTV", "Covered"],
                      "coordinates": [77.5946, 12.9716],
                      "availability": {"startTime": "06:00", "endTime": "23:00"}
                    }
                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$._id").isNotEmpty())
                .andExpect(jsonPath("$.name").value("HTTP Plaza Parking"))
                .andExpect(jsonPath("$.coordinates[0]").value(77.5946))
                .andReturn();

        String slotId = objectMapper.readTree(slotRes.getResponse().getContentAsString()).get("_id").asText();

        // 3. Public discovery endpoint lists the slot
        mockMvc.perform(get("/api/slots"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0]._id").value(slotId));

        // 4. Driver favourites & books the slot
        mockMvc.perform(post("/api/users/me/favorites/" + slotId)
                .header("x-auth-token", driverToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.favoriteSlots[0]").value(slotId));

        Instant start = Instant.now().plus(3, ChronoUnit.HOURS).truncatedTo(ChronoUnit.SECONDS);
        Instant end = start.plus(2, ChronoUnit.HOURS);

        MvcResult bookingRes = mockMvc.perform(post("/api/bookings")
                .header("x-auth-token", driverToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"slotId":"%s","startTime":"%s","endTime":"%s","hours":2,"vehicleNumber":"KA-01-AB-1234"}
                """.formatted(slotId, start.toString(), end.toString())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$._id").isNotEmpty())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.slot._id").value(slotId))
                .andReturn();

        String bookingId = objectMapper.readTree(bookingRes.getResponse().getContentAsString()).get("_id").asText();

        // 5. Owner sees and approves booking
        mockMvc.perform(get("/api/bookings/owner-bookings")
                .header("x-auth-token", ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0]._id").value(bookingId));

        mockMvc.perform(put("/api/bookings/" + bookingId)
                .header("x-auth-token", ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"status":"CONFIRMED"}
                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CONFIRMED"));

        // 6. Driver adds review and checks notifications
        mockMvc.perform(post("/api/reviews/slot/" + slotId)
                .header("x-auth-token", driverToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"rating":5,"comment":"Smooth check-in"}
                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.name").value("Driver HTTP"));

        MvcResult notifs = mockMvc.perform(get("/api/notifications")
                .header("x-auth-token", driverToken))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode notifArr = objectMapper.readTree(notifs.getResponse().getContentAsString());
        assertThat(notifArr.size()).isGreaterThanOrEqualTo(2);

        // 7. Admin overview reflects persisted counts
        mockMvc.perform(get("/api/admin/overview")
                .header("x-auth-token", adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalUsers").value(3))
                .andExpect(jsonPath("$.totalOwners").value(1))
                .andExpect(jsonPath("$.totalSpaces").value(1))
                .andExpect(jsonPath("$.totalBookings").value(1));

        // 8. Driver cancels booking
        mockMvc.perform(put("/api/bookings/" + bookingId + "/cancel")
                .header("x-auth-token", driverToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"));
    }
}
