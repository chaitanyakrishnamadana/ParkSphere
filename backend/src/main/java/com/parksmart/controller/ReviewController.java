package com.parksmart.controller;

import com.parksmart.dto.ReviewRequest;
import com.parksmart.dto.ReviewResponse;
import com.parksmart.service.ReviewService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/reviews")
@RequiredArgsConstructor
public class ReviewController {

    private final ReviewService reviewService;

    @PostMapping({"", "/"})
    public ResponseEntity<?> addReviewFromBody(@RequestBody Map<String, Object> body, Principal principal) {
        String slotId = body.get("slotId") != null ? body.get("slotId").toString() : null;
        if (slotId == null) {
            return ResponseEntity.badRequest().body(Map.of("msg", "slotId is required"));
        }
        ReviewRequest req = new ReviewRequest();
        if (body.get("rating") != null) req.setRating(Integer.parseInt(body.get("rating").toString()));
        if (body.get("comment") != null) req.setComment(body.get("comment").toString());
        return addReview(slotId, req, principal);
    }

    @PostMapping("/slot/{slotId}")
    public ResponseEntity<?> addReview(
            @PathVariable String slotId,
            @RequestBody ReviewRequest reviewRequest,
            Principal principal
    ) {
        try {
            if (principal == null) {
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("msg", "Authentication required"));
            }
            ReviewResponse review = reviewService.addReview(slotId, principal.getName(), reviewRequest);
            return ResponseEntity.status(HttpStatus.CREATED).body(review);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("msg", e.getMessage()));
        } catch (RuntimeException e) {
            if ("Parking slot not found".equals(e.getMessage())) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("msg", e.getMessage()));
            }
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of("msg", "Server Error"));
        }
    }

    @GetMapping("/slot/{slotId}")
    public ResponseEntity<?> getSlotReviews(@PathVariable String slotId) {
        try {
            List<ReviewResponse> reviews = reviewService.getSlotReviews(slotId);
            return ResponseEntity.ok(reviews);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of("msg", "Server Error"));
        }
    }
}
