package com.github.wsustudygroupapp.dto;

/** Body of POST /posts. groupId is optional; null means campus-wide. */
public record CreatePostRequest(String content, Long groupId) {
}
