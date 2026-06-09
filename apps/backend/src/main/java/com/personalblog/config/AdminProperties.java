package com.personalblog.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;

@Data
@ConfigurationProperties(prefix = "personalblog.admin")
public class AdminProperties {
    private String username;
    private String email;
    private String password;
}
