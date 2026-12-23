package com.github.wsustudygroupapp.dto;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 * A feed post as the client sees it.
 * reactionCounts only has non-zero keys; recentComments are the latest two, oldest first.
 */
public record PostDTO(
        Long id,
        AuthorDTO author,
        String content,
        Long groupId,
        String groupName,
        LocalDateTime createdAt,
        Map<String, Long> reactionCounts,
        long totalReactions,
        String myReaction,
        long commentCount,
        List<CommentDTO> recentComments,
        boolean mine
) {
}
