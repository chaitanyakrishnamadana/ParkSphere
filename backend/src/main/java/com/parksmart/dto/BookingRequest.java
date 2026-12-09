package com.parksmart.dto;

import lombok.Data;
import java.math.BigDecimal;
import java.time.Instant;

@Data
public class BookingRequest {
    private String slotId;
    private String slot;
    private Instant startTime;
    private Instant endTime;
    private Integer hours;
    private BigDecimal totalAmount;
    private String vehicleNumber;
    private String paymentMethod;
    private String notes;
}
