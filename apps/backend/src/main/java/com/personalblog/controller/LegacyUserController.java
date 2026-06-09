package com.personalblog.controller;

import com.personalblog.common.JwtService;
import com.personalblog.dto.auth.AuthUserResponse;
import com.personalblog.dto.auth.ForgotPasswordRequest;
import com.personalblog.dto.auth.LegacyLoginRequest;
import com.personalblog.dto.auth.LoginResponse;
import com.personalblog.dto.auth.RegisterRequest;
import com.personalblog.dto.auth.ResetPasswordRequest;
import com.personalblog.dto.auth.VerifyCodeRequest;
import com.personalblog.service.AuthService;
import io.jsonwebtoken.Claims;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/user")
public class LegacyUserController {

    private final AuthService authService;
    private final JwtService jwtService;

    public LegacyUserController(AuthService authService, JwtService jwtService) {
        this.authService = authService;
        this.jwtService = jwtService;
    }

    @PostMapping("/login")
    public Map<String, Object> login(@Valid @RequestBody LegacyLoginRequest request) {
        return toLegacyLoginResponse(authService.login(request), "登录成功");
    }

    @PostMapping("/send-register-code")
    public Map<String, Object> sendRegisterCode(@Valid @RequestBody ForgotPasswordRequest request) {
        Map<String, Object> response = successMessage("验证码已发送");
        response.put("debugCode", authService.sendRegisterCode(request));
        return response;
    }

    @PostMapping("/verify-register-code")
    public Map<String, Object> verifyRegisterCode(@Valid @RequestBody VerifyCodeRequest request) {
        authService.verifyRegisterCode(request);
        return successMessage("验证码校验成功");
    }

    @PostMapping("/register")
    public Map<String, Object> register(@Valid @RequestBody RegisterRequest request) {
        return toLegacyLoginResponse(authService.register(request), "注册成功");
    }

    @PostMapping("/validate-token")
    public Map<String, Object> validateToken(@RequestHeader("Authorization") String authorization) {
        Claims claims = jwtService.parseToken(extractToken(authorization));
        AuthUserResponse user = authService.getCurrentUser(Integer.valueOf(claims.getSubject()));

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("valid", true);
        response.put("success", true);
        response.put("user", user);
        return response;
    }

    @PostMapping("/forgot-password")
    public Map<String, Object> forgotPassword(@Valid @RequestBody ForgotPasswordRequest request) {
        authService.sendResetCode(request);
        return successMessage("验证码已发送，本地开发环境固定验证码为 123456");
    }

    @PostMapping("/verify-code")
    public Map<String, Object> verifyCode(@Valid @RequestBody VerifyCodeRequest request) {
        authService.verifyResetCode(request);
        return successMessage("验证码校验成功");
    }

    @PostMapping("/reset-password")
    public Map<String, Object> resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        authService.resetPassword(request);
        return successMessage("密码重置成功");
    }

    @GetMapping("/admin-status")
    public Map<String, Object> adminStatus(@RequestHeader("Authorization") String authorization) {
        Claims claims = jwtService.parseToken(extractToken(authorization));
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("success", true);
        response.put("isAdmin", "admin".equals(claims.get("role", String.class)));
        return response;
    }

    @PostMapping("/send-login-code")
    public Map<String, Object> sendLoginCode(@Valid @RequestBody ForgotPasswordRequest request) {
        Map<String, Object> response = successMessage("验证码已发送");
        response.put("debugCode", authService.sendLoginCode(request));
        return response;
    }

    @PostMapping("/verify-login-code")
    public Map<String, Object> verifyLoginCode(@Valid @RequestBody VerifyCodeRequest request) {
        authService.verifyLoginCode(request);
        return successMessage("验证码校验成功");
    }

    @PostMapping("/login-by-code")
    public Map<String, Object> loginByCode(@Valid @RequestBody VerifyCodeRequest request) {
        return toLegacyLoginResponse(authService.loginByCode(request), "登录成功");
    }

    private String extractToken(String authorization) {
        if (authorization == null || !authorization.startsWith("Bearer ")) {
            throw new IllegalArgumentException("Missing bearer token");
        }
        return authorization.substring(7);
    }

    private Map<String, Object> toLegacyLoginResponse(LoginResponse loginResponse, String message) {
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("success", true);
        response.put("message", message);
        response.put("token", loginResponse.getToken());
        response.put("user", loginResponse.getUser());
        return response;
    }

    private Map<String, Object> successMessage(String message) {
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("success", true);
        response.put("message", message);
        return response;
    }
}
