package com.personalblog.security;

import lombok.AllArgsConstructor;
import lombok.Data;

@Data
@AllArgsConstructor
public class AuthUser {
    private Integer id;
    private String username;
    private String role;
}
