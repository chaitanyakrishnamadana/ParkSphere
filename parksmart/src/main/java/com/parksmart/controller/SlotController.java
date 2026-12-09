package com.parksmart.controller;

import com.parksmart.dto.SlotRequest;
import com.parksmart.dto.SlotResponse;
import com.parksmart.service.SlotService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/slots")
@RequiredArgsConstructor
public class SlotController {

    private final SlotService slotService;

    @GetMapping("/smart-price")
    public ResponseEntity<Map<String, Object>> getSmartPrice(@RequestParam(required = false) String location) {
        return ResponseEntity.ok(slotService.getSmartPriceInfo(location));
    }

    @PostMapping({"", "/"})
    public ResponseEntity<SlotResponse> createSlot(@RequestBody SlotRequest slot, Principal principal) {
        return ResponseEntity.ok(slotService.createSlot(slot, principal.getName()));
    }

    @GetMapping({"", "/"})
    public ResponseEntity<List<SlotResponse>> getSlots() {
        return ResponseEntity.ok(slotService.getAllSlots());
    }

    @GetMapping("/owner")
    public ResponseEntity<List<SlotResponse>> getOwnerSlots(Principal principal) {
        return ResponseEntity.ok(slotService.getOwnerSlots(principal.getName()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<SlotResponse> getSlotById(@PathVariable String id) {
        return ResponseEntity.ok(slotService.getSlotById(id));
    }

    @PutMapping("/{id}")
    public ResponseEntity<SlotResponse> updateSlot(@PathVariable String id, @RequestBody SlotRequest updates, Principal principal) {
        return ResponseEntity.ok(slotService.updateSlot(id, updates, principal.getName()));
    }

    @PostMapping("/{id}/block")
    public ResponseEntity<SlotResponse> addBlockedPeriod(
            @PathVariable String id,
            @RequestBody Map<String, String> body,
            Principal principal) {
        return ResponseEntity.ok(slotService.addBlockedPeriod(
                id,
                body.get("startDate"),
                body.get("endDate"),
                body.get("reason"),
                principal.getName()
        ));
    }

    @DeleteMapping("/{id}/block/{blockId}")
    public ResponseEntity<SlotResponse> removeBlockedPeriod(
            @PathVariable String id,
            @PathVariable String blockId,
            Principal principal) {
        return ResponseEntity.ok(slotService.removeBlockedPeriod(id, blockId, principal.getName()));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteSlot(@PathVariable String id, Principal principal) {
        slotService.deleteSlot(id, principal.getName());
        return ResponseEntity.ok(Map.of("msg", "Slot deleted"));
    }

    @PostMapping("/{id}/lock")
    public ResponseEntity<SlotResponse> lockSlot(@PathVariable String id, Principal principal) {
        String userId = principal != null ? principal.getName() : null;
        return ResponseEntity.ok(slotService.lockSlot(id, userId));
    }

    @PostMapping("/{id}/unlock")
    public ResponseEntity<SlotResponse> unlockSlot(@PathVariable String id, Principal principal) {
        String userId = principal != null ? principal.getName() : null;
        return ResponseEntity.ok(slotService.unlockSlot(id, userId));
    }
}
