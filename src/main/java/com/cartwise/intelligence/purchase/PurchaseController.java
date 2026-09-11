package com.cartwise.intelligence.purchase;

import com.cartwise.intelligence.purchase.dto.MonthlySpendingResponse;
import com.cartwise.intelligence.purchase.dto.PurchaseRequest;
import com.cartwise.intelligence.purchase.dto.PurchaseResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/purchases")
public class PurchaseController {

    private final PurchaseService purchaseService;

    public PurchaseController(
            PurchaseService purchaseService
    ) {
        this.purchaseService = purchaseService;
    }

    @PostMapping
    public ResponseEntity<PurchaseResponse> create(
            Authentication authentication,
            @Valid @RequestBody PurchaseRequest request
    ) {

        PurchaseResponse response =
                purchaseService.create(
                        authentication.getName(),
                        request
                );

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(response);
    }

    @GetMapping
    public ResponseEntity<List<PurchaseResponse>> getAll(
            Authentication authentication
    ) {

        return ResponseEntity.ok(
                purchaseService.getAll(
                        authentication.getName()
                )
        );
    }

    @GetMapping("/monthly-spending")
    public ResponseEntity<MonthlySpendingResponse>
    getMonthlySpending(
            Authentication authentication,
            @RequestParam int year,
            @RequestParam int month
    ) {

        return ResponseEntity.ok(
                purchaseService.getMonthlySpending(
                        authentication.getName(),
                        year,
                        month
                )
        );
    }
}