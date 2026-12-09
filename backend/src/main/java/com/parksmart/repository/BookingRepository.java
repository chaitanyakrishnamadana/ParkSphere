package com.parksmart.repository;

import com.parksmart.model.Booking;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Repository
public interface BookingRepository extends JpaRepository<Booking, UUID> {
    List<Booking> findByDriver_IdOrderByCreatedAtDesc(UUID driverId);

    List<Booking> findBySlot_IdOrderByCreatedAtDesc(UUID slotId);

    List<Booking> findBySlot_IdInOrderByCreatedAtDesc(List<UUID> slotIds);

    List<Booking> findAllByOrderByCreatedAtDesc();

    @Query("""
        SELECT COUNT(b) FROM Booking b
        WHERE b.slot.id = :slotId
          AND b.status IN ('PENDING', 'CONFIRMED')
          AND b.startTime < :endTime
          AND b.endTime > :startTime
    """)
    long countOverlappingActiveBookings(
            @Param("slotId") UUID slotId,
            @Param("startTime") Instant startTime,
            @Param("endTime") Instant endTime
    );

    @Query("""
        SELECT COALESCE(SUM(b.totalAmount), 0) FROM Booking b
        WHERE b.status IN ('CONFIRMED', 'COMPLETED')
    """)
    BigDecimal sumConfirmedAndCompletedRevenue();
}
