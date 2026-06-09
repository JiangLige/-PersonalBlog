package com.personalblog.dto.blog;

import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
public class PostDetailResponse {
    private Integer id;
    private String title;
    private String slug;
    private String excerpt;
    private String content;
    private String featuredImage;
    private String status;
    private Integer viewCount;
    private Integer likeCount;
    private Integer commentCount;
    private Integer isTop;
    private Integer allowComment;
    private LocalDateTime publishedAt;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private String authorName;
    private List<SimpleOption> categories;
    private List<SimpleOption> tags;
}
