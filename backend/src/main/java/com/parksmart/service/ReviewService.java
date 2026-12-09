package com.parksmart.service;

import com.parksmart.dto.ReviewRequest;
import com.parksmart.dto.ReviewResponse;
import com.parksmart.model.ParkingSlot;
import com.parksmart.model.Review;
import com.parksmart.model.User;
import com.parksmart.repository.ParkingSlotRepository;
import com.parksmart.repository.ReviewRepository;
import com.parksmart.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ReviewService {

    private final ReviewRepository reviewRepository;
    private final ParkingSlotRepository parkingSlotRepository;
    private final UserRepository userRepository;

    @Transactional
    public ReviewResponse addReview(String slotId, String userId, ReviewRequest request) {
        if (request.getRating() == null || request.getComment() == null || request.getComment().isBlank()) {
            throw new IllegalArgumentException("Please provide both rating and comment");
        }

        UUID slotUuid = UUID.fromString(slotId);
        UUID userUuid = UUID.fromString(userId);

        ParkingSlot slot = parkingSlotRepository.findById(slotUuid)
                .orElseThrow(() -> new RuntimeException("Parking slot not found"));
        User user = userRepository.findById(userUuid)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        Review review = Review.builder()
                .user(user)
                .slot(slot)
                .rating(request.getRating())
                .comment(request.getComment())
                .build();

        Review savedReview = reviewRepository.save(review);

        List<Review> allSlotReviews = reviewRepository.findBySlot_IdOrderByCreatedAtDesc(slotUuid);
        double avg = allSlotReviews.stream().mapToInt(Review::getRating).average().orElse(0.0);
        slot.setRating(BigDecimal.valueOf(avg).setScale(1, RoundingMode.HALF_UP));
        slot.setReviewCount(allSlotReviews.size());
        parkingSlotRepository.save(slot);

        return mapToResponse(savedReview);
    }

    @Transactional(readOnly = true)
    public List<ReviewResponse> getSlotReviews(String slotId) {
        return reviewRepository.findBySlot_IdOrderByCreatedAtDesc(UUID.fromString(slotId))
                .stream()
                .map(this::mapToResponse)
                .toList();
    }

    private ReviewResponse mapToResponse(Review review) {
        User u = review.getUser();
        return ReviewResponse.builder()
                .id(review.getId().toString())
                .slotId(review.getSlot().getId().toString())
                .rating(review.getRating())
                .comment(review.getComment())
                .createdAt(review.getCreatedAt())
                .user(ReviewResponse.UserDto.builder()
                        .id(u != null ? u.getId().toString() : null)
                        .name(u != null ? u.getName() : "Verified Driver")
                        .build())
                .build();
    }
}
