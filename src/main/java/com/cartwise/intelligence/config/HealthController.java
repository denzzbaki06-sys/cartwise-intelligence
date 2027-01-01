package com.cartwise.intelligence.config;

import org.springframework.dao.DataAccessException;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
public class HealthController {

    private final JdbcTemplate jdbc;

    public HealthController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping("/api/health/live")
    public ResponseEntity<Map<String, String>> live() {
        return response(HttpStatus.OK, "UP");
    }

    @GetMapping("/api/health/ready")
    public ResponseEntity<Map<String, String>> ready() {
        try {
            if (Integer.valueOf(1).equals(jdbc.queryForObject("SELECT 1", Integer.class))) {
                return response(HttpStatus.OK, "UP");
            }
        } catch (DataAccessException ignored) {
            // Do not disclose credentials, hostnames or stack traces.
        }
        return response(HttpStatus.SERVICE_UNAVAILABLE, "DOWN");
    }

    private ResponseEntity<Map<String, String>> response(HttpStatus status, String state) {
        return ResponseEntity.status(status).cacheControl(CacheControl.noStore())
                .body(Map.of("status", state));
    }
}
