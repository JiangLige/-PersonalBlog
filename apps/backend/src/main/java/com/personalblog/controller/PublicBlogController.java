package com.personalblog.controller;

import com.personalblog.common.ApiResponse;
import com.personalblog.common.PageResult;
import com.personalblog.dto.blog.BlogOverviewResponse;
import com.personalblog.dto.blog.CommentCreateRequest;
import com.personalblog.dto.blog.CommentResponse;
import com.personalblog.dto.blog.PostDetailResponse;
import com.personalblog.dto.blog.PostQuery;
import com.personalblog.dto.blog.PostSummaryResponse;
import com.personalblog.entity.Page;
import com.personalblog.service.BlogService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/public")
public class PublicBlogController {

    private final BlogService blogService;

    public PublicBlogController(@Qualifier("blogServiceImpl") BlogService blogService) {
        this.blogService = blogService;
    }

    @GetMapping("/overview")
    public ApiResponse<BlogOverviewResponse> overview() {
        return ApiResponse.success(blogService.getOverview());
    }

    @GetMapping("/posts")
    public ApiResponse<PageResult<PostSummaryResponse>> posts(PostQuery query) {
        return ApiResponse.success(blogService.listPublishedPosts(query));
    }

    @GetMapping("/posts/{slug}")
    public ApiResponse<PostDetailResponse> postDetail(@PathVariable String slug) {
        return ApiResponse.success(blogService.getPublishedPostBySlug(slug));
    }

    @GetMapping("/comments")
    public ApiResponse<List<CommentResponse>> comments(@RequestParam Integer postId) {
        return ApiResponse.success(blogService.listApprovedComments(postId));
    }

    @PostMapping("/comments")
    public ApiResponse<Void> createComment(@Valid @RequestBody CommentCreateRequest request, HttpServletRequest servletRequest) {
        blogService.createComment(request, servletRequest);
        return ApiResponse.success("评论已提交", null);
    }

    @GetMapping("/pages/{slug}")
    public ApiResponse<Page> page(@PathVariable String slug) {
        return ApiResponse.success(blogService.getPublishedPage(slug));
    }

    @PostMapping("/visit")
    public ApiResponse<Void> visit(@RequestBody Map<String, String> payload, HttpServletRequest request) {
        blogService.recordVisit(payload.getOrDefault("pageUrl", "/"), request);
        return ApiResponse.success("ok", null);
    }
}
