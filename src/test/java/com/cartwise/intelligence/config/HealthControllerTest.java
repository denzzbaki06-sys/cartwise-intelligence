package com.cartwise.intelligence.config;

import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class HealthControllerTest {

    @Test
    void readinessReflectsDatabaseFailureWithoutLeakingDetails() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        when(jdbc.queryForObject("SELECT 1", Integer.class)).thenReturn(1)
                .thenThrow(new DataAccessResourceFailureException("private connection information"));
        HealthController controller = new HealthController(jdbc);
        assertEquals(200, controller.live().getStatusCode().value());
        assertEquals(200, controller.ready().getStatusCode().value());
        var failure = controller.ready();
        assertEquals(503, failure.getStatusCode().value());
        assertEquals(Map.of("status", "DOWN"), failure.getBody());
        assertTrue(failure.getHeaders().getCacheControl().contains("no-store"));
    }
}
