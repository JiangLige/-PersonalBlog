package com.personalblog.dto.blog;

import lombok.Data;

@Data
public class PostQuery {
    private long page = 1;
    private long pageSize = 10;
    private String keyword;
    private Integer categoryId;
    private Integer tagId;
    private String status;
}
