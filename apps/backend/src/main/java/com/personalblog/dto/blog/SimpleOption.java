package com.personalblog.dto.blog;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class SimpleOption {
    private Integer id;
    private String name;
    private String slug;
}
