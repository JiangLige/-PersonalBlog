package com.personalblog.dto.blog;

import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@Builder
public class CommentResponse {
    private Integer id;
    private Integer postId;
    private Integer parentId;
    private String authorName;
    private String authorWebsite;
    private String content;
    private String status;
    private LocalDateTime createdAt;
}
