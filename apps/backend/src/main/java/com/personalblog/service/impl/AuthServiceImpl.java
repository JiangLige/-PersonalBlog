package com.personalblog.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.personalblog.common.BusinessException;
import com.personalblog.common.JwtService;
import com.personalblog.dto.auth.AuthUserResponse;
import com.personalblog.dto.auth.ForgotPasswordRequest;
import com.personalblog.dto.auth.LoginRequest;
import com.personalblog.dto.auth.LoginResponse;
import com.personalblog.dto.auth.RegisterRequest;
import com.personalblog.dto.auth.ResetPasswordRequest;
import com.personalblog.dto.auth.VerifyCodeRequest;
import com.personalblog.entity.User;
import com.personalblog.mapper.UserMapper;
import com.personalblog.service.AuthService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class AuthServiceImpl implements AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthServiceImpl.class);
    private static final String DEBUG_RESET_CODE = "123456";
    private static final int CODE_EXPIRE_MINUTES = 10;
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final UserMapper userMapper;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final Map<String, VerificationSession> registerSessions = new ConcurrentHashMap<>();
    private final Map<String, ResetSession> resetSessions = new ConcurrentHashMap<>();
    private final Map<String, VerificationSession> loginSessions = new ConcurrentHashMap<>();

    public AuthServiceImpl(UserMapper userMapper, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.userMapper = userMapper;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Override
    public LoginResponse login(LoginRequest request) {
        User user = userMapper.findByAccount(request.getAccount());
        if (user == null || !passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            throw new BusinessException("账号或密码错误");
        }
        if (user.getStatus() != null && user.getStatus() != 1) {
            throw new BusinessException("当前账号已被禁用");
        }
        user.setLastLogin(LocalDateTime.now());
        userMapper.updateById(user);
        return LoginResponse.builder()
                .token(jwtService.generateToken(user.getId(), user.getUsername(), user.getRole()))
                .user(toResponse(user))
                .build();
    }

    @Override
    public LoginResponse register(RegisterRequest request) {
        VerificationSession session = getValidRegisterSession(request.getEmail());
        if (!session.verified()) {
            throw new BusinessException("请先完成注册验证码校验");
        }
        if (!session.code().equals(request.getCode())) {
            throw new BusinessException("验证码错误");
        }

        long exists = userMapper.selectCount(new LambdaQueryWrapper<User>()
                .eq(User::getEmail, request.getEmail())
                .or()
                .eq(User::getUsername, request.getUsername()));
        if (exists > 0) {
            throw new BusinessException("用户名或邮箱已存在");
        }

        User user = new User();
        user.setUsername(request.getUsername());
        user.setEmail(request.getEmail());
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setRole("admin");
        user.setStatus(1);
        userMapper.insert(user);
        registerSessions.remove(request.getEmail());

        return LoginResponse.builder()
                .token(jwtService.generateToken(user.getId(), user.getUsername(), user.getRole()))
                .user(toResponse(user))
                .build();
    }

    @Override
    public AuthUserResponse getCurrentUser(Integer userId) {
        User user = userMapper.selectById(userId);
        if (user == null) {
            throw new BusinessException("用户不存在");
        }
        return toResponse(user);
    }

    @Override
    public String sendRegisterCode(ForgotPasswordRequest request) {
        ensureEmailNotRegistered(request.getEmail());
        String code = generateCode();
        registerSessions.put(
                request.getEmail(),
                new VerificationSession(code, false, LocalDateTime.now().plusMinutes(CODE_EXPIRE_MINUTES))
        );
        log.info("Register verification code for {}: {}", request.getEmail(), code);
        return code;
    }

    @Override
    public void verifyRegisterCode(VerifyCodeRequest request) {
        VerificationSession session = getValidRegisterSession(request.getEmail());
        if (!session.code().equals(request.getCode())) {
            throw new BusinessException("验证码错误");
        }
        registerSessions.put(
                request.getEmail(),
                new VerificationSession(session.code(), true, session.expireAt())
        );
    }

    @Override
    public void sendResetCode(ForgotPasswordRequest request) {
        User user = userMapper.selectOne(new LambdaQueryWrapper<User>()
                .eq(User::getEmail, request.getEmail())
                .last("LIMIT 1"));
        if (user == null) {
            throw new BusinessException("该邮箱尚未注册");
        }
        resetSessions.put(
                request.getEmail(),
                new ResetSession(DEBUG_RESET_CODE, false, LocalDateTime.now().plusMinutes(CODE_EXPIRE_MINUTES))
        );
    }

    @Override
    public void verifyResetCode(VerifyCodeRequest request) {
        ResetSession session = getValidResetSession(request.getEmail());
        if (!session.code().equals(request.getCode())) {
            throw new BusinessException("验证码错误");
        }
        resetSessions.put(request.getEmail(), new ResetSession(session.code(), true, session.expireAt()));
    }

    @Override
    public void resetPassword(ResetPasswordRequest request) {
        ResetSession session = getValidResetSession(request.getEmail());
        if (!session.verified()) {
            throw new BusinessException("请先完成验证码校验");
        }
        User user = userMapper.selectOne(new LambdaQueryWrapper<User>()
                .eq(User::getEmail, request.getEmail())
                .last("LIMIT 1"));
        if (user == null) {
            throw new BusinessException("用户不存在");
        }
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        userMapper.updateById(user);
        resetSessions.remove(request.getEmail());
    }

    // ── Login by code (passwordless) ──
    @Override
    public String sendLoginCode(ForgotPasswordRequest request) {
        User user = userMapper.selectOne(new LambdaQueryWrapper<User>()
                .eq(User::getEmail, request.getEmail())
                .last("LIMIT 1"));
        if (user == null) {
            throw new BusinessException("该邮箱尚未注册，请先创建账号");
        }
        String code = generateCode();
        loginSessions.put(request.getEmail(),
                new VerificationSession(code, false, LocalDateTime.now().plusMinutes(CODE_EXPIRE_MINUTES)));
        log.info("Login verification code for {}: {}", request.getEmail(), code);
        return code;
    }

    @Override
    public void verifyLoginCode(VerifyCodeRequest request) {
        VerificationSession session = getValidLoginSession(request.getEmail());
        if (!session.code().equals(request.getCode())) {
            throw new BusinessException("验证码错误");
        }
        loginSessions.put(request.getEmail(),
                new VerificationSession(session.code(), true, session.expireAt()));
    }

    @Override
    public LoginResponse loginByCode(VerifyCodeRequest request) {
        VerificationSession session = getValidLoginSession(request.getEmail());
        if (!session.verified()) {
            throw new BusinessException("请先完成验证码校验");
        }
        if (!session.code().equals(request.getCode())) {
            throw new BusinessException("验证码错误");
        }
        User user = userMapper.selectOne(new LambdaQueryWrapper<User>()
                .eq(User::getEmail, request.getEmail())
                .last("LIMIT 1"));
        if (user == null) {
            throw new BusinessException("用户不存在");
        }
        if (user.getStatus() != null && user.getStatus() != 1) {
            throw new BusinessException("当前账号已被禁用");
        }
        user.setLastLogin(LocalDateTime.now());
        userMapper.updateById(user);
        loginSessions.remove(request.getEmail());
        return LoginResponse.builder()
                .token(jwtService.generateToken(user.getId(), user.getUsername(), user.getRole()))
                .user(toResponse(user))
                .build();
    }

    private void ensureEmailNotRegistered(String email) {
        long exists = userMapper.selectCount(new LambdaQueryWrapper<User>()
                .eq(User::getEmail, email));
        if (exists > 0) {
            throw new BusinessException("该邮箱已被注册");
        }
    }

    private AuthUserResponse toResponse(User user) {
        return AuthUserResponse.builder()
                .id(user.getId())
                .username(user.getUsername())
                .email(user.getEmail())
                .avatar(user.getAvatar())
                .bio(user.getBio())
                .role(user.getRole())
                .build();
    }

    private String generateCode() {
        return String.format("%06d", SECURE_RANDOM.nextInt(1_000_000));
    }

    private VerificationSession getValidRegisterSession(String email) {
        VerificationSession session = registerSessions.get(email);
        if (session == null || session.expireAt().isBefore(LocalDateTime.now())) {
            registerSessions.remove(email);
            throw new BusinessException("注册验证码已过期，请重新获取");
        }
        return session;
    }

    private ResetSession getValidResetSession(String email) {
        ResetSession session = resetSessions.get(email);
        if (session == null || session.expireAt().isBefore(LocalDateTime.now())) {
            resetSessions.remove(email);
            throw new BusinessException("验证码已过期，请重新获取");
        }
        return session;
    }

    private VerificationSession getValidLoginSession(String email) {
        VerificationSession session = loginSessions.get(email);
        if (session == null || session.expireAt().isBefore(LocalDateTime.now())) {
            loginSessions.remove(email);
            throw new BusinessException("登录验证码已过期，请重新获取");
        }
        return session;
    }

    private record ResetSession(String code, boolean verified, LocalDateTime expireAt) {
    }

    private record VerificationSession(String code, boolean verified, LocalDateTime expireAt) {
    }
}
