package com.github.wsustudygroupapp.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;

import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

@Slf4j
@Service
public class S3Service {

    private final S3Client s3Client;

    @Value("${aws.s3.bucket}")
    private String bucket;

    @Value("${aws.s3.region}")
    private String region;

    public S3Service(S3Client s3Client) {
        this.s3Client = s3Client;
    }

    public String uploadProfilePicture(MultipartFile file, Long profileId) throws IOException {
        log.info("uploadProfilePicture called for profileId={}", profileId);
        String extension = getExtension(file.getOriginalFilename());
        String key = "profile-pictures/" + profileId + "-" + UUID.randomUUID() + extension;

        s3Client.putObject(
                PutObjectRequest.builder()
                        .bucket(bucket)
                        .key(key)
                        .contentType(file.getContentType())
                        .build(),
                RequestBody.fromInputStream(file.getInputStream(), file.getSize())
        );

        return "https://" + bucket + ".s3." + region + ".amazonaws.com/" + key;
    }

    public String uploadGroupPicture(MultipartFile file, Long groupId) throws IOException {
        log.info("uploadGroupPicture called for groupId={}", groupId);
        String extension = getExtension(file.getOriginalFilename());
        String key = "group-pictures/" + groupId + "-" + UUID.randomUUID() + extension;

        s3Client.putObject(
                PutObjectRequest.builder()
                        .bucket(bucket)
                        .key(key)
                        .contentType(file.getContentType())
                        .build(),
                RequestBody.fromInputStream(file.getInputStream(), file.getSize())
        );

        return "https://" + bucket + ".s3." + region + ".amazonaws.com/" + key;
    }

    private String getExtension(String filename) {
        if (filename == null || !filename.contains(".")) return "";
        return "." + filename.substring(filename.lastIndexOf('.') + 1).toLowerCase();
    }

    /**
     * Uploads a photo shared in a group chat. The caller has already checked the type,
     * so the stored content type and extension come from that allowlist, never the filename.
     */
    public String uploadChatImage(MultipartFile file, Long groupId, String contentType, String extension) throws IOException {
        String key = "chat-images/" + groupId + "/" + UUID.randomUUID() + extension;
        s3Client.putObject(
                PutObjectRequest.builder()
                        .bucket(bucket)
                        .key(key)
                        .contentType(contentType)
                        .build(),
                RequestBody.fromInputStream(file.getInputStream(), file.getSize())
        );
        log.info("Uploaded chat image for groupId={} to key={}", groupId, key);
        return "https://" + bucket + ".s3." + region + ".amazonaws.com/" + key;
    }

    /**
     * Uploads a document shared in a group chat. As with photos, the content type and extension
     * come from the caller's allowlist. The original name only goes in Content-Disposition
     * (percent-encoded) so downloads keep a sensible name; it never becomes part of the key.
     */
    public String uploadChatFile(MultipartFile file, Long groupId, String contentType, String extension,
                                 String displayName) throws IOException {
        String key = "chat-files/" + groupId + "/" + UUID.randomUUID() + extension;
        String encoded = URLEncoder.encode(displayName, StandardCharsets.UTF_8).replace("+", "%20");
        s3Client.putObject(
                PutObjectRequest.builder()
                        .bucket(bucket)
                        .key(key)
                        .contentType(contentType)
                        .contentDisposition("inline; filename*=UTF-8''" + encoded)
                        .build(),
                RequestBody.fromInputStream(file.getInputStream(), file.getSize())
        );
        log.info("Uploaded chat file for groupId={} to key={}", groupId, key);
        return "https://" + bucket + ".s3." + region + ".amazonaws.com/" + key;
    }
}
