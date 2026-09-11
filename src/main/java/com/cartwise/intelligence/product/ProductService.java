package com.cartwise.intelligence.product;

import com.cartwise.intelligence.exception.ResourceNotFoundException;
import com.cartwise.intelligence.product.dto.ProductRequest;
import com.cartwise.intelligence.product.dto.ProductResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class ProductService {

    private final ProductRepository productRepository;

    public ProductService(ProductRepository productRepository) {
        this.productRepository = productRepository;
    }

    @Transactional
    public ProductResponse create(ProductRequest request) {

        Product product = new Product(
                request.name(),
                request.brand(),
                request.category(),
                request.color(),
                request.currentPrice(),
                request.currency().toUpperCase(),
                request.imageUrl()
        );

        return toResponse(productRepository.save(product));
    }

    @Transactional(readOnly = true)
    public List<ProductResponse> getAll(
            ProductCategory category,
            String brand,
            String search
    ) {

        List<Product> products;

        if (category != null) {
            products = productRepository.findByCategory(category);
        } else if (brand != null && !brand.isBlank()) {
            products = productRepository.findByBrandIgnoreCase(brand);
        } else if (search != null && !search.isBlank()) {
            products = productRepository.findByNameContainingIgnoreCase(search);
        } else {
            products = productRepository.findAll();
        }

        return products.stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public ProductResponse getById(Long id) {

        return toResponse(findProduct(id));
    }

    @Transactional
    public ProductResponse update(
            Long id,
            ProductRequest request
    ) {

        Product product = findProduct(id);

        product.setName(request.name());
        product.setBrand(request.brand());
        product.setCategory(request.category());
        product.setColor(request.color());
        product.setCurrentPrice(request.currentPrice());
        product.setCurrency(request.currency().toUpperCase());
        product.setImageUrl(request.imageUrl());

        return toResponse(product);
    }

    @Transactional
    public void delete(Long id) {

        Product product = findProduct(id);
        productRepository.delete(product);
    }

    private Product findProduct(Long id) {

        return productRepository.findById(id)
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "Product not found"
                        )
                );
    }

    private ProductResponse toResponse(Product product) {

        return new ProductResponse(
                product.getId(),
                product.getName(),
                product.getBrand(),
                product.getCategory(),
                product.getColor(),
                product.getCurrentPrice(),
                product.getCurrency(),
                product.getImageUrl(),
                product.getCreatedAt(),
                product.getUpdatedAt()
        );
    }
}