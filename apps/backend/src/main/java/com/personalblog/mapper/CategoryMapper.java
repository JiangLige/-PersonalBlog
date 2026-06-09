package com.personalblog.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.personalblog.dto.blog.PostRelationView;
import com.personalblog.entity.Category;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;

@Mapper
public interface CategoryMapper extends BaseMapper<Category> {

    @Select("""
            <script>
            SELECT pc.post_id AS postId, c.id, c.name, c.slug
            FROM post_categories pc
            JOIN categories c ON c.id = pc.category_id
            WHERE pc.post_id IN
            <foreach collection="postIds" item="postId" open="(" separator="," close=")">
                #{postId}
            </foreach>
            ORDER BY c.sort_order ASC, c.id ASC
            </script>
            """)
    List<PostRelationView> findByPostIds(@Param("postIds") List<Integer> postIds);
}
