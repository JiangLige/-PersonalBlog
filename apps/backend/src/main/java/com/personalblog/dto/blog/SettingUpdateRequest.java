package com.personalblog.dto.blog;

import lombok.Data;

import java.util.Map;

@Data
public class SettingUpdateRequest {
    private Map<String, String> settings;
}
