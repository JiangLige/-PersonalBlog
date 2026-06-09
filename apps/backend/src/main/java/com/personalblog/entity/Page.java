package com.personalblog.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@TableName("pages")
public class Page {
    @TableId(type = IdType.AUTO)
    private Integer id;
    private String title;
    private String slug;
    private String content;
    private String status;
    private String template;
    private Integer sortOrder;
    private Integer createdBy;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
