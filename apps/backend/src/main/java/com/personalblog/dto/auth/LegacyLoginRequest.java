package com.personalblog.dto.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class LegacyLoginRequest {
    @NotBlank
    @Email
    private String email;

    @NotBlank
    private String password;
}
