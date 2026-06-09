package com.personalblog.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

@Data
@TableName("post_categories")
public class PostCategory {
    private Integer postId;
    private Integer categoryId;
}
