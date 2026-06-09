package com.personalblog.dto.blog;

import lombok.Builder;
import lombok.Data;

import java.util.List;
import java.util.Map;

@Data
@Builder
public class DashboardResponse {
    private long postCount;
    private long publishedPostCount;
    private long commentCount;
    private long pendingCommentCount;
    private long categoryCount;
    private long tagCount;
    private long visitCount;
    private List<PostSummaryResponse> latestPosts;
    private List<CommentResponse> latestComments;
    private Map<String, String> settings;
}
