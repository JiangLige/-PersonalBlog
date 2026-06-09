package com.personalblog;

import org.mybatis.spring.annotation.MapperScan;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.core.env.Environment;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.DatabaseMetaData;
import java.util.Arrays;

@SpringBootApplication
@MapperScan("com.personalblog.mapper")
public class PersonalBlogApplication {

    private static final Logger log = LoggerFactory.getLogger(PersonalBlogApplication.class);

    public static void main(String[] args) {
        SpringApplication app = new SpringApplication(PersonalBlogApplication.class);
        app.run(args);
        log.info("""

                ============================================================
                                        后端服务启动完成！
                ============================================================
                """);
    }

    /**
     * 启动时检查数据库连接，打印连接信息和表结构状态
     */
    @Bean
    CommandLineRunner checkDatabase(DataSource dataSource, Environment env) {
        return args -> {
            String dbUrl = env.getProperty("spring.datasource.url", "未配置");
            log.info("============================================================");
            log.info("📦 数据库连接检测...");
            log.info("   JDBC URL: {}", dbUrl);

            try (Connection conn = dataSource.getConnection()) {
                DatabaseMetaData meta = conn.getMetaData();
                log.info("   ✅ 数据库连接成功！");
                log.info("   📋 数据库: {}", meta.getDatabaseProductName() + " " + meta.getDatabaseProductVersion());
                log.info("   📋 JDBC驱动: {} {}", meta.getDriverName(), meta.getDriverVersion());
                log.info("   📋 连接URL: {}", meta.getURL());

                // 列出所有已存在的表
                var tables = new java.util.ArrayList<String>();
                try (var rs = meta.getTables(conn.getCatalog(), null, "%", new String[]{"TABLE"})) {
                    while (rs.next()) {
                        tables.add(rs.getString("TABLE_NAME"));
                    }
                }

                if (tables.isEmpty()) {
                    log.warn("   ⚠️  数据库中没有表！请手动执行 schema.sql 建表。");
                } else {
                    log.info("   📊 已存在的表 ({} 张): {}", tables.size(), tables);
                }

            } catch (Exception e) {
                log.error("   ❌ 数据库连接失败！原因: {}", e.getMessage());
                log.error("   ⚠️  请检查: 1) MySQL是否启动  2) 端口是否正确  3) 用户名密码是否正确");
            }

            // 打印服务端口
            String port = env.getProperty("server.port", "8081");
            log.info("🌐 服务端口: {}", port);
            log.info("🌐 管理后台: http://localhost:{}/api/admin/dashboard", port);
            log.info("============================================================");
        };
    }
}
