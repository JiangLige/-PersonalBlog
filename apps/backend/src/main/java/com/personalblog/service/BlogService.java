package com.personalblog.service;

import com.personalblog.common.PageResult;
import com.personalblog.dto.blog.BlogOverviewResponse;
import com.personalblog.dto.blog.CommentCreateRequest;
import com.personalblog.dto.blog.CommentResponse;
import com.personalblog.dto.blog.PostDetailResponse;
import com.personalblog.dto.blog.PostQuery;
import com.personalblog.dto.blog.PostSummaryResponse;
import com.personalblog.entity.Page;
import jakarta.servlet.http.HttpServletRequest;

import java.util.List;

public interface BlogService {
    BlogOverviewResponse getOverview();

    PageResult<PostSummaryResponse> listPublishedPosts(PostQuery query);

    PostDetailResponse getPublishedPostBySlug(String slug);

    List<CommentResponse> listApprovedComments(Integer postId);

    void createComment(CommentCreateRequest request, HttpServletRequest servletRequest);

    Page getPublishedPage(String slug);

    void recordVisit(String pageUrl, HttpServletRequest request);
}
