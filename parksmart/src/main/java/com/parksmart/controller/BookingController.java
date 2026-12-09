package com.parksmart.controller;

import com.parksmart.dto.BookingRequest;
import com.parksmart.dto.BookingResponse;
import com.parksmart.service.BookingService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/bookings")
@RequiredArgsConstructor
public class BookingController {

    private final BookingService bookingService;

    @PostMapping({"", "/"})
    public ResponseEntity<BookingResponse> createBooking(@RequestBody BookingRequest booking, Principal principal) {
        return ResponseEntity.ok(bookingService.createBooking(booking, principal.getName()));
    }

    @GetMapping("/my-bookings")
    public ResponseEntity<List<BookingResponse>> getMyBookings(Principal principal) {
        return ResponseEntity.ok(bookingService.getMyBookings(principal.getName()));
    }

    @GetMapping("/owner-bookings")
    public ResponseEntity<List<BookingResponse>> getOwnerBookings(Principal principal) {
        return ResponseEntity.ok(bookingService.getOwnerBookings(principal.getName()));
    }

    @GetMapping("/slot/{slotId}")
    public ResponseEntity<List<BookingResponse>> getSlotBookings(@PathVariable String slotId) {
        return ResponseEntity.ok(bookingService.getSlotBookings(slotId));
    }

    @PutMapping("/{id}")
    public ResponseEntity<BookingResponse> updateBookingStatus(
            @PathVariable String id,
            @RequestBody Map<String, String> body,
            Principal principal) {
        return ResponseEntity.ok(bookingService.updateBookingStatus(id, body.get("status"), principal.getName()));
    }

    @PutMapping("/{id}/cancel")
    public ResponseEntity<BookingResponse> cancelBooking(@PathVariable String id, Principal principal) {
        return ResponseEntity.ok(bookingService.cancelBooking(id, principal.getName()));
    }

    @GetMapping("/{id}/qr")
    public ResponseEntity<Map<String, String>> getBookingQR(@PathVariable String id) {
        String qr = bookingService.getBookingQR(id);
        return ResponseEntity.ok(Map.of("qr", qr, "qrCode", qr));
    }
}
