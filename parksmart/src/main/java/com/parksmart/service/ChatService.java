package com.parksmart.service;

import com.parksmart.dto.MessageResponse;
import com.parksmart.model.Message;
import com.parksmart.model.ParkingSlot;
import com.parksmart.model.User;
import com.parksmart.repository.MessageRepository;
import com.parksmart.repository.ParkingSlotRepository;
import com.parksmart.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
@RequiredArgsConstructor
public class ChatService {

    private final MessageRepository messageRepository;
    private final UserRepository userRepository;
    private final ParkingSlotRepository slotRepository;

    @Transactional
    public MessageResponse sendMessage(String senderId, String receiverId, String slotId, String content) {
        User sender = userRepository.findById(UUID.fromString(senderId))
                .orElseThrow(() -> new IllegalArgumentException("Sender not found"));
        User receiver = userRepository.findById(UUID.fromString(receiverId))
                .orElseThrow(() -> new IllegalArgumentException("Receiver not found"));

        ParkingSlot slot = null;
        if (slotId != null && !slotId.isBlank()) {
            slot = slotRepository.findById(UUID.fromString(slotId)).orElse(null);
        }

        Message msg = Message.builder()
                .sender(sender)
                .receiver(receiver)
                .slot(slot)
                .content(content)
                .read(false)
                .build();

        return toResponse(messageRepository.save(msg));
    }

    @Transactional
    public List<MessageResponse> getConversation(String user1, String user2) {
        UUID u1 = UUID.fromString(user1);
        UUID u2 = UUID.fromString(user2);
        List<Message> conv = messageRepository.findConversationBetween(u1, u2);

        List<Message> toMarkRead = conv.stream()
                .filter(m -> u1.equals(m.getReceiver().getId()) && !Boolean.TRUE.equals(m.getRead()))
                .peek(m -> m.setRead(true))
                .toList();
        if (!toMarkRead.isEmpty()) {
            messageRepository.saveAll(toMarkRead);
        }

        return conv.stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getConversationsSummary(String userId) {
        UUID me = UUID.fromString(userId);
        List<Message> messages = messageRepository.findAllForUser(me);
        Map<UUID, List<Message>> byPeer = new LinkedHashMap<>();

        for (Message m : messages) {
            UUID peerId = me.equals(m.getSender().getId()) ? m.getReceiver().getId() : m.getSender().getId();
            byPeer.computeIfAbsent(peerId, k -> new ArrayList<>()).add(m);
        }

        List<Map<String, Object>> result = new ArrayList<>();
        for (Map.Entry<UUID, List<Message>> entry : byPeer.entrySet()) {
            UUID peerId = entry.getKey();
            List<Message> conv = entry.getValue();
            conv.sort(Comparator.comparing(Message::getCreatedAt).reversed());
            Message latest = conv.get(0);
            long unreadCount = conv.stream()
                    .filter(m -> me.equals(m.getReceiver().getId()) && !Boolean.TRUE.equals(m.getRead()))
                    .count();
            User peer = userRepository.findById(peerId).orElse(null);

            Map<String, Object> row = new HashMap<>();
            row.put("_id", peerId.toString());
            row.put("userId", peerId.toString());
            row.put("userName", peer != null ? peer.getName() : "ParkSphere User");
            row.put("userRole", peer != null ? peer.getRole() : "USER");
            row.put("lastMessage", latest.getContent());
            row.put("lastMessageAt", latest.getCreatedAt());
            row.put("unreadCount", unreadCount);
            result.add(row);
        }
        return result;
    }

    @Transactional(readOnly = true)
    public List<MessageResponse> getContacts(String userId) {
        return messageRepository.findAllForUser(UUID.fromString(userId))
                .stream()
                .map(this::toResponse)
                .toList();
    }

    private MessageResponse toResponse(Message m) {
        return MessageResponse.builder()
                .id(m.getId().toString())
                .sender(m.getSender().getId().toString())
                .receiver(m.getReceiver().getId().toString())
                .slot(m.getSlot() != null ? m.getSlot().getId().toString() : null)
                .content(m.getContent())
                .read(m.getRead())
                .createdAt(m.getCreatedAt())
                .build();
    }
}
