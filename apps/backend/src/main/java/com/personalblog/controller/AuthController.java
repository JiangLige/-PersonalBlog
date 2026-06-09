package com.personalblog.controller;

import com.personalblog.common.ApiResponse;
import com.personalblog.dto.auth.AuthUserResponse;
import com.personalblog.dto.auth.ForgotPasswordRequest;
import com.personalblog.dto.auth.LoginRequest;
import com.personalblog.dto.auth.LoginResponse;
import com.personalblog.dto.auth.RegisterRequest;
import com.personalblog.dto.auth.VerifyCodeRequest;
import com.personalblog.security.AuthContext;
import com.personalblog.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/login")
    public ApiResponse<LoginResponse> login(@Valid @RequestBody LoginRequest request) {
        return ApiResponse.success("登录成功", authService.login(request));
    }

    @PostMapping("/send-register-code")
    public ApiResponse<Map<String, String>> sendRegisterCode(@Valid @RequestBody ForgotPasswordRequest request) {
        return ApiResponse.success(
                "验证码已发送",
                Map.of("debugCode", authService.sendRegisterCode(request))
        );
    }

    @PostMapping("/verify-register-code")
    public ApiResponse<Void> verifyRegisterCode(@Valid @RequestBody VerifyCodeRequest request) {
        authService.verifyRegisterCode(request);
        return ApiResponse.success("验证码校验成功", null);
    }

    @PostMapping("/register")
    public ApiResponse<LoginResponse> register(@Valid @RequestBody RegisterRequest request) {
        return ApiResponse.success("注册成功", authService.register(request));
    }

    @GetMapping("/me")
    public ApiResponse<AuthUserResponse> me() {
        return ApiResponse.success(authService.getCurrentUser(AuthContext.get().getId()));
    }

    @PostMapping("/send-login-code")
    public ApiResponse<Map<String, String>> sendLoginCode(@Valid @RequestBody ForgotPasswordRequest request) {
        return ApiResponse.success("验证码已发送",
                Map.of("debugCode", authService.sendLoginCode(request)));
    }

    @PostMapping("/verify-login-code")
    public ApiResponse<Void> verifyLoginCode(@Valid @RequestBody VerifyCodeRequest request) {
        authService.verifyLoginCode(request);
        return ApiResponse.success("验证码校验成功", null);
    }

    @PostMapping("/login-by-code")
    public ApiResponse<LoginResponse> loginByCode(@Valid @RequestBody VerifyCodeRequest request) {
        return ApiResponse.success("登录成功", authService.loginByCode(request));
    }
}
