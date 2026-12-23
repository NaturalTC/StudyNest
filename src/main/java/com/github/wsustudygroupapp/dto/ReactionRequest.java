package com.github.wsustudygroupapp.dto;

import com.github.wsustudygroupapp.model.PostReaction.ReactionType;

/** Body of PUT /posts/{id}/reaction. */
public record ReactionRequest(ReactionType type) {
}
