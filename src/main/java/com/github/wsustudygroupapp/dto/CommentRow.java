package com.github.wsustudygroupapp.dto;

import java.time.LocalDateTime;

/** Flat projection of a comment plus its author, loaded in a single query (no entity graph). */
public record CommentRow(
        Long id,
        Long postId,
        Long authorId,
        String authorName,
        String authorMajor,
        String authorYear,
        String authorPicURL,
        String content,
        LocalDateTime createdAt
) {
}
