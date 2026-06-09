package com.personalblog.dto.blog;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class PageRequest {
    @NotBlank(message = "页面标题不能为空")
    private String title;
    @NotBlank(message = "页面别名不能为空")
    private String slug;
    @NotBlank(message = "页面内容不能为空")
    private String content;
    private String status = "draft";
    private String template = "default";
    private Integer sortOrder = 0;
}
