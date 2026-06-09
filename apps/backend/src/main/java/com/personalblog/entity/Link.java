package com.personalblog.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@TableName("links")
public class Link {
    @TableId(type = IdType.AUTO)
    private Integer id;
    private String name;
    private String url;
    private String logo;
    private String description;
    private Integer sortOrder;
    private String target;
    private Integer status;
    private LocalDateTime createdAt;
}
