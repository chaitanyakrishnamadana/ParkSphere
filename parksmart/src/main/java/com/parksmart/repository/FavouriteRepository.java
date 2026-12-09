package com.parksmart.repository;

import com.parksmart.model.Favourite;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface FavouriteRepository extends JpaRepository<Favourite, UUID> {
    Optional<Favourite> findByUser_IdAndSlot_Id(UUID userId, UUID slotId);

    @Query("SELECT f.slot.id FROM Favourite f WHERE f.user.id = :userId ORDER BY f.createdAt DESC")
    List<UUID> findSlotIdsByUserId(@Param("userId") UUID userId);

    void deleteByUser_IdAndSlot_Id(UUID userId, UUID slotId);
}
