package com.parksmart.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Entity
@Table(
    name = "parking_slots",
    indexes = {
        @Index(name = "idx_parking_slots_owner", columnList = "owner_id"),
        @Index(name = "idx_parking_slots_active", columnList = "is_active"),
        @Index(name = "idx_parking_slots_type", columnList = "parking_type")
    }
)
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ParkingSlot {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "owner_id", nullable = false)
    private User owner;

    @Column(nullable = false, length = 160)
    private String name;

    @Builder.Default
    @Column(columnDefinition = "TEXT")
    private String description = "";

    @Column(nullable = false, length = 300)
    private String address;

    @Builder.Default
    @Column(name = "parking_type", nullable = false, length = 30)
    private String parkingType = "COVERED";

    @Column(name = "price_per_hour", nullable = false, precision = 10, scale = 2)
    private BigDecimal pricePerHour;

    @Builder.Default
    @Column(name = "total_spots", nullable = false)
    private Integer totalSpots = 1;

    @Builder.Default
    @Column(name = "available_spots", nullable = false)
    private Integer availableSpots = 1;

    @Builder.Default
    @ElementCollection(fetch = FetchType.LAZY)
    @CollectionTable(name = "parking_slot_amenities", joinColumns = @JoinColumn(name = "slot_id"))
    @Column(name = "amenity", nullable = false, length = 80)
    private Set<String> amenities = new LinkedHashSet<>();

    @Builder.Default
    @ElementCollection(fetch = FetchType.LAZY)
    @CollectionTable(name = "parking_slot_images", joinColumns = @JoinColumn(name = "slot_id"))
    @Column(name = "image_url", nullable = false, columnDefinition = "TEXT")
    private List<String> images = new ArrayList<>();

    @Column(name = "open_time", length = 10)
    private String openTime;

    @Column(name = "close_time", length = 10)
    private String closeTime;

    private Double latitude;
    private Double longitude;

    @Builder.Default
    @Column(name = "is_available", nullable = false)
    private Boolean isAvailable = true;

    @Builder.Default
    @Column(name = "is_active", nullable = false)
    private Boolean isActive = true;

    @Builder.Default
    @Column(nullable = false)
    private Boolean locked = false;

    @Column(name = "lock_expiry")
    private Long lockExpiry;

    @Column(name = "locked_by")
    private UUID lockedBy;

    @Builder.Default
    @Column(nullable = false, precision = 3, scale = 2)
    private BigDecimal rating = BigDecimal.ZERO;

    @Builder.Default
    @Column(name = "review_count", nullable = false)
    private Integer reviewCount = 0;

    @Builder.Default
    @Column(name = "booking_count", nullable = false)
    private Integer bookingCount = 0;

    @Builder.Default
    @OneToMany(mappedBy = "slot", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    private List<BlockedPeriod> blockedDates = new ArrayList<>();

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
