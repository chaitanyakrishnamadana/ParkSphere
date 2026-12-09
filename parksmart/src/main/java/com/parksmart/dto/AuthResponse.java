package com.parksmart.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AuthResponse {
    private String token;
    private UserObj user;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class UserObj {
        @com.fasterxml.jackson.annotation.JsonProperty("_id")
        private String id;
        private String name;
        private String email;
        private String phone;
        private String role;
        private Boolean active;
        private String vehicleNumber;
        private String vehicleType;
        private List<String> favoriteSlots;
        private Boolean notificationsEnabled;
        private Instant createdAt;
    }
}
