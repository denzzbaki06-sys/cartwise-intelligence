package com.cartwise.intelligence.budget;

import com.cartwise.intelligence.budget.dto.BudgetRequest;
import com.cartwise.intelligence.budget.dto.BudgetResponse;
import com.cartwise.intelligence.exception.ResourceNotFoundException;
import com.cartwise.intelligence.user.User;
import com.cartwise.intelligence.user.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class BudgetService {

    private final MonthlyBudgetRepository repository;
    private final UserRepository userRepository;

    public BudgetService(
            MonthlyBudgetRepository repository,
            UserRepository userRepository
    ) {
        this.repository = repository;
        this.userRepository = userRepository;
    }

    @Transactional
    public BudgetResponse save(
            String email,
            BudgetRequest request
    ) {

        User user = userRepository.findByEmail(email)
                .orElseThrow(() ->
                        new ResourceNotFoundException("User not found")
                );

        MonthlyBudget budget =
                repository.findByUserIdAndYearAndMonth(
                                user.getId(),
                                request.year(),
                                request.month()
                        )
                        .orElseGet(() ->
                                new MonthlyBudget(
                                        user,
                                        request.year(),
                                        request.month(),
                                        request.amount(),
                                        request.currency().toUpperCase()
                                )
                        );

        budget.updateAmount(
                request.amount(),
                request.currency().toUpperCase()
        );

        MonthlyBudget saved =
                repository.save(budget);

        return new BudgetResponse(
                saved.getId(),
                saved.getYear(),
                saved.getMonth(),
                saved.getAmount(),
                saved.getCurrency()
        );
    }
}