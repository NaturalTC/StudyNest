package com.github.wsustudygroupapp.dto;

import java.time.LocalDateTime;

/** A comment on a feed post. */
public record CommentDTO(Long id, Long postId, AuthorDTO author, String content, LocalDateTime createdAt, boolean mine) {
}
