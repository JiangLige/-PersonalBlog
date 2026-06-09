package com.personalblog.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.personalblog.config.AdminProperties;
import com.personalblog.entity.User;
import com.personalblog.mapper.UserMapper;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
public class DataInitializer implements ApplicationRunner {

    private final UserMapper userMapper;
    private final PasswordEncoder passwordEncoder;
    private final AdminProperties adminProperties;

    public DataInitializer(UserMapper userMapper, PasswordEncoder passwordEncoder, AdminProperties adminProperties) {
        this.userMapper = userMapper;
        this.passwordEncoder = passwordEncoder;
        this.adminProperties = adminProperties;
    }

    @Override
    public void run(org.springframework.boot.ApplicationArguments args) {
        User admin = userMapper.selectOne(new LambdaQueryWrapper<User>().eq(User::getUsername, adminProperties.getUsername()).last("LIMIT 1"));
        if (admin == null) {
            User user = new User();
            user.setUsername(adminProperties.getUsername());
            user.setEmail(adminProperties.getEmail());
            user.setPassword(passwordEncoder.encode(adminProperties.getPassword()));
            user.setRole("admin");
            user.setStatus(1);
            userMapper.insert(user);
            return;
        }

        if (admin.getPassword() == null || admin.getPassword().contains("YOUR_ENCRYPTED_PASSWORD_HERE")) {
            admin.setPassword(passwordEncoder.encode(adminProperties.getPassword()));
            admin.setRole("admin");
            admin.setStatus(1);
            userMapper.updateById(admin);
        }
    }
}
