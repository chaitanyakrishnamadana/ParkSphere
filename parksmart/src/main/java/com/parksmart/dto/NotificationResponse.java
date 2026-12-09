package com.parksmart.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class NotificationResponse {
    @JsonProperty("_id")
    private String id;
    private String userId;
    private String title;
    private String message;
    private String type;
    private Boolean read;
    private String link;
    private Instant createdAt;
}
