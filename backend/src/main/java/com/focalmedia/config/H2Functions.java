package com.focalmedia.config;

import java.util.UUID;

/** H2 local-profile equivalents for the MySQL UUID conversion functions used by the streak service. */
public final class H2Functions {
    private H2Functions() {}
    public static UUID uuidToBin(String value) { return UUID.fromString(value); }
    public static String binToUuid(UUID value) { return value.toString(); }
}
