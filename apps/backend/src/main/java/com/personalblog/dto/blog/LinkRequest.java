package com.personalblog.dto.blog;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class LinkRequest {
    @NotBlank(message = "友链名称不能为空")
    private String name;
    @NotBlank(message = "友链地址不能为空")
    private String url;
    private String logo;
    private String description;
    private Integer sortOrder = 0;
    private String target = "_blank";
    private Integer status = 1;
}
