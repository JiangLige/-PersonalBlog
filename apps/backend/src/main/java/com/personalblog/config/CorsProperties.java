package com.personalblog.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.ArrayList;
import java.util.List;

@Data
@ConfigurationProperties(prefix = "personalblog.cors")
public class CorsProperties {
    private List<String> allowedOriginPatterns = new ArrayList<>();
}
