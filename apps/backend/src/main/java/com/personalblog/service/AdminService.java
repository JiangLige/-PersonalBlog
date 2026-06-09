package com.personalblog.service;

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

import java.util.List;
import java.util.Map;

public interface AdminService {
    DashboardResponse getDashboard(Integer userId);

    PageResult<PostSummaryResponse> listPosts(PostQuery query, Integer userId);

    PostDetailResponse getPost(Integer id, Integer userId);

    PostDetailResponse createPost(Integer userId, PostEditorRequest request);

    PostDetailResponse updatePost(Integer id, Integer userId, PostEditorRequest request);

    void deletePost(Integer id, Integer userId);

    List<Category> listCategories();

    Category saveCategory(Integer id, CategoryRequest request);

    void deleteCategory(Integer id);

    List<Tag> listTags();

    Tag saveTag(Integer id, TagRequest request);

    void deleteTag(Integer id);

    PageResult<CommentResponse> listComments(long page, long pageSize, String status);

    void updateCommentStatus(Integer id, String status);

    void deleteComment(Integer id);

    List<Link> listLinks();

    Link saveLink(Integer id, LinkRequest request);

    void deleteLink(Integer id);

    List<Page> listPages();

    Page savePage(Integer id, Integer userId, PageRequest request);

    void deletePage(Integer id, Integer userId);

    Map<String, String> getSettings();

    List<Setting> updateSettings(SettingUpdateRequest request);
}
