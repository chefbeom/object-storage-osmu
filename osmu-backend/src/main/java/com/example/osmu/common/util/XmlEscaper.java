package com.example.osmu.common.util;

/**
 * Shared XML text escaping helper for S3 and CORS XML serialization.
 */
public final class XmlEscaper {

    private XmlEscaper() {
    }

    public static String escape(String value) {
        if (value == null) {
            return "";
        }
        return value
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&apos;");
    }
}
