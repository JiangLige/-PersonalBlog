package com.personalblog.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@TableName("comments")
public class Comment {
    @TableId(type = IdType.AUTO)
    private Integer id;
    private Integer postId;
    private Integer userId;
    private String authorName;
    private String authorEmail;
    private String authorWebsite;
    private String content;
    private Integer parentId;
    private String status;
    private String ipAddress;
    private String userAgent;
    private LocalDateTime createdAt;
}
