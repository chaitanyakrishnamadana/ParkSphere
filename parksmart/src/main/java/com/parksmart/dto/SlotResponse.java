package com.parksmart.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SlotResponse {
    @JsonProperty("_id")
    private String id;
    private String owner;
    private OwnerSummary ownerDetails;
    private String name;
    private String description;
    private String address;
    private String parkingType;
    private BigDecimal pricePerHour;
    private Integer totalSpots;
    private Integer availableSpots;
    private List<String> amenities;
    private List<String> images;
    private Availability availability;
    private Location location;
    private List<Double> coordinates;
    private Boolean isAvailable;
    private Boolean isActive;
    private Boolean locked;
    private Long lockExpiry;
    private String lockedBy;
    private BigDecimal rating;
    private Integer reviewCount;
    private Integer bookingCount;
    private List<BlockedPeriodDto> blockedDates;
    private Instant createdAt;
    private Instant updatedAt;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Availability {
        private String startTime;
        private String endTime;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Location {
        private String type;
        private List<Double> coordinates;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class BlockedPeriodDto {
        private String id;
        private String startDate;
        private String endDate;
        private String reason;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class OwnerSummary {
        @JsonProperty("_id")
        private String id;
        private String name;
        private String email;
        private String phone;
    }
}
