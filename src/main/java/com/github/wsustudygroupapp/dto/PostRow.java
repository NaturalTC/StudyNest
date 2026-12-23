package com.github.wsustudygroupapp.dto;

import java.time.LocalDateTime;

/** Flat projection of a post plus its author and group name, loaded in a single query (no entity graph). */
public record PostRow(
        Long id,
        Long authorId,
        String authorName,
        String authorMajor,
        String authorYear,
        String authorPicURL,
        String content,
        Long groupId,
        String groupName,
        LocalDateTime createdAt
) {
}
