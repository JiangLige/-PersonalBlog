package com.personalblog.dto.auth;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class AuthUserResponse {
    private Integer id;
    private String username;
    private String email;
    private String avatar;
    private String bio;
    private String role;
}
