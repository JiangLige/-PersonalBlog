package com.personalblog.dto.blog;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class CategoryRequest {
    @NotBlank(message = "分类名称不能为空")
    private String name;
    @NotBlank(message = "分类别名不能为空")
    private String slug;
    private String description;
    private Integer parentId;
    private Integer sortOrder = 0;
}
