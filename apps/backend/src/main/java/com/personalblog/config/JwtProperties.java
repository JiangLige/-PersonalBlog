package com.personalblog.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;

@Data
@ConfigurationProperties(prefix = "personalblog.jwt")
public class JwtProperties {
    private String secret;
    private long expirationMillis;
}
