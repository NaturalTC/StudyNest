package com.github.wsustudygroupapp.dto;

import java.util.List;

/** One page of posts, newest first. Pass nextBefore as ?before= to get the next page; null means no more. */
public record FeedPageDTO(List<PostDTO> posts, Long nextBefore) {
}
