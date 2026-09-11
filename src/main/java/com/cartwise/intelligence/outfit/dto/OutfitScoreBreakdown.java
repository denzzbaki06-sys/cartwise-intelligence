package com.cartwise.intelligence.outfit.dto;

/** Explains how an outfit's 0-100 recommendation score was calculated. */
public record OutfitScoreBreakdown(
        int seasonCompatibility,
        int occasionCompatibility,
        int categoryCompleteness,
        int colorCompatibility,
        int wardrobeDiversity,
        int wearHistory,
        int costEfficiency
) {
    public int total() {
        return seasonCompatibility + occasionCompatibility + categoryCompleteness
                + colorCompatibility + wardrobeDiversity + wearHistory + costEfficiency;
    }
}
