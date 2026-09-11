package com.cartwise.intelligence.budget;

import com.cartwise.intelligence.budget.dto.BudgetRequest;
import com.cartwise.intelligence.budget.dto.BudgetResponse;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/budgets")
public class BudgetController {

    private final BudgetService budgetService;

    public BudgetController(BudgetService budgetService) {
        this.budgetService = budgetService;
    }

    @PutMapping
    public ResponseEntity<BudgetResponse> save(
            Authentication authentication,
            @Valid @RequestBody BudgetRequest request
    ) {
        return ResponseEntity.ok(
                budgetService.save(
                        authentication.getName(),
                        request
                )
        );
    }
}