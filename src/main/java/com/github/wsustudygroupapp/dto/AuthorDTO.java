package com.github.wsustudygroupapp.dto;

/** Public author info shown on feed posts and comments. Never carries the email. */
public record AuthorDTO(Long id, String name, String major, String year, String profilePicURL) {
}
