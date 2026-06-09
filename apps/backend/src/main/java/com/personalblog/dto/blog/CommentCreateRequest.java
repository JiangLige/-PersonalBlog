package com.personalblog.dto.blog;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class CommentCreateRequest {
    private Integer postId;
    @NotBlank(message = "请输入评论内容")
    private String content;
    private Integer parentId;
    private String authorName;
    @Email(message = "邮箱格式不正确")
    private String authorEmail;
    private String authorWebsite;
}
