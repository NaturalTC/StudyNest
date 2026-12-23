package com.github.wsustudygroupapp.dto;

/** Body of POST /posts/{id}/comments. */
public record CreateCommentRequest(String content) {
}
