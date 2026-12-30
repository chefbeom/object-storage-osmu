package com.example.osmu.bucket;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.osmu.object.StoredObjectRecord;
import com.jayway.jsonpath.JsonPath;
import java.nio.charset.StandardCharsets;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class BucketDirectoryTreeTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void builderAggregatesNestedDirectoriesCategoriesAndSkipsDeletedObjects() {
        OffsetDateTime t1 = OffsetDateTime.parse("2026-12-01T00:00:00Z");
        OffsetDateTime t2 = OffsetDateTime.parse("2026-12-10T00:00:00Z");
        List<StoredObjectRecord> records = List.of(
                new StoredObjectRecord("videos/raw/a.mp4", 400L, "video/mp4", t1, Map.of(), null),
                new StoredObjectRecord("videos/raw/b.mp4", 300L, "video/mp4", t2, Map.of(), null),
                new StoredObjectRecord("videos/encoded/c.mp4", 200L, "video/mp4", t1, Map.of(), null),
                new StoredObjectRecord("datasets/train.parquet", 100L, "application/octet-stream", t1, Map.of(), null),
                new StoredObjectRecord("README.md", 50L, "text/markdown", t1, Map.of(), null),
                new StoredObjectRecord("videos/raw/deleted.mp4", 999L, "video/mp4", t2, Map.of(), t2)
        );

        BucketDirectoryTreeResponse tree = BucketDirectoryTreeBuilder.build("media-bucket", 2048L, records);

        assertThat(tree.bucketName()).isEqualTo("media-bucket");
        assertThat(tree.quotaBytes()).isEqualTo(2048L);
        assertThat(tree.totalBytes()).isEqualTo(1050L);
        assertThat(tree.totalObjects()).isEqualTo(5L);
        assertThat(tree.directoryCount()).isEqualTo(4);
        assertThat(tree.maxDepth()).isEqualTo(2);
        assertThat(tree.rootFilesCount()).isEqualTo(1L);
        assertThat(tree.rootFilesBytes()).isEqualTo(50L);
        assertThat(tree.truncated()).isFalse();

        assertThat(tree.directories()).hasSize(2);
        var videos = tree.directories().get(0);
        assertThat(videos.prefix()).isEqualTo("videos/");
        assertThat(videos.totalBytes()).isEqualTo(900L);
        assertThat(videos.totalObjects()).isEqualTo(3L);
        assertThat(videos.directBytes()).isZero();
        assertThat(videos.lastModifiedAt()).isEqualTo(t2);
        assertThat(videos.children()).hasSize(2);
        assertThat(videos.children().get(0).prefix()).isEqualTo("videos/raw/");
        assertThat(videos.children().get(0).directBytes()).isEqualTo(700L);
        assertThat(videos.children().get(0).directFiles()).hasSize(2);
        assertThat(videos.children().get(1).prefix()).isEqualTo("videos/encoded/");

        assertThat(tree.categories()).extracting(BucketDirectoryTreeResponse.DirectoryContentCategory::code)
                .containsExactly("MEDIA", "DATA", "DOCUMENT");
    }

    @Test
    void directoryTreeEndpointReturnsNestedTreeForAuthorizedUserAndDeniesOthers() throws Exception {
        String adminToken = loginAndReturnAccessToken("admin", "password");
        createUser(adminToken, "tree-user", "tree-user@example.com");
        String userToken = loginAndReturnAccessToken("tree-user", "user-password");
        String bucketName = "directory-tree-api-bucket";
        createBucket(adminToken, bucketName);

        uploadObject(adminToken, bucketName, "videos/raw/clip-1.mp4", "video/mp4", "0123456789");
        uploadObject(adminToken, bucketName, "videos/encoded/out-1.mp4", "video/mp4", "01234");
        uploadObject(adminToken, bucketName, "docs/guide.md", "text/markdown", "hello");

        mockMvc.perform(get("/api/buckets/{bucketName}/directory-tree", bucketName)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.bucketName").value(bucketName))
                .andExpect(jsonPath("$.data.totalObjects").value(3))
                .andExpect(jsonPath("$.data.totalBytes").value(20))
                .andExpect(jsonPath("$.data.directoryCount").value(4))
                .andExpect(jsonPath("$.data.maxDepth").value(2))
                .andExpect(jsonPath("$.data.directories[0].prefix").value("videos/"))
                .andExpect(jsonPath("$.data.directories[0].totalBytes").value(15))
                .andExpect(jsonPath("$.data.directories[0].children[0].prefix").value("videos/raw/"))
                .andExpect(jsonPath("$.data.directories[1].prefix").value("docs/"));

        mockMvc.perform(get("/api/buckets/{bucketName}/directory-tree", bucketName)
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error.code").value("AUTHORIZATION_FAILED"));
    }

    private void uploadObject(String token, String bucketName, String key, String contentType, String body) throws Exception {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                key.substring(key.lastIndexOf('/') + 1),
                contentType,
                body.getBytes(StandardCharsets.UTF_8)
        );
        mockMvc.perform(multipart("/api/buckets/{bucketName}/objects", bucketName)
                        .file(file)
                        .param("key", key)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());
    }

    private void createBucket(String token, String bucketName) throws Exception {
        mockMvc.perform(post("/api/buckets")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "%s",
                                  "quotaBytes": 1073741824
                                }
                                """.formatted(bucketName)))
                .andExpect(status().isOk());
    }

    private void createUser(String adminToken, String loginId, String email) throws Exception {
        mockMvc.perform(post("/api/admin/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "loginId": "%s",
                                  "email": "%s",
                                  "name": "Tree User",
                                  "password": "user-password",
                                  "role": "USER"
                                }
                                """.formatted(loginId, email)))
                .andExpect(status().isOk());
    }

    private String loginAndReturnAccessToken(String loginId, String password) throws Exception {
        String response = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "loginId": "%s",
                                  "password": "%s"
                                }
                                """.formatted(loginId, password)))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();
        return JsonPath.read(response, "$.data.accessToken");
    }
}
