package com.personalblog.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.personalblog.common.BusinessException;
import com.personalblog.common.PageResult;
import com.personalblog.dto.blog.BlogOverviewResponse;
import com.personalblog.dto.blog.CommentCreateRequest;
import com.personalblog.dto.blog.CommentResponse;
import com.personalblog.dto.blog.PostDetailResponse;
import com.personalblog.dto.blog.PostQuery;
import com.personalblog.dto.blog.PostRelationView;
import com.personalblog.dto.blog.PostSummaryResponse;
import com.personalblog.dto.blog.SimpleOption;
import com.personalblog.entity.Comment;
import com.personalblog.entity.Link;
import com.personalblog.entity.Post;
import com.personalblog.entity.Setting;
import com.personalblog.entity.Tag;
import com.personalblog.entity.VisitLog;
import com.personalblog.mapper.CategoryMapper;
import com.personalblog.mapper.CommentMapper;
import com.personalblog.mapper.LinkMapper;
import com.personalblog.mapper.PageMapper;
import com.personalblog.mapper.PostMapper;
import com.personalblog.mapper.SettingMapper;
import com.personalblog.mapper.TagMapper;
import com.personalblog.mapper.UserMapper;
import com.personalblog.mapper.VisitLogMapper;
import com.personalblog.service.BlogService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

@Service
public class BlogServiceImpl implements BlogService {

    private final PostMapper postMapper;
    private final CategoryMapper categoryMapper;
    private final TagMapper tagMapper;
    private final CommentMapper commentMapper;
    private final SettingMapper settingMapper;
    private final LinkMapper linkMapper;
    private final PageMapper pageMapper;
    private final UserMapper userMapper;
    private final VisitLogMapper visitLogMapper;

    public BlogServiceImpl(PostMapper postMapper,
                           CategoryMapper categoryMapper,
                           TagMapper tagMapper,
                           CommentMapper commentMapper,
                           SettingMapper settingMapper,
                           LinkMapper linkMapper,
                           PageMapper pageMapper,
                           UserMapper userMapper,
                           VisitLogMapper visitLogMapper) {
        this.postMapper = postMapper;
        this.categoryMapper = categoryMapper;
        this.tagMapper = tagMapper;
        this.commentMapper = commentMapper;
        this.settingMapper = settingMapper;
        this.linkMapper = linkMapper;
        this.pageMapper = pageMapper;
        this.userMapper = userMapper;
        this.visitLogMapper = visitLogMapper;
    }

    @Override
    public BlogOverviewResponse getOverview() {
        List<Post> latestPosts = postMapper.selectList(new LambdaQueryWrapper<Post>()
                .eq(Post::getStatus, "published")
                .orderByDesc(Post::getIsTop)
                .orderByDesc(Post::getPublishedAt)
                .last("LIMIT 6"));
        List<Post> hotPosts = postMapper.selectList(new LambdaQueryWrapper<Post>()
                .eq(Post::getStatus, "published")
                .orderByDesc(Post::getViewCount)
                .orderByDesc(Post::getLikeCount)
                .last("LIMIT 5"));

        return BlogOverviewResponse.builder()
                .settings(loadSettings())
                .latestPosts(toPostSummaries(latestPosts))
                .hotPosts(toPostSummaries(hotPosts))
                .categories(categoryMapper.selectList(new LambdaQueryWrapper<com.personalblog.entity.Category>()
                        .orderByAsc(com.personalblog.entity.Category::getSortOrder)
                        .orderByAsc(com.personalblog.entity.Category::getId))
                        .stream()
                        .map(item -> new SimpleOption(item.getId(), item.getName(), item.getSlug()))
                        .toList())
                .tags(tagMapper.selectList(new LambdaQueryWrapper<Tag>().orderByAsc(Tag::getId))
                        .stream()
                        .map(item -> new SimpleOption(item.getId(), item.getName(), item.getSlug()))
                        .toList())
                .links(linkMapper.selectList(new LambdaQueryWrapper<Link>()
                        .eq(Link::getStatus, 1)
                        .orderByAsc(Link::getSortOrder)
                        .orderByAsc(Link::getId))
                )
                .pages(pageMapper.selectList(new LambdaQueryWrapper<com.personalblog.entity.Page>()
                        .eq(com.personalblog.entity.Page::getStatus, "published")
                        .orderByAsc(com.personalblog.entity.Page::getSortOrder)
                        .orderByAsc(com.personalblog.entity.Page::getId)))
                .build();
    }

    @Override
    public PageResult<PostSummaryResponse> listPublishedPosts(PostQuery query) {
        LambdaQueryWrapper<Post> wrapper = buildPostQuery(query, false);
        Page<Post> page = postMapper.selectPage(Page.of(query.getPage(), query.getPageSize()), wrapper);
        return new PageResult<>(page.getTotal(), page.getCurrent(), page.getSize(), toPostSummaries(page.getRecords()));
    }

    @Override
    public PostDetailResponse getPublishedPostBySlug(String slug) {
        Post post = postMapper.selectOne(new LambdaQueryWrapper<Post>()
                .eq(Post::getSlug, slug)
                .eq(Post::getStatus, "published")
                .last("LIMIT 1"));
        if (post == null) {
            throw new BusinessException("文章不存在");
        }
        post.setViewCount(Objects.requireNonNullElse(post.getViewCount(), 0) + 1);
        postMapper.updateById(post);
        return toPostDetail(post);
    }

    @Override
    public List<CommentResponse> listApprovedComments(Integer postId) {
        return commentMapper.selectList(new LambdaQueryWrapper<Comment>()
                        .eq(Comment::getPostId, postId)
                        .eq(Comment::getStatus, "approved")
                        .orderByAsc(Comment::getCreatedAt))
                .stream()
                .map(this::toCommentResponse)
                .toList();
    }

    @Override
    public void createComment(CommentCreateRequest request, HttpServletRequest servletRequest) {
        if (request.getPostId() == null) {
            throw new BusinessException("文章 ID 不能为空");
        }
        Post post = postMapper.selectById(request.getPostId());
        if (post == null || !"published".equals(post.getStatus())) {
            throw new BusinessException("评论的文章不存在");
        }
        if (Objects.equals(post.getAllowComment(), 0)) {
            throw new BusinessException("该文章暂不允许评论");
        }

        Comment comment = new Comment();
        comment.setPostId(request.getPostId());
        comment.setParentId(request.getParentId());
        comment.setAuthorName(StringUtils.hasText(request.getAuthorName()) ? request.getAuthorName() : "访客");
        comment.setAuthorEmail(request.getAuthorEmail());
        comment.setAuthorWebsite(request.getAuthorWebsite());
        comment.setContent(request.getContent());
        comment.setStatus("approved");
        comment.setIpAddress(servletRequest.getRemoteAddr());
        comment.setUserAgent(servletRequest.getHeader("User-Agent"));
        commentMapper.insert(comment);
    }

    @Override
    public com.personalblog.entity.Page getPublishedPage(String slug) {
        com.personalblog.entity.Page page = pageMapper.selectOne(new LambdaQueryWrapper<com.personalblog.entity.Page>()
                .eq(com.personalblog.entity.Page::getSlug, slug)
                .eq(com.personalblog.entity.Page::getStatus, "published")
                .last("LIMIT 1"));
        if (page == null) {
            throw new BusinessException("页面不存在");
        }
        return page;
    }

    @Override
    public void recordVisit(String pageUrl, HttpServletRequest request) {
        VisitLog log = new VisitLog();
        log.setPageUrl(pageUrl);
        log.setReferer(request.getHeader("Referer"));
        log.setIpAddress(request.getRemoteAddr());
        log.setUserAgent(request.getHeader("User-Agent"));
        visitLogMapper.insert(log);
    }

    private LambdaQueryWrapper<Post> buildPostQuery(PostQuery query, boolean includeAllStatus) {
        LambdaQueryWrapper<Post> wrapper = new LambdaQueryWrapper<Post>()
                .orderByDesc(Post::getIsTop)
                .orderByDesc(Post::getPublishedAt)
                .orderByDesc(Post::getCreatedAt);
        if (!includeAllStatus) {
            wrapper.eq(Post::getStatus, "published");
        } else if (StringUtils.hasText(query.getStatus())) {
            wrapper.eq(Post::getStatus, query.getStatus());
        }
        if (StringUtils.hasText(query.getKeyword())) {
            wrapper.and(w -> w.like(Post::getTitle, query.getKeyword()).or().like(Post::getExcerpt, query.getKeyword()));
        }
        if (query.getCategoryId() != null) {
            wrapper.inSql(Post::getId, "SELECT post_id FROM post_categories WHERE category_id = " + query.getCategoryId());
        }
        if (query.getTagId() != null) {
            wrapper.inSql(Post::getId, "SELECT post_id FROM post_tags WHERE tag_id = " + query.getTagId());
        }
        return wrapper;
    }

    protected List<PostSummaryResponse> toPostSummaries(List<Post> posts) {
        if (posts == null || posts.isEmpty()) {
            return Collections.emptyList();
        }
        Map<Integer, List<SimpleOption>> categoryMap = mapOptions(categoryMapper.findByPostIds(posts.stream().map(Post::getId).toList()));
        Map<Integer, List<SimpleOption>> tagMap = mapOptions(tagMapper.findByPostIds(posts.stream().map(Post::getId).toList()));

        return posts.stream().map(post -> PostSummaryResponse.builder()
                        .id(post.getId())
                        .title(post.getTitle())
                        .slug(post.getSlug())
                        .excerpt(post.getExcerpt())
                        .featuredImage(post.getFeaturedImage())
                        .status(post.getStatus())
                        .viewCount(Objects.requireNonNullElse(post.getViewCount(), 0))
                        .likeCount(Objects.requireNonNullElse(post.getLikeCount(), 0))
                        .commentCount(Objects.requireNonNullElse(post.getCommentCount(), 0))
                        .isTop(Objects.requireNonNullElse(post.getIsTop(), 0))
                        .publishedAt(post.getPublishedAt())
                        .createdAt(post.getCreatedAt())
                        .authorName(resolveAuthorName(post.getCreatedBy()))
                        .categories(categoryMap.getOrDefault(post.getId(), List.of()))
                        .tags(tagMap.getOrDefault(post.getId(), List.of()))
                        .build())
                .toList();
    }

    protected PostDetailResponse toPostDetail(Post post) {
        Map<Integer, List<SimpleOption>> categoryMap = mapOptions(categoryMapper.findByPostIds(List.of(post.getId())));
        Map<Integer, List<SimpleOption>> tagMap = mapOptions(tagMapper.findByPostIds(List.of(post.getId())));
        return PostDetailResponse.builder()
                .id(post.getId())
                .title(post.getTitle())
                .slug(post.getSlug())
                .excerpt(post.getExcerpt())
                .content(post.getContent())
                .featuredImage(post.getFeaturedImage())
                .status(post.getStatus())
                .viewCount(Objects.requireNonNullElse(post.getViewCount(), 0))
                .likeCount(Objects.requireNonNullElse(post.getLikeCount(), 0))
                .commentCount(Objects.requireNonNullElse(post.getCommentCount(), 0))
                .isTop(Objects.requireNonNullElse(post.getIsTop(), 0))
                .allowComment(Objects.requireNonNullElse(post.getAllowComment(), 1))
                .publishedAt(post.getPublishedAt())
                .createdAt(post.getCreatedAt())
                .updatedAt(post.getUpdatedAt())
                .authorName(resolveAuthorName(post.getCreatedBy()))
                .categories(categoryMap.getOrDefault(post.getId(), List.of()))
                .tags(tagMap.getOrDefault(post.getId(), List.of()))
                .build();
    }

    protected Map<String, String> loadSettings() {
        Map<String, String> settings = new LinkedHashMap<>();
        for (Setting item : settingMapper.selectList(new LambdaQueryWrapper<Setting>().orderByAsc(Setting::getId))) {
            settings.put(item.getSettingKey(), item.getSettingValue());
        }
        return settings;
    }

    protected CommentResponse toCommentResponse(Comment item) {
        return CommentResponse.builder()
                .id(item.getId())
                .postId(item.getPostId())
                .parentId(item.getParentId())
                .authorName(item.getAuthorName())
                .authorWebsite(item.getAuthorWebsite())
                .content(item.getContent())
                .status(item.getStatus())
                .createdAt(item.getCreatedAt())
                .build();
    }

    private Map<Integer, List<SimpleOption>> mapOptions(List<PostRelationView> relations) {
        Map<Integer, List<SimpleOption>> result = new LinkedHashMap<>();
        for (PostRelationView relation : relations) {
            result.computeIfAbsent(relation.getPostId(), key -> new ArrayList<>())
                    .add(new SimpleOption(relation.getId(), relation.getName(), relation.getSlug()));
        }
        return result;
    }

    private String resolveAuthorName(Integer createdBy) {
        if (createdBy == null) {
            return "未知作者";
        }
        com.personalblog.entity.User user = userMapper.selectById(createdBy);
        return user == null ? "未知作者" : user.getUsername();
    }
}
