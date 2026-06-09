package com.personalblog.dto.blog;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import lombok.Data;

import java.time.LocalDateTime;
import java.util.List;

@Data
public class PostEditorRequest {
    @NotBlank(message = "文章标题不能为空")
    private String title;
    @NotBlank(message = "文章别名不能为空")
    private String slug;
    private String excerpt;
    @NotBlank(message = "文章内容不能为空")
    private String content;
    private String featuredImage;
    @NotBlank(message = "文章状态不能为空")
    private String status;
    private Integer isTop = 0;
    private Integer allowComment = 1;
    private LocalDateTime publishedAt;
    private List<Integer> categoryIds;
    private List<Integer> tagIds;
}
