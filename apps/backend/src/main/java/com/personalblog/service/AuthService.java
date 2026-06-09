package com.personalblog.service;

import com.personalblog.dto.auth.AuthUserResponse;
import com.personalblog.dto.auth.ForgotPasswordRequest;
import com.personalblog.dto.auth.LegacyLoginRequest;
import com.personalblog.dto.auth.LoginRequest;
import com.personalblog.dto.auth.LoginResponse;
import com.personalblog.dto.auth.RegisterRequest;
import com.personalblog.dto.auth.ResetPasswordRequest;
import com.personalblog.dto.auth.VerifyCodeRequest;

public interface AuthService {
    LoginResponse login(LoginRequest request);

    LoginResponse loginByCode(VerifyCodeRequest request);

    String sendLoginCode(ForgotPasswordRequest request);

    void verifyLoginCode(VerifyCodeRequest request);

    default LoginResponse login(LegacyLoginRequest request) {
        LoginRequest loginRequest = new LoginRequest();
        loginRequest.setAccount(request.getEmail());
        loginRequest.setPassword(request.getPassword());
        return login(loginRequest);
    }

    LoginResponse register(RegisterRequest request);

    AuthUserResponse getCurrentUser(Integer userId);

    String sendRegisterCode(ForgotPasswordRequest request);

    void verifyRegisterCode(VerifyCodeRequest request);

    void sendResetCode(ForgotPasswordRequest request);

    void verifyResetCode(VerifyCodeRequest request);

    void resetPassword(ResetPasswordRequest request);
}
