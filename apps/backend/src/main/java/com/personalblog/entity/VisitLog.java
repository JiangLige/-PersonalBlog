package com.personalblog.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@TableName("visit_logs")
public class VisitLog {
    @TableId(type = IdType.AUTO)
    private Long id;
    private String pageUrl;
    private String referer;
    private String ipAddress;
    private String userAgent;
    private LocalDateTime visitTime;
}
