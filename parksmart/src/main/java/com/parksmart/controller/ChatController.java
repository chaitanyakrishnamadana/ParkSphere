package com.parksmart.controller;

import com.parksmart.dto.MessageResponse;
import com.parksmart.service.ChatService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/chat")
@RequiredArgsConstructor
public class ChatController {

    private final ChatService chatService;

    @PostMapping("/send")
    public ResponseEntity<MessageResponse> sendMessage(@RequestBody Map<String, String> body, Principal principal) {
        String receiverId = body.get("receiver") != null ? body.get("receiver") : body.get("receiverId");
        String slotId = body.get("slot") != null ? body.get("slot") : body.get("slotId");
        String content = body.get("content") != null ? body.get("content") : body.get("message");
        return ResponseEntity.ok(chatService.sendMessage(principal.getName(), receiverId, slotId, content));
    }

    @PostMapping("/message")
    public ResponseEntity<MessageResponse> sendMessageAlt(@RequestBody Map<String, String> body, Principal principal) {
        return sendMessage(body, principal);
    }

    @GetMapping("/conversations")
    public ResponseEntity<List<Map<String, Object>>> getConversations(Principal principal) {
        return ResponseEntity.ok(chatService.getConversationsSummary(principal.getName()));
    }

    @GetMapping("/contacts")
    public ResponseEntity<List<MessageResponse>> getContacts(Principal principal) {
        return ResponseEntity.ok(chatService.getContacts(principal.getName()));
    }

    @GetMapping("/messages/{userId}")
    public ResponseEntity<List<MessageResponse>> getConversationMessages(@PathVariable String userId, Principal principal) {
        return ResponseEntity.ok(chatService.getConversation(principal.getName(), userId));
    }

    @GetMapping("/{userId}")
    public ResponseEntity<List<MessageResponse>> getConversation(@PathVariable String userId, Principal principal) {
        return ResponseEntity.ok(chatService.getConversation(principal.getName(), userId));
    }
}
