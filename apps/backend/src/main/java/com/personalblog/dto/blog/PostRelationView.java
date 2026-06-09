package com.personalblog.dto.blog;

import lombok.Data;

@Data
public class PostRelationView {
    private Integer postId;
    private Integer id;
    private String name;
    private String slug;
}
