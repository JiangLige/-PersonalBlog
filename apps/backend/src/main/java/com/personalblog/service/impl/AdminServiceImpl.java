package com.personalblog.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.personalblog.common.BusinessException;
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
import com.personalblog.entity.Comment;
import com.personalblog.entity.Link;
import com.personalblog.entity.Post;
import com.personalblog.entity.PostCategory;
import com.personalblog.entity.PostTag;
import com.personalblog.entity.Setting;
import com.personalblog.entity.Tag;
import com.personalblog.mapper.CategoryMapper;
import com.personalblog.mapper.CommentMapper;
import com.personalblog.mapper.LinkMapper;
import com.personalblog.mapper.PageMapper;
import com.personalblog.mapper.PostCategoryMapper;
import com.personalblog.mapper.PostMapper;
import com.personalblog.mapper.PostTagMapper;
import com.personalblog.mapper.SettingMapper;
import com.personalblog.mapper.TagMapper;
import com.personalblog.mapper.VisitLogMapper;
import com.personalblog.service.AdminService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@Service
public class AdminServiceImpl extends BlogServiceImpl implements AdminService {

    private final PostMapper postMapper;
    private final CategoryMapper categoryMapper;
    private final TagMapper tagMapper;
    private final CommentMapper commentMapper;
    private final LinkMapper linkMapper;
    private final PageMapper pageMapper;
    private final SettingMapper settingMapper;
    private final VisitLogMapper visitLogMapper;
    private final PostCategoryMapper postCategoryMapper;
    private final PostTagMapper postTagMapper;

    public AdminServiceImpl(PostMapper postMapper,
                            CategoryMapper categoryMapper,
                            TagMapper tagMapper,
                            CommentMapper commentMapper,
                            SettingMapper settingMapper,
                            LinkMapper linkMapper,
                            PageMapper pageMapper,
                            com.personalblog.mapper.UserMapper userMapper,
                            VisitLogMapper visitLogMapper,
                            PostCategoryMapper postCategoryMapper,
                            PostTagMapper postTagMapper) {
        super(postMapper, categoryMapper, tagMapper, commentMapper, settingMapper, linkMapper, pageMapper, userMapper, visitLogMapper);
        this.postMapper = postMapper;
        this.categoryMapper = categoryMapper;
        this.tagMapper = tagMapper;
        this.commentMapper = commentMapper;
        this.linkMapper = linkMapper;
        this.pageMapper = pageMapper;
        this.settingMapper = settingMapper;
        this.visitLogMapper = visitLogMapper;
        this.postCategoryMapper = postCategoryMapper;
        this.postTagMapper = postTagMapper;
    }

    @Override
    public DashboardResponse getDashboard(Integer userId) {
        return DashboardResponse.builder()
                .postCount(postMapper.selectCount(new LambdaQueryWrapper<Post>().eq(Post::getCreatedBy, userId)))
                .publishedPostCount(postMapper.selectCount(new LambdaQueryWrapper<Post>().eq(Post::getStatus, "published").eq(Post::getCreatedBy, userId)))
                .commentCount(commentMapper.selectCount(null))
                .pendingCommentCount(commentMapper.selectCount(new LambdaQueryWrapper<Comment>().eq(Comment::getStatus, "pending")))
                .categoryCount(categoryMapper.selectCount(null))
                .tagCount(tagMapper.selectCount(null))
                .visitCount(visitLogMapper.selectCount(null))
                .latestPosts(toPostSummaries(postMapper.selectList(new LambdaQueryWrapper<Post>().eq(Post::getCreatedBy, userId).orderByDesc(Post::getCreatedAt).last("LIMIT 5"))))
                .latestComments(commentMapper.selectList(new LambdaQueryWrapper<Comment>().orderByDesc(Comment::getCreatedAt).last("LIMIT 5"))
                        .stream().map(this::toCommentResponse).toList())
                .settings(loadSettings())
                .build();
    }

    @Override
    public PageResult<PostSummaryResponse> listPosts(PostQuery query, Integer userId) {
        LambdaQueryWrapper<Post> wrapper = new LambdaQueryWrapper<Post>()
                .eq(Post::getCreatedBy, userId)
                .orderByDesc(Post::getIsTop)
                .orderByDesc(Post::getCreatedAt);
        if (StringUtils.hasText(query.getStatus())) {
            wrapper.eq(Post::getStatus, query.getStatus());
        }
        if (StringUtils.hasText(query.getKeyword())) {
            wrapper.and(w -> w.like(Post::getTitle, query.getKeyword()).or().like(Post::getExcerpt, query.getKeyword()));
        }
        Page<Post> page = postMapper.selectPage(Page.of(query.getPage(), query.getPageSize()), wrapper);
        return new PageResult<>(page.getTotal(), page.getCurrent(), page.getSize(), toPostSummaries(page.getRecords()));
    }

    @Override
    public PostDetailResponse getPost(Integer id, Integer userId) {
        Post post = postMapper.selectById(id);
        if (post == null) {
            throw new BusinessException("文章不存在");
        }
        if (!post.getCreatedBy().equals(userId)) {
            throw new BusinessException("无权访问他人文章");
        }
        return toPostDetail(post);
    }

    @Override
    @Transactional
    public PostDetailResponse createPost(Integer userId, PostEditorRequest request) {
        Post post = buildPost(null, userId, request);
        postMapper.insert(post);
        saveRelations(post.getId(), request.getCategoryIds(), request.getTagIds());
        return getPost(post.getId(), userId);
    }

    @Override
    @Transactional
    public PostDetailResponse updatePost(Integer id, Integer userId, PostEditorRequest request) {
        Post existing = postMapper.selectById(id);
        if (existing == null) {
            throw new BusinessException("文章不存在");
        }
        if (!existing.getCreatedBy().equals(userId)) {
            throw new BusinessException("无权修改他人文章");
        }
        Post post = buildPost(existing, userId, request);
        post.setId(id);
        postMapper.updateById(post);
        postCategoryMapper.delete(new LambdaQueryWrapper<PostCategory>().eq(PostCategory::getPostId, id));
        postTagMapper.delete(new LambdaQueryWrapper<PostTag>().eq(PostTag::getPostId, id));
        saveRelations(id, request.getCategoryIds(), request.getTagIds());
        return getPost(id, userId);
    }

    @Override
    public void deletePost(Integer id, Integer userId) {
        Post existing = postMapper.selectById(id);
        if (existing == null) {
            throw new BusinessException("文章不存在");
        }
        if (!existing.getCreatedBy().equals(userId)) {
            throw new BusinessException("无权删除他人文章");
        }
        postMapper.deleteById(id);
    }

    @Override
    public List<Category> listCategories() {
        return categoryMapper.selectList(new LambdaQueryWrapper<Category>().orderByAsc(Category::getSortOrder).orderByAsc(Category::getId));
    }

    @Override
    public Category saveCategory(Integer id, CategoryRequest request) {
        Category entity = id == null ? new Category() : requireCategory(id);
        entity.setName(request.getName());
        entity.setSlug(request.getSlug());
        entity.setDescription(request.getDescription());
        entity.setParentId(request.getParentId());
        entity.setSortOrder(request.getSortOrder());
        if (id == null) {
            categoryMapper.insert(entity);
        } else {
            categoryMapper.updateById(entity);
        }
        return entity;
    }

    @Override
    public void deleteCategory(Integer id) {
        categoryMapper.deleteById(id);
    }

    @Override
    public List<Tag> listTags() {
        return tagMapper.selectList(new LambdaQueryWrapper<Tag>().orderByAsc(Tag::getId));
    }

    @Override
    public Tag saveTag(Integer id, TagRequest request) {
        Tag entity = id == null ? new Tag() : requireTag(id);
        entity.setName(request.getName());
        entity.setSlug(request.getSlug());
        if (id == null) {
            tagMapper.insert(entity);
        } else {
            tagMapper.updateById(entity);
        }
        return entity;
    }

    @Override
    public void deleteTag(Integer id) {
        tagMapper.deleteById(id);
    }

    @Override
    public PageResult<CommentResponse> listComments(long page, long pageSize, String status) {
        LambdaQueryWrapper<Comment> wrapper = new LambdaQueryWrapper<Comment>().orderByDesc(Comment::getCreatedAt);
        if (StringUtils.hasText(status)) {
            wrapper.eq(Comment::getStatus, status);
        }
        Page<Comment> result = commentMapper.selectPage(Page.of(page, pageSize), wrapper);
        return new PageResult<>(result.getTotal(), result.getCurrent(), result.getSize(),
                result.getRecords().stream().map(this::toCommentResponse).toList());
    }

    @Override
    public void updateCommentStatus(Integer id, String status) {
        Comment comment = commentMapper.selectById(id);
        if (comment == null) {
            throw new BusinessException("评论不存在");
        }
        comment.setStatus(status);
        commentMapper.updateById(comment);
    }

    @Override
    public void deleteComment(Integer id) {
        commentMapper.deleteById(id);
    }

    @Override
    public List<Link> listLinks() {
        return linkMapper.selectList(new LambdaQueryWrapper<Link>().orderByAsc(Link::getSortOrder).orderByAsc(Link::getId));
    }

    @Override
    public Link saveLink(Integer id, LinkRequest request) {
        Link entity = id == null ? new Link() : requireLink(id);
        entity.setName(request.getName());
        entity.setUrl(request.getUrl());
        entity.setLogo(request.getLogo());
        entity.setDescription(request.getDescription());
        entity.setSortOrder(request.getSortOrder());
        entity.setTarget(request.getTarget());
        entity.setStatus(request.getStatus());
        if (id == null) {
            linkMapper.insert(entity);
        } else {
            linkMapper.updateById(entity);
        }
        return entity;
    }

    @Override
    public void deleteLink(Integer id) {
        linkMapper.deleteById(id);
    }

    @Override
    public List<com.personalblog.entity.Page> listPages() {
        return pageMapper.selectList(new LambdaQueryWrapper<com.personalblog.entity.Page>()
                .orderByAsc(com.personalblog.entity.Page::getSortOrder)
                .orderByDesc(com.personalblog.entity.Page::getCreatedAt));
    }

    @Override
    public com.personalblog.entity.Page savePage(Integer id, Integer userId, PageRequest request) {
        com.personalblog.entity.Page entity;
        if (id == null) {
            entity = new com.personalblog.entity.Page();
        } else {
            entity = requirePage(id);
            if (!entity.getCreatedBy().equals(userId)) {
                throw new BusinessException("无权修改他人页面");
            }
        }
        entity.setTitle(request.getTitle());
        entity.setSlug(request.getSlug());
        entity.setContent(request.getContent());
        entity.setStatus(request.getStatus());
        entity.setTemplate(request.getTemplate());
        entity.setSortOrder(request.getSortOrder());
        if (id == null) {
            entity.setCreatedBy(userId);
            pageMapper.insert(entity);
        } else {
            pageMapper.updateById(entity);
        }
        return entity;
    }

    @Override
    public void deletePage(Integer id, Integer userId) {
        com.personalblog.entity.Page existing = pageMapper.selectById(id);
        if (existing == null) {
            throw new BusinessException("页面不存在");
        }
        if (!existing.getCreatedBy().equals(userId)) {
            throw new BusinessException("无权删除他人页面");
        }
        pageMapper.deleteById(id);
    }

    @Override
    public Map<String, String> getSettings() {
        return loadSettings();
    }

    @Override
    public List<Setting> updateSettings(SettingUpdateRequest request) {
        if (request.getSettings() == null || request.getSettings().isEmpty()) {
            throw new BusinessException("没有需要更新的设置项");
        }
        request.getSettings().forEach((key, value) -> {
            Setting setting = settingMapper.selectOne(new LambdaQueryWrapper<Setting>()
                    .eq(Setting::getSettingKey, key)
                    .last("LIMIT 1"));
            if (setting == null) {
                setting = new Setting();
                setting.setSettingKey(key);
                setting.setSettingValue(value);
                setting.setType("text");
                settingMapper.insert(setting);
            } else {
                setting.setSettingValue(value);
                settingMapper.updateById(setting);
            }
        });
        return settingMapper.selectList(new LambdaQueryWrapper<Setting>().orderByAsc(Setting::getId));
    }

    private Post buildPost(Post existing, Integer userId, PostEditorRequest request) {
        Post post = existing == null ? new Post() : existing;
        post.setTitle(request.getTitle());
        post.setSlug(request.getSlug());
        post.setExcerpt(request.getExcerpt());
        post.setContent(request.getContent());
        post.setFeaturedImage(request.getFeaturedImage());
        post.setStatus(request.getStatus());
        post.setIsTop(request.getIsTop());
        post.setAllowComment(request.getAllowComment());
        post.setPublishedAt("published".equals(request.getStatus())
                ? (request.getPublishedAt() == null ? LocalDateTime.now() : request.getPublishedAt())
                : request.getPublishedAt());
        post.setCreatedBy(existing == null ? userId : existing.getCreatedBy());
        post.setViewCount(existing == null ? 0 : existing.getViewCount());
        post.setLikeCount(existing == null ? 0 : existing.getLikeCount());
        post.setCommentCount(existing == null ? 0 : existing.getCommentCount());
        return post;
    }

    private void saveRelations(Integer postId, List<Integer> categoryIds, List<Integer> tagIds) {
        for (Integer categoryId : categoryIds) {
            PostCategory relation = new PostCategory();
            relation.setPostId(postId);
            relation.setCategoryId(categoryId);
            postCategoryMapper.insert(relation);
        }
        if (tagIds != null) {
            for (Integer tagId : tagIds) {
                PostTag relation = new PostTag();
                relation.setPostId(postId);
                relation.setTagId(tagId);
                postTagMapper.insert(relation);
            }
        }
    }

    private Category requireCategory(Integer id) {
        Category entity = categoryMapper.selectById(id);
        if (entity == null) {
            throw new BusinessException("分类不存在");
        }
        return entity;
    }

    private Tag requireTag(Integer id) {
        Tag entity = tagMapper.selectById(id);
        if (entity == null) {
            throw new BusinessException("标签不存在");
        }
        return entity;
    }

    private Link requireLink(Integer id) {
        Link entity = linkMapper.selectById(id);
        if (entity == null) {
            throw new BusinessException("友链不存在");
        }
        return entity;
    }

    private com.personalblog.entity.Page requirePage(Integer id) {
        com.personalblog.entity.Page entity = pageMapper.selectById(id);
        if (entity == null) {
            throw new BusinessException("页面不存在");
        }
        return entity;
    }
}
