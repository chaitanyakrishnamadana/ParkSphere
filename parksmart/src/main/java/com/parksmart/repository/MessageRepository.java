package com.parksmart.repository;

import com.parksmart.model.Message;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface MessageRepository extends JpaRepository<Message, UUID> {
    @Query("""
        SELECT m FROM Message m
        WHERE m.sender.id = :userId OR m.receiver.id = :userId
        ORDER BY m.createdAt DESC
    """)
    List<Message> findAllForUser(@Param("userId") UUID userId);

    @Query("""
        SELECT m FROM Message m
        WHERE (m.sender.id = :u1 AND m.receiver.id = :u2)
           OR (m.sender.id = :u2 AND m.receiver.id = :u1)
        ORDER BY m.createdAt ASC
    """)
    List<Message> findConversationBetween(@Param("u1") UUID u1, @Param("u2") UUID u2);
}
