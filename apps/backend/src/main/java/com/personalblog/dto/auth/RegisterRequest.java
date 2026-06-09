package com.personalblog.dto.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class RegisterRequest {
    @NotBlank(message = "请输入用户名")
    @Size(min = 2, max = 50, message = "用户名长度需在 2 到 50 个字符之间")
    private String username;

    @NotBlank(message = "请输入邮箱")
    @Email(message = "请输入有效的邮箱地址")
    private String email;

    @NotBlank(message = "请输入密码")
    @Size(min = 6, max = 64, message = "密码长度需在 6 到 64 个字符之间")
    private String password;

    @NotBlank(message = "请输入验证码")
    @Pattern(regexp = "\\d{6}", message = "验证码必须为 6 位数字")
    private String code;
}
