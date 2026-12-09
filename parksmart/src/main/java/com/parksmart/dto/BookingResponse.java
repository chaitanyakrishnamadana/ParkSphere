package com.parksmart.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BookingResponse {
    @JsonProperty("_id")
    private String id;
    private String slotId;
    private SlotSummary slot;
    private String driverId;
    private DriverSummary driver;
    private Instant startTime;
    private Instant endTime;
    private Integer hours;
    private BigDecimal totalAmount;
    private String status;
    private String invoiceNumber;
    private String vehicleNumber;
    private String paymentMethod;
    private String notes;
    private Instant createdAt;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SlotSummary {
        @JsonProperty("_id")
        private String id;
        private String name;
        private String address;
        private BigDecimal pricePerHour;
        private String parkingType;
        private String owner;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class DriverSummary {
        @JsonProperty("_id")
        private String id;
        private String name;
        private String email;
        private String phone;
        private String vehicleNumber;
    }
}
