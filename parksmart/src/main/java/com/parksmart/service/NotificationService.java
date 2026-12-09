package com.parksmart.service;

import com.parksmart.dto.NotificationResponse;
import com.parksmart.model.Notification;
import com.parksmart.model.User;
import com.parksmart.repository.NotificationRepository;
import com.parksmart.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;

    @Transactional
    public NotificationResponse createNotification(User user, String title, String message, String type, String link) {
        if (user == null) return null;
        Notification notification = Notification.builder()
                .user(user)
                .title(title)
                .message(message)
                .type(type != null ? type : "SYSTEM")
                .read(false)
                .link(link)
                .build();
        return toResponse(notificationRepository.save(notification));
    }

    @Transactional
    public NotificationResponse createNotification(String userId, String title, String message, String type, String link) {
        if (userId == null || userId.isBlank()) return null;
        User user = userRepository.findById(UUID.fromString(userId)).orElse(null);
        return createNotification(user, title, message, type, link);
    }

    @Transactional(readOnly = true)
    public List<NotificationResponse> getUserNotifications(String userId) {
        return notificationRepository.findByUser_IdOrderByCreatedAtDesc(UUID.fromString(userId))
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public NotificationResponse markAsRead(String id, String userId) {
        Notification notification = notificationRepository.findById(UUID.fromString(id))
                .orElseThrow(() -> new IllegalArgumentException("Notification not found"));
        if (!notification.getUser().getId().toString().equals(userId)) {
            throw new IllegalArgumentException("Not authorized");
        }
        notification.setRead(true);
        return toResponse(notificationRepository.save(notification));
    }

    @Transactional
    public void markAllAsRead(String userId) {
        List<Notification> list = notificationRepository.findByUser_IdOrderByCreatedAtDesc(UUID.fromString(userId));
        list.forEach(n -> n.setRead(true));
        notificationRepository.saveAll(list);
    }

    private NotificationResponse toResponse(Notification n) {
        return NotificationResponse.builder()
                .id(n.getId().toString())
                .userId(n.getUser().getId().toString())
                .title(n.getTitle())
                .message(n.getMessage())
                .type(n.getType())
                .read(n.getRead())
                .link(n.getLink())
                .createdAt(n.getCreatedAt())
                .build();
    }
}
