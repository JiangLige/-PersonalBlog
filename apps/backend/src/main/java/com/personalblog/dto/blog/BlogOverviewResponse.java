package com.personalblog.dto.blog;

import com.personalblog.entity.Link;
import com.personalblog.entity.Page;
import lombok.Builder;
import lombok.Data;

import java.util.List;
import java.util.Map;

@Data
@Builder
public class BlogOverviewResponse {
    private Map<String, String> settings;
    private List<PostSummaryResponse> latestPosts;
    private List<PostSummaryResponse> hotPosts;
    private List<SimpleOption> categories;
    private List<SimpleOption> tags;
    private List<Link> links;
    private List<Page> pages;
}
