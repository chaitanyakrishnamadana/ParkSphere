package com.parksmart.dto;

import lombok.Data;

import java.math.BigDecimal;
import java.util.List;

@Data
public class SlotRequest {
    private String name;
    private String description;
    private String address;
    private String parkingType;
    private BigDecimal pricePerHour;
    private Integer totalSpots;
    private Integer availableSpots;
    private List<String> amenities;
    private List<String> images;
    private AvailabilityDto availability;
    private LocationDto location;
    private List<Double> coordinates;
    private String startTime;
    private String endTime;
    private Boolean isActive;
    private Boolean isAvailable;

    @Data
    public static class AvailabilityDto {
        private String startTime;
        private String endTime;
    }

    @Data
    public static class LocationDto {
        private String type;
        private List<Double> coordinates;
    }
}
