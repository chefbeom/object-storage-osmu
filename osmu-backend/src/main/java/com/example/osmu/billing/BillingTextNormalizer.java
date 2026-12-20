package com.example.osmu.billing;

/**
 * Shared text normalization helper across billing adapters.
 */
public final class BillingTextNormalizer {

    private BillingTextNormalizer() {
    }

    public static String normalize(String value) {
        return value == null ? "" : value.trim();
    }
}
