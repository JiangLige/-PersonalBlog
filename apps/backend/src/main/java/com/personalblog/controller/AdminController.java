package com.personalblog.controller;

import com.personalblog.common.ApiResponse;
import com.personalblog.common.PageResult;
import com.personalblog.dto.blog.CategoryRequest;
import com.personalblog.dto.blog.CommentResponse;
import com.personalblog.dto.blog.DashboardResponse;
import com.personalblog.dto.blog.LinkRequest;
import com.personalblog.dto.blog.PageRequest;
import com.personalblog.dto.blog.PostDetailResponse;
import com.personalblog.dto.blog.PostEditorRequest;
import com.personalblog.dto.blog.PostQuery;
import com.personalblog.dto.blog.PostSummaryResponse;
import com.personalblog.dto.blog.SettingUpdateRequest;
import com.personalblog.dto.blog.TagRequest;
import com.personalblog.entity.Category;
import com.personalblog.entity.Link;
import com.personalblog.entity.Page;
import com.personalblog.entity.Setting;
import com.personalblog.entity.Tag;
import com.personalblog.security.AuthContext;
import com.personalblog.service.AdminService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final AdminService adminService;

    public AdminController(AdminService adminService) {
        this.adminService = adminService;
    }

    @GetMapping("/status")
    public ApiResponse<Map<String, Object>> status() {
        return ApiResponse.success(Map.of(
                "authenticated", true,
                "isAdmin", true,
                "role", AuthContext.get().getRole()
        ));
    }

    @GetMapping("/dashboard")
    public ApiResponse<DashboardResponse> dashboard() {
        return ApiResponse.success(adminService.getDashboard(AuthContext.get().getId()));
    }

    @GetMapping("/posts")
    public ApiResponse<PageResult<PostSummaryResponse>> posts(PostQuery query) {
        return ApiResponse.success(adminService.listPosts(query, AuthContext.get().getId()));
    }

    @GetMapping("/posts/{id}")
    public ApiResponse<PostDetailResponse> post(@PathVariable Integer id) {
        return ApiResponse.success(adminService.getPost(id, AuthContext.get().getId()));
    }

    @PostMapping("/posts")
    public ApiResponse<PostDetailResponse> createPost(@Valid @RequestBody PostEditorRequest request) {
        return ApiResponse.success("创建成功", adminService.createPost(AuthContext.get().getId(), request));
    }

    @PutMapping("/posts/{id}")
    public ApiResponse<PostDetailResponse> updatePost(@PathVariable Integer id, @Valid @RequestBody PostEditorRequest request) {
        return ApiResponse.success("更新成功", adminService.updatePost(id, AuthContext.get().getId(), request));
    }

    @DeleteMapping("/posts/{id}")
    public ApiResponse<Void> deletePost(@PathVariable Integer id) {
        adminService.deletePost(id, AuthContext.get().getId());
        return ApiResponse.success("删除成功", null);
    }

    @GetMapping("/categories")
    public ApiResponse<List<Category>> categories() {
        return ApiResponse.success(adminService.listCategories());
    }

    @PostMapping("/categories")
    public ApiResponse<Category> createCategory(@Valid @RequestBody CategoryRequest request) {
        return ApiResponse.success("创建成功", adminService.saveCategory(null, request));
    }

    @PutMapping("/categories/{id}")
    public ApiResponse<Category> updateCategory(@PathVariable Integer id, @Valid @RequestBody CategoryRequest request) {
        return ApiResponse.success("更新成功", adminService.saveCategory(id, request));
    }

    @DeleteMapping("/categories/{id}")
    public ApiResponse<Void> deleteCategory(@PathVariable Integer id) {
        adminService.deleteCategory(id);
        return ApiResponse.success("删除成功", null);
    }

    @GetMapping("/tags")
    public ApiResponse<List<Tag>> tags() {
        return ApiResponse.success(adminService.listTags());
    }

    @PostMapping("/tags")
    public ApiResponse<Tag> createTag(@Valid @RequestBody TagRequest request) {
        return ApiResponse.success("创建成功", adminService.saveTag(null, request));
    }

    @PutMapping("/tags/{id}")
    public ApiResponse<Tag> updateTag(@PathVariable Integer id, @Valid @RequestBody TagRequest request) {
        return ApiResponse.success("更新成功", adminService.saveTag(id, request));
    }

    @DeleteMapping("/tags/{id}")
    public ApiResponse<Void> deleteTag(@PathVariable Integer id) {
        adminService.deleteTag(id);
        return ApiResponse.success("删除成功", null);
    }

    @GetMapping("/comments")
    public ApiResponse<PageResult<CommentResponse>> comments(@RequestParam(defaultValue = "1") long page,
                                                             @RequestParam(defaultValue = "10") long pageSize,
                                                             @RequestParam(required = false) String status) {
        return ApiResponse.success(adminService.listComments(page, pageSize, status));
    }

    @PutMapping("/comments/{id}/status")
    public ApiResponse<Void> updateCommentStatus(@PathVariable Integer id, @RequestBody Map<String, String> payload) {
        adminService.updateCommentStatus(id, payload.get("status"));
        return ApiResponse.success("更新成功", null);
    }

    @DeleteMapping("/comments/{id}")
    public ApiResponse<Void> deleteComment(@PathVariable Integer id) {
        adminService.deleteComment(id);
        return ApiResponse.success("删除成功", null);
    }

    @GetMapping("/links")
    public ApiResponse<List<Link>> links() {
        return ApiResponse.success(adminService.listLinks());
    }

    @PostMapping("/links")
    public ApiResponse<Link> createLink(@Valid @RequestBody LinkRequest request) {
        return ApiResponse.success("创建成功", adminService.saveLink(null, request));
    }

    @PutMapping("/links/{id}")
    public ApiResponse<Link> updateLink(@PathVariable Integer id, @Valid @RequestBody LinkRequest request) {
        return ApiResponse.success("更新成功", adminService.saveLink(id, request));
    }

    @DeleteMapping("/links/{id}")
    public ApiResponse<Void> deleteLink(@PathVariable Integer id) {
        adminService.deleteLink(id);
        return ApiResponse.success("删除成功", null);
    }

    @GetMapping("/pages")
    public ApiResponse<List<Page>> pages() {
        return ApiResponse.success(adminService.listPages());
    }

    @PostMapping("/pages")
    public ApiResponse<Page> createPage(@Valid @RequestBody PageRequest request) {
        return ApiResponse.success("创建成功", adminService.savePage(null, AuthContext.get().getId(), request));
    }

    @PutMapping("/pages/{id}")
    public ApiResponse<Page> updatePage(@PathVariable Integer id, @Valid @RequestBody PageRequest request) {
        return ApiResponse.success("更新成功", adminService.savePage(id, AuthContext.get().getId(), request));
    }

    @DeleteMapping("/pages/{id}")
    public ApiResponse<Void> deletePage(@PathVariable Integer id) {
        adminService.deletePage(id, AuthContext.get().getId());
        return ApiResponse.success("删除成功", null);
    }

    @GetMapping("/settings")
    public ApiResponse<Map<String, String>> settings() {
        return ApiResponse.success(adminService.getSettings());
    }

    @PutMapping("/settings")
    public ApiResponse<List<Setting>> updateSettings(@RequestBody SettingUpdateRequest request) {
        return ApiResponse.success("更新成功", adminService.updateSettings(request));
    }
}
